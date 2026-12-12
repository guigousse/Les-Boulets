#!/usr/bin/env python3
"""Planches d'images du jeu, générées par Gemini (« Nano Banana »).

Une génération = une planche : une grille de cases sur fond magenta uni, une
image par case (plusieurs images pour le prix d'une). Le script :
  1. demande la planche à Gemini (avec, en référence de style, la planche
     indiquée par `ref`), et la garde dans tools/art/raw/<ère>-<planche>.png ;
  2. rend le fond magenta transparent (et retire le liseré rose des bords) ;
  3. découpe chaque case, recadre son dessin, et range les images d'un même
     personnage dans un même cadre (pieds au même endroit) pour que ses
     animations s'enchaînent sans sauter ;
  4. écrit src/assets/art/<ère>/<id>.png et le manifeste <ère>/manifest.json
     (taille à l'écran en unités du jeu, point d'ancrage).

Usage :
  GEMINI_API_KEY=… python3 tools/art/gen.py medieval [--sheet enemies] [--cut-only]

Sans GEMINI_API_KEY, la clé est ajoutée par le proxy du réseau s'il en a une.
Dépendances : Pillow, numpy.
"""

from __future__ import annotations

import argparse
import base64
import io
import json
import os
import sys
import urllib.error
import urllib.request
from math import gcd
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
ART = ROOT / "tools" / "art"
RAW = ART / "raw"
OUT = ROOT / "src" / "assets" / "art"

MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image-preview")
SIZE = os.environ.get("GEMINI_IMAGE_SIZE", "2K")
KEY = np.array([255, 0, 255], dtype=np.int32)
ASPECTS = {"1:1", "1:4", "1:8", "2:3", "3:2", "3:4", "4:1", "4:3", "4:5", "5:4", "8:1", "9:16", "16:9", "21:9"}
# Côté (px) d'une image de jeu : assez pour l'écran Retina à la taille du jeu (×3).
SPRITE_PX = 3


def aspect(cols: int, rows: int) -> str:
    d = gcd(cols, rows)
    a = f"{cols // d}:{rows // d}"
    if a not in ASPECTS:
        sys.exit(f"grille {cols}×{rows} : format {a} refusé par Gemini")
    return a


def prompt(spec: dict, sheet: dict, has_ref: bool) -> str:
    cols, rows = sheet["cols"], sheet["rows"]
    lines = []
    for i, c in enumerate(sheet["cells"]):
        kind = (
            "background decoration: thin outline or none, softer colors"
            if c.get("decor")
            else "playable object: thick bold outline"
        )
        lines.append(f"{i + 1}. {c['desc']} ({kind})")
    empty = cols * rows - len(sheet["cells"])
    style = (
        "The attached image is the reference: copy its art style exactly (outline weight, colors, shading, proportions), not its objects. "
        if has_ref
        else ""
    )
    return "\n".join(
        [
            f"{style}Game art for a colorful cartoon pinball game set in {spec['theme']}.",
            "Style: bright, colorful cartoon. Playable objects (everything the ball can hit) have a thick, even, rounded very dark brown outline (#2A1B14), "
            "vivid flat colors, one darker shade and one soft highlight per main shape, light coming from the top left, chunky simple shapes "
            "that stay readable when small on a phone. Background decorations have a thin outline or none and softer colors.",
            f"Draw one single image: a grid of {cols} columns by {rows} rows of equal square cells, on a flat uniform pure magenta background (#FF00FF) "
            "that fills the whole picture, including the space between the drawings. The cells are invisible: no lines, no frames, only magenta.",
            "Each cell holds exactly one drawing, centered, about 75% of the cell size, with magenta space all around it, never touching the cell's edge. "
            "No ground, no shadow on the background, no tile or card behind the drawing. Use any colors except magenta and pink.",
            "When several cells show the same character (animation frames), it is exactly the same character: same size, same colors, same design, "
            "same position of the feet in the cell, only the pose changes.",
            "No text, letters, numbers or logos anywhere.",
            "Row by row, left to right, the cells contain:",
            *lines,
            *( [f"The remaining {empty} cell(s) at the end stay plain magenta."] if empty > 0 else [] ),
        ]
    )


def generate(spec: dict, sheet: dict, ref: Path | None) -> Image.Image:
    parts: list[dict] = [{"text": prompt(spec, sheet, ref is not None)}]
    if ref is not None:
        parts.insert(0, {"inlineData": {"mimeType": "image/png", "data": base64.b64encode(ref.read_bytes()).decode()}})
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect(sheet["cols"], sheet["rows"]), "imageSize": SIZE}},
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ.get("GEMINI_API_KEY", "proxy")},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as res:
            data = json.load(res)
    except urllib.error.HTTPError as e:
        sys.exit(f"Gemini {e.code} : {e.read()[:600].decode(errors='replace')}")
    for p in data.get("candidates", [{}])[0].get("content", {}).get("parts", []):
        if "inlineData" in p:
            return Image.open(io.BytesIO(base64.b64decode(p["inlineData"]["data"]))).convert("RGBA")
    sys.exit(f"Gemini n'a pas renvoyé d'image : {json.dumps(data)[:600]}")


