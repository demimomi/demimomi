"""Compare isolated >0.91 actions with the 0.91 calibration-endpoint control."""
import argparse
import json
from pathlib import Path
from statistics import mean

from drums import Kit
from performance import ROOT, TEST_SEEDS, default_panda_dir, predict, profiles_for_seed, rows_to_probe, probe_events
import numpy as np

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--panda-dir", type=Path, default=default_panda_dir())
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    model = json.loads((ROOT / "learned-model.json").read_text(encoding="utf-8"))
    actions = [0.91, .95, .99]
    results = []
    for seed in TEST_SEEDS:
        kit = Kit(args.panda_dir, profiles=profiles_for_seed(seed))
        observed = rows_to_probe(kit.play(probe_events()))
        for pad in range(4):
            predicted = {method: predict(np.array(actions), pad, model, observed, method)[:, 0] for method in ("interpolation", "learned")}
            for i, action in enumerate(actions):
                (hit,) = kit.play([{"pad": pad, "time": 1.1, "action": action}])
                results.append(dict(seed=seed, **hit, **{f"{k}_impulse_ns": float(v[i]) for k,v in predicted.items()}))
        print(f"Measured isolated actions on kit {seed}", flush=True)
    by_id = {(r["seed"], r["pad"], r["action"]):r for r in results}
    summary = {}
    for action in actions:
        rows = [r for r in results if r["action"] == action]
        delta = [r["impulse"] - by_id[(r["seed"],r["pad"],.91)]["impulse"] for r in rows]
        summary[str(action)] = {
            "count":len(rows), "missed":sum(r["onset"] is None for r in rows),
            "mean_impulse_ns":mean(r["impulse"] for r in rows), "mean_delta_vs_0_91_ns":mean(delta),
            "negative_delta_vs_0_91":sum(d<0 for d in delta), "max_peak_n":max(r["peak"] for r in rows),
            **{f"{m}_mae_ns":mean(abs(r["impulse"]-r[f"{m}_impulse_ns"]) for r in rows) for m in ("interpolation","learned")},
        }
    print(json.dumps(summary, indent=2))
    if args.output:
        args.output.write_text(json.dumps(dict(summary=summary,measurements=results), indent=2)+"\n",encoding="utf-8")
if __name__ == "__main__":
    main()
