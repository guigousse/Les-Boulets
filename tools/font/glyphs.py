"""Extrait les contours de Lilita One (OFL) pour les textes 3D.
Usage : pip install fonttools brotli && python3 tools/font/glyphs.py"""
import json
import pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2'
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?'’-+×/()&%ÀÂÇÈÉÊËÎÏÔÙÛÜŒàâçèéêëîïôùûüœ"
font = TTFont(SRC)
cmap, gs, em = font.getBestCmap(), font.getGlyphSet(), font['head'].unitsPerEm
K = 100 / em
STEPS = 5
out = {}
for ch in CHARS:
    name = cmap.get(ord(ch))
    if not name:
        print('absent :', ch)
        continue
    pen = DecomposingRecordingPen(gs)
    gs[name].draw(pen)
    paths, cur = [], []
    for op, a in pen.value:
        if op == 'moveTo':
            cur = [a[0]]
        elif op == 'lineTo':
            cur.append(a[0])
        elif op == 'qCurveTo':
            pts = list(a)
            if pts[-1] is None:
                # Contour sans point sur la courbe : il part du milieu de deux contrôles.
                pts[-1] = ((pts[0][0] + pts[-2][0]) / 2, (pts[0][1] + pts[-2][1]) / 2)
                cur = [pts[-1]]
            for i in range(len(pts) - 1):
                c = pts[i]
                e = pts[-1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                p = cur[-1]
                for s in range(1, STEPS + 1):
                    t = s / STEPS
                    cur.append(tuple((1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t * t * e[k] for k in (0, 1)))
        elif op == 'curveTo':
            p, (c, d, e) = cur[-1], a
            for s in range(1, STEPS + 1):
                t = s / STEPS
                cur.append(tuple((1 - t) ** 3 * p[k] + 3 * t * (1 - t) ** 2 * c[k] + 3 * t * t * (1 - t) * d[k] + t ** 3 * e[k] for k in (0, 1)))
        elif op in ('closePath', 'endPath') and len(cur) > 2:
            # Ordonnée vers le bas, comme le plateau.
            paths.append([round(v, 1) for x, y in cur for v in (x * K, -y * K)])
    out[ch] = {'w': round(gs[name].width * K, 1), 'p': paths}
dst = ROOT / 'src/render3d/glyphs.json'
dst.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print(len(out), 'glyphes,', dst.stat().st_size // 1024, 'Ko')
