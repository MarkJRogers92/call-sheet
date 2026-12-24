#!/usr/bin/env python3
"""Builds assets/team-helmets-ink-atlas.webp: one inked helmet per team.

Input: the inked master in tools/art/helmet-master.webp (blue shell, magenta mask and straps, flat green
background) and team-colors.json. Shell takes `primary`, mask and straps take `secondary`; the ink lines and
halftone dots stay ink. Layout matches team-logos-ink-atlas.webp: row-major by team id, 12 columns x 10 rows.
The team logo is overlaid in the DOM, not baked in.
Usage: python3 tools/build-helmet-atlas.py [master.png] [out.webp]
"""
import json, os, sys
import numpy as np
from PIL import Image

CELL, COLS, ROWS = 160, 12, 10
INK = np.array([13, 22, 40], float) / 255
PAPER = np.array([252, 244, 226], float) / 255
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def rgb(value):
    value = value.lstrip('#')
    return np.array([int(value[i:i + 2], 16) for i in (0, 2, 4)], float) / 255


def lum(c):
    return float(c @ np.array([.2126, .7152, .0722]))


def readable(c, floor):
    """Very dark team colours would vanish into the ink lines, so lift them to a floor and keep their hue."""
    short = floor - lum(c)
    return c if short <= 0 else np.clip(c + (1 - c) * short / (1 - lum(c)), 0, 1)


def layers(master):
    a = np.asarray(master.convert('RGB'), float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    alpha = 1 - np.clip((g - np.maximum(r, b) - .06) / .5, 0, 1)
    trim = np.clip((r - g - .10) / .22, 0, 1) * np.clip((r - b * .55) / .25, 0, 1)
    # How much colour (rather than ink) a pixel holds, and how much paper shows through as a highlight.
    shell_ink = np.clip((b - .20) / .72, 0, 1)
    shell_light = np.clip((r - .16) / .62, 0, 1) * (1 - trim)
    trim_ink = np.clip((r - .12) / .80, 0, 1)
    trim_light = np.clip((g - .34) / .5, 0, 1) * trim
    return alpha, trim, shell_ink, shell_light, trim_ink, trim_light


def paint(parts, primary, secondary):
    alpha, trim, si, sl, ti, tl = parts

    def tone(colour, ink, light):
        lit = colour + (PAPER - colour) * light[..., None] * .8
        return INK + (lit - INK) * ink[..., None]

    out = tone(primary, si, sl) * (1 - trim[..., None]) + tone(secondary, ti, tl) * trim[..., None]
    return np.dstack([out, alpha])


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'tools', 'art', 'helmet-master.webp')
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'assets', 'team-helmets-ink-atlas.webp')
    parts = layers(Image.open(src))
    box = Image.fromarray(np.uint8((parts[0] > .5) * 255)).getbbox()
    w, h = box[2] - box[0], box[3] - box[1]
    side = int(max(w, h) * 1.02)
    teams = sorted(json.load(open(os.path.join(root, 'team-colors.json'))), key=lambda t: t['id'])
    assert [t['id'] for t in teams] == list(range(1, 121)), 'team-colors.json must hold ids 1-120'
    atlas = Image.new('RGBA', (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
    for t in teams:
        art = Image.fromarray(np.uint8(np.clip(paint(parts, readable(rgb(t['primary']), .10), readable(rgb(t['secondary']), .30)), 0, 1) * 255)).crop(box)
        tile = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        tile.paste(art, ((side - w) // 2, (side - h) // 2))
        i = t['id'] - 1
        atlas.paste(tile.resize((CELL, CELL), Image.LANCZOS), ((i % COLS) * CELL, (i // COLS) * CELL))
    atlas.save(out, 'WEBP', quality=80, method=6)
    print(f'wrote {out} {atlas.size} ({os.path.getsize(out) // 1024} KB)')


if __name__ == '__main__':
    main()
