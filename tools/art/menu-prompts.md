# Salles du menu : prompts Gemini (génération à la main)

Écrit par `python3 tools/art/menu.py --prompts`. Joindre à chaque prompt les images 1 et 2 : `tools/art/raw/menu-ref-room.jpg` et `tools/art/raw/menu-ref-strip.jpg` ; pour les ères, l'image 3 : la salle aztèque déjà générée (pour l'aztèque : le Repaire). Format portrait **9:16**. Ranger chaque image dans `tools/art/raw/menu-<lieu>.png` puis lancer `python3 tools/art/menu.py --cut-only`.

## repaire

```
Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), saturated but harmonious colors, clean readable shapes.

Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, not their exact layout, and leave out their characters, signs and interface.

The hero's cozy hideout: a warm wooden attic room with beams, plank walls, a round window showing a starry night sky above the center, hanging lantern, rugs, plants, little trophies.

Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
- Back wall: in the exact horizontal center stands NOT a portal but a big tall wooden bookcase full of colorful books, centered on the back wall (about 36% of the image width, from 30% to 72% of the height); this room has NO green area at all. Its opening is about 30% of the image width and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.
- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, no texture, no reflection, sharp clean edge. Nothing in front of the opening.
- Two tall pillars or wall sections frame the portal, with wall torches or lanterns, and on the left side, in front of the left wall, a tall wooden wardrobe with two doors (between 4% and 26% of the width, from 46% to 74% of the height) instead of the left doorway.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. There is NO left doorway (the wardrobe stands there). The right doorway opens onto a sunlit Aztec stone temple with green jungle leaves and blue portal light.
- Floor: from 72% to 92% of the height, wooden floor boards with a round red rug in the center, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border.
```

## aztec

```
Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), saturated but harmonious colors, clean readable shapes.

Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, not their exact layout, and leave out their characters, signs and interface. Attached image 3 is another room of the same game: keep exactly the same camera, framing, proportions, floor height, step height, doorway positions and painting style, only the theme changes.

An ancient Aztec jungle temple: carved grey-green stone blocks, jade and gold ornaments, greek-key friezes, a golden sun-face disc above the portal, vines and moss, sunlight rays falling from an opening in the ceiling.

Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
- Back wall: in the exact horizontal center stands a tall arched stone portal frame carved with jade and gold Aztec patterns. Its opening is about 30% of the image width and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.
- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, no texture, no reflection, sharp clean edge. Nothing in front of the opening.
- Two tall pillars or wall sections frame the portal, with burning wall torches on the pillars and, in front of the pillars on the floor, carved stone idols and golden fire braziers.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. The left doorway opens onto a cozy wooden room lit by a warm orange fireplace glow. The right doorway opens onto a golden sandstone Egyptian temple with warm sunlight and sand.
- Floor: from 72% to 92% of the height, worn stone tiles with moss, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border.
```

## egypt

```
Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), saturated but harmonious colors, clean readable shapes.

Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, not their exact layout, and leave out their characters, signs and interface. Attached image 3 is another room of the same game: keep exactly the same camera, framing, proportions, floor height, step height, doorway positions and painting style, only the theme changes.

An ancient Egyptian temple: golden sandstone walls covered with hieroglyph carvings, painted papyrus columns with blue and gold capitals, a winged sun disc above the portal, a deep blue ceiling with gold stars, sunlight beams and sand drifts.

Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
- Back wall: in the exact horizontal center stands a tall rectangular Egyptian stone gate with a gold cavetto cornice and painted blue and red bands. Its opening is about 30% of the image width and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.
- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, no texture, no reflection, sharp clean edge. Nothing in front of the opening.
- Two tall pillars or wall sections frame the portal, with two black cat statues with gold collars on pedestals and tall golden oil lamps.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. The left doorway opens onto a sunlit Aztec stone temple with green jungle leaves and blue portal light. The right doorway opens onto a grey stone castle hall with torches and purple light.
- Floor: from 72% to 92% of the height, sandstone tiles with light sand drifts, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border.
```

## medieval

