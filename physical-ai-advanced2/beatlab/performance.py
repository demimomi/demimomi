"""Learn strike dynamics from auditions and score an untouched set of kits."""

import argparse
import json
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parent
ARM_BY_PAD = (0, 0, 1, 1)
PAD_COUNT = len(ARM_BY_PAD)
PROBE_ACTIONS = np.array([0.18, 0.44, 0.71, 0.91])
TRAIN_ACTIONS = np.array([0.06, 0.29, 0.56, 0.82, 0.98])
STRIKE_ACTIONS = np.linspace(0.05, 0.99, 191)
TRAIN_SEEDS = tuple(range(3801, 3811))
TEST_SEEDS = (5903, 5909, 5923, 5939, 5953)
DEFAULT_DEMO_SEED = 7201
METHODS = ("baseline", "interpolation", "learned")


def default_panda_dir():
    vendored = ROOT / "vendor" / "franka_emika_panda"
    if vendored.is_dir():
        return vendored
    return ROOT.parent / "menagerie" / "franka_emika_panda"


def define_score():
    """An original syncopated four-pad etude with a rising final passage."""
    left = (
        (0, 0, .75), (3, 1, .18), (7, 0, .42), (10, 1, .72), (14, 0, .25),
        (17, 1, .50), (20, 0, .88), (23, 1, .22), (27, 0, .38), (31, 1, .80),
        (34, 0, .52), (38, 1, .35), (41, 0, .69), (44, 1, .30), (47, 0, .65),
        (50, 1, .52), (53, 0, .78), (56, 1, .75), (59, 0, .36), (62, 1, .79),
        (66, 0, .76), (70, 1, .98),
    )
    right = (
        (0, 2, .75), (4, 3, .46), (8, 2, .31), (12, 3, .78), (16, 2, .28),
        (20, 3, .88), (24, 2, .35), (28, 3, .80), (32, 2, .58), (36, 3, .31),
        (40, 2, .68), (44, 3, .62), (48, 2, .32), (51, 3, .70), (54, 2, .58),
        (57, 3, .65), (60, 2, .74), (63, 3, .91), (66, 2, .81), (70, 3, .98),
    )
    return [{"pad": pad, "time": round(1.10 + 0.30 * tick, 3), "level": level}
            for tick, pad, level in sorted(left + right)]


def make_score(model):
    limits = model["target_impulse_limits_ns"]
    score = define_score()
    for note in score:
        low, high = limits[note["pad"]]
        note["target"] = float(low + note["level"] * (high - low))
    return score


def profiles_for_seed(seed):
    from drums import DEFAULT_PROFILES

    rng = np.random.default_rng(seed)
    profiles = []
    for nominal in DEFAULT_PROFILES:
        profile = dict(nominal)
        profile["stiffness"] *= rng.uniform(0.48, 1.70)
        profile["damping"] *= rng.uniform(0.50, 1.60)
        profile["mass"] *= rng.uniform(0.80, 1.24)
        profiles.append({name: float(value) for name, value in profile.items()})
    return profiles


def timed_actions(actions, start=0.9):
    events = []
    for index, action in enumerate(actions):
        for offset, pads in enumerate(((0, 2), (1, 3))):
            events.extend({"pad": pad, "time": start + 0.84 * (2 * index + offset), "action": float(action)}
                          for pad in pads)
    return events


def probe_events():
    return timed_actions(PROBE_ACTIONS)


def rows_to_probe(rows):
    impulses = np.empty((PAD_COUNT, len(PROBE_ACTIONS)))
    delays = np.empty_like(impulses)
    for pad in range(PAD_COUNT):
        for index, requested_action in enumerate(PROBE_ACTIONS):
            candidates = [row for row in rows if row["pad"] == pad and np.isclose(row["action"], requested_action)]
            if len(candidates) != 1:
                raise ValueError(f"Expected one probe for pad {pad} at action {requested_action}")
            row = candidates[0]
            impulses[pad, index] = row["impulse"]
            delays[pad, index] = np.nan if row["onset"] is None else row["onset"] - row["time"]
        valid = np.isfinite(delays[pad])
        delays[pad] = (np.interp(PROBE_ACTIONS, PROBE_ACTIONS[valid], delays[pad, valid])
                       if valid.any() else np.zeros(len(PROBE_ACTIONS)))
    return np.stack((impulses, delays), axis=-1)


def linear_probe(actions, probes):
    actions = np.asarray(actions)
    regions = np.clip(np.searchsorted(PROBE_ACTIONS, actions, side="right") - 1, 0, len(PROBE_ACTIONS) - 2)
    width = PROBE_ACTIONS[regions + 1] - PROBE_ACTIONS[regions]
    ratio = (actions - PROBE_ACTIONS[regions]) / width
    values = probes[regions] + ratio[:, None] * (probes[regions + 1] - probes[regions])
    return values, ratio, regions


