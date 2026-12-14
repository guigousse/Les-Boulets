#!/usr/bin/env python3
"""Salles du menu (panorama de l'aventure), peintes par Gemini (« Nano Banana Pro »).

Une génération = une salle, en portrait 9:16 : le Repaire puis une salle par ère.
Le cadrage est commun (voir LAYOUT) pour que les salles s'enchaînent quand on
les fait glisser : portail au centre, portes latérales qui montrent la salle
voisine, sol dégagé au centre pour le boulet.

L'ouverture du portail est peinte en vert uni (#00FF00) : le script la rend
transparente (seule la zone verte reliée au centre du portail, pour ne pas
toucher aux feuillages), le jeu fait tourner le tourbillon derrière.

Étapes :
  1. demande la salle à Gemini, avec en référence les images de direction
     artistique (tools/art/raw/menu-ref-*.jpg) et, pour les autres salles, la
     salle aztèque déjà générée (même cadrage) ; garde le résultat dans tools/art/raw/menu-<lieu>.png ;
  2. découpe l'ouverture du portail, réduit l'image et l'écrit en
     src/assets/menu/<lieu>.webp ;
  3. note la place de l'ouverture dans src/assets/menu/rooms.json (repère
     400 × 800 des salles, image calée en bas).

Usage :
  python3 tools/art/menu.py                      # toutes les salles
  python3 tools/art/menu.py aztec egypt          # quelques salles
  python3 tools/art/menu.py --cut-only           # re-découpe les images déjà générées
  python3 tools/art/menu.py aztec --note "…"     # précision ajoutée au prompt
  python3 tools/art/menu.py --prompts            # écrit les prompts (génération à la main)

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
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent.parent
RAW = ROOT / "tools" / "art" / "raw"
OUT = ROOT / "src" / "assets" / "menu"
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-3-pro-image")
SIZE = os.environ.get("GEMINI_IMAGE_SIZE", "2K")
# Largeur des images du jeu (px) : écran Retina à la taille du menu.
OUT_W = 1200
# Repère des salles dans le jeu : 400 de large, image 9:16 calée en bas d'un cadre 400 × 800.
ART_W, ART_H = 400, 800

# Ordre du panorama (une boucle : le Repaire suit la dernière ère).
ORDER = ["repaire", "aztec", "egypt", "medieval", "steam", "future"]
# Salle générée en premier : elle sert de référence de cadrage aux autres.
FIRST = "aztec"

STYLE = (
    "Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: "
    "rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), "
    "saturated but harmonious colors, clean readable shapes."
)

LAYOUT = """Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
{center}
- On each side of the center: {flank}.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. {doors}
- Floor: from 72% to 92% of the height, {floor}, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border."""

# Ce que l'on voit par une porte vers chaque lieu.
GLIMPSE = {
    "repaire": "a cozy wooden room lit by a warm orange fireplace glow",
    "aztec": "a sunlit Aztec stone temple with green jungle leaves and blue portal light",
    "egypt": "a golden sandstone Egyptian temple with warm sunlight and sand",
    "medieval": "a grey stone castle hall with torches and purple light",
    "steam": "a copper steampunk workshop with gears and warm orange light",
    "future": "a dark futuristic space station corridor with cyan and magenta neon lights",
}

ROOMS = {
    "repaire": {
        "theme": "The hero's cozy hideout: a warm wooden attic room with beams, plank walls, a round window showing a starry night sky high above the center, a hanging lantern, rugs, plants, little golden trophies.",
        "portal": "a cozy stone fireplace with a crackling fire and a wooden mantel with little golden trophies (about 22% of the image width, from 50% to 72% of the height); this room has no portal and no pure green area",
        "flank": "on the LEFT of the fireplace a tall wooden bookcase full of colorful books (between 21% and 39% of the width, from 36% to 73% of the height), and on the RIGHT of the fireplace a tall wooden wardrobe with two closed doors (between 61% and 79% of the width, from 40% to 73% of the height); a lantern on each side",
        "doors": "The left doorway (wooden arch) opens onto {left}. The right doorway (wooden arch) opens onto {right}.",
        "floor": "wooden floor boards with a round red rug in the center",
    },
    "aztec": {
        "theme": "An ancient Aztec jungle temple: carved grey-green stone blocks, jade and gold ornaments, greek-key friezes, a golden sun-face disc above the portal, vines and moss, sunlight rays falling from an opening in the ceiling.",
        "portal": "a tall arched stone portal frame carved with jade and gold Aztec patterns",
        "flank": "burning wall torches on the pillars and, in front of the pillars on the floor, carved stone idols and golden fire braziers",
        "doors": "The left doorway opens onto {left}. The right doorway opens onto {right}.",
        "floor": "worn stone tiles with moss",
    },
    "egypt": {
        "theme": "An ancient Egyptian temple: golden sandstone walls covered with hieroglyph carvings, painted papyrus columns with blue and gold capitals, a winged sun disc above the portal, a deep blue ceiling with gold stars, sunlight beams and sand drifts.",
        "portal": "a tall rectangular Egyptian stone gate with a gold cavetto cornice and painted blue and red bands",
        "flank": "two black cat statues with gold collars on pedestals and tall golden oil lamps",
        "doors": "The left doorway opens onto {left}. The right doorway opens onto {right}.",
        "floor": "sandstone tiles with light sand drifts",
    },
    "medieval": {
        "theme": "A medieval castle great hall: grey stone walls, gothic vaulted ceiling, two tall stained-glass windows, red and blue heraldic banners, a shield emblem above the portal, iron chandeliers.",
        "portal": "a tall pointed gothic stone archway",
        "flank": "burning wall torches on the pillars and suits of armor holding spears in front of them",
        "doors": "The left doorway (pointed arch) opens onto {left}. The right doorway (pointed arch) opens onto {right}.",
        "floor": "grey flagstones with a long red carpet leading to the steps, and stone balustrades in the front corners",
    },
    "steam": {
        "theme": "A steampunk workshop: riveted copper and brass wall plates, big bronze gears in the upper wall, pipes with valves and pressure gauges, puffs of steam, warm orange light bulbs.",
        "portal": "a big round brass and copper portal ring with rivets, bolts and glowing cyan lights, its round opening",
        "flank": "small boilers with gauges and pipes, steam vents",
        "doors": "The left doorway (rectangular with cut corners, brass frame) opens onto {left}. The right doorway (rectangular with cut corners) opens onto {right}.",
        "floor": "riveted metal floor plates with a central grate, brass railings in the front corners",
    },
    "future": {
        "theme": "A futuristic space station chamber: dark blue metal panels, glowing cyan and magenta neon strips, holographic screens on the walls, ceiling light panels, sleek consoles.",
        "portal": "a big round high-tech portal ring with neon lights and segmented metal, its round opening",
        "flank": "sleek consoles with glowing screens and a small hovering drone",
        "doors": "The left doorway (sliding sci-fi door, open) opens onto {left}. The right doorway (sliding sci-fi door, open) opens onto {right}.",
        "floor": "dark glossy floor panels with neon lines converging toward the portal",
    },
}


def prompt(place: str, note: str) -> str:
    i = ORDER.index(place)
    room = ROOMS[place]
    # Le panorama est une boucle : après la dernière ère revient le Repaire.
    left = GLIMPSE[ORDER[(i - 1) % len(ORDER)]]
    right = GLIMPSE[ORDER[(i + 1) % len(ORDER)]]
    if place == "repaire":
        center = f"- Back wall: in the exact horizontal center stands {room['portal']}."
    else:
        center = (
            f"- Back wall: in the exact horizontal center stands {room['portal']}. Its opening is about 30% of the image width "
            "and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.\n"
            "- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, "
            "no texture, no reflection, sharp clean edge. Nothing in front of the opening. No other pure green anywhere near it."
        )
    layout = LAYOUT.format(
        center=center,
        flank=room["flank"],
        doors=room["doors"].format(left=left, right=right),
        floor=room["floor"],
    )
    refs = (
        "Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, "
        "not their exact layout, and leave out their characters, signs and interface."
    )
    if place != FIRST:
        refs += (
            " Attached image 3 is another room of the same game: keep exactly the same camera, framing, proportions, "
            "floor height, step height, doorway positions and painting style, only the theme changes."
        )
    return "\n\n".join(x for x in [STYLE, refs, room["theme"], layout, note] if x)


def call_gemini(parts: list[dict]) -> Image.Image:
    body = {
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "9:16", "imageSize": SIZE}},
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": os.environ.get("GEMINI_API_KEY", "proxy")},
    )
    try:
        with urllib.request.urlopen(req, timeout=400) as res:
            data = json.load(res)
    except urllib.error.HTTPError as e:
        sys.exit(f"Gemini {e.code} : {e.read()[:600].decode(errors='replace')}")
    for p in data.get("candidates", [{}])[0].get("content", {}).get("parts", []):
        if "inlineData" in p:
            return Image.open(io.BytesIO(base64.b64decode(p["inlineData"]["data"]))).convert("RGB")
    sys.exit(f"Gemini n'a pas renvoyé d'image : {json.dumps(data)[:600]}")


def image_part(p: Path) -> dict:
    mime = "image/png" if p.suffix == ".png" else "image/jpeg"
    return {"inlineData": {"mimeType": mime, "data": base64.b64encode(p.read_bytes()).decode()}}


def generate(place: str, note: str) -> Image.Image:
    refs = [RAW / "menu-ref-room.jpg", RAW / "menu-ref-strip.jpg"]
    # La première salle générée fixe le cadrage des autres.
    if place != FIRST and (RAW / f"menu-{FIRST}.png").exists():
        refs.append(RAW / f"menu-{FIRST}.png")
    return call_gemini([*(image_part(p) for p in refs), {"text": prompt(place, note)}])


DOORS_PROMPT = (
    "Edit this image. Keep EVERYTHING exactly the same (same composition, same pixels, same colors, same details), "
    "except inside the {which}: repaint only the opening of {it} (the empty space you can see through, inside the door frame, "
    "from the threshold on the floor up to the top of the opening) with a perfectly flat, uniform, pure magenta color #FF00FF: "
    "no texture, no gradient, no light, sharp clean edges following the inner edge of the door frame. "
    "Keep the door frames themselves, the walls and everything else unchanged.{green}"
)


def paint_doors(place: str) -> Image.Image:
    """Repeint en magenta l'intérieur des portes latérales (le jeu y montrera la vraie salle voisine)."""
    which = "doorway on the far left and the doorway on the far right of the room"
    green = "" if place == "repaire" else " The flat green #00FF00 portal opening in the center stays exactly as it is."
    text = DOORS_PROMPT.format(which=which, it="both doorways", green=green)
    return call_gemini([image_part(RAW / f"menu-{place}.png"), {"text": text}])


