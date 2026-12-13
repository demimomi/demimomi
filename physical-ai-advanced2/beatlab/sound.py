"""An original four-voice percussion synthesizer driven by measured contacts."""

import wave

import numpy as np


RATE = 48000
FREQUENCIES = (73.416, 110.0, 146.832, 220.0)


def voice(pad):
    """Render a struck membrane with a short attack and inharmonic partials."""
    time = np.arange(int(RATE * 1.3)) / RATE
    pitch = FREQUENCIES[pad]
    phase = 2 * np.pi * pitch * (time + 0.006 * (1 - np.exp(-time / 0.022)))
    tail = (0.25, 0.20, 0.17, 0.14)[pad]
    drum = np.sin(phase) * np.exp(-time / tail)
    drum += 0.39 * np.sin(1.59 * phase) * np.exp(-time / 0.09)
    drum += 0.18 * np.sin(2.14 * phase) * np.exp(-time / 0.07)
    noise = np.random.default_rng(800 + pad).normal(size=time.size)
    click = (noise - np.roll(noise, 1)) * np.exp(-time / 0.009)
    drum += (0.10 + pad * 0.034) * click
    drum += 0.23 * np.sin(phase * 4.02) * np.exp(-time / 0.028)
    return drum * (1 - np.exp(-time / 0.0007))


def soundtrack(path, seconds, contacts, reference):
    signal = np.zeros((round(seconds * RATE), 2))
    sounds = [voice(pad) for pad in range(4)]
    for when, pad, impulse in contacts:
        start = round(when * RATE)
        if start < 0 or start >= len(signal):
            continue
        amplitude = max(0.0, impulse / reference) ** 0.79
        angle = (0.28 + pad * 0.145) * np.pi / 2
        pan = np.array([np.cos(angle), np.sin(angle)])
        chunk = sounds[pad][:len(signal) - start]
        signal[start:start + len(chunk)] += amplitude * chunk[:, None] * pan
    # Early reflections keep transients distinct while suggesting a small stage.
    for delay, level in [(0.029, 0.10), (0.042, 0.075), (0.081, 0.045)]:
        offset = round(delay * RATE)
        signal[offset:] += level * signal[:-offset, ::-1].copy()
    peak = np.max(np.abs(signal))
    if not np.isfinite(peak) or peak <= 0:
        raise ValueError("No audible measured strikes")
    pcm = (np.tanh(1.58 * signal / peak) * 31000).astype("<i2")
    with wave.open(str(path), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(pcm.tobytes())
