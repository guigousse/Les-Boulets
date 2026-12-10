/**
 * Les boulets captifs sont tous uniques : silhouette, pelage, regard et tenue.
 * La tenue suit le thème du monde (aztèque, égyptien, médiéval, vapeur, futur).
 * Les boulets des niveaux existants sont dessinés à la main ; ceux des niveaux
 * à venir reçoivent une apparence générée, déterministe et propre à leur monde.
 */
import type { LevelDef } from './types';

export type BodyShape = 'round' | 'tall' | 'wide' | 'small';
export type FurStyle = 'spiky' | 'soft' | 'curly' | 'shaggy';
export type EyeStyle = 'round' | 'big' | 'sleepy' | 'tiny';

export const OUTFITS = {
  aztec: ['plumes', 'quetzal', 'jaguar', 'jade', 'sun-crown', 'poncho', 'warrior', 'priest'],
  egypt: ['nemes', 'scarab', 'kohl'],
  medieval: ['hood', 'crown', 'jester'],
  steam: ['tophat', 'goggles'],
  future: ['visor', 'antenna'],
} as const;
export type WorldTheme = keyof typeof OUTFITS;
export type Outfit = (typeof OUTFITS)[WorldTheme][number] | 'knight';

export interface CharacterLook {
  fur: string;
  furLight: string;
  furDark: string;
  shape: BodyShape;
  furStyle: FurStyle;
  eyes: EyeStyle;
  outfit: Outfit;
  /** Couleur principale de la tenue. */
  accent: string;
}

export interface BouletCharacter {
  name: string;
  /** Petite phrase de présentation. */
  bio: string;
  look: CharacterLook;
}

/** Pelages : du marron classique au roux, au caramel et au chocolat. */
const FURS: [string, string, string][] = [
  ['#6e3f1f', '#9a6136', '#3d2210'], // châtaigne
  ['#a0612a', '#cf8a45', '#5a3010'], // caramel
  ['#4a2a18', '#6e4430', '#24130a'], // chocolat
  ['#b4552a', '#e07a44', '#5e2612'], // roux
  ['#8a7058', '#b49a80', '#4a3a2a'], // grisonnant
  ['#c89a5a', '#ecc58a', '#6a4a20'], // sable
];
const fur = (i: number): Pick<CharacterLook, 'fur' | 'furLight' | 'furDark'> => {
  const [a, b, c] = FURS[i % FURS.length]!;
  return { fur: a, furLight: b, furDark: c };
};

