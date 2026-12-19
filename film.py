"""Edit recorded physics replays into a captioned, contact-synchronized film."""
import argparse
from functools import lru_cache
import json
import os
from pathlib import Path
import subprocess

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from record import FPS, ROOT, W, H, signature
from sound import soundtrack
from audit import audit, METHODS


INK = "#09151e"
WHITE = "#f4f7f5"
DIM = "#b0c1ce"
RULE = "#304653"
MINT = "#79edc3"
GOLD = "#ffbc6b"
COLORS = ("#63e4bd", "#6fbaff", "#ffbd65", "#fc7862")
FONTS = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"


@lru_cache(None)
def font(size, style="jp"):
    files = {"jp": "YuGothB.ttc", "body": "YuGothM.ttc", "mono": "consolab.ttf",
             "sans": "arialbd.ttf", "display": "ariblk.ttf"}
    return ImageFont.truetype(FONTS / files[style], size)


def put(draw, x, y, text, size, color=WHITE, style="jp", anchor="lt"):
    draw.text((x, y), text, font=font(size, style), fill=color, anchor=anchor)


def sheet(chapter, title):
    page = Image.new("RGB", (W, H), INK)
    pen = ImageDraw.Draw(page)
    put(pen, 54, 45, "BEAT LAB", 25, MINT, "display")
    put(pen, 1225, 46, chapter, 22, DIM, "mono", "rt")
    pen.line((54, 95, 1226, 95), fill=RULE, width=2)
    put(pen, 51, 135, title, 47)
    return page, pen


def endpoint(row):
    return float(row["onset"]) if row["onset"] is not None else None


def performance_band(image, hits, score, time, scale):
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 567, W, H), fill=INK)
    put(draw, 34, 587, "SCORE", 19, MINT, "mono")
    put(draw, 34, 622, f"{time:05.2f} s", 25, WHITE, "mono")
    put(draw, 34, 669, "音は接触から合成", 15, DIM)
    now = 376
    for pad in range(4):
        y = 591 + 32 * pad
        last = max((endpoint(hit) for hit in hits if hit["pad"] == pad
                    and endpoint(hit) is not None and endpoint(hit) <= time), default=-1)
        pulse = max(0, 1 - (time - last) / 0.20)
        radius = round(6 + 5 * pulse)
        draw.ellipse((199 - radius, y - radius, 199 + radius, y + radius), fill=COLORS[pad])
        put(draw, 169, y - 1, str(pad + 1), 18, COLORS[pad], "mono", "mm")
        draw.line((220, y, 1237, y), fill=RULE, width=1)
    for entry in score:
        x = now + (entry["time"] - time) * 176
        if 231 <= x <= 1225:
            pad = entry["pad"]
            y = 591 + 32 * pad
            r = min(13, round(4 + entry["target"] / scale * 8))
            draw.rounded_rectangle((x - 8, y - r, x + 8, y + r), radius=4,
                                   fill=COLORS[pad] if x >= now - 12 else RULE)
    draw.line((now, 573, now, 711), fill=WHITE, width=2)


def single_kit_chart(score, hits):
    page, draw = sheet("DEMO   /   42 NOTES", "同じ楽譜で、どの打点が変わったか")
    put(draw, 54, 223, "映像の1セットで、各打の目標と実測の差を比較。下に近いほど誤差が小さい。", 24, DIM)
    put(draw, 54, 293, "力積の絶対誤差  (N·s)", 20, WHITE)
    for x, label, color in ((717, "試し打ちなし", GOLD), (938, "試し打ち ＋ 学習補正", MINT)):
        draw.ellipse((x, 296, x + 14, 310), fill=color)
        put(draw, x + 23, 292, label, 20, color)
    errors = {}
    for mode in ("baseline", "learned"):
        errors[mode] = np.asarray([abs(note["target"] - hit["impulse"])
                                   for note, hit in zip(score, hits[mode])])
    high = max(1, int(np.ceil(max(max(values) for values in errors.values()))))
    for value in (0, high / 2, high):
        y = round(575 - 215 * value / high)
        draw.line((106, y, 1219, y), fill=RULE, width=2)
        put(draw, 85, y, f"{value:g}", 19, DIM, "mono", "rm")
    for mode, color in (("baseline", GOLD), ("learned", MINT)):
        for i, value in enumerate(errors[mode]):
            x = round(119 + 1082 * i / (len(score) - 1))
            y = round(575 - 215 * value / high)
            draw.line((x, 575, x, y), fill=color, width=2)
            draw.ellipse((x-4, y-4, x+4, y+4), fill=color)
    put(draw, 108, 598, "1", 18, DIM, "mono")
    put(draw, 1218, 598, "42", 18, DIM, "mono", "rt")
    put(draw, 650, 603, "打順", 18, DIM, anchor="mt")
    note = f"映像の演奏での平均絶対誤差　 {np.mean(errors['baseline']):.4f} → {np.mean(errors['learned']):.4f} N·s"
    put(draw, 54, 651, note, 22)
    return page


