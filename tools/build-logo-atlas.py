#!/usr/bin/env python3
"""Builds assets/team-logos-ink-atlas.webp: one inked emblem per team.

Input: ten master sheets in tools/art/logos (0.webp to 9.webp), each 4 columns x 3 rows on flat magenta,
in team id order. Every emblem carries its own cream sticker edge, so it reads on dark pages and on helmets.
Output layout: row-major by team id, 12 columns x 10 rows, the layout teamLogoHTML() reads.
Usage: python3 tools/build-logo-atlas.py [masters folder] [out.webp]
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

CELL, COLS, ROWS = 128, 12, 10
KEY = np.array([1, 0, 1], np.float32)
CREAM = (246, 234, 208)
PINK_GAPS = {40, 100, 103}  # team ids whose small inner gaps were drawn pink instead of cream


def cut(im):
    """Magenta to transparent, with the edge pixels cleaned of its colour."""
    a = np.asarray(im.convert('RGB'), np.float32) / 255
    m = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, 1)
    near = np.asarray(Image.fromarray(np.uint8(m > .86) * 255).filter(ImageFilter.MaxFilter(7))) > 0
    alpha = np.where(near, np.clip((.92 - m) / .84, 0, 1), 1)[..., None]
    c = np.clip((a - (1 - alpha) * KEY) / np.maximum(alpha, .08), 0, 1)
    return Image.fromarray(np.uint8(np.dstack([c, alpha[..., 0]]) * 255))


def shapes(solid):
    """Label connected shapes and give each one to the grid cell its centre is in."""
    h, w = solid.shape
    label = np.zeros((h, w), np.int32)
    cells = {}
    n = 0
    for y0, x0 in zip(*np.nonzero(solid)):
        if label[y0, x0]:
            continue
        n += 1
        label[y0, x0] = n
        stack, pts = [(y0, x0)], []
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= yy < h and 0 <= xx < w and solid[yy, xx] and not label[yy, xx]:
                    label[yy, xx] = n
                    stack.append((yy, xx))
        if len(pts) < 12:
            continue
        cy, cx = np.mean(pts, 0)
        cells.setdefault(int(cy * 3 // h) * 4 + int(cx * 4 // w), []).append(n)
    return label, cells


def pieces(alpha):
    """Find the 12 emblems on a small copy of the sheet."""
    solid = np.array(alpha.resize((384, 256), Image.BILINEAR)) > 90
    label, cells = shapes(solid)
    missing = [k for k in range(12) if k not in cells]
    for k in missing:  # its sticker edge touches the emblem above or below: part them at the narrowest row
        row, col = divmod(k, 4)
        for line in (row, row + 1):
            if 0 < line < 3:
                top = round(line * 256 / 3) - 10
                y = top + int(solid[top:top + 20, col * 96:col * 96 + 96].sum(1).argmin())
                solid[y, col * 96:col * 96 + 96] = False
    return shapes(solid) if missing else (label, cells)


def emblem(art, label, own, pink_gaps=False):
    ys, xs = np.nonzero(np.isin(label, own))
    k = art.width / label.shape[1]
    box = [int(v) for v in ((xs.min() - 3) * k, (ys.min() - 3) * k, (xs.max() + 4) * k, (ys.max() + 4) * k)]
    mask = Image.fromarray(np.uint8(np.isin(label, own)) * 255).filter(ImageFilter.MaxFilter(3))
    mask = np.asarray(mask.resize(art.size, Image.BILINEAR).crop(box))
    out = np.array(art.crop(box))
    out[..., 3] = np.where(mask > 40, out[..., 3], 0)
    if pink_gaps:
        r, g, b = (out[..., n].astype(int) for n in range(3))
        out[(np.minimum(r, b) - g > 45) & (r > 190)] = (*CREAM, 255)
    out = Image.fromarray(out)
    out = out.crop(out.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
    s = (CELL - 4) / max(out.size)
    out = out.resize((max(1, round(out.width * s)), max(1, round(out.height * s))), Image.LANCZOS)
    tile = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    tile.paste(out, ((CELL - out.width) // 2, (CELL - out.height) // 2))
    return tile


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, 'tools', 'art', 'logos')
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(root, 'assets', 'team-logos-ink-atlas.webp')
    atlas = Image.new('RGBA', (CELL * COLS, CELL * ROWS), (0, 0, 0, 0))
    for sheet in range(10):
        art = cut(Image.open(os.path.join(src, f'{sheet}.webp')))
        label, cells = pieces(art.getchannel('A'))
        for k in range(12):
            assert cells.get(k), f'sheet {sheet}, emblem {k + 1} not found'
            i = sheet * 12 + k
            atlas.paste(emblem(art, label, cells[k], i + 1 in PINK_GAPS), ((i % COLS) * CELL, (i // COLS) * CELL))
    atlas.save(out, 'WEBP', quality=82, method=6)
    print(f'wrote {out} {atlas.size} ({os.path.getsize(out) // 1024} KB)')


if __name__ == '__main__':
    main()