const C: Record<string, Record<string, BouletCharacter>> = {
  'aztec-1': {
    b1: {
      name: 'Tlaco',
      bio: 'Porte fièrement la coiffe de plumes de son clan.',
      look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'plumes', accent: '#2fb5a3' },
    },
    b2: {
      name: 'Citlali',
      bio: 'Fille du soleil, sa couronne brille même la nuit.',
      look: { ...fur(5), shape: 'small', furStyle: 'soft', eyes: 'big', outfit: 'sun-crown', accent: '#ffc23a' },
    },
    b3: {
      name: 'Ocelotl',
      bio: 'Guerrier jaguar, grimpe aux terrasses sans effort.',
      look: { ...fur(3), shape: 'wide', furStyle: 'shaggy', eyes: 'tiny', outfit: 'jaguar', accent: '#e8a53a' },
    },
    b4: {
      name: 'Xochi',
      bio: 'Grande prêtresse des flammes, un peu endormie.',
      look: { ...fur(2), shape: 'tall', furStyle: 'curly', eyes: 'sleepy', outfit: 'priest', accent: '#1f9e95' },
    },
  },
  'aztec-2': {
    b1: {
      name: 'Atl',
      bio: 'Plongeur des bassins, toujours une plume de quetzal au vent.',
      look: { ...fur(1), shape: 'tall', furStyle: 'soft', eyes: 'round', outfit: 'quetzal', accent: '#2fbf5a' },
    },
    b2: {
      name: 'Chalchi',
      bio: 'Collectionne les perles de jade du fond des canaux.',
      look: { ...fur(4), shape: 'round', furStyle: 'curly', eyes: 'big', outfit: 'jade', accent: '#3fcf8e' },
    },
    b3: {
      name: 'Tepoz',
      bio: 'Tisse des ponchos aux couleurs des cascades.',
      look: { ...fur(0), shape: 'wide', furStyle: 'soft', eyes: 'sleepy', outfit: 'poncho', accent: '#d8402a' },
    },
    b4: {
      name: 'Yaotl',
      bio: 'Peinture de guerre et plume d’aigle : rien ne l’arrête.',
      look: { ...fur(3), shape: 'small', furStyle: 'spiky', eyes: 'tiny', outfit: 'warrior', accent: '#d8402a' },
    },
  },
  'aztec-3': {
    b1: {
      name: 'Itztli',
      bio: 'Né dans la grotte noire, sa couronne reflète la lueur des miroirs.',
      look: { ...fur(2), shape: 'wide', furStyle: 'curly', eyes: 'big', outfit: 'sun-crown', accent: '#b48aff' },
    },
    b2: {
      name: 'Tezca',
      bio: 'Jaguar d’obsidienne, il voit à travers chaque miroir.',
      look: { ...fur(4), shape: 'tall', furStyle: 'spiky', eyes: 'sleepy', outfit: 'jaguar', accent: '#5a4ab0' },
    },
    b3: {
      name: 'Mazatl',
      bio: 'Le plus rapide de la cascade, une plume toujours au vent.',
      look: { ...fur(1), shape: 'small', furStyle: 'shaggy', eyes: 'round', outfit: 'quetzal', accent: '#7a5ae0' },
    },
    b4: {
      name: 'Coatl',
      bio: 'Gardien du sanctuaire, peint aux couleurs de la nuit.',
      look: { ...fur(5), shape: 'round', furStyle: 'soft', eyes: 'tiny', outfit: 'warrior', accent: '#7a5ae0' },
    },
  },
  'aztec-4': {
    b1: {
      name: 'Pochtli',
      bio: 'Marchand de tissus, il ne quitte jamais son plus beau poncho.',
      look: { ...fur(3), shape: 'round', furStyle: 'curly', eyes: 'big', outfit: 'poncho', accent: '#2fb5a3' },
    },
    b2: {
      name: 'Tlatoa',
      bio: 'Crieur du marché, sa coiffe se voit d’une allée à l’autre.',
      look: { ...fur(4), shape: 'wide', furStyle: 'soft', eyes: 'sleepy', outfit: 'plumes', accent: '#ff8a3a' },
    },
    b3: {
      name: 'Huitzi',
      bio: 'Petit colibri du marché, couvert de perles de jade.',
      look: { ...fur(5), shape: 'tall', furStyle: 'spiky', eyes: 'round', outfit: 'jade', accent: '#2fcf6e' },
    },
    b4: {
      name: 'Momoxtli',
      bio: 'Doyenne des marchands de plumes, sage et un peu sourde.',
      look: { ...fur(1), shape: 'wide', furStyle: 'shaggy', eyes: 'tiny', outfit: 'priest', accent: '#d8402a' },
    },
  },
  'aztec-5': {
    kb1: {
      name: 'Chevalier Brise-Roc',
      bio: 'Retenu par le Serpent de Jade, il brise tout sur son passage.',
      look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'round', outfit: 'knight', accent: '#d9a441' },
    },
  },
  'egypt-1': {
    b1: {
      name: 'Neferbou',
      bio: 'Princesse des dunes, ne quitte jamais son némès.',
      look: { ...fur(0), shape: 'small', furStyle: 'soft', eyes: 'big', outfit: 'nemes', accent: '#3a6ad8' },
    },
    b2: {
      name: 'Ramboulès',
      bio: 'Se prend pour un pharaon. Personne n’ose le contredire.',
      look: { ...fur(3), shape: 'wide', furStyle: 'spiky', eyes: 'round', outfit: 'nemes', accent: '#e0b030' },
    },
    b3: {
      name: 'Sétou',
      bio: 'Gardien du puits de sable, d’humeur toujours égale.',
      look: { ...fur(4), shape: 'round', furStyle: 'shaggy', eyes: 'sleepy', outfit: 'scarab', accent: '#2fb5a3' },
    },
    b4: {
      name: 'Tiyi',
      bio: 'Danseuse du désert, fardée jusqu’aux oreilles.',
      look: { ...fur(5), shape: 'tall', furStyle: 'curly', eyes: 'big', outfit: 'kohl', accent: '#3a6ad8' },
    },
  },
  'egypt-2': {
    b1: {
      name: 'Khéops',
      bio: 'Rêve de bâtir la plus grande pyramide de boulets.',
      look: { ...fur(1), shape: 'tall', furStyle: 'soft', eyes: 'tiny', outfit: 'nemes', accent: '#2fb5a3' },
    },
    b2: {
      name: 'Hapi',
      bio: 'Né sur les rives du Nil, il nage mieux qu’il ne roule.',
      look: { ...fur(2), shape: 'round', furStyle: 'curly', eyes: 'round', outfit: 'scarab', accent: '#3a6ad8' },
    },
    b3: {
      name: 'Nebou',
      bio: 'Compte les sacs de blé du grenier, un par un.',
      look: { ...fur(0), shape: 'wide', furStyle: 'shaggy', eyes: 'tiny', outfit: 'kohl', accent: '#e0b030' },
    },
    b4: {
      name: 'Mérit',
      bio: 'Fleur de lotus, elle sent bon même en cage.',
      look: { ...fur(3), shape: 'small', furStyle: 'curly', eyes: 'sleepy', outfit: 'kohl', accent: '#2fb5a3' },
    },
  },
  'egypt-3': {
    b1: {
      name: 'Khepri',
      bio: 'Pousse le soleil chaque matin, comme les scarabées.',
      look: { ...fur(2), shape: 'small', furStyle: 'spiky', eyes: 'big', outfit: 'scarab', accent: '#e0b030' },
    },
    b2: {
      name: 'Ahmosé',
      bio: 'Astronome royal, lit l’avenir dans les rayons de Râ.',
      look: { ...fur(4), shape: 'tall', furStyle: 'soft', eyes: 'round', outfit: 'kohl', accent: '#3a6ad8' },
    },
    b3: {
      name: 'Iset',
      bio: 'Garde les miroirs du temple, toujours bien polie.',
      look: { ...fur(5), shape: 'round', furStyle: 'soft', eyes: 'tiny', outfit: 'scarab', accent: '#2fb5a3' },
    },
    b4: {
      name: 'Djéser',
      bio: 'Architecte bougon, il a dessiné cette chambre (et s’y est enfermé).',
      look: { ...fur(1), shape: 'wide', furStyle: 'curly', eyes: 'sleepy', outfit: 'nemes', accent: '#3a6ad8' },
    },
  },
  'egypt-4': {
    b1: {
      name: 'Thoutou',
      bio: 'Scribe à tête d’ibis, retourne les sabliers par habitude.',
      look: { ...fur(0), shape: 'tall', furStyle: 'shaggy', eyes: 'big', outfit: 'scarab', accent: '#3a6ad8' },
    },
    b2: {
      name: 'Bastet',
      bio: 'Mi-boulet, mi-chat, retombe toujours sur ses pattes.',
      look: { ...fur(3), shape: 'round', furStyle: 'soft', eyes: 'sleepy', outfit: 'kohl', accent: '#e0b030' },
    },
    b3: {
      name: 'Pépi',
      bio: 'Plus petit des tailleurs d’obélisques, plus grand des râleurs.',
      look: { ...fur(2), shape: 'small', furStyle: 'shaggy', eyes: 'round', outfit: 'nemes', accent: '#2fb5a3' },
    },
    b4: {
      name: 'Hatchepsout',
      bio: 'Reine bâtisseuse, elle a gardé sa fausse barbe.',
      look: { ...fur(5), shape: 'wide', furStyle: 'soft', eyes: 'big', outfit: 'nemes', accent: '#e0b030' },
    },
  },
  'egypt-5': {
    kb2: {
      name: 'Chevalier Tonnerre',
      bio: 'Enchaîné au Sphinx mécanique, sa secousse fait trembler le désert.',
      look: { ...fur(3), shape: 'wide', furStyle: 'spiky', eyes: 'round', outfit: 'knight', accent: '#5fc6e8' },
    },
  },
  'medieval-1': {
    b1: {
      name: 'Perceboule',
      bio: 'Guetteur des remparts, il sonne la cloche au moindre nuage.',
      look: { ...fur(0), shape: 'tall', furStyle: 'soft', eyes: 'round', outfit: 'hood', accent: '#2f7a3a' },
    },
    b2: {
      name: 'Dame Ysolde',
      bio: 'Châtelaine têtue, elle a juré de ne jamais lever le pont pour personne.',
      look: { ...fur(5), shape: 'round', furStyle: 'curly', eyes: 'big', outfit: 'crown', accent: '#c0392b' },
    },
    b3: {
      name: 'Triboulet',
      bio: 'Bouffon des créneaux, il jongle avec les boulets de catapulte.',
      look: { ...fur(1), shape: 'small', furStyle: 'spiky', eyes: 'big', outfit: 'jester', accent: '#7a4ad8' },
    },
    b4: {
      name: 'Gauvin',
      bio: 'Archer du chemin de ronde, toujours une flèche d’avance.',
      look: { ...fur(2), shape: 'wide', furStyle: 'shaggy', eyes: 'sleepy', outfit: 'hood', accent: '#6a4a2a' },
    },
  },
  'medieval-2': {
    b1: {
      name: 'Maître Enclume',
      bio: 'Forgeron bourru, il bat le fer tant qu’il est chaud.',
      look: { ...fur(2), shape: 'wide', furStyle: 'shaggy', eyes: 'tiny', outfit: 'hood', accent: '#3a3a3a' },
    },
    b2: {
      name: 'Braisette',
      bio: 'Souffle sur les braises plus fort que le grand soufflet.',
      look: { ...fur(3), shape: 'small', furStyle: 'spiky', eyes: 'round', outfit: 'jester', accent: '#e0701a' },
    },
    b3: {
      name: 'Roi Tisonnier',
      bio: 'Il s’est forgé lui-même sa couronne, un peu de travers.',
      look: { ...fur(4), shape: 'round', furStyle: 'soft', eyes: 'sleepy', outfit: 'crown', accent: '#ffc23a' },
    },
    b4: {
      name: 'Escarbille',
      bio: 'Apprentie de la forge, elle a les moustaches roussies.',
      look: { ...fur(1), shape: 'tall', furStyle: 'curly', eyes: 'big', outfit: 'hood', accent: '#a83a1a' },
    },
  },
  'medieval-3': {
    b1: {
      name: 'Frère Héraut',
      bio: 'Héraut du tournoi, il annonce les chevaliers… et se trompe de nom.',
      look: { ...fur(4), shape: 'round', furStyle: 'soft', eyes: 'tiny', outfit: 'hood', accent: '#5a3e2a' },
    },
    b2: {
      name: 'Mahaut',
      bio: 'Reine du tournoi, elle remet la couronne de laurier au vainqueur.',
      look: { ...fur(5), shape: 'tall', furStyle: 'curly', eyes: 'round', outfit: 'crown', accent: '#4a8a6a' },
    },
    b3: {
      name: 'Plumeau',
      bio: 'Bouffon de la tribune, il fait rire même les chevaliers.',
      look: { ...fur(0), shape: 'small', furStyle: 'shaggy', eyes: 'big', outfit: 'jester', accent: '#3a6ad8' },
    },
    b4: {
      name: 'Dame Écu',
      bio: 'Écuyère, elle polit les armures jusqu’à s’y voir.',
      look: { ...fur(3), shape: 'wide', furStyle: 'soft', eyes: 'sleepy', outfit: 'hood', accent: '#2a2a5a' },
    },
  },
  'medieval-4': {
    b1: {
      name: 'Bertrand',
      bio: 'Prisonnier modèle, il a creusé un tunnel… vers le donjon d’à côté.',
      look: { ...fur(1), shape: 'wide', furStyle: 'spiky', eyes: 'round', outfit: 'hood', accent: '#5a5a6a' },
    },
    b2: {
      name: 'Prince Cachot',
      bio: 'Héritier enfermé depuis si longtemps qu’il a oublié son royaume.',
      look: { ...fur(2), shape: 'tall', furStyle: 'soft', eyes: 'sleepy', outfit: 'crown', accent: '#3a5a8a' },
    },
    b3: {
      name: 'Grelot',
      bio: 'Ses clochettes ont réveillé tous les gardes du donjon.',
      look: { ...fur(5), shape: 'round', furStyle: 'curly', eyes: 'big', outfit: 'jester', accent: '#c0392b' },
    },
    b4: {
      name: 'Guenièvre',
      bio: 'Reine des oubliettes, elle connaît chaque passage secret.',
      look: { ...fur(4), shape: 'small', furStyle: 'shaggy', eyes: 'round', outfit: 'crown', accent: '#7a4ad8' },
    },
  },
  'medieval-5': {
    kb3: {
      name: 'Chevalier Aimant',
      bio: 'Enchaîné au Dragon d’Airain, il attire à lui tout ce qui brille.',
      look: { ...fur(0), shape: 'wide', furStyle: 'soft', eyes: 'round', outfit: 'knight', accent: '#c46ae0' },
    },
  },
  'steam-1': {
    b1: {
      name: 'Chef de Gare Boulon',
      bio: 'Siffle chaque départ… même quand aucun train ne part.',
      look: { ...fur(0), shape: 'tall', furStyle: 'soft', eyes: 'round', outfit: 'tophat', accent: '#3a2a1a' },
    },
    b2: {
      name: 'Escarbille',
      bio: 'Tombée d’une locomotive, elle sent encore le charbon.',
      look: { ...fur(3), shape: 'small', furStyle: 'spiky', eyes: 'big', outfit: 'goggles', accent: '#b87333' },
    },
    b3: {
      name: 'Monsieur Horaire',
      bio: 'Ponctuel à la seconde près, il est en retard depuis trois jours.',
      look: { ...fur(4), shape: 'round', furStyle: 'curly', eyes: 'sleepy', outfit: 'tophat', accent: '#6a2a3a' },
    },
    b4: {
      name: 'Vapeurette',
      bio: 'Elle s’amuse à faire des ronds de fumée avec les jets du quai.',
      look: { ...fur(5), shape: 'wide', furStyle: 'shaggy', eyes: 'tiny', outfit: 'goggles', accent: '#4a6a5a' },
    },
  },
  'steam-2': {
    b1: {
      name: 'Plombier Rivet',
      bio: 'A posé tous les tuyaux de la ville, et s’y est perdu.',
      look: { ...fur(1), shape: 'wide', furStyle: 'curly', eyes: 'round', outfit: 'goggles', accent: '#6a6a6a' },
    },
    b2: {
      name: 'Madame Siphon',
      bio: 'Elle entend chaque glouglou des canalisations.',
      look: { ...fur(2), shape: 'tall', furStyle: 'soft', eyes: 'big', outfit: 'tophat', accent: '#7a3a6a' },
    },
    b3: {
      name: 'Clapet',
      bio: 'Ouvre et ferme sa bouche comme une soupape.',
      look: { ...fur(4), shape: 'small', furStyle: 'shaggy', eyes: 'round', outfit: 'goggles', accent: '#c08a2a' },
    },
    b4: {
      name: 'Baron Manomètre',
      bio: 'Mesure la pression de tout le monde, sauf la sienne.',
      look: { ...fur(0), shape: 'round', furStyle: 'spiky', eyes: 'sleepy', outfit: 'tophat', accent: '#2a3a5a' },
    },
  },
  'steam-3': {
    b1: {
      name: 'Ressort',
      bio: 'Ne tient pas en place : boing, boing, boing.',
      look: { ...fur(3), shape: 'tall', furStyle: 'curly', eyes: 'big', outfit: 'goggles', accent: '#8a5a2a' },
    },
    b2: {
      name: 'Contremaîtresse Bielle',
      bio: 'Elle compte les coups de piston à voix haute.',
      look: { ...fur(5), shape: 'round', furStyle: 'soft', eyes: 'tiny', outfit: 'tophat', accent: '#5a2a2a' },
    },
    b3: {
      name: 'Petit Écrou',
      bio: 'Si petit qu’il a roulé sous la chaîne de montage.',
      look: { ...fur(2), shape: 'small', furStyle: 'spiky', eyes: 'sleepy', outfit: 'goggles', accent: '#3a5a7a' },
    },
    b4: {
      name: 'Graisseur Gaston',
      bio: 'Ses moustaches luisent d’huile de machine.',
      look: { ...fur(1), shape: 'wide', furStyle: 'shaggy', eyes: 'round', outfit: 'tophat', accent: '#2a4a2a' },
    },
  },
  'steam-4': {
    b1: {
      name: 'Capitaine Nuage',
      bio: 'Commande le dirigeable… depuis le hamac.',
      look: { ...fur(4), shape: 'wide', furStyle: 'soft', eyes: 'big', outfit: 'tophat', accent: '#1a2a4a' },
    },
    b2: {
      name: 'Hélice',
      bio: 'Tourne sur elle-même quand elle est contente.',
      look: { ...fur(0), shape: 'small', furStyle: 'curly', eyes: 'round', outfit: 'goggles', accent: '#c04a2a' },
    },
    b3: {
      name: 'Lady Montgolfière',
      bio: 'Toujours la tête dans les nuages, et fière de l’être.',
      look: { ...fur(3), shape: 'tall', furStyle: 'shaggy', eyes: 'sleepy', outfit: 'tophat', accent: '#a07ad0' },
    },
    b4: {
      name: 'Mousse Barnabé',
      bio: 'Le plus jeune de l’équipage a le mal de l’air.',
      look: { ...fur(5), shape: 'round', furStyle: 'spiky', eyes: 'tiny', outfit: 'goggles', accent: '#2a8a8a' },
    },
  },
  'steam-5': {
    kb4: {
      name: 'Chevalier Vapeur',
      bio: 'Enchaîné au Colosse à Vapeur, il souffle plus fort que la chaudière.',
      look: { ...fur(2), shape: 'wide', furStyle: 'spiky', eyes: 'big', outfit: 'knight', accent: '#e8a24a' },
    },
  },
  'future-1': {
    b1: {
      name: 'Orbi',
      bio: 'Né en apesanteur, il ne sait toujours pas ce qu’est « en bas ».',
      look: { ...fur(5), shape: 'round', furStyle: 'soft', eyes: 'big', outfit: 'visor', accent: '#5fe8ff' },
    },
    b2: {
      name: 'Commandante Zénith',
      bio: 'Elle salue chaque satellite qui passe devant le hublot.',
      look: { ...fur(1), shape: 'tall', furStyle: 'spiky', eyes: 'tiny', outfit: 'antenna', accent: '#ff4dd8' },
    },
    b3: {
      name: 'Quark',
      bio: 'Toujours en deux endroits à la fois, jamais à l’heure.',
      look: { ...fur(3), shape: 'small', furStyle: 'curly', eyes: 'round', outfit: 'antenna', accent: '#a0ff5a' },
    },
    b4: {
      name: 'Lunette',
      bio: 'Elle collectionne les poussières d’étoiles.',
      look: { ...fur(4), shape: 'wide', furStyle: 'shaggy', eyes: 'big', outfit: 'visor', accent: '#ffb84d' },
    },
  },
  'future-2': {
    b1: {
      name: 'Docteur Chlorophylle',
      bio: 'Fait pousser des tomates sur la Lune.',
      look: { ...fur(2), shape: 'tall', furStyle: 'curly', eyes: 'sleepy', outfit: 'visor', accent: '#6aff9a' },
    },
    b2: {
      name: 'Pousse',
      bio: 'Plantée là par erreur, elle a pris racine.',
      look: { ...fur(0), shape: 'small', furStyle: 'soft', eyes: 'tiny', outfit: 'antenna', accent: '#7affd8' },
    },
    b3: {
      name: 'Arrosoir-3000',
      bio: 'Robot jardinier adopté par les boulets, ou l’inverse.',
      look: { ...fur(5), shape: 'wide', furStyle: 'spiky', eyes: 'big', outfit: 'antenna', accent: '#3a8aff' },
    },
    b4: {
      name: 'Fleur de Plasma',
      bio: 'Elle brille dans le noir, surtout quand elle rit.',
      look: { ...fur(3), shape: 'round', furStyle: 'shaggy', eyes: 'round', outfit: 'visor', accent: '#ff5a8a' },
    },
  },
  'future-3': {
    b1: {
      name: 'Professeur Qubit',
      bio: 'Il est à la fois sûr et pas sûr de tout.',
      look: { ...fur(4), shape: 'tall', furStyle: 'soft', eyes: 'tiny', outfit: 'antenna', accent: '#c07aff' },
    },
    b2: {
      name: 'Photon',
      bio: 'Va si vite qu’on ne le voit qu’après son passage.',
      look: { ...fur(1), shape: 'small', furStyle: 'spiky', eyes: 'round', outfit: 'visor', accent: '#fff05a' },
    },
    b3: {
      name: 'Intrication',
      bio: 'Partout où elle va, son jumeau la suit.',
      look: { ...fur(2), shape: 'round', furStyle: 'curly', eyes: 'big', outfit: 'antenna', accent: '#4dfff0' },
    },
    b4: {
      name: 'Monsieur Paradoxe',
      bio: 'Il est arrivé avant d’être parti.',
      look: { ...fur(0), shape: 'wide', furStyle: 'shaggy', eyes: 'sleepy', outfit: 'visor', accent: '#ff7a3a' },
    },
  },
  'future-4': {
    b1: {
      name: 'Néonne',
      bio: 'Son pelage change de couleur avec les enseignes.',
      look: { ...fur(3), shape: 'tall', furStyle: 'shaggy', eyes: 'big', outfit: 'visor', accent: '#ff3ab0' },
    },
    b2: {
      name: 'Pixel',
      bio: 'Se déplace par petits sauts carrés.',
      look: { ...fur(5), shape: 'small', furStyle: 'spiky', eyes: 'tiny', outfit: 'antenna', accent: '#3aff7a' },
    },
    b3: {
      name: 'Hacker Bzz',
      bio: 'A piraté les drones… qui l’ont enfermé.',
      look: { ...fur(2), shape: 'wide', furStyle: 'soft', eyes: 'round', outfit: 'visor', accent: '#3ad0ff' },
    },
    b4: {
      name: 'Madame Hologramme',
      bio: 'On n’est jamais sûr qu’elle soit vraiment là.',
      look: { ...fur(1), shape: 'round', furStyle: 'curly', eyes: 'sleepy', outfit: 'antenna', accent: '#d0ff3a' },
    },
  },
  'future-5': {
    kb5: {
      name: 'Chevalier Nova',
      bio: 'Prisonnier de l’Intelligence Geôlière, il porte en lui la lumière d’une étoile.',
      look: { ...fur(4), shape: 'tall', furStyle: 'soft', eyes: 'round', outfit: 'knight', accent: '#3ef0c8' },
    },
  },
};

