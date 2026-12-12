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


def prompt(spec: dict, sheet: dict, refs: list[tuple[str, Path]]) -> str:
    cols, rows = sheet["cols"], sheet["rows"]
    lines = []
    for i, c in enumerate(sheet["cells"]):
        if c.get("skip"):
            lines.append(f"{i + 1}. nothing: plain magenta")
            continue
        kind = (
            "background decoration: thin outline or none, softer colors"
            if c.get("decor")
            else "playable object: thick bold outline"
        )
        lines.append(f"{i + 1}. {c['desc']} ({kind})")
    empty = cols * rows - len(sheet["cells"])
    notes = []
    for n, (role, _) in enumerate(refs, 1):
        if role == "style":
            notes.append(f"Attached image {n} is the art style reference: copy its art style exactly (outline weight, colors, shading, proportions), not its objects.")
        else:
            notes.append(
                f"Attached image {n} is the character design reference: keep each character's design exactly (body shape, fur color, hair tuft, "
                "eyes, outfit, colors), redrawn in the art style; its poses and expressions are only examples."
            )
    style = " ".join(notes) + " " if notes else ""
    return "\n".join(
        [
            f"{style}Game art for a colorful cartoon pinball game set in {spec['theme']}.",
            *([f"The character: {sheet.get('character') or spec['character']}"] if sheet.get("character") or spec.get("character") else []),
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


def generate(spec: dict, sheet: dict, refs: list[tuple[str, Path]]) -> Image.Image:
    parts: list[dict] = [{"inlineData": {"mimeType": "image/png", "data": base64.b64encode(p.read_bytes()).decode()}} for _, p in refs]
    parts.append({"text": prompt(spec, sheet, refs)})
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
    """Fond magenta → transparent, y compris les lueurs et bords mêlés de magenta.

    Un pixel autour du dessin est vu comme un mélange « couleur du dessin + magenta » :
    son excès de magenta (min(R, B) − V) donne sa transparence, et on lui retire le
    magenta. Une lueur blanche sur le fond devient une lueur blanche à demi
    transparente, au lieu d'un halo rose. Seuls les pixels reliés au fond sont
    traités : un violet à l'intérieur d'un contour reste intact.
    """
    a = np.asarray(img).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    excess = np.clip(np.minimum(r, b) - g, 0, 255)
    # Teinte magenta : rouge ≈ bleu pour le fond franc ; pour le fond mêlé, le rouge peut
    # dominer (lueur orange ou blanche sur magenta) mais pas le bleu (un violet est voulu).
    top = np.maximum(np.maximum(r, b), 1)
    hue = np.abs(r - b) < top * 0.16
    warm = (b - r) < top * 0.16
    # Le magenta rendu n'est jamais pur (de 243,2,240 à 255,66,255) : on mesure le fond
    # de la planche (sa couleur médiane, et l'excès au-delà duquel c'est du fond franc).
    bg = (excess > 150) & hue
    key = np.median(a[..., :3][bg], axis=0) if bg.any() else KEY.astype(np.float32)
    full = float(np.percentile(excess[bg], 3)) if bg.any() else 200.0
    mixed = (excess > 24) & warm
    # Zone mêlée de magenta reliée au fond franc : on part du fond et on s'étend
    # de proche en proche dans les pixels mêlés (une lueur fait quelques dizaines de pixels).
    zone = bg.copy()
    for _ in range(400):
        grown = zone.copy()
        grown[1:, :] |= zone[:-1, :]
        grown[:-1, :] |= zone[1:, :]
        grown[:, 1:] |= zone[:, :-1]
        grown[:, :-1] |= zone[:, 1:]
        grown &= mixed
        if np.array_equal(grown, zone):
            break
        zone = grown
    # Un pixel de plus : le liseré sombre anti-aliasé qui touche la zone.
    edge = zone.copy()
    edge[1:, :] |= zone[:-1, :]
    edge[:-1, :] |= zone[1:, :]
    edge[:, 1:] |= zone[:, :-1]
    edge[:, :-1] |= zone[:, 1:]
    zone = edge & (excess > 0)

    alpha = np.where(zone, np.clip(1 - excess / full, 0, 1), 1.0)
    alpha[(alpha < 0.08) | bg] = 0  # fond franc, même plus sombre (lignes entre les cases)
    out = a.copy()
    safe = np.maximum(alpha, 1e-3)
    for ch, k in enumerate(key):
        unmixed = (a[..., ch] - (1 - safe) * k) / safe
        out[..., ch] = np.where(zone, np.clip(unmixed, 0, 255), a[..., ch])
    out[..., 3] = alpha * a[..., 3]
    out[out[..., 3] == 0] = 0
    return Image.fromarray(out.round().astype(np.uint8), "RGBA")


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
        if c.get("skip"):  # case à ignorer (dessin en trop du modèle)
            continue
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


def references(era: str, sheet: dict) -> list[tuple[str, Path]]:
    """Images jointes à la demande : `ref` (planche de style de la même ère), et
    `refs` : [{"style": "medieval-props"}] (planche d'une autre ère, dans raw/)
    ou [{"design": "tools/art/refs/x.png"}] (apparence des personnages à garder)."""
    out: list[tuple[str, Path]] = []
    if sheet.get("ref"):
        out.append(("style", RAW / f"{era}-{sheet['ref']}.png"))
    for r in sheet.get("refs", []):
        if "style" in r:
            out.append(("style", RAW / f"{r['style']}.png"))
        else:
            out.append(("design", ROOT / r["design"]))
    for _, p in out:
        if not p.exists():
            sys.exit(f"image de référence absente : {p.relative_to(ROOT)} (la générer d'abord)")
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("era")
    ap.add_argument("--sheet", action="append", help="planche(s) à traiter (défaut : toutes)")
    ap.add_argument("--cut-only", action="store_true", help="re-découpe les planches déjà générées")
    args = ap.parse_args()
    spec = json.loads((ART / f"{args.era}.json").read_text())
    # Planche d'un personnage sur modèle : `group` + les `frames` communes de l'ère.
    for sheet in spec["sheets"]:
        if "group" in sheet and "cells" not in sheet:
            sheet["cells"] = [{**f, "id": f"{sheet['group']}.{f['id']}"} for f in spec["frames"]]
    RAW.mkdir(parents=True, exist_ok=True)
    mpath = OUT / args.era / "manifest.json"
    manifest = json.loads(mpath.read_text()) if mpath.exists() else {}
    for sheet in spec["sheets"]:
        if args.sheet and sheet["id"] not in args.sheet:
            continue
        raw = RAW / f"{args.era}-{sheet['id']}.png"
        if not args.cut_only:
            refs = references(args.era, sheet)
            print(f"{sheet['id']} : génération ({len(sheet['cells'])} images)…")
            generate(spec, sheet, refs).save(raw)
        if not raw.exists():
            print(f"{sheet['id']} : pas encore générée")
            continue
        print(f"{sheet['id']} : découpe")
        cut(spec, sheet, Image.open(raw).convert("RGBA"), manifest)
    mpath.parent.mkdir(parents=True, exist_ok=True)
    mpath.write_text(json.dumps(dict(sorted(manifest.items())), indent=1) + "\n")


if __name__ == "__main__":
    main()
