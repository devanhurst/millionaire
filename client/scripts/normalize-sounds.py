"""Trim dead air from both ends of each sound and match their loudness.

usage: python3 -I scripts/normalize-sounds.py SRC_DIR OUT_DIR REPORT.tsv

Every .mp3 under SRC_DIR is written to the same relative path under OUT_DIR,
and REPORT.tsv says what was cut and how much gain each got. Needs ffmpeg
(with libmp3lame) and numpy. Run it on new files only: every pass re-encodes.

Loudness is matched to -18 LUFS, but no file is pushed past -1 dBTP, so very
dynamic cues (a quiet bed with one loud hit) stay quieter rather than being
limited.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

RATE = 44100
HEAD_DB = -50.0  # The sound starts at the first 5 ms window louder than this…
TAIL_DB = -60.0  # …and ends after the last louder than this, keeping decays.
WINDOW = int(RATE * 0.005)
HEAD_PAD = int(RATE * 0.005)  # Keep a hair before the first sound, for its attack.
TAIL_PAD = int(RATE * 0.05)
FADE_OUT = int(RATE * 0.01)  # Smooths the cut at the very end.
TARGET_LUFS = -18.0
PEAK_CEILING = -1.0  # dBTP


def channels(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "json", path],
        capture_output=True, check=True, text=True,
    ).stdout
    return json.loads(out)["streams"][0]["channels"]


def decode(path, ch):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", str(ch), "-ar", str(RATE), "-f", "f32le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def loudness(samples, ch):
    """Integrated loudness (LUFS) and true peak (dBTP) of raw float samples."""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(RATE), "-ac", str(ch), "-i", "-",
         "-af", "ebur128=peak=true", "-f", "null", "-"],
        input=samples.astype(np.float32).tobytes(), capture_output=True, check=True,
    ).stderr.decode()
    summary = proc[proc.rindex("Summary:"):]
    lufs = float(re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", summary).group(1))
    peak = float(re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", summary).group(1))
    return lufs, peak


def bounds(samples):
    level = np.abs(samples).max(axis=1)
    windows = level[: len(level) // WINDOW * WINDOW].reshape(-1, WINDOW).max(axis=1)
    db = 20 * np.log10(np.maximum(windows, 1e-12))
    loud_head = np.nonzero(db > HEAD_DB)[0]
    loud_tail = np.nonzero(db > TAIL_DB)[0]
    if not len(loud_head):
        return 0, len(samples)
    start = max(0, loud_head[0] * WINDOW - HEAD_PAD)
    end = min(len(samples), (loud_tail[-1] + 1) * WINDOW + TAIL_PAD)
    return start, end


def encode(samples, ch, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(ch), "-i", "-",
         "-c:a", "libmp3lame", "-q:a", "2", path],
        input=samples.astype(np.float32).tobytes(), check=True,
    )


def main(src, out, report):
    rows = []
    for root, _, files in os.walk(src):
        for name in sorted(files):
            if not name.endswith(".mp3"):
                continue
            path = os.path.join(root, name)
            rel = os.path.relpath(path, src)
            ch = channels(path)
            samples = decode(path, ch)
            before_lufs, before_peak = loudness(samples, ch)
            start, end = bounds(samples)
            trimmed = samples[start:end].copy()
            fade = min(FADE_OUT, len(trimmed))
            trimmed[len(trimmed) - fade:] *= np.linspace(1, 0, fade)[:, None]
            lufs, peak = loudness(trimmed, ch)
            gain = TARGET_LUFS - lufs
            capped = peak + gain > PEAK_CEILING
            if capped:
                gain = PEAK_CEILING - peak
            encode(trimmed * 10 ** (gain / 20), ch, os.path.join(out, rel))
            rows.append([rel, start / RATE, (len(samples) - end) / RATE, len(samples) / RATE, end / RATE - start / RATE,
                         before_lufs, before_peak, gain, capped])
            print(f"{rel}: -{start / RATE:.3f}s head, -{(len(samples) - end) / RATE:.3f}s tail, "
                  f"{before_lufs:.1f} LUFS, {gain:+.1f} dB{' (peak-capped)' if capped else ''}", flush=True)
    with open(report, "w") as f:
        f.write("file\thead_s\ttail_s\tbefore_s\tafter_s\tbefore_lufs\tbefore_peak\tgain_db\tpeak_capped\n")
        for row in rows:
            f.write("\t".join(f"{v:.3f}" if isinstance(v, float) else str(v) for v in row) + "\n")


if __name__ == "__main__":
    main(*sys.argv[1:4])