const NAMES: Record<WorldTheme, string[]> = {
  aztec: ['Itzel', 'Nahui', 'Coyol', 'Tochtli', 'Mixtli', 'Ehecatl'],
  egypt: ['Neferbou', 'Khéops', 'Ramboulès', 'Nebou', 'Tiyi', 'Sétou'],
  medieval: ['Perceboule', 'Guenièvre', 'Bertrand', 'Ysolde', 'Gauvin', 'Mahaut'],
  steam: ['Boulon', 'Pistonne', 'Rouage', 'Valve', 'Fumerolle', 'Bielle'],
  future: ['Zéphyr-9', 'Nova', 'Orbi', 'Pixel', 'Quark', 'Ion'],
};
const ACCENTS: Record<WorldTheme, string[]> = {
  aztec: ['#2fb5a3', '#d8402a', '#ffc23a'],
  egypt: ['#3a6ad8', '#e0b030', '#2fb5a3'],
  medieval: ['#2f7a3a', '#c0392b', '#7a4ad8'],
  steam: ['#3a2a1a', '#b87333', '#6a6a6a'],
  future: ['#5fe8ff', '#ff4dd8', '#a0ff5a'],
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Monde d'un niveau, d'après son identifiant (« aztec-2 » → aztec). */
export function themeOf(levelId: string): WorldTheme {
  const w = levelId.split('-')[0] ?? '';
  return (w in OUTFITS ? w : 'aztec') as WorldTheme;
}

const SHAPES: BodyShape[] = ['round', 'tall', 'wide', 'small'];
const STYLES: FurStyle[] = ['spiky', 'soft', 'curly', 'shaggy'];
const EYES: EyeStyle[] = ['round', 'big', 'sleepy', 'tiny'];

/** Le personnage d'un boulet donné d'un niveau donné. */
export function characterFor(levelId: string, bouletId: string): BouletCharacter {
  const hit = C[levelId]?.[bouletId];
  if (hit) return hit;
  const theme = themeOf(levelId);
  const h = hash(`${levelId}/${bouletId}`);
  const pick = <T,>(list: readonly T[], shift: number): T => list[(h >>> shift) % list.length]!;
  return {
    name: pick(NAMES[theme], 0),
    bio: 'Un boulet captif qui n’attend que vous.',
    look: {
      ...fur(h >>> 3),
      shape: pick(SHAPES, 6),
      furStyle: pick(STYLES, 9),
      eyes: pick(EYES, 12),
      outfit: pick(OUTFITS[theme], 15),
      accent: pick(ACCENTS[theme], 18),
    },
  };
}

/** Identifiants des boulets d'un niveau, dans l'ordre où on les rencontre. */
export function levelBouletIds(def: LevelDef): string[] {
  const ids: string[] = [];
  for (const s of def.sections)
    for (const r of s.rooms)
      for (const e of r.elements) {
        if (e.type === 'cage') ids.push(e.bouletId);
        if (e.type === 'boss') ids.push(e.boss.bouletId);
      }
  return ids;
}

/** Les personnages faits main (pour les tests d'unicité). */
export function handmadeCharacters(): { levelId: string; bouletId: string; c: BouletCharacter }[] {
  return Object.entries(C).flatMap(([levelId, m]) => Object.entries(m).map(([bouletId, c]) => ({ levelId, bouletId, c })));
}
