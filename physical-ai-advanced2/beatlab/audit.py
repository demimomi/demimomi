"""Verify the evidence from individual contacts. Optionally replay the filmed kit."""
import argparse
import json
from pathlib import Path

import numpy as np

from performance import (ROOT, METHODS, default_panda_dir, make_score, measure,
                         plan_events, rows_to_probe, summarize)


def load(filename):
    return json.loads((ROOT / filename).read_text(encoding="utf-8"))


def check(condition, failure):
    if not condition:
        raise ValueError(failure)


def check_run(score, commands, hits):
    check(len(commands) == len(hits) == len(score), "Missing commands or measurements")
    for event, hit in zip(commands, hits):
        check(all(event[key] == hit[key] for key in event), "Command and hit differ")
        check(hit["impulse"] >= 0 and hit["peak"] >= 0, "Negative contact magnitude")
    return measure(score, hits)


def audit(replay=None):
    model, data, demo, filmed = map(load, ("learned-model.json", "holdout.json", "demo.json",
                                          "demo-measurements.json"))
    score = make_score(model)
    check(score == data["score"] == demo["score"], "Different scores")
    check(len(score) == 42 and len(set(row["time"] for row in score)) == 37, "Unexpected score")
    check(model["train_seeds"] == data["train_seeds"], "Inconsistent training data")
    test = data["test_seeds"]
    check(test == [row["seed"] for row in data["kits"]], "Inconsistent evaluation seeds")
    check(len(set(model["train_seeds"] + test + [demo["seed"]])) == 16, "Kit overlap")
    check(filmed["seed"] == demo["seed"], "Different demo kits")
    probes = rows_to_probe(filmed["probes"])
    if replay:
        from drums import Kit
        kit = Kit(replay, profiles=demo["profiles"])
        check(kit.play(demo["probes"]) == filmed["probes"], "Probe replay differs")
    results = {}
    for method in METHODS:
        check(plan_events(score, model, probes, method) == demo[method], "Demo policy differs")
        demo_run = filmed["methods"][method]
        check_run(score, demo[method], demo_run["hits"])
        if replay:
            check(kit.play(demo[method]) == demo_run["hits"], "Demo replay differs")
        runs = [entry["runs"][method] for entry in data["kits"]]
        details = [check_run(score, run["commands"], run["hits"]) for run in runs]
        stats = summarize(details)
        for key, value in stats.items():
            check(np.isclose(value, data["summary"][method][key], atol=1e-10, rtol=1e-10),
                  f"{method} summary mismatch for {key}")
        results[method] = np.array([np.mean(row["impulse_abs_error_ns"]) for row in details])
        print(f'{method:>14}: {stats["impulse_mae_ns"]:.6f} N s, {stats["missed"]} missed')
    print("Kits improved vs interpolation:", int(sum(results["learned"] < results["interpolation"])))
    return data["summary"]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--replay", action="store_true", help="also repeat physical demo runs")
    parser.add_argument("--panda-dir", type=Path, default=default_panda_dir())
    args = parser.parse_args()
    audit(args.panda_dir if args.replay else None)
