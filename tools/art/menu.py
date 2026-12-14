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


def generate(place: str, note: str) -> Image.Image:
    refs = [RAW / "menu-ref-room.jpg", RAW / "menu-ref-strip.jpg"]
    # La première salle générée fixe le cadrage des autres.
    if place != FIRST and (RAW / f"menu-{FIRST}.png").exists():
        refs.append(RAW / f"menu-{FIRST}.png")
    parts: list[dict] = []
    for p in refs:
        mime = "image/png" if p.suffix == ".png" else "image/jpeg"
        parts.append({"inlineData": {"mimeType": mime, "data": base64.b64encode(p.read_bytes()).decode()}})
    parts.append({"text": prompt(place, note)})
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
        if not args.cut_only:
            print(f"… {place}", flush=True)
            generate(place, args.note).save(raw)
        img = Image.open(raw).convert("RGB")
        if abs(img.width / img.height - 9 / 16) > 0.01:
            # Recadre au 9:16, en gardant le bas.
            th = round(img.width * 16 / 9)
            if th <= img.height:
                img = img.crop((0, img.height - th, img.width, img.height))
            else:
                tw = round(img.height * 9 / 16)
                img = img.crop(((img.width - tw) // 2, 0, (img.width + tw) // 2, img.height))
        rgba, box = cut_portal(img) if place != "repaire" else (img.convert("RGBA"), None)
        rgba = rgba.resize((OUT_W, round(OUT_W * 16 / 9)), Image.LANCZOS)
        rgba.save(OUT / f"{place}.webp", "WEBP", quality=84, method=6)
        entry = dict(meta.get(place, {}))
        if box:
            entry["hole"] = to_room(box)
        elif place != "repaire":
            print(f"  ! {place} : pas d'ouverture verte trouvée", flush=True)
        meta[place] = entry
        print(f"  {place} : {OUT / (place + '.webp')}  {entry}", flush=True)
    meta_path.write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
