#!/usr/bin/env python3
"""Salles 3D du menu : une boîte par salle, dont Gemini peint chaque face à plat.

Toutes les salles ont la même boîte (BOX, écrite dans src/assets/menu3d/box.json
pour le jeu) : même largeur, hauteur et profondeur, porte latérale au même
endroit. Deux salles voisines partagent donc un mur commun percé d'une porte
alignée des deux côtés : on voit, et on passe, d'une salle à l'autre.

Pour chaque face, le script dessine un gabarit à plat (zones réservées en
couleur unie : ouverture du portail en vert, porte en magenta) et demande à
Gemini de le peindre vu de face, sans perspective, dans le style de la salle
peinte existante (tools/art/raw/menu-<lieu>.png). Les murs latéraux gauche et
droit partagent la même texture (le mur droit la voit en miroir).

Faces : back (mur du fond, portail au centre), wall (murs latéraux), floor
(sol, du fond jusqu'au devant de la scène), ceil (plafond).

Usage :
  python3 tools/art/menu3d.py aztec               # les quatre faces
  python3 tools/art/menu3d.py aztec --faces back  # une face
  python3 tools/art/menu3d.py aztec --cut-only    # re-découpe les faces déjà peintes

La clé (GEMINI_API_KEY) est ajoutée par le proxy du réseau s'il en a une.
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
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "tools" / "art" / "raw"
OUT = ROOT / "src" / "assets" / "menu3d"
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-3-pro-image")

# Boîte commune (unités du monde ; la largeur de la salle remplit l'écran).
BOX = {
    "w": 400,  # largeur intérieure
    "h": 711,  # hauteur sous plafond (mur du fond en 9:16)
    "d": 533,  # profondeur (murs latéraux en 3:4)
    "t": 24,  # épaisseur du mur commun
    "front": 300,  # avancée du sol devant l'ouverture de la salle
    "frontCeil": 80,  # avancée du plafond
    # Porte des murs latéraux : de z0 à z1 depuis l'ouverture, hauteur h.
    "door": {"z0": 215, "z1": 365, "h": 330},
    # Ouverture du portail sur le mur du fond (centrée) : largeur, bas et haut.
    "portal": {"w": 150, "y0": 40, "y1": 380},
    # Hauteur de l'œil.
    "eye": 300,
}

GREEN = (0, 255, 0)
MAGENTA = (255, 0, 255)
GREY = (128, 128, 128)

THEMES = {
    "aztec": {
        "name": "an Aztec jungle temple",
        "portal": "arch",
        "light": "a torch",
        "back": "carved Aztec stone blocks with turquoise inlays, a golden sun disc high above the portal, an ornate stepped stone arch with jade mosaic framing the portal opening, three stone steps at its foot, torches, small idols and fire bowls on each side, hanging vines and moss",
        "wall": "carved Aztec stone blocks with greek-key friezes, turquoise inlays, vines and moss, a torch; a massive carved stone door frame with jade inlays around the doorway opening",
        "floor": "large worn sandstone flagstones with moss in the joints, a few fallen leaves",
        "ceil": "plain flat sandstone slabs in a simple regular grid, with a few thin carved stone beams running across",
        # Mur du fond de la salle peinte (fractions de l'image) : référence de matière.
        "ref": (0.13, 0.15, 0.87, 0.72),
    },
    "repaire": {
        "name": "the hero's cozy wooden hideout, an attic room",
        "portal": None,
        "light": "a small brass wall lantern with a warm glow",
        "back": "warm wooden plank wall with carved beams, a round window high up in the middle showing a starry night sky, a stone fireplace with a crackling fire in the middle at the bottom, a mantelpiece with little golden trophies, shelves with potted plants",
        "wall": "warm wooden plank wall with carved beams, a shelf with books and a potted plant, a small brass wall lantern; a carved wooden door frame around the doorway opening",
        "floor": "warm polished wooden floorboards running from back to front, with a round red rug in the middle",
        "ceil": "plain wooden ceiling planks with a few simple wooden beams running across",
        "ref": (0.2, 0.14, 0.8, 0.56),
    },
    "egypt": {
        "name": "an Egyptian pharaoh temple",
        "portal": "rect",
        "light": "a golden standing torch bowl with a flame",
        "back": "golden sandstone blocks covered with painted hieroglyphs and Egyptian gods, a winged sun disc above the portal, a tall rectangular temple gate with a carved lintel framing the portal opening, lotus columns on each side, two black cat statues on pedestals at the foot of the gate, torches",
        "wall": "golden sandstone blocks with painted hieroglyph friezes and a painted pharaoh procession, a torch; a carved sandstone door frame with blue and gold lotus columns around the doorway opening",
        "floor": "large golden sandstone floor slabs, with a little blown sand in the joints",
        "ceil": "a plain deep blue painted ceiling with small scattered golden stars, between a few simple sandstone beams",
        "ref": (0.22, 0.12, 0.78, 0.64),
    },
    "medieval": {
        "name": "a medieval castle great hall",
        "portal": "pointed",
        "light": "an iron wall torch with a flame",
        "back": "grey castle stone blocks, a heraldic shield with crossed swords high above the portal, red and blue banners with golden lions, a gothic pointed stone arch framing the portal opening, two knight armor statues on each side, wall torches",
        "wall": "grey castle stone blocks, a red banner with a golden lion, an iron wall torch, a tall stained-glass window high up; a carved gothic stone door frame around the doorway opening",
        "floor": "grey stone floor slabs with a long red carpet with golden borders running from back to front in the middle",
        "ceil": "plain grey stone ceiling slabs with a few simple dark wooden beams running across",
        "ref": (0.23, 0.03, 0.77, 0.59),
    },
    "steam": {
        "name": "a steampunk engine room",
        "portal": "round",
        "light": "a brass gas lamp with a warm glowing bulb",
        "back": "riveted copper and brass panels, pipes and valves, pressure gauges, a huge round riveted brass porthole door with glowing blue bolts framing the round portal opening, small boilers on each side, gas lamps",
        "wall": "riveted copper panels with pipes, valves and pressure gauges, a brass gas lamp; a riveted brass door frame around the doorway opening",
        "floor": "riveted steel and copper floor plates with a metal grate in the middle",
        "ceil": "plain riveted copper ceiling plates with a few simple metal beams running across",
        "ref": (0.2, 0.2, 0.8, 0.61),
    },
    "future": {
        "name": "a futuristic space station",
        "portal": "round",
        "light": "a glowing cyan neon wall lamp",
        "back": "dark blue-grey metal panels with glowing cyan and magenta neon strips, holographic screens on each side; the round portal opening is framed by a thin glowing cyan metal ring that follows exactly the edge of the green circle, at the same height as the green circle",
        "wall": "dark blue-grey metal panels with glowing cyan and magenta neon strips, a holographic screen, a cyan neon wall lamp; a sleek metal door frame with neon edges around the doorway opening",
        "floor": "dark glossy metal floor panels with glowing neon lines running from back to front",
        "ceil": "plain dark metal ceiling panels with two thin glowing neon lines running from back to front",
        "ref": (0.17, 0.09, 0.83, 0.62),
    },
}

#: Repaire : place des meubles à toucher sur le mur du fond (x centré, y depuis le sol).
PROPS = {"library": [-185, 0, -85, 300], "wardrobe": [85, 0, 185, 330]}
#: Repères des lampes (le jeu y met ses lumières) : sur le mur latéral (profondeur, hauteur) et sur le mur du fond (±x, hauteur).
LIGHTS = {"wall": [75, 300], "back": [148, 265]}
YELLOW = (255, 255, 0)
PROP_COLORS = {"library": (120, 200, 255), "wardrobe": (255, 170, 90)}


def portal_poly(shape: str, grow: float) -> list[tuple[float, float]]:
    """Ouverture du portail (grow = 0) ou contour de son cadre (grow > 0), dans le repère du mur du fond :
    x depuis le milieu, y depuis le sol. Le cadre descend jusqu'au sol, sauf autour d'un hublot rond."""
    P = BOX["portal"]
    r = P["w"] / 2
    y0 = 0 if grow else P["y0"]
    pts: list[tuple[float, float]] = []
    if shape == "rect":
        return [(-r - grow, y0), (r + grow, y0), (r + grow, P["y1"] + grow), (-r - grow, P["y1"] + grow)]
    if shape == "arch":
        top = P["y1"] - r
        pts = [(-r - grow, y0), (r + grow, y0)]
        pts += [((r + grow) * np.cos(a), top + (r + grow) * np.sin(a)) for a in np.linspace(0, np.pi, 33)]
        return pts
    if shape == "pointed":
        # Ogive : deux arcs de rayon 2r centrés de part et d'autre.
        ys = P["y1"] - np.sqrt(3) * r
        R = 2 * r + grow
        apex = np.arcsin(r / R)  # angle (depuis l'horizontale du centre opposé) où les arcs se rejoignent
        right = [(-r + R * np.cos(a), ys + R * np.sin(a)) for a in np.linspace(0, np.pi / 2 - apex, 16)]
        left = [(r - R * np.cos(a), ys + R * np.sin(a)) for a in np.linspace(np.pi / 2 - apex, 0, 16)]
        return [(-r - grow, y0), (r + grow, y0)] + right[1:] + left[1:-1] + [(-r - grow, ys)]
    if shape == "round":
        R, cy = 105 + grow, 225
        return [(R * np.cos(a), cy + R * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 64, endpoint=False)]
    raise ValueError(shape)


FRAME_GROW = {"arch": 40, "rect": 38, "pointed": 36, "round": 34}


STYLE = (
    "Painted 2D mobile game texture, polished cartoon fantasy style like the reference room image: "
    "rich hand-painted details (cracks, moss, ornaments), warm light, saturated but harmonious colors."
)


def face_size(face: str) -> tuple[float, float, str]:
    """Taille (monde) et format Gemini d'une face."""
    b = BOX
    return {
        "back": (b["w"], b["h"], "9:16"),
        "wall": (b["d"], b["h"], "3:4"),
        "floor": (b["w"], b["d"] + b["front"], "9:16"),
        "ceil": (b["w"], b["d"] + b["frontCeil"], "9:16"),
    }[face]


