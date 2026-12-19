"""Replay the fixed holdout and report contact bouts and first-onset chord skew."""
import argparse
import json
from pathlib import Path
from statistics import mean

from drums import FORCE_TRIGGER, STEP, Kit
from performance import ROOT, METHODS, default_panda_dir, measure, profiles_for_seed

def collect(kit, events, merge_ms):
    windows = [(e["pad"], e["time"] - .105, e["time"] + .25) for e in events]
    last = [None] * 4
    starts = []
    def sample(k):
        t = float(k.data.time)
        for pad, force in enumerate(k.forces):
            if force < FORCE_TRIGGER:
                continue
            if last[pad] is None or (t - last[pad] - STEP) * 1000 > merge_ms + 1e-7:
                owner = next((i for i, (p, start, end) in enumerate(windows) if p == pad and start <= t <= end), None)
                starts.append((owner, pad, round(t, 6)))
            last[pad] = t
    hits = kit.play(events, on_step=sample)
    by_event = {}
    outside = []
    for owner, pad, t in starts:
        if owner is None:
            outside.append([pad, t])
        else:
            by_event.setdefault(owner, []).append(t)
    return hits, {
        "detected_in_note_window": sum(bool(by_event.get(i)) for i in range(len(events))),
        "extra_in_note_window": sum(max(len(t) - 1, 0) for t in by_event.values()),
        "outside_all_note_windows": len(outside),
        "outside_bouts": outside,
        "multiple_bout_notes": [{"note_index": i, "pad": events[i]["pad"], "bouts_s": t}
                                 for i, t in by_event.items() if len(t) > 1],
    }

def main():
    argp = argparse.ArgumentParser(description=__doc__)
    argp.add_argument("--panda-dir", type=Path, default=default_panda_dir())
    argp.add_argument("--merge-ms", type=float, default=10,
                     help="merge two above-threshold bouts when the quiet gap is no more than this many ms")
    argp.add_argument("--output", type=Path)
    args = argp.parse_args()
    if args.merge_ms < 0:
        raise ValueError("merge-ms must be non-negative")
    data = json.loads((ROOT / "holdout.json").read_text(encoding="utf-8"))
    counts = {m: dict(notes=0, detected_in_note_window=0, extra_in_note_window=0,
                      outside_all_note_windows=0, chords=[]) for m in METHODS}
    raw = []
    for measured in data["kits"]:
        seed = measured["seed"]
        kit = Kit(args.panda_dir, profiles=profiles_for_seed(seed))
        results = {}
        for method in METHODS:
            events = measured["runs"][method]["commands"]
            hits, row = collect(kit, events, args.merge_ms)
            d = counts[method]
            d["notes"] += len(events)
            for field in ("detected_in_note_window", "extra_in_note_window", "outside_all_note_windows"):
                d[field] += row[field]
            evaluation = measure(data["score"], hits)
            row["chord_skew_ms"] = evaluation["chord_separation_ms"]
            row["saved_hit_rows_exact"] = sum(x == y for x, y in zip(hits, measured["runs"][method]["hits"]))
            d["chords"].extend(row["chord_skew_ms"])
            results[method] = row
        raw.append(dict(seed=seed, methods=results))
        print(f"Replayed kit {seed}", flush=True)
    for d in counts.values():
        chords = d.pop("chords")
        d["chords"] = len(chords)
        d["chord_skew_mean_ms"] = mean(chords) if chords else None
        d["chord_skew_max_ms"] = max(chords) if chords else None
    output = {"force_threshold_n": FORCE_TRIGGER, "step_ms": STEP*1000,
              "merge_quiet_gap_ms": args.merge_ms, "summary": counts, "kits": raw}
    print(json.dumps(counts, indent=2))
    if args.output:
        args.output.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    main()