def pairs_page(summary, t):
    page, draw = sheet("HELD-OUT TEST", "初めて演奏する打面で検証")
    put(draw, 55, 230, summary["scope"], 25, DIM)
    put(draw, 55, 305, "打撃の強さの平均絶対誤差", 26)
    maximum = max(item["error"] for item in summary["rows"])
    for index, item in enumerate(summary["rows"]):
        y = 370 + 75 * index
        color = MINT if index == len(summary["rows"]) - 1 else DIM
        put(draw, 55, y, item["label"], 23, color)
        draw.rounded_rectangle((392, y, 990, y + 25), radius=4, fill=RULE)
        length = max(4, int(598 * item["error"] / maximum * min(1, t / 0.8)))
        draw.rounded_rectangle((392, y, 392 + length, y + 25), radius=4, fill=color)
        put(draw, 1222, y, item["display"], 27, color, "mono", "rt")
    put(draw, 55, 632, summary["note"], 22, WHITE)
    return page


def make_film(directory, output):
    if (directory / "signature.txt").read_text() != signature(ROOT):
        raise RuntimeError("Recording does not correspond to the supplied model and score")
    spec = json.loads((ROOT / "demo.json").read_text(encoding="utf-8"))
    summary = json.loads((ROOT / "film_stats.json").read_text(encoding="utf-8"))
    results = audit()
    for row, method in zip(summary["rows"], METHODS, strict=True):
        row["error"] = results[method]["impulse_mae_ns"]
        row["display"] = f'{row["error"]:.4f} N s'
    gain = 100 * (1 - results["learned"]["impulse_mae_ns"] / results["interpolation"]["impulse_mae_ns"])
    summary["note"] = summary["note"].format(gain=gain)
    score = spec["score"]
    hits = {name: json.loads((directory / f"{name}.json").read_text()) for name in ("probes", "learned", "baseline")}
    shots = {name: sorted(directory.glob(f"{name}-????.jpg")) for name in hits}
    scale = max(entry["target"] for entry in score)
    cues = []
    frame_count = 0
    original = directory / "silent.mp4"
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    encoder = subprocess.Popen([ffmpeg, "-v", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
                                "-video_size", f"{W}x{H}", "-framerate", str(FPS), "-i", "-",
                                "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", str(original)],
                               stdin=subprocess.PIPE)

    def write(image, frames=1):
        nonlocal frame_count
        pixels = image.tobytes()
        for _ in range(frames):
            encoder.stdin.write(pixels)
        frame_count += frames

    def scene(name, start, length, chapter, title, caption, mode="normal"):
        initial = round(start * FPS)
        count = min(len(shots[name]) - initial, round(length * FPS))
        if count <= 0:
            raise RuntimeError("Missing recorded motion")
        for hit in hits[name]:
            onset = endpoint(hit)
            if onset is not None and initial <= onset * FPS < initial + count:
                cues.append(((frame_count - initial) / FPS + onset, hit["pad"], hit["impulse"]))
        for index in range(initial, initial + count):
            t = index / FPS
            with Image.open(shots[name][index]) as still:
                image = Image.new("RGB", (W, H), INK)
                # Keep both contact points above the score and captions.
                image.paste(still.resize((1088, 612), Image.Resampling.LANCZOS), (96, 0))
            draw = ImageDraw.Draw(image, "RGBA")
            draw.rectangle((0, 0, W, 57), fill=(5, 18, 27, 224))
            put(draw, 30, 17, "BEAT LAB", 22, MINT, "display")
            put(draw, 1247, 17, chapter, 21, WHITE, "mono", "rt")
            if mode == "play":
                performance_band(image, hits[name], score, t, scale)
            elif mode == "open":
                draw.rectangle((0, 551, W, H), fill=(5, 18, 27, 248))
                put(draw, 40, 566, "BEAT LAB", 70, WHITE, "display")
                put(draw, 45, 660, title, 31, MINT)
            else:
                draw.rectangle((0, 570, W, H), fill=(5, 18, 27, 240))
                put(draw, 39, 589, title, 34)
                put(draw, 40, 650, caption, 22, DIM)
                previous = [hit for hit in hits[name] if endpoint(hit) is not None and endpoint(hit) <= t]
                if previous:
                    hit = max(previous, key=endpoint)
                    color = COLORS[hit["pad"]]
                    put(draw, 1238, 598, f"PAD {hit['pad'] + 1}", 20, color, "mono", "rt")
                    put(draw, 1238, 641, f"{hit['impulse']:.3f} N s", 29, color, "mono", "rt")
            for pad in range(4):
                last = max((endpoint(hit) for hit in hits[name] if hit["pad"] == pad
                            and endpoint(hit) is not None and endpoint(hit) <= t), default=-1)
                strength = max(0, 1 - (t - last) / 0.28)
                x = 46 if pad < 2 else 1234
                y = 231 + (pad % 2) * 135
                radius = 17 + round(10 * strength)
                draw.ellipse((x-radius, y-radius, x+radius, y+radius), outline=COLORS[pad],
                             width=2, fill=COLORS[pad] if strength > 0.06 else INK)
                put(draw, x, y, str(pad + 1), 19, INK if strength > 0.06 else COLORS[pad], "mono", "mm")
            write(image)

    scene("learned", 2.0, 6.4, "PHYSICAL AI   /   MUJOCO", "試し打ちで強弱を学ぶ双腕ドラム演奏", "", "open")
    scene("baseline", 0, 9.5, "01   /   BEFORE", "打面の反発が変わると、同じ指令でも強さが変わる。",
          "試し打ちなしで演奏。強さは、接触力を時間で積分した「力積」で評価します。")
    scene("probes", 0, 30, "02   /   PROBE", "演奏前に、4つの打面を各4回試し打ち。",
          "打面ごとの応答を測り、次の一打の指令を決める手がかりにします。")
    page, draw = sheet("03   /   LEARNING", "打面ごとに、強弱とタイミングを調整")
    for i, (name, detail) in enumerate(summary["method"]):
        y = 259 + 108 * i
        put(draw, 56, y, name, 28, MINT)
        put(draw, 385, y + 1, detail, 25)
        draw.line((55, y + 65, 1224, y + 65), fill=RULE)
    put(draw, 55, 626, "演奏は等速。丸の点灯は実際の接触、流れる色の印は目標の打点です。", 22, DIM)
    write(page, 8 * FPS)
    scene("learned", 0, 100, "04   /   LIVE TAKE     1x", "", "", "play")
    write(single_kit_chart(score, hits), 7 * FPS)
    for frame in range(FPS):
        write(pairs_page(summary, frame / FPS))
    write(pairs_page(summary, 1.0), 8 * FPS)
    page, draw = sheet("05   /   FINDINGS", "演奏からわかったこと")
    for i, line in enumerate(summary["findings"]):
        put(draw, 55, 260 + 81 * i, line, 27, WHITE if i == 0 else DIM)
    put(draw, 55, 611, "MuJoCo Menagerie   /   Franka Emika Panda", 20, MINT, "mono")
    put(draw, 55, 660, "楽譜・音源はオリジナル。打音は接触時刻と力積から合成しています。", 19, DIM)
    write(page, 9 * FPS)
    encoder.stdin.close()
    if encoder.wait():
        raise RuntimeError("Video encoding failed")
    audio = directory / "hits.wav"
    soundtrack(audio, frame_count / FPS, cues, scale)
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(original), "-i", str(audio), "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(output)], check=True)
    print(f"{frame_count / FPS:.2f} seconds, {len(cues)} audible onsets, {len(score)} score events")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--recording", type=Path, default=ROOT / "recording")
    parser.add_argument("--output", type=Path, default=ROOT / "beatlab.mp4")
    parser.add_argument("--fonts", type=Path, default=FONTS)
    args = parser.parse_args()
    FONTS = args.fonts
    make_film(args.recording, args.output)
