/**
 * Placement des pièces et des jarres, niveau par niveau et salle par salle
 * (coordonnées locales de la salle). Les rangées suivent des trajectoires
 * réellement parcourues par le boulet (relevées en simulation) : une rangée par
 * salle sur le chemin le plus fréquent, plus une rangée sur un chemin rare.
 * Entre 25 et 40 pièces par niveau, jarre comprise. Ajoutées aux éléments des
 * salles au chargement du niveau.
 */
import type { ElementDef, LevelDef } from './types';

export const COIN_LAYOUT: Record<string, Record<string, ElementDef[]>> = {
  'aztec-1': {
    '1': [
      { type: 'coins', path: [200, 240, 198, 269, 197, 302, 196, 331, 196, 366], n: 5 },
    ],
    '2': [
      { type: 'coins', path: [354, 350, 349, 393, 346, 422, 343, 454, 349, 445], n: 5 },
      { type: 'coins', path: [287, 249, 267, 237, 244, 262, 221, 289, 198, 320], n: 5 },
      { type: 'jar', x: 310, y: 290 },
    ],
    '4': [
      { type: 'coins', path: [44, 464, 54, 421, 64, 380, 75, 340, 85, 302], n: 5 },
    ],
    '3A': [
      { type: 'coins', path: [357, 240, 352, 279, 347, 320, 344, 350, 341, 381], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [330, 330, 335, 360, 339, 390, 344, 423, 349, 456], n: 5 },
    ],
  },
  'aztec-2': {
    '1': [
      { type: 'coins', path: [187, 277, 205, 255, 211, 226, 215, 195, 218, 164], n: 5 },
    ],
    '2': [
      { type: 'coins', path: [334, 392, 323, 352, 313, 313, 305, 276, 298, 242], n: 5 },
    ],
    '4': [
      { type: 'coins', path: [50, 332, 49, 351, 79, 364, 108, 372, 133, 392], n: 5 },
      { type: 'jar', x: 270, y: 150 },
    ],
    '3A': [
      { type: 'coins', path: [59, 404, 70, 365, 80, 327, 90, 291, 58, 284], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [315, 309, 323, 340, 330, 374, 338, 411, 345, 451], n: 5 },
    ],
    '3C': [
      { type: 'coins', path: [187, 437, 153, 434, 120, 435, 86, 442, 53, 455], n: 5 },
    ],
  },
  'aztec-3': {
    '1': [
      { type: 'coins', path: [357, 262, 347, 263, 342, 293, 339, 325, 337, 356], n: 5 },
    ],
    '2': [
      { type: 'coins', path: [210, 222, 219, 257, 238, 268, 267, 263, 297, 259], n: 5 },
      { type: 'coins', path: [356, 395, 338, 394, 311, 380, 284, 387, 264, 408], n: 5 },
    ],
    '4': [
      { type: 'coins', path: [105, 110, 126, 87, 137, 88, 126, 116, 300, 121], n: 5 },
      { type: 'jar', x: 90, y: 410 },
    ],
    '3A': [
      { type: 'coins', path: [346, 382, 338, 368, 335, 340, 331, 308, 326, 275], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [340, 57, 314, 49, 293, 68, 278, 97, 268, 123], n: 5 },
    ],
  },
  'aztec-4': {
    '1': [
      { type: 'coins', path: [54, 236, 51, 269, 48, 301, 46, 339, 44, 371], n: 5 },
      { type: 'jar', x: 210, y: 410 },
    ],
    '2': [
      { type: 'coins', path: [348, 459, 338, 404, 327, 351, 317, 299, 307, 248], n: 5 },
      { type: 'coins', path: [237, 375, 215, 345, 194, 316, 173, 289, 200, 298], n: 5 },
    ],
    '4': [
      { type: 'coins', path: [342, 366, 340, 335, 339, 304, 336, 275, 330, 280], n: 5 },
    ],
    '3A': [
      { type: 'coins', path: [327, 254, 357, 264, 354, 287, 340, 315, 329, 344], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [51, 242, 59, 274, 65, 306, 71, 343, 76, 375], n: 5 },
    ],
  },
  'aztec-5': {
    'B': [
      { type: 'coins', path: [43, 275, 51, 284, 45, 307, 45, 330, 58, 359], n: 5 },
      { type: 'coins', path: [203, 303, 232, 318, 255, 336, 278, 360, 301, 390], n: 5 },
      { type: 'coins', path: [218, 431, 210, 409, 185, 388, 161, 367, 137, 349], n: 5 },
      { type: 'coins', path: [354, 132, 347, 162, 340, 195, 333, 231, 326, 270], n: 5 },
      { type: 'jar', x: 110, y: 110, coins: 8 },
    ],
  },
  'egypt-1': {
    '1': [
      { type: 'coins', path: [186, 262, 184, 291, 184, 319, 184, 348, 184, 377], n: 5 },
      { type: 'jar', x: 230, y: 330 },
    ],
    '2': [
      { type: 'coins', path: [267, 138, 265, 129, 269, 158, 269, 189, 269, 221], n: 5 },
      { type: 'coins', path: [352, 191, 352, 225, 352, 258, 352, 286, 352, 317], n: 5 },
    ],
    '4': [
      { type: 'coins', path: [74, 184, 82, 182, 82, 210, 82, 238, 82, 267], n: 5 },
    ],
    '3A': [
      { type: 'coins', path: [274, 223, 275, 243, 275, 271, 275, 300, 275, 329], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [84, 284, 89, 286, 89, 315, 89, 346, 89, 376], n: 5 },
    ],
  },
  'egypt-2': {
    '1': [
      { type: 'coins', path: [129, 230, 137, 240, 152, 207, 167, 178, 182, 152], n: 5 },
    ],
    '2': [
      { type: 'coins', path: [203, 98, 177, 115, 161, 109, 154, 137, 149, 165], n: 5 },
      { type: 'coins', path: [44, 148, 47, 181, 50, 209, 53, 240, 55, 274], n: 5 },
      { type: 'jar', x: 130, y: 210 },
    ],
    '4': [
      { type: 'coins', path: [253, 227, 283, 220, 312, 215, 345, 212, 355, 220], n: 5 },
    ],
    '3A': [
      { type: 'coins', path: [254, 272, 296, 274, 324, 277, 352, 281, 348, 294], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [49, 56, 44, 81, 60, 112, 72, 138, 84, 168], n: 5 },
    ],
  },
  'egypt-3': {
    '1': [
      { type: 'coins', path: [120, 220, 130, 207, 143, 175, 156, 146, 168, 120], n: 5 },
    ],
    '2': [
      { type: 'coins', path: [356, 181, 327, 178, 296, 181, 269, 196, 246, 218], n: 5 },
      { type: 'coins', path: [147, 293, 143, 321, 138, 351, 134, 383, 130, 415], n: 5 },
    ],
    '4': [
      { type: 'coins', path: [310, 307, 320, 278, 330, 246, 340, 217, 354, 184], n: 5 },
      { type: 'jar', x: 270, y: 190 },
    ],
    '3A': [
      { type: 'coins', path: [357, 367, 340, 343, 317, 325, 287, 327, 264, 348], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [265, 43, 236, 49, 208, 57, 180, 66, 152, 77], n: 5 },
    ],
  },
  'egypt-4': {
    '1': [
      { type: 'coins', path: [54, 297, 48, 289, 77, 286, 106, 293, 135, 308], n: 5 },
      { type: 'jar', x: 250, y: 250 },
    ],
    '2': [
      { type: 'coins', path: [356, 319, 356, 350, 356, 384, 355, 421, 355, 461], n: 5 },
      { type: 'coins', path: [253, 132, 247, 165, 242, 193, 238, 224, 233, 258], n: 5 },
    ],
    '4': [
      { type: 'coins', path: [345, 301, 347, 330, 350, 360, 353, 391, 355, 424], n: 5 },
    ],
    '3A': [
      { type: 'coins', path: [354, 281, 341, 310, 335, 337, 330, 366, 325, 399], n: 5 },
    ],
    '3B': [
      { type: 'coins', path: [45, 203, 61, 229, 70, 257, 78, 285, 85, 319], n: 5 },
    ],
  },
  'egypt-5': {
    'B': [
      { type: 'coins', path: [45, 131, 65, 111, 88, 95, 97, 106, 110, 82], n: 5 },
      { type: 'coins', path: [291, 417, 258, 424, 224, 435, 190, 449, 156, 466], n: 5 },
      { type: 'coins', path: [112, 398, 134, 370, 156, 344, 177, 322, 199, 302], n: 5 },
      { type: 'coins', path: [320, 183, 326, 213, 333, 244, 339, 278, 346, 312], n: 5 },
      { type: 'jar', x: 250, y: 330, coins: 8 },
    ],
  },
};

/** Le niveau, avec ses pièces et ses jarres. */
export function withCoins(load: () => LevelDef): () => LevelDef {
  return () => {
    const def = load();
    const lay = COIN_LAYOUT[def.id];
    if (!lay) return def;
    for (const s of def.sections) for (const r of s.rooms) r.elements.push(...(lay[r.id] ?? []));
    return def;
  };
}