def portal_shape(draw: ImageDraw.ImageDraw, sx: float, sy: float, h: float, fill, shape: str = "arch") -> None:
    """Ouverture du portail sur le mur du fond (y vers le haut dans le monde)."""
    draw.polygon([((x + BOX["w"] / 2) * sx, (h - y) * sy) for x, y in portal_poly(shape, 0)], fill=fill)


def door_box(sx: float, sy: float) -> list[float]:
    """Porte sur la texture du mur latéral (u = 0 au bord de l'ouverture de la salle)."""
    d = BOX["door"]
    h = BOX["h"]
    return [d["z0"] * sx, (h - d["h"]) * sy, d["z1"] * sx, h * sy]


def template(place: str, face: str, size: tuple[int, int]) -> Image.Image:
    w, h, _ = face_size(face)
    img = Image.new("RGB", size, GREY)
    dr = ImageDraw.Draw(img)
    sx, sy = size[0] / w, size[1] / h
    dot = lambda x, y: dr.ellipse([(x - 12) * sx, (h - y - 12) * sy, (x + 12) * sx, (h - y + 12) * sy], fill=YELLOW)  # noqa: E731
    shape = THEMES[place]["portal"]
    if face == "back":
        if shape:
            portal_shape(dr, sx, sy, h, GREEN, shape)
            for side in (-1, 1):
                dot(w / 2 + side * LIGHTS["back"][0], LIGHTS["back"][1])
        else:
            for k, (x0, y0, x1, y1) in PROPS.items():
                dr.rectangle([(x0 + w / 2) * sx, (h - y1) * sy, (x1 + w / 2) * sx, (h - y0) * sy], fill=PROP_COLORS[k])
    elif face == "wall":
        dr.rectangle(door_box(sx, sy), fill=MAGENTA)
        if place != "aztec":
            dot(*LIGHTS["wall"])
    elif face == "floor":
        # Le trait marque l'ouverture de la salle (le reste, en bas, est le devant de la scène).
        y = BOX["d"] * sy
        dr.line([(0, y), (size[0], y)], fill=(100, 100, 100), width=4)
    return img


