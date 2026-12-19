"""Replay the saved commands and record frame poses plus measured hit data."""
import argparse
import hashlib
import json
from pathlib import Path

import mujoco
import numpy as np
from PIL import Image

from drums import Kit


ROOT = Path(__file__).resolve().parent
FPS = 25
W, H = 1280, 720


def signature(directory):
    hashed = hashlib.sha256()
    for name in ("drums.py", "demo.json"):
        hashed.update((directory / name).read_bytes())
    return hashed.hexdigest()


def simulate(panda_dir, out_dir):
    demo = json.loads((ROOT / "demo.json").read_text(encoding="utf-8"))
    out_dir.mkdir(parents=True, exist_ok=True)
    for take in ("probes", "baseline", "learned"):
        kit = Kit(panda_dir, profiles=demo["profiles"])
        poses = []
        times = []
        force_series = []

        def capture(state):
            if state.data.time + 1e-9 >= len(poses) / FPS:
                poses.append(state.data.qpos.copy())
            times.append(state.data.time)
            force_series.append(np.array(state.forces, dtype=float).copy())

        notes = demo[take]
        measured = kit.play(notes, on_step=capture)
        if len(measured) != len(notes):
            raise ValueError(f"Unexpected number of strike results in {take}")
        np.savez_compressed(out_dir / f"{take}.npz", qpos=poses, time=times, force=force_series)
        (out_dir / f"{take}.json").write_text(
            json.dumps(measured, indent=2, default=float), encoding="utf-8")
        print(take, "frames", len(poses), "events", len(measured), "detected",
              sum(result["onset"] is not None for result in measured), flush=True)
    (out_dir / "signature.txt").write_text(signature(ROOT), encoding="ascii")


def in_pose(kit, pose):
    kit.data.qpos[:] = pose
    mujoco.mj_forward(kit.model, kit.data)


def render(panda_dir, out_dir):
    if (out_dir / "signature.txt").read_text() != signature(ROOT):
        raise RuntimeError("Saved commands or simulator have changed. Re-run record.py.")
    demo = json.loads((ROOT / "demo.json").read_text(encoding="utf-8"))
    kit = Kit(panda_dir, profiles=demo["profiles"])
    kit.model.vis.global_.offwidth = max(kit.model.vis.global_.offwidth, W)
    kit.model.vis.global_.offheight = max(kit.model.vis.global_.offheight, H)
    with mujoco.Renderer(kit.model, height=H, width=W) as renderer:
        for take in ("learned", "probes", "baseline"):
            poses = np.load(out_dir / f"{take}.npz")["qpos"]
            timeline = json.loads((out_dir / f"{take}.json").read_text())
            first_hit = next(row["onset"] for row in timeline if row["onset"] is not None)
            for index, pose in enumerate(poses):
                time = index / FPS
                if take == "baseline" and time > 10:
                    break
                camera = "stage"
                if take == "probes" or (take == "learned" and 9.75 < time < 15.0):
                    camera = "detail"
                in_pose(kit, pose)
                renderer.update_scene(kit.data, camera=camera)
                rgb = renderer.render()
                shot = Image.fromarray(rgb)
                if take == "learned" and index == round(first_hit * FPS):
                    shot.save(out_dir / "hero.png")
                shot.save(out_dir / f"{take}-{index:04d}.jpg", quality=95, subsampling=0)
                if index % 125 == 0:
                    print(take, index, "/", len(poses), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--panda-dir", type=Path, default=ROOT / "vendor" / "franka_emika_panda")
    parser.add_argument("--out-dir", type=Path, default=ROOT / "recording")
    args = parser.parse_args()
    simulate(args.panda_dir, args.out_dir)
    render(args.panda_dir, args.out_dir)