def residual_features(actions, probe, ratio, regions, center, scale):
    # The model stays anchored to all actually measured actions, including the endpoints.
    gate = np.clip(np.abs(4 * ratio * (1 - ratio)), 0, 1.5)
    context = np.clip((probe.reshape(-1) - center) / scale, -4, 4)
    rows = np.column_stack((np.ones(len(actions)), ratio - 0.5, np.tile(context, (len(actions), 1))))
    interval = np.eye(len(PROBE_ACTIONS) - 1)[regions]
    features = interval[:, :, None] * rows[:, None, :] * gate[:, None, None]
    return features.reshape(len(actions), -1)


def train(panda_dir):
    from drums import Kit

    records = []
    training_actions = timed_actions(TRAIN_ACTIONS, start=0.9 + 0.84 * 2 * len(PROBE_ACTIONS))
    events = probe_events() + training_actions
    for seed in TRAIN_SEEDS:
        rows = Kit(panda_dir, profiles=profiles_for_seed(seed)).play(events)
        records.append((rows_to_probe(rows), rows[len(PROBE_ACTIONS) * PAD_COUNT:]))
        print(f"Learned from simulated kit {seed}", flush=True)
    probes = np.stack([probe for probe, _ in records])
    context = probes.reshape(-1, len(PROBE_ACTIONS) * 2)
    centers = np.median(context, axis=0)
    scales = np.maximum(np.std(context, axis=0), np.tile((0.0003, 0.002), len(PROBE_ACTIONS)))
    all_actions = np.sort(np.concatenate((PROBE_ACTIONS, TRAIN_ACTIONS)))
    nominal = np.zeros((PAD_COUNT, len(all_actions), 2))
    models = []
    ranges = []
    for pad in range(PAD_COUNT):
        features = []
        outcomes = []
        pool = [[] for _ in all_actions]
        for probe, rows in records:
            pad_rows = [row for row in rows if row["pad"] == pad]
            actions = np.array([row["action"] for row in pad_rows])
            impulse = np.array([row["impulse"] for row in pad_rows])
            delay = np.array([np.nan if row["onset"] is None else row["onset"] - row["time"] for row in pad_rows])
            plain, ratio, regions = linear_probe(actions, probe[pad])
            features.append(residual_features(actions, probe[pad], ratio, regions, centers, scales))
            outcomes.append(np.stack((impulse, delay), axis=1) - plain)
            for action, value in zip(actions, np.stack((impulse, delay), axis=1)):
                pool[np.flatnonzero(np.isclose(all_actions, action))[0]].append(value)
            for action, value in zip(PROBE_ACTIONS, probe[pad]):
                pool[np.flatnonzero(np.isclose(all_actions, action))[0]].append(value)
        for index, values in enumerate(pool):
            data = np.asarray(values)
            valid_delays = data[np.isfinite(data[:, 1]), 1]
            nominal[pad, index] = (data[:, 0].mean(), valid_delays.mean() if valid_delays.size else 0.0)
        design = np.vstack(features)
        outcomes = np.vstack(outcomes)
        ridge = np.eye(design.shape[1]) * 1.4
        weights = []
        for column in range(2):
            valid = np.isfinite(outcomes[:, column])
            examples = design[valid]
            weights.append(np.linalg.solve(examples.T @ examples + ridge, examples.T @ outcomes[valid, column]))
        models.append(np.stack(weights, axis=1).tolist())
        low = float(np.quantile(probes[:, pad, 0, 0], 0.75))
        high = float(np.quantile(probes[:, pad, -1, 0], 0.20))
        if high <= low:
            raise ValueError(f"Training did not find a usable intensity range for pad {pad}: {low} to {high}")
        ranges.append([low, high])
    lower = max(pair[0] for pair in ranges)
    upper = min(pair[1] for pair in ranges)
    limits = [[lower, upper]] * PAD_COUNT if upper > 1.15 * lower else ranges
    return {"train_seeds": list(TRAIN_SEEDS), "probe_actions": PROBE_ACTIONS.tolist(),
            "context_centers": centers.tolist(), "context_scales": scales.tolist(),
            "nominal_actions": all_actions.tolist(), "nominal": nominal.tolist(),
            "weights": models, "target_impulse_limits_ns": limits}


def predict(actions, pad, model, observed, method):
    if method == "baseline":
        ref_actions = model["nominal_actions"]
        values = np.asarray(model["nominal"][pad])
        return np.stack([np.interp(actions, ref_actions, values[:, i]) for i in range(2)], axis=1)
    probes = observed[pad]
    plain, ratio, regions = linear_probe(actions, probes)
    if method == "interpolation":
        return plain
    features = residual_features(actions, probes, ratio, regions, np.asarray(model["context_centers"]),
                                np.asarray(model["context_scales"]))
    return plain + features @ np.asarray(model["weights"][pad])


