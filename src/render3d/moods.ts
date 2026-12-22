/**
 * Ambiances lumineuses : l'heure du jour de chaque section. Le soleil change
 * de place, de hauteur et de couleur ; les ombres prennent la teinte du ciel.
 */
import * as THREE from 'three';
import type { Ambience } from '../data/types';
import { halo } from './kit';

export interface Mood {
  name: string;
  /** D'où vient la lumière (x, hauteur, z vers le joueur). */
  from: [number, number, number];
  sun: string;
  power: number;
  /** Teinte et force des ombres : lumière du ciel, puis rebond du sol. */
  sky: string;
  bounce: string;
  ambient: number;
  /** Contre-jour doux, à l'opposé du soleil. */
  rim: string;
  rimPower: number;
  /** Éclat des torches sur le plateau (75 = maximum). */
  torch: number;
  /** Voile coloré sur les bords de l'image. */
  haze: string;
}

const SUNRISE: Mood = { name: 'Lever de soleil', from: [-1, 0.72, 0.3], sun: '#ffdcc0', power: 3.2, sky: '#ffc4dc', bounce: '#9a78c8', ambient: 0.8, rim: '#ff9ac0', rimPower: 0.35, torch: 26, haze: '255,150,130' };
const MORNING: Mood = { name: 'Matinée', from: [-0.75, 1.05, 0.4], sun: '#fff0c4', power: 3, sky: '#c4ecff', bounce: '#6a9a80', ambient: 0.85, rim: '#a0f0d0', rimPower: 0.3, torch: 14, haze: '30,90,70' };
const NOON: Mood = { name: 'Plein soleil', from: [-0.7, 1.3, 0.35], sun: '#fffaf0', power: 3.4, sky: '#bfe0ff', bounce: '#a89070', ambient: 0.68, rim: '#ffe6b0', rimPower: 0.25, torch: 8, haze: '60,50,90' };
const SUNSET: Mood = { name: 'Coucher de soleil', from: [1, 0.74, 0.22], sun: '#ffc890', power: 3.3, sky: '#c090ff', bounce: '#a04a70', ambient: 0.85, rim: '#ff6a8a', rimPower: 0.45, torch: 44, haze: '110,20,80' };
const DUSK: Mood = { name: 'Crépuscule', from: [1, 0.85, 0.1], sun: '#ff9ab0', power: 2.3, sky: '#8a90ff', bounce: '#6a4aa0', ambient: 1.05, rim: '#7aa0ff', rimPower: 0.5, torch: 60, haze: '40,20,100' };
const NIGHT: Mood = { name: 'Clair de lune', from: [-0.75, 1.1, -0.15], sun: '#b8ccff', power: 2.7, sky: '#7a78f0', bounce: '#5a3a90', ambient: 1.05, rim: '#c080ff', rimPower: 0.55, torch: 75, haze: '14,8,50' };

const BY: Partial<Record<Ambience, Mood>> = {
  dawn: SUNRISE,
  jungle: MORNING,
  lagoon: MORNING,
  market: NOON,
  blaze: SUNSET,
  dusk: DUSK,
  obsidian: NIGHT,
};
export const moodOf = (a: Ambience): Mood => BY[a] ?? NOON;

/** Éclairage de la scène ; il glisse d'une ambiance à l'autre. */
export class Lights {
  private sun = new THREE.DirectionalLight();
  private rim = new THREE.DirectionalLight();
  private sky = new THREE.HemisphereLight();
  private torches = [0, 1].map(() => halo());
  private dir = new THREE.Vector3();
  private torch = 0;
  haze = new THREE.Color();

  constructor(scene: THREE.Scene) {
    const s = this.sun.shadow;
    this.sun.castShadow = true;
    s.mapSize.set(1536, 1536);
    // L'axe vertical de la carte d'ombre suit la longueur du plateau.
    s.camera.up.set(0, 0, -1);
    s.camera.left = -370;
    s.camera.right = 370;
    s.camera.top = 560;
    s.camera.bottom = -560;
    s.camera.near = 50;
    s.camera.far = 1700;
    s.bias = -0.0005;
    s.normalBias = 1;
    s.radius = 2;
    scene.add(this.sun, this.sun.target, this.rim, this.rim.target, this.sky, ...this.torches.map((t) => t.mesh));
  }

  /** `k` : part du chemin vers la nouvelle ambiance (1 = tout de suite). */
  update(m: Mood, k: number, z: number, roomY: number, time: number): void {
    const c = new THREE.Color();
    this.sun.color.lerp(c.set(m.sun), k);
    this.rim.color.lerp(c.set(m.rim), k);
    this.sky.color.lerp(c.set(m.sky), k);
    this.sky.groundColor.lerp(c.set(m.bounce), k);
    const [r, g, b] = m.haze.split(',').map(Number) as [number, number, number];
    this.haze.lerp(c.setRGB(r, g, b), k);
    const go = (a: number, to: number): number => a + (to - a) * k;
    this.sun.intensity = go(this.sun.intensity, m.power);
    this.rim.intensity = go(this.rim.intensity, m.rimPower);
    this.sky.intensity = go(this.sky.intensity, m.ambient);
    this.torch = go(this.torch, m.torch);
    this.dir.lerp(new THREE.Vector3(...m.from).normalize(), k);
    const d = this.dir.clone().normalize();
    this.sun.target.position.set(200, 0, z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(d, 850);
    this.rim.target.position.copy(this.sun.target.position);
    this.rim.position.set(200 - d.x * 500, 260, z - 300);
    this.torches.forEach((t, i) => {
      const k = 1 + Math.sin(time * 9 + i * 2) * 0.07 + Math.sin(time * 23 + i) * 0.04;
      t.mesh.position.set(i ? 372 : 28, 1, roomY + 286);
      t.mesh.scale.setScalar(118 * k);
      t.set('#ff8a2a', (this.torch / 75) * k);
    });
  }
}