```
Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), saturated but harmonious colors, clean readable shapes.

Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, not their exact layout, and leave out their characters, signs and interface. Attached image 3 is another room of the same game: keep exactly the same camera, framing, proportions, floor height, step height, doorway positions and painting style, only the theme changes.

A medieval castle great hall: grey stone walls, gothic vaulted ceiling, two tall stained-glass windows, red and blue heraldic banners, a shield emblem above the portal, iron chandeliers.

Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
- Back wall: in the exact horizontal center stands a tall pointed gothic stone archway. Its opening is about 30% of the image width and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.
- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, no texture, no reflection, sharp clean edge. Nothing in front of the opening.
- Two tall pillars or wall sections frame the portal, with burning wall torches on the pillars and suits of armor holding spears in front of them.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. The left doorway (pointed arch) opens onto a golden sandstone Egyptian temple with warm sunlight and sand. The right doorway (pointed arch) opens onto a copper steampunk workshop with gears and warm orange light.
- Floor: from 72% to 92% of the height, grey flagstones with a long red carpet leading to the steps, and stone balustrades in the front corners, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border.
```

## steam

```
Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), saturated but harmonious colors, clean readable shapes.

Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, not their exact layout, and leave out their characters, signs and interface. Attached image 3 is another room of the same game: keep exactly the same camera, framing, proportions, floor height, step height, doorway positions and painting style, only the theme changes.

A steampunk workshop: riveted copper and brass wall plates, big bronze gears in the upper wall, pipes with valves and pressure gauges, puffs of steam, warm orange light bulbs.

Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
- Back wall: in the exact horizontal center stands a big round brass and copper portal ring with rivets, bolts and glowing cyan lights, its round opening. Its opening is about 30% of the image width and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.
- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, no texture, no reflection, sharp clean edge. Nothing in front of the opening.
- Two tall pillars or wall sections frame the portal, with small boilers with gauges and pipes, steam vents.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. The left doorway (rectangular with cut corners, brass frame) opens onto a grey stone castle hall with torches and purple light. The right doorway (rectangular with cut corners) opens onto a dark futuristic space station corridor with cyan and magenta neon lights.
- Floor: from 72% to 92% of the height, riveted metal floor plates with a central grate, brass railings in the front corners, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border.
```

## future

```
Painted 2D mobile game background, polished cartoon fantasy style like the attached reference images: rich hand-painted textures, warm volumetric light, soft shadows, lots of small details (cracks, moss, ornaments), saturated but harmonious colors, clean readable shapes.

Attached images 1 and 2 are the art direction reference: copy their painting style, level of detail, lighting and mood, not their exact layout, and leave out their characters, signs and interface. Attached image 3 is another room of the same game: keep exactly the same camera, framing, proportions, floor height, step height, doorway positions and painting style, only the theme changes.

A futuristic space station chamber: dark blue metal panels, glowing cyan and magenta neon strips, holographic screens on the walls, ceiling light panels, sleek consoles.

Composition (very important, keep it exactly):
- Portrait 9:16 image of ONE room seen straight from the front, perfectly symmetrical, one-point perspective, camera at about the height of a small child, looking at the back wall.
- Top 10% of the image: ceiling, sky opening or upper wall only (it will be hidden by the game interface).
- Back wall: in the exact horizontal center stands a big round high-tech portal ring with neon lights and segmented metal, its round opening. Its opening is about 30% of the image width and its center is at about 52% of the image height. Its base sits on 2-3 wide steps whose bottom is at about 72% of the image height.
- The portal OPENING is filled with a perfectly flat, uniform, pure green color #00FF00: no swirl, no glow, no gradient, no texture, no reflection, sharp clean edge. Nothing in front of the opening.
- Two tall pillars or wall sections frame the portal, with sleek consoles with glowing screens and a small hovering drone.
- At the far LEFT edge and the far RIGHT edge of the image, one side doorway each (center at about 11% and 89% of the width, from about 48% to 72% of the height), cut into the side walls. The left doorway (sliding sci-fi door, open) opens onto a copper steampunk workshop with gears and warm orange light. The right doorway is a CLOSED, sealed blast door with a magenta warning light (end of the station).
- Floor: from 72% to 92% of the height, dark glossy floor panels with neon lines converging toward the portal, seen in perspective. The middle of the floor (center, around 86% of the height) stays EMPTY and flat: a character will be added there later.
- Bottom 8%: the front edge of the floor, a carved ledge or frieze.
- Some foreground decoration only in the bottom-left and bottom-right corners.
- NO characters, NO creatures, NO people, NO text, NO letters, NO signs, NO stars or level markers, NO user interface, NO buttons, NO frame or border.
```