def plan_events(score, model, observed=None, method="learned"):
    if method not in METHODS:
        raise ValueError(f"Unknown policy: {method}")
    if method != "baseline" and observed is None:
        raise ValueError(f"{method} requires actual on-kit probe observations")
    predictions = [predict(STRIKE_ACTIONS, pad, model, observed, method) for pad in range(PAD_COUNT)]
    events = []
    last_in_arm = [-1.0, -1.0]
    for note in score:
        pad = note["pad"]
        arm = ARM_BY_PAD[pad]
        impulse = np.maximum.accumulate(np.maximum(predictions[pad][:, 0], 0))
        index = int(np.argmin(np.abs(impulse - note["target"])))
        delay = float(np.clip(predictions[pad][index, 1], -0.17, 0.17))
        command = max(0.40, note["time"] - delay, last_in_arm[arm] + 0.651)
        last_in_arm[arm] = command
        events.append({"pad": pad, "time": command, "action": float(STRIKE_ACTIONS[index])})
    return events


def measure(score, hits):
    if len(score) != len(hits):
        raise ValueError("Every score note must have a measured row")
    if any(note["pad"] != hit["pad"] for note, hit in zip(score, hits)):
        raise ValueError("The physics measurement rows do not match the planned event order")
    impulse_errors = [abs(note["target"] - hit["impulse"]) for note, hit in zip(score, hits)]
    timing_errors = [1000 * abs(note["time"] - hit["onset"])
                     for note, hit in zip(score, hits) if hit["onset"] is not None]
    paired_chords = []
    for note, hit, following_note, following_hit in zip(score, hits, score[1:], hits[1:]):
        if note["time"] == following_note["time"] and hit["onset"] is not None and following_hit["onset"] is not None:
            paired_chords.append(1000 * abs(hit["onset"] - following_hit["onset"]))
    return {"notes": len(score), "missed": len(score) - len(timing_errors),
            "impulse_abs_error_ns": impulse_errors, "timing_abs_error_ms": timing_errors,
            "chord_separation_ms": paired_chords, "peak_force_n": float(max(hit["peak"] for hit in hits))}


def summarize(values):
    def collect(key):
        return [value for entry in values for value in entry[key]]

    def summary(metric, quantile):
        samples = collect(metric)
        return float(quantile(samples)) if samples else None

    return {"kits": len(values), "notes": sum(entry["notes"] for entry in values),
            "missed": sum(entry["missed"] for entry in values),
            "impulse_mae_ns": summary("impulse_abs_error_ns", np.mean),
            "timing_mae_ms": summary("timing_abs_error_ms", np.mean),
            "timing_p90_ms": summary("timing_abs_error_ms", lambda samples: np.quantile(samples, .9)),
            "chord_separation_mae_ms": summary("chord_separation_ms", np.mean),
            "max_peak_force_n": float(max(entry["peak_force_n"] for entry in values))}


def make_demo(model, panda_dir, seed=DEFAULT_DEMO_SEED):
    from drums import Kit

    profiles = profiles_for_seed(seed)
    probes = probe_events()
    score = make_score(model)
    kit = Kit(panda_dir, profiles=profiles)
    observed = rows_to_probe(kit.play(probes))
    return {"seed": seed, "profiles": profiles, "probes": probes, "score": score,
            **{method: plan_events(score, model, observed, method) for method in METHODS}}


def evaluate(model, panda_dir, seeds=TEST_SEEDS):
    from drums import Kit

    if set(seeds) & set(model["train_seeds"]):
        raise ValueError("Held-out kits may not appear in training")
    score = make_score(model)
    tests = []
    for seed in seeds:
        kit = Kit(panda_dir, profiles=profiles_for_seed(seed))
        observed = rows_to_probe(kit.play(probe_events()))
        runs = {}
        for method in METHODS:
            events = plan_events(score, model, observed, method)
            hits = kit.play(events)
            runs[method] = {"commands": events, "hits": hits, **measure(score, hits)}
        tests.append({"seed": seed, "runs": runs})
        print(f"Measured held-out kit {seed}", flush=True)
    return {"train_seeds": model["train_seeds"], "test_seeds": list(seeds), "score": score,
            "summary": {method: summarize([test["runs"][method] for test in tests]) for method in METHODS},
            "kits": tests}


def write_json(path, payload):
    Path(path).write_text(json.dumps(payload, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--panda-dir", type=Path, default=default_panda_dir())
    parser.add_argument("--model", type=Path, default=ROOT / "learned-model.json")
    parser.add_argument("--train", action="store_true")
    parser.add_argument("--evaluate", type=Path, metavar="RESULTS_JSON")
    parser.add_argument("--demo", type=Path, metavar="DEMO_JSON")
    parser.add_argument("--demo-seed", type=int, default=DEFAULT_DEMO_SEED)
    args = parser.parse_args()
    model = train(args.panda_dir) if args.train else json.loads(args.model.read_text(encoding="utf-8"))
    if args.train:
        write_json(args.model, model)
    if args.demo:
        write_json(args.demo, make_demo(model, args.panda_dir, args.demo_seed))
    if args.evaluate:
        results = evaluate(model, args.panda_dir)
        write_json(args.evaluate, results)
        print(json.dumps(results["summary"], indent=2))


if __name__ == "__main__":
    main()