def prompt(place: str, face: str) -> str:
    t = THEMES[place]
    common = (
        "Edit the FIRST image: it is a flat layout template (plain grey = surface to paint, pure colors = reserved openings). "
        "Paint over all the grey to turn it into a texture of one face of a 3D room box for a mobile game, keeping exactly the same framing. "
        f"The SECOND image is only a material and style reference ({t['name']}): reuse its stones, ornaments, colors and painting style, "
        "NOT its composition. "
        "The result is a perfectly flat, frontal, orthographic texture: no perspective, no vanishing point, no depth, no floor, no ceiling, "
        "no side walls, no foreground objects, no plants in front; it fills the whole image edge to edge. "
        f"{STYLE} No text, no letters, no characters, no frame or border."
    )
    light = (
        f" Each small yellow dot of the template marks where {t['light']} hangs on the wall: paint it exactly there, in place of the dot."
    )
    if face == "back" and not t["portal"]:
        return (
            f"{common}\nThis is the BACK WALL of the room, seen straight from the front: {t['back']}. "
            "The light-blue rectangle of the template is exactly where a tall wooden bookcase full of books stands against the wall, "
            "the light-orange rectangle is exactly where a wooden wardrobe stands: paint them flat against the wall, filling those rectangles. "
            "Everything else is wall, down to the bottom edge, where the wall meets the floor."
        )
    if face == "back":
        return (
            f"{common}{light}\nThis is the BACK WALL of the room, seen straight from the front: {t['back']}. "
            "The bright green shape (#00FF00) in the template is the portal opening: keep it EXACTLY as it is "
            "(same position, same size, same shape, flat pure green #00FF00, nothing painted over it; do NOT move it up or down) and paint the portal frame tightly around it, centered on it. "
            "Everything else is wall, down to the bottom edge, where the wall meets the floor (no floor visible, no steps in front of the wall)."
        )
    if face == "wall":
        return (
            f"{common}{light if place != 'aztec' else ''}\nThis is a SIDE WALL of the room, seen straight from the front: {t['wall']}. "
            "The magenta rectangle (#FF00FF) in the template is a doorway opening that leads to the next room: keep it EXACTLY as it is "
            "(same position, same size, flat pure magenta #FF00FF, nothing painted over it) and paint a door frame tightly around it, "
            "with no step and no threshold. The bottom edge of the image is where the wall meets the floor, the top edge is where it meets the ceiling."
        )
    if face == "floor":
        return (
            f"{common}\nThis is the FLOOR of the room seen from straight above (top-down orthographic view): {t['floor']}. "
            "Uniform even lighting, no objects, no walls, no steps, no border: the flagstone pattern continues to all four edges. "
            "The thin dark line of the template is only a guide and must disappear."
        )
    return (
        f"{common}\nThis is the CEILING of the room, a horizontal surface seen from directly below, like a flat map of the ceiling (NOT a wall, no door, no window frame seen from the front): {t['ceil']}. "
        "Use EXACTLY the same materials, colors and lighting as the top of the side wall shown in the second image, "
        "so that the ceiling continues the walls seamlessly (it is only a reference for materials, NOT for the composition). "
        "Keep it SIMPLE and calm: a mostly plain, low-detail surface with a regular pattern, no central ornament, no chandelier, "
        "no hanging objects, no skylight, no gears or machinery, nothing that draws the eye. "
        "Strictly orthographic, as if scanned flat: no perspective, no vanishing point, no receding beams, no shaft or coffer seen in depth, "
        "every line parallel to the image edges. The pattern fills all four edges."
    )