def clear_background(img: Image.Image) -> Image.Image:
    """Fond magenta → transparent ; les bords mêlés de magenta perdent leur rose."""
    a = np.asarray(img).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d2 = (r - KEY[0]) ** 2 + (g - KEY[1]) ** 2 + (b - KEY[2]) ** 2
    low = np.minimum(r, b)
    hue = (low > 40) & (g < low * 0.35) & (np.abs(r - b) < np.maximum(r, b) * 0.25)
    bg = (d2 < 110 * 110) | hue
    out = a.copy()
    out[bg] = 0
    # Liseré : les pixels voisins du fond perdent leur excès de rouge et de bleu.
    edge = np.zeros_like(bg)
    edge[1:, :] |= bg[:-1, :]
    edge[:-1, :] |= bg[1:, :]
    edge[:, 1:] |= bg[:, :-1]
    edge[:, :-1] |= bg[:, 1:]
    edge &= ~bg
    spill = np.clip(np.minimum(out[..., 0], out[..., 2]) - out[..., 1], 0, None) * edge
    out[..., 0] -= spill
    out[..., 2] -= spill
    # Bord adouci : un pixel de bord à demi magenta devient à demi transparent.
    soft = edge & (d2 < 200 * 200)
    out[..., 3] = np.where(soft, np.clip(np.sqrt(d2) / 200 * 255, 60, 255), out[..., 3])
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def cell_box(alpha: np.ndarray) -> tuple[int, int, int, int] | None:
    """Boîte du dessin dans une case (lignes et colonnes assez pleines : sans les poussières)."""
    solid = alpha > 32
    rows = np.where(solid.sum(axis=1) > 2)[0]
    cols = np.where(solid.sum(axis=0) > 2)[0]
    if len(rows) == 0 or len(cols) == 0 or solid.sum() < alpha.size * 0.004:
        return None
    return int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1


def group_of(cid: str) -> str:
    """`guard.walk.0` et `guard.hurt` vont ensemble : même personnage, même cadre."""
    return cid.split(".")[0]


def cut(spec: dict, sheet: dict, img: Image.Image, manifest: dict) -> None:
    cols, rows = sheet["cols"], sheet["rows"]
    W, H = img.size
    clean = clear_background(img)
    alpha = np.asarray(clean)[..., 3]
    crops: dict[str, tuple[Image.Image, dict]] = {}
    for i, c in enumerate(sheet["cells"]):
        x0, x1 = i % cols * W // cols, (i % cols + 1) * W // cols
        y0, y1 = i // cols * H // rows, (i // cols + 1) * H // rows
        box = cell_box(alpha[y0:y1, x0:x1])
        if box is None:
            print(f"  ! case vide : {c['id']}")
            continue
        bx0, by0, bx1, by1 = box
        crops[c["id"]] = (clean.crop((x0 + bx0, y0 + by0, x0 + bx1, y0 + by1)), c)

    # Un cadre commun par personnage : la plus grande largeur et hauteur de ses images.
    frames: dict[str, list[str]] = {}
    for cid in crops:
        frames.setdefault(group_of(cid), []).append(cid)
    dest = OUT / spec["era"]
    dest.mkdir(parents=True, exist_ok=True)
    for group, ids in frames.items():
        fw = max(crops[i][0].width for i in ids)
        fh = max(crops[i][0].height for i in ids)
        # Échelle commune : la `size` (unités du jeu) vaut la hauteur du cadre (ou son plus grand côté).
        size = crops[ids[0]][1]["size"]
        side = max(fw, fh)
        target = size * SPRITE_PX
        scale = min(1.0, target / side)
        for cid in ids:
            im, c = crops[cid]
            frame = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
            feet = c.get("anchor") == "feet"
            # Pieds au bas du cadre, centrés ; un objet rond au centre.
            frame.alpha_composite(im, ((fw - im.width) // 2, fh - im.height if feet else (fh - im.height) // 2))
            out = frame.resize((max(1, round(fw * scale)), max(1, round(fh * scale))), Image.LANCZOS)
            out.save(dest / f"{cid}.png", optimize=True)
            manifest[cid] = {
                "w": round(size * fw / side, 1),
                "h": round(size * fh / side, 1),
                "anchor": "feet" if feet else "center",
            }
        print(f"  {group} : {len(ids)} image(s) {fw}×{fh} → ×{scale:.2f}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("era")
    ap.add_argument("--sheet", action="append", help="planche(s) à traiter (défaut : toutes)")
    ap.add_argument("--cut-only", action="store_true", help="re-découpe les planches déjà générées")
    args = ap.parse_args()
    spec = json.loads((ART / f"{args.era}.json").read_text())
    RAW.mkdir(parents=True, exist_ok=True)
    mpath = OUT / args.era / "manifest.json"
    manifest = json.loads(mpath.read_text()) if mpath.exists() else {}
    for sheet in spec["sheets"]:
        if args.sheet and sheet["id"] not in args.sheet:
            continue
        raw = RAW / f"{args.era}-{sheet['id']}.png"
        if not args.cut_only:
            ref = RAW / f"{args.era}-{sheet['ref']}.png" if sheet.get("ref") else None
            if ref is not None and not ref.exists():
                sys.exit(f"planche de référence absente : {ref.name} (générer « {sheet['ref']} » d'abord)")
            print(f"{sheet['id']} : génération ({len(sheet['cells'])} images)…")
            generate(spec, sheet, ref).save(raw)
        if not raw.exists():
            print(f"{sheet['id']} : pas encore générée")
            continue
        print(f"{sheet['id']} : découpe")
        cut(spec, sheet, Image.open(raw).convert("RGBA"), manifest)
    mpath.parent.mkdir(parents=True, exist_ok=True)
    mpath.write_text(json.dumps(dict(sorted(manifest.items())), indent=1) + "\n")


if __name__ == "__main__":
    main()
