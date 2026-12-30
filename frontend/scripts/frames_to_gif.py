"""Assemble timed frames from demo-gif.mjs into an animated GIF.  Usage: python frames_to_gif.py <framesDir> <out.gif> [width]"""
import sys
from pathlib import Path

from PIL import Image

src, out = Path(sys.argv[1]), Path(sys.argv[2])
width = int(sys.argv[3]) if len(sys.argv) > 3 else 960
files = sorted(src.glob("*.jpg"))
stamps = [int(f.stem.split("_")[1]) for f in files]
durations = [max(b - a, 40) for a, b in zip(stamps, stamps[1:])] + [2500]  # hold the last frame
frames = []
for f in files:
    im = Image.open(f).convert("RGB")
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    frames.append(im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE))
frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True, disposal=1)
print(f"{out} — {len(frames)} frames, {sum(durations) / 1000:.1f} s, {out.stat().st_size / 1e6:.1f} MB")