def call_gemini(parts: list[dict], aspect: str) -> Image.Image:
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": aspect, "imageSize": "2K"}},
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ.get("GEMINI_API_KEY", "proxy")},
    )
    try:
        with urllib.request.urlopen(req, timeout=500) as res:
            data = json.load(res)
    except urllib.error.HTTPError as e:
        sys.exit(f"Gemini {e.code} : {e.read()[:600].decode(errors='replace')}")
    for p in data.get("candidates", [{}])[0].get("content", {}).get("parts", []):
        if "inlineData" in p:
            return Image.open(io.BytesIO(base64.b64decode(p["inlineData"]["data"]))).convert("RGB")
    sys.exit(f"Gemini n'a pas renvoyé d'image : {json.dumps(data)[:600]}")


def jpeg_part(img: Image.Image, max_side: int = 1024) -> dict:
    im = img.copy()
    im.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=88)
    return {"inlineData": {"mimeType": "image/jpeg", "data": base64.b64encode(buf.getvalue()).decode()}}


def paint(place: str, face: str) -> None:
    _, _, aspect = face_size(face)
    tw, th = (864, 1536) if aspect == "9:16" else (1152, 1536)
    ref = Image.open(RAW / f"menu-{place}.png").convert("RGB")
    x0, y0, x1, y1 = THEMES[place]["ref"]
    ref = ref.crop((int(x0 * ref.width), int(y0 * ref.height), int(x1 * ref.width), int(y1 * ref.height)))
    if face == "ceil" and (RAW / f"menu3d-{place}-wall.png").exists():
        # Le plafond reprend la matière du haut des murs déjà peints : les deux se raccordent.
        wall = Image.open(RAW / f"menu3d-{place}-wall.png").convert("RGB")
        ref = wall.crop((0, 0, wall.width, wall.height // 3))
    tpl = template(place, face, (tw, th))
    best, score = None, -1.0
    # L'ouverture du portail doit rester où le gabarit la met (la 3D compte dessus) : sinon, on recommence.
    for attempt in range(6 if face == "back" and THEMES[place]["portal"] else 1):
        out = call_gemini([jpeg_part(tpl), jpeg_part(ref), {"text": prompt(place, face)}], aspect)
        if not (face == "back" and THEMES[place]["portal"]):
            best = out
            break
        a = np.asarray(out.resize((tw, th))).astype(np.int32)
        got = (a[..., 1] > 150) & (a[..., 1] - np.maximum(a[..., 0], a[..., 2]) > 90)
        want = np.all(np.asarray(tpl) == GREEN, axis=-1)
        iou = (got & want).sum() / max(1, (got | want).sum())
        print(f"  {place}/{face} essai {attempt + 1} : recouvrement du portail {iou:.2f}", flush=True)
        if iou > score:
            best, score = out, iou
        if iou > 0.88:
            break
    best.save(RAW / f"menu3d-{place}-{face}.png")
    print(f"  {place}/{face} peint ({best.width} × {best.height})", flush=True)


def normal_map(img: Image.Image, strength: float = 7.0) -> Image.Image:
    """Carte de relief (normales, convention OpenGL) déduite de la luminosité : joints sombres = creux."""
    h = np.asarray(img.convert("L").filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255
    dx = np.gradient(h, axis=1) * strength * (h.shape[1] / 720)
    dy = np.gradient(h, axis=0) * strength * (h.shape[1] / 720)
    n = np.stack([-dx, dy, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return Image.fromarray(((n + 1) * 127.5).clip(0, 255).astype(np.uint8), "RGB")


def cut(place: str, face: str) -> None:
    """Met la face peinte au propre : ouvertures transparentes, taille finale, webp."""
    img = Image.open(RAW / f"menu3d-{place}-{face}.png").convert("RGB")
    w, h, _ = face_size(face)
    size = {"back": (720, 1280), "wall": (960, 1280), "floor": (720, 1280), "ceil": (720, 1280)}[face]
    img = img.resize(size, Image.LANCZOS)
    rgba = img.convert("RGBA")
    sx, sy = size[0] / w, size[1] / h
    if face == "wall" or (face == "back" and THEMES[place]["portal"]):
        # Le trou exact vient du gabarit (la 3D compte dessus) ; ce que Gemini a
        # laissé de la couleur réservée autour est aussi effacé.
        mask = Image.new("L", size, 0)
        md = ImageDraw.Draw(mask)
        if face == "back":
            if THEMES[place]["portal"]:
                portal_shape(md, sx, sy, h, 255, THEMES[place]["portal"])
        else:
            md.rectangle(door_box(sx, sy), fill=255)
        a = np.asarray(img).astype(np.int32)
        r, g, b = a[..., 0], a[..., 1], a[..., 2]
        if face == "back":
            key = (g > 150) & (g - np.maximum(r, b) > 90)
        else:
            key = (r > 170) & (b > 170) & (np.minimum(r, b) - g > 110)
        near = np.asarray(mask.filter(ImageFilter.MaxFilter(25))) > 0
        hole = (np.asarray(mask) > 0) | (key & near)
        soft = Image.fromarray((hole * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1))
        out = np.asarray(rgba).copy()
        out[..., 3] = 255 - np.asarray(soft)
        # Retire la couleur réservée qui bave sur le bord.
        ring = np.asarray(Image.fromarray((hole * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(31))) > 0
        o = out.astype(np.int32)
        if face == "back":
            spill = ring & (o[..., 1] > np.maximum(o[..., 0], o[..., 2]))
            o[..., 1] = np.where(spill, np.maximum(o[..., 0], o[..., 2]), o[..., 1])
        else:
            spill = ring & (np.minimum(o[..., 0], o[..., 2]) > o[..., 1] + 30)
            o[..., 0] = np.where(spill, np.minimum(o[..., 0], o[..., 1] + 30), o[..., 0])
            o[..., 2] = np.where(spill, np.minimum(o[..., 2], o[..., 1] + 30), o[..., 2])
        rgba = Image.fromarray(o.astype(np.uint8), "RGBA")
        rgba.save(OUT / f"{place}-{face}.webp", "WEBP", quality=84, method=6)
    else:
        img.save(OUT / f"{place}-{face}.webp", "WEBP", quality=82, method=6)
    normal_map(img).resize((size[0] // 2, size[1] // 2), Image.LANCZOS).save(OUT / f"{place}-{face}-n.webp", "WEBP", quality=80, method=6)
    print(f"  {OUT / (place + '-' + face + '.webp')}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("places", nargs="+")
    ap.add_argument("--faces", nargs="*", default=["back", "wall", "floor", "ceil"])
    ap.add_argument("--cut-only", action="store_true")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    rnd = lambda pts: [[round(float(x), 1), round(float(y), 1)] for x, y in pts]  # noqa: E731
    shapes = {p: t["portal"] for p, t in THEMES.items()}
    out = dict(BOX, lights=LIGHTS, props=PROPS, shapes=shapes)
    out["portals"] = {
        k: {"hole": rnd(portal_poly(k, 0)), "frame": rnd(portal_poly(k, FRAME_GROW[k]))} for k in sorted({v for v in shapes.values() if v})
    }
    (OUT / "box.json").write_text(json.dumps(out) + "\n")
    jobs = [(p, f) for p in args.places for f in args.faces]
    for p, _ in jobs:
        if p not in THEMES:
            sys.exit(f"lieu inconnu : {p}")
    if not args.cut_only:
        with ThreadPoolExecutor(6) as ex:
            list(ex.map(lambda j: paint(*j), jobs))
    for j in jobs:
        cut(*j)


if __name__ == "__main__":
    main()