def cut_portal(img: Image.Image) -> tuple[Image.Image, list[float] | None]:
    """Rend transparente l'ouverture verte du portail (la zone verte reliée au centre).

    Renvoie l'image RGBA et la boîte de l'ouverture [x0, y0, x1, y1] en fractions de l'image.
    """
    a = np.asarray(img.convert("RGB")).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    key = (g > 150) & (g - np.maximum(r, b) > 90)
    h, w = key.shape
    # Graine : un pixel vert près du centre du portail.
    seed = None
    for dy in range(0, int(h * 0.2), 4):
        for sy in (1, -1):
            y = int(h * 0.52) + sy * dy
            for dx in range(0, int(w * 0.12), 4):
                for sx in (1, -1):
                    x = w // 2 + sx * dx
                    if key[y, x]:
                        seed = (x, y)
                        break
                if seed:
                    break
            if seed:
                break
        if seed:
            break
    rgba = img.convert("RGBA")
    if not seed:
        return rgba, None
    mask = Image.fromarray((key * 255).astype(np.uint8), "L").copy()  # copie : l’image tirée de numpy est en lecture seule
    ImageDraw.floodfill(mask, seed, 128)
    hole = np.asarray(mask) == 128
    # Couvre le liseré mêlé de vert, puis adoucit le bord.
    m = Image.fromarray((hole * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1.2))
    alpha = 255 - np.asarray(m).astype(np.int32)
    out = np.asarray(rgba).astype(np.int32).copy()
    out[..., 3] = np.minimum(out[..., 3], alpha)
    # Retire le vert qui bave autour de l'ouverture.
    ring = np.asarray(Image.fromarray((hole * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(15))) > 0
    spill = ring & (out[..., 1] > np.maximum(out[..., 0], out[..., 2]))
    out[..., 1] = np.where(spill, np.maximum(out[..., 0], out[..., 2]), out[..., 1])
    ys, xs = np.nonzero(hole)
    box = [xs.min() / w, ys.min() / h, (xs.max() + 1) / w, (ys.max() + 1) / h]
    return Image.fromarray(out.astype(np.uint8), "RGBA"), box


# Volume de chaque salle, relevé à l'œil sur l'image brute ramenée à 600 × 1075 :
# mur du fond (x0, x1, y0 haut, y1 pied) et hauteur du point de fuite (au milieu
# de l'image en largeur). Les murs latéraux vont du mur du fond aux bords de
# l'image ; le jeu en fait des plans en 3D (voir src/ui/panorama.ts).
BOX = {
    "aztec": (80, 520, 170, 775, 720),
    "repaire": (120, 480, 150, 600, 510),
    "egypt": (130, 470, 130, 690, 644),
    "medieval": (140, 460, 30, 630, 578),
    "steam": (120, 480, 210, 660, 600),
    "future": (100, 500, 100, 670, 570),
}
#: Recul de l'œil (repère 400 × 800) : n'importe quelle valeur donne le même rendu, il fixe seulement l'unité des profondeurs.
EYE = 600.0
WALLS = OUT / "walls"


def key_doors(img: Image.Image, x0: float, x1: float) -> Image.Image:
    """Rend transparent l'intérieur des portes latérales, peint en magenta (seulement de part et d'autre du mur du fond)."""
    a = np.asarray(img).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h, w = g.shape
    key = (r > 170) & (b > 170) & (g < 110) & (np.minimum(r, b) - g > 110)
    side = np.zeros_like(key)
    side[:, : int(x0)] = True
    side[:, int(x1) :] = True
    key &= side
    # Garde les grandes taches (les portes), pas les reflets roses du décor.
    mask = Image.fromarray((key * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
    big = np.zeros((h, w), bool)
    m = np.asarray(mask).copy()
    ys, xs = np.nonzero(m)
    seen = Image.fromarray(m).copy()
    for y, x in zip(ys[::997], xs[::997]):
        if seen.getpixel((int(x), int(y))) != 255:
            continue
        ImageDraw.floodfill(seen, (int(x), int(y)), 100)
        comp = np.asarray(seen) == 100
        if comp.sum() > h * w * 0.002:
            big |= comp
        seen = Image.fromarray(np.where(comp, 50, np.asarray(seen)).astype(np.uint8)).copy()
    hole = Image.fromarray((big * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(1.5))
    out = a.copy()
    out[..., 3] = np.minimum(out[..., 3], 255 - np.asarray(hole).astype(np.int32))
    # Le liseré rosé autour du trou.
    ring = np.asarray(Image.fromarray((big * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(21))) > 0
    pink = ring & (np.minimum(out[..., 0], out[..., 2]) > out[..., 1] + 30)
    out[..., 0] = np.where(pink, np.minimum(out[..., 0], out[..., 1] + 30), out[..., 0])
    out[..., 2] = np.where(pink, np.minimum(out[..., 2], out[..., 1] + 30), out[..., 2])
    return Image.fromarray(out.astype(np.uint8), "RGBA")


def homography(src: list[tuple[float, float]], dst: list[tuple[float, float]]) -> list[float]:
    """Coefficients PIL (PERSPECTIVE) qui envoient chaque point de src (texture) sur dst (image)."""
    rows, rhs = [], []
    for (x, y), (u, v) in zip(src, dst):
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        rhs += [u, v]
    return [float(c) for c in np.linalg.solve(np.array(rows, float), np.array(rhs, float))]


def room_geometry(box: tuple, w: float, h: float) -> dict:
    """Volume d'une salle dans le repère d'une image w × h (mêmes formules que src/ui/panorama.ts)."""
    x0, x1, y0, y1, vy = box
    r = w / (x1 - x0)
    floor = vy + (y1 - vy) * r
    ceil = vy + (y0 - vy) * r
    return {
        "r": r,
        "floor": floor,
        "ceil": ceil,
        # Profondeur (en reculs de l'œil) du bord visible le plus proche du sol et du plafond.
        "zf": max(0.0, (floor - vy) / (h - vy) - 1) if floor > h else 0.0,
        "zc": max(0.0, (vy - ceil) / vy - 1) if ceil < 0 else 0.0,
    }


def unwrap(img: Image.Image, size: tuple[int, int], quad: list[tuple[float, float]]) -> Image.Image:
    """Redresse le quadrilatère `quad` (coins haut-gauche, haut-droit, bas-droit, bas-gauche) en texture rectangulaire."""
    pad = img.height
    big = Image.fromarray(np.pad(np.asarray(img), ((pad, pad), (pad, pad), (0, 0)), mode="edge"))
    tw, th = size
    dst = [(x + pad, y + pad) for x, y in quad]
    k = homography([(0, 0), (tw, 0), (tw, th), (0, th)], dst)
    return big.transform(size, Image.PERSPECTIVE, k, Image.BICUBIC)


def extract_walls(place: str, img: Image.Image, raw_h: int, crop_top: int) -> tuple[Image.Image, dict]:
    """Découpe une salle en plans (murs, sol, plafond) ; renvoie l'image aux portes transparentes et la boîte (repère des salles)."""
    w, h = img.size
    bx0, bx1, by0, by1, vy = BOX[place]
    sx = w / 600
    fy = lambda y: y / 1075 * raw_h - crop_top  # noqa: E731
    x0, x1, y0, y1, vy = bx0 * sx, bx1 * sx, fy(by0), fy(by1), fy(vy)
    img = key_doors(img, x0, x1)
    g = room_geometry((x0, x1, y0, y1, vy), w, h)
    vx, r = w / 2, g["r"]
    at = lambda x, y, z: (vx + (x - vx) / (1 + z), vy + (y - vy) / (1 + z))  # noqa: E731 — point à z reculs de l'œil
    D = r - 1
    WALLS.mkdir(parents=True, exist_ok=True)
    walls = {
        # gauche : u = 0 devant (bord de l'image), u = 1 au fond
        "l": ((512, 1280), [at(0, g["ceil"], 0), at(0, g["ceil"], D), at(0, g["floor"], D), at(0, g["floor"], 0)]),
        # droite : u = 0 au fond, u = 1 devant
        "r": ((512, 1280), [at(w, g["ceil"], D), at(w, g["ceil"], 0), at(w, g["floor"], 0), at(w, g["floor"], D)]),
        # sol : haut = fond
        "f": ((1024, 512), [at(0, g["floor"], D), at(w, g["floor"], D), at(w, g["floor"], g["zf"]), at(0, g["floor"], g["zf"])]),
        # plafond : haut = devant
        "c": ((1024, 512), [at(0, g["ceil"], g["zc"]), at(w, g["ceil"], g["zc"]), at(w, g["ceil"], D), at(0, g["ceil"], D)]),
    }
    for k, (size, quad) in walls.items():
        tex = unwrap(img, size, quad)
        if k in "fc":
            tex = tex.convert("RGB")
        tex.save(WALLS / f"{place}-{k}.webp", "WEBP", quality=80, method=6)
    ih = ART_W * 16 / 9
    top = ART_H - ih
    f = lambda y: round(float(top + y / h * ih), 1)  # noqa: E731
    return img, {"x0": round(x0 / w * ART_W, 1), "x1": round(x1 / w * ART_W, 1), "y0": f(y0), "y1": f(y1), "vy": f(vy)}


def to_room(box: list[float]) -> dict:
    """Boîte en fractions de l'image → repère 400 × 800 des salles (image 9:16 calée en bas)."""
    ih = ART_W * 16 / 9
    y0 = ART_H - ih
    x0, t, x1, b = box
    return {k: round(float(v), 1) for k, v in {"x0": x0 * ART_W, "y0": y0 + t * ih, "x1": x1 * ART_W, "y1": y0 + b * ih}.items()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("places", nargs="*", default=[FIRST] + [p for p in ORDER if p != FIRST])
    ap.add_argument("--cut-only", action="store_true")
    ap.add_argument("--note", default="")
    ap.add_argument("--prompts", action="store_true")
    ap.add_argument("--doors", action="store_true", help="repeint en magenta l'intérieur des portes latérales des images déjà générées")
    args = ap.parse_args()
    if args.prompts:
        for place in args.places:
            print(f"## {place}\n\n```\n{prompt(place, args.note)}\n```\n")
        return
    OUT.mkdir(parents=True, exist_ok=True)
    meta_path = OUT / "rooms.json"
    meta = json.loads(meta_path.read_text()) if meta_path.exists() else {}
    for place in args.places:
        if place not in ROOMS:
            sys.exit(f"lieu inconnu : {place}")
        raw = RAW / f"menu-{place}.png"
        if args.doors:
            print(f"… portes de {place}", flush=True)
            paint_doors(place).save(raw)
            continue
        if not args.cut_only:
            print(f"… {place}", flush=True)
            generate(place, args.note).save(raw)
        img = Image.open(raw).convert("RGB")
        raw_h, crop_top = img.height, 0
        if abs(img.width / img.height - 9 / 16) > 0.01:
            # Recadre au 9:16, en gardant le bas.
            th = round(img.width * 16 / 9)
            if th <= img.height:
                crop_top = img.height - th
                img = img.crop((0, img.height - th, img.width, img.height))
            else:
                tw = round(img.height * 9 / 16)
                img = img.crop(((img.width - tw) // 2, 0, (img.width + tw) // 2, img.height))
        rgba, box = cut_portal(img) if place != "repaire" else (img.convert("RGBA"), None)
        box3d = None
        if place in BOX:
            rgba, box3d = extract_walls(place, rgba, raw_h, crop_top)
        rgba = rgba.resize((OUT_W, round(OUT_W * 16 / 9)), Image.LANCZOS)
        rgba.save(OUT / f"{place}.webp", "WEBP", quality=84, method=6)
        entry = dict(meta.get(place, {}))
        if box3d:
            entry["box"] = box3d
        if box:
            entry["hole"] = to_room(box)
        elif place != "repaire":
            print(f"  ! {place} : pas d'ouverture verte trouvée", flush=True)
        meta[place] = entry
        print(f"  {place} : {OUT / (place + '.webp')}  {entry}", flush=True)
    meta_path.write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
