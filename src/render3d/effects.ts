/**
 * Effets cartoon dessinés par la puce graphique : volutes de vapeur et de feu,
 * rubans de vent, champs de gravité, barrières, tourbillons et éclats.
 * Tout le mouvement est calculé dans les shaders : rien à recalculer par image.
 */
import * as THREE from 'three';
import type { FxKind } from '../game/entities';

type Uniforms = Record<string, THREE.IUniform>;
const COMMON = /* glsl */ `
  float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
  }
  float cut(float edge, float v) { float a = fwidth(v) + 1e-4; return smoothstep(edge - a, edge + a, v); }
`;
const END = '\n#include <colorspace_fragment>\n}';
const col = (c: string): THREE.IUniform => ({ value: new THREE.Color(c) });

function shader(uniforms: Uniforms, vertexShader: string, fragmentShader: string, side: THREE.Side = THREE.DoubleSide): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: COMMON.replace('float cut(float edge, float v) { float a = fwidth(v) + 1e-4; return smoothstep(edge - a, edge + a, v); }', '') + vertexShader, fragmentShader: COMMON + fragmentShader + END, transparent: true, depthWrite: false, side });
}

/** `n` copies d'une forme, chacune avec quatre nombres au hasard (toujours les mêmes). */
function swarm(base: THREE.BufferGeometry, n: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position!);
  g.instanceCount = n;
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) s.set([(i * 0.618034) % 1, (i + 0.5) / n, (i * 0.754878 + 0.13) % 1, (i * 0.56984 + 0.31) % 1], i * 4);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4));
  return g;
}
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order = 3): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = order;
  return o;
};

interface Jet { y?: number; rise?: number; speed?: number }

/** Volutes à aplats, le long de +x : vapeur blanche ou flammes. */
export class Smoke {
  readonly root = new THREE.Group();
  private u: Uniforms;
  private mesh: THREE.Mesh;
  constructor(kind: 'steam' | 'fire' | 'soot', n = 26) {
    const tones = kind === 'soot' ? ['#b8aca8', '#8a7c80', '#5e5058', '#3c3038'] : ['#ffffff', '#e6ecf4', '#b4c0d4', '#7c88a4'];
    this.u = {
      uT: { value: 0 }, uK: { value: 0 }, uLen: { value: 1 }, uW: { value: new THREE.Vector2() }, uSize: { value: 1 }, uY: { value: 0 }, uRise: { value: 0 }, uSpeed: { value: 1 },
      uFire: { value: kind === 'fire' ? 1 : 0 }, uA: col(tones[0]!), uB: col(tones[1]!), uC: col(tones[2]!), uInk: col(tones[3]!),
    };
    const m = shader(this.u, /* glsl */ `
      attribute vec4 seed;
      uniform float uT, uK, uLen, uSize, uY, uRise, uSpeed;
      uniform vec2 uW;
      varying vec2 vP; varying float vAge, vSeed;
      void main() {
        float c = uT * uSpeed * 0.62 * (0.85 + seed.x * 0.3) + seed.y;
        float life = fract(c), run = floor(c);
        float a = hash(run + seed.z * 17.0), b = hash(run * 1.7 + seed.w * 31.0);
        // Départ vif, puis la volute ralentit en gonflant.
        float d = 1.0 - pow(1.0 - life, 1.7);
        vec3 p = vec3(d * uLen, uY + d * uRise + (b - 0.5) * 8.0 * d, (a * 2.0 - 1.0) * mix(uW.x, uW.y, d) + sin(life * 5.0 + seed.x * 6.28) * 3.0);
        float s = uSize * uK * (0.55 + d * 1.15) * (0.75 + b * 0.5) * smoothstep(0.0, 0.1, life);
        float r = (a - 0.5) * 2.0 * life;
        vP = position.xy; vAge = life; vSeed = a + seed.w;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy * s;
        gl_Position = projectionMatrix * mv;
      }`, /* glsl */ `
      uniform float uFire; uniform vec3 uA, uB, uC, uInk;
      varying vec2 vP; varying float vAge, vSeed;
      void main() {
        float s = vSeed * 20.0;
        // Nuage : un gros rond et cinq bosses ; f vaut 0 au bord, 1 au cœur.
        float f = 1.0 - length(vP) / 0.66;
        for (int i = 0; i < 5; i++) {
          float t = float(i) * 1.257 + s, r = 0.34 + 0.1 * sin(s * 1.3 + float(i) * 2.1);
          f = max(f, 1.0 - length(vP - vec2(cos(t), sin(t)) * 0.56) / r);
        }
        // Dissipation : une bouchée ronde grignote la volute, façon dessin animé.
        vec2 off = vec2(cos(s * 2.0), sin(s * 2.0));
        float bite = smoothstep(0.45, 1.0, vAge) * 2.15;
        float v = min(f, length(vP - off * 1.05) - bite);
        float n = noise(vP * 1.7 + s), d = 1.0 - f;
        if (uFire > 0.5) v = f - smoothstep(0.45, 1.0, vAge) * (0.1 + n * 0.9);
        float alpha = cut(0.0, v);
        if (alpha < 0.01) discard;
        vec3 c = mix(uC, uB, 1.0 - cut(0.98, length(vP - vec2(-0.16, 0.24))));
        c = mix(c, uA, 1.0 - cut(0.68, length(vP - vec2(-0.2, 0.32))));
        c = mix(c, uInk, (1.0 - cut(0.055, v)) * 0.5);
        if (uFire > 0.5) {
          float h = 1.05 - vAge * 1.05 - d * 0.55 + (n - 0.5) * 0.3;
          c = mix(vec3(0.32, 0.03, 0.03), vec3(0.86, 0.09, 0.02), cut(0.06, h));
          c = mix(c, vec3(1.0, 0.27, 0.02), cut(0.24, h));
          c = mix(c, vec3(1.0, 0.62, 0.05), cut(0.42, h));
          c = mix(c, vec3(1.0, 0.95, 0.5), cut(0.62, h));
        }
        gl_FragColor = vec4(c, alpha * (uFire > 0.5 ? 0.97 : 0.93));`);
    this.mesh = mesh(swarm(new THREE.PlaneGeometry(2, 2), n), m);
    this.root.add(this.mesh);
  }
  /** `k` : force ; largeur `w0` au départ, `w1` au bout ; `size` : grosseur des volutes. */
  set(k: number, time: number, len: number, w0: number, w1: number, size: number, o: Jet = {}): void {
    this.mesh.visible = k > 0.02;
    const { y = 18, rise = 0, speed = 1.4 } = o;
    const u = this.u;
    u.uT!.value = time;
    u.uK!.value = k;
    u.uLen!.value = len;
    (u.uW!.value as THREE.Vector2).set(w0, w1);
    u.uSize!.value = size;
    u.uY!.value = y;
    u.uRise!.value = rise;
    u.uSpeed!.value = speed;
  }
}

/** Rubans de vent, le long de +x : traits effilés qui s'enroulent en bout de course. */
export class Wind {
  readonly root = new THREE.Group();
  private u: Uniforms;
  private mesh: THREE.Mesh;
  /** `back` : aspiration, les rubans convergent vers l'origine. */
  constructor(n = 12, back = false, tint = '#d8f6ff') {
    this.u = { uT: { value: 0 }, uK: { value: 0 }, uLen: { value: 1 }, uW: { value: new THREE.Vector2() }, uY: { value: 0 }, uSpeed: { value: 1 }, uBack: { value: back ? 1 : 0 }, uTint: col(tint) };
    const m = shader(this.u, /* glsl */ `
      attribute vec4 seed;
      uniform float uT, uLen, uY, uSpeed, uBack;
      uniform vec2 uW;
      varying float vSide, vK, vWide;
      vec2 path(float u, float lane, float curl, float sx, float sy) {
        float e = uBack > 0.5 ? u * u : u;
        float cu = curl > 0.5 ? min(u, 0.66 + 0.1 * sx) : u;
        vec2 p = vec2(u * uLen, lane * mix(uW.x, uW.y, e) + sin(cu * 5.0 + sx * 6.28 + uT * 1.4) * 3.5 * cu);
        float t0 = 0.66 + 0.1 * sx;
        if (curl > 0.5 && u > t0) {
          float a = (u - t0) / (1.0 - t0) * 5.6, R = uLen * 0.045 + 5.0 + sy * 4.0, r = R * (1.0 - 0.13 * a), s = lane > 0.0 ? 1.0 : -1.0;
          p.x = t0 * uLen + r * sin(a);
          p.y = p.y + s * (R - r * cos(a));
        }
        return p;
      }
      void main() {
        float c = uT * uSpeed * 0.55 * (0.8 + seed.x * 0.45) + seed.y;
        float life = fract(c), run = floor(c);
        float lane = hash(run + seed.z * 13.0) * 2.0 - 1.0;
        float curl = uBack < 0.5 && seed.w > 0.4 ? 1.0 : 0.0;
        vWide = seed.w < 0.22 ? 1.0 : 0.0;
        float win = vWide > 0.5 ? 0.6 : 0.42;
        float head = life * (1.0 + win);
        // La bande ne couvre que la portion visible du trait : tête fine, corps plein, queue effilée.
        float u = clamp(head - win + position.x * win, 0.0, 1.0);
        float k = clamp((u - head + win) / win, 0.0, 1.0);
        if (uBack > 0.5) u = 1.0 - u;
        vec2 p = path(u, lane, curl, seed.x, seed.z), q = path(u + 0.01, lane, curl, seed.x, seed.z);
        vec2 t = normalize(q - p + vec2(1e-4, 0.0));
        float w = (vWide > 0.5 ? 7.0 : 1.9) * pow(sin(3.1416 * pow(k, 1.6)), 0.7);
        p += vec2(-t.y, t.x) * position.y * w;
        vSide = position.y; vK = k;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, uY + seed.x * 16.0, p.y, 1.0);
      }`, /* glsl */ `
      uniform float uK; uniform vec3 uTint;
      varying float vSide, vK, vWide;
      void main() {
        float a = 1.0 - smoothstep(vWide > 0.5 ? 0.1 : 0.6, 1.0, abs(vSide));
        gl_FragColor = vec4(mix(uTint, vec3(1.0), vWide > 0.5 ? 0.3 : smoothstep(0.2, 0.7, vK)), a * uK * (vWide > 0.5 ? 0.28 : 0.95));`);
    const g = new THREE.BufferGeometry();
    const v: number[] = [];
    const ix: number[] = [];
    const N = 30;
    for (let i = 0; i <= N; i++) {
      v.push(i / N, -1, 0, i / N, 1, 0);
      if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(ix);
    this.mesh = mesh(swarm(g, n), m);
    this.root.add(this.mesh);
  }
  set(k: number, time: number, len: number, w0: number, w1: number, o: Jet = {}): void {
    this.mesh.visible = k > 0.02;
    const u = this.u;
    u.uT!.value = time;
    u.uK!.value = Math.min(1, k);
    u.uLen!.value = len;
    (u.uW!.value as THREE.Vector2).set(w0, w1);
    u.uY!.value = o.y ?? 14;
    u.uSpeed!.value = o.speed ?? 1.4;
  }
}

/** Zone sans pesanteur : dalle de lumière, rideaux de rayons et bulles qui montent. */
export function gravityWell(w: number, d: number): { root: THREE.Group; set: (k: number, time: number) => void } {
  const u: Uniforms = { uT: { value: 0 }, uK: { value: 0 }, uBox: { value: new THREE.Vector2(w, d) }, uA: col('#7a4aff'), uB: col('#4fe8ff') };
  const flat = 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const pad = shader(u, flat, /* glsl */ `
    uniform float uT, uK; uniform vec2 uBox; uniform vec3 uA, uB;
    varying vec2 vP;
    void main() {
      vec2 q = abs(vP) - uBox * 0.5 + 12.0;
      float e = 12.0 - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
      if (e < 0.0) discard;
      float up = 0.5 - vP.y / uBox.y;
      vec3 c = mix(uA, uB, up);
      float a = 0.16 + 0.3 * exp(-e / 9.0);
      // Chevrons qui montent, fondus aux deux bouts.
      float half_ = min(uBox.x * 0.27, 24.0);
      float m = fract((vP.y - abs(vP.x) * 0.62 + uT * 34.0) / 42.0);
      float ch = cut(0.0, m - 0.02) * (1.0 - cut(0.24, m)) * (1.0 - cut(half_, abs(vP.x))) * smoothstep(0.02, 0.25, up) * (1.0 - smoothstep(0.75, 0.98, up));
      // Points d'une trame discrète.
      vec2 g = fract(vP / 14.0) - 0.5;
      float dots = (1.0 - cut(0.09, length(g))) * 0.35 * (0.5 + 0.5 * sin(vP.y * 0.06 + uT * 3.0));
      float line = (1.0 - cut(3.2, e)) * cut(1.0, e);
      a = mix(0.07, a + dots, uK) + ch * mix(0.05, 0.62, uK);
      c = mix(c, vec3(1.0), clamp(ch * 0.55 + dots + line * 0.55, 0.0, 1.0));
      a = max(a, line * mix(0.45, 1.0, uK));
      gl_FragColor = vec4(c, a);`);
  const root = new THREE.Group();
  root.add(mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, 1.3, 0), pad, 2));
  // Rideaux : quatre pans, plus clairs au ras du sol.
  const H = 46;
  const v: number[] = [];
  const uv: number[] = [];
  for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) {
    const [x0, z0, x1, z1] = [(ax * w) / 2, (az * d) / 2, (bx * w) / 2, (bz * d) / 2];
    const l = Math.hypot(x1 - x0, z1 - z0);
    v.push(x0, 0, z0, x1, 0, z1, x1, H, z1, x0, 0, z0, x1, H, z1, x0, H, z0);
    uv.push(0, 0, l, 0, l, 1, 0, 0, l, 1, 0, 1);
  }
  const cg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  root.add(mesh(cg, shader(u, 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */ `
    uniform float uT, uK; uniform vec3 uA, uB;
    varying vec2 vU;
    void main() {
      float r = noise(vec2(vU.x * 0.09 + uT * 0.5, 1.0)) * 0.6 + noise(vec2(vU.x * 0.24 - uT * 0.8, 7.0)) * 0.4;
      float a = pow(1.0 - vU.y, 1.8) * smoothstep(0.25, 0.8, r) * 0.6 * uK;
      gl_FragColor = vec4(mix(uB, uA, vU.y), a);`), 3));
  const n = Math.min(26, Math.round((w * d) / 1100));
  root.add(mesh(swarm(new THREE.PlaneGeometry(2, 2), n), shader(u, /* glsl */ `
    attribute vec4 seed; uniform float uT, uK; uniform vec2 uBox;
    varying vec2 vP; varying float vA, vBub;
    void main() {
      float c = uT * (0.16 + seed.x * 0.16) + seed.y, life = fract(c), run = floor(c);
      vec3 p = vec3((hash(run + seed.z * 9.0) - 0.5) * (uBox.x - 22.0) + sin(uT * 1.6 + seed.x * 6.28) * 4.0, 6.0 + life * 44.0, (hash(run + seed.w * 23.0) - 0.5) * (uBox.y - 40.0) + 16.0 - life * 44.0);
      vBub = step(0.55, seed.w);
      vP = position.xy; vA = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.75, 1.0, life)) * uK;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      mv.xy += position.xy * (vBub > 0.5 ? 5.0 + seed.x * 3.5 : 3.2 + seed.x * 2.0);
      gl_Position = projectionMatrix * mv;
    }`, /* glsl */ `
    varying vec2 vP; varying float vA, vBub;
    void main() {
      float d = length(vP), a;
      if (vBub > 0.5) {
        // Bulle : anneau fin, reflet en haut à gauche.
        a = (1.0 - cut(0.95, d)) * (cut(0.74, d) * 0.85 + 0.16) + (1.0 - cut(0.17, length(vP - vec2(-0.32, 0.36)))) * 0.9;
      } else a = (1.0 - cut(0.42, d)) + 0.5 * pow(max(0.0, 1.0 - d), 2.0);
      gl_FragColor = vec4(mix(vec3(0.75, 0.9, 1.0), vec3(1.0), 1.0 - d), min(a, 1.0) * vA);`), 4));
  return { root, set: (k, time) => ((u.uK!.value = k), (u.uT!.value = time)) };
}

/** Barrière d'énergie : trame d'hexagones parcourue d'impulsions, le long de x, debout. */
export function barrier(len: number, h: number): { mesh: THREE.Mesh; set: (k: number, time: number, flash: number) => void } {
  const u: Uniforms = { uT: { value: 0 }, uK: { value: 1 }, uF: { value: 0 }, uBox: { value: new THREE.Vector2(len, h) } };
  const m = shader(u, 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', /* glsl */ `
    uniform float uT, uK, uF; uniform vec2 uBox;
    varying vec2 vP;
    float hex(vec2 p) {
      vec2 s = vec2(1.0, 1.732), a = mod(p, s) - s * 0.5, b = mod(p + s * 0.5, s) - s * 0.5;
      vec2 g = dot(a, a) < dot(b, b) ? a : b;
      g = abs(g);
      return max(dot(g, vec2(0.5, 0.866)), g.x);
    }
    void main() {
      float e = cut(0.42, hex(vP / 11.0));
      float pulse = pow(0.5 + 0.5 * sin(vP.x * 0.07 - uT * 7.0), 6.0);
      float rim = smoothstep(uBox.y * 0.5 - 5.0, uBox.y * 0.5 - 1.0, abs(vP.y - uBox.y * 0.5));
      float a = 0.24 + e * 0.5 + pulse * 0.25 + rim * 0.9;
      vec3 c = mix(vec3(0.05, 0.55, 1.0), vec3(0.45, 1.0, 1.0), clamp(e + pulse * 0.6, 0.0, 1.0));
      c = mix(c, vec3(1.0), clamp(rim + uF * 3.0, 0.0, 1.0));
      gl_FragColor = vec4(c, min(a + uF * 2.0, 1.0) * uK);`);
  return { mesh: mesh(new THREE.PlaneGeometry(len, h).translate(0, h / 2, 0), m), set: (k, t, f) => ((u.uK!.value = k), (u.uT!.value = t), (u.uF!.value = f)) };
}

/** Tourbillon vu de dessus : bras en spirale, du bord clair au cœur sombre. */
export function swirl(r: number, tones: [rim: string, mid: string, deep: string, foam: string], arms = 3): { mesh: THREE.Mesh; set: (time: number, k?: number) => void } {
  const u: Uniforms = { uT: { value: 0 }, uK: { value: 1 }, uN: { value: arms }, uA: col(tones[0]), uB: col(tones[1]), uC: col(tones[2]), uD: col(tones[3]) };
  const m = shader(u, `varying vec2 vP; void main() { vP = position.xz / ${r.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, /* glsl */ `
    uniform float uT, uN, uK; uniform vec3 uA, uB, uC, uD;
    varying vec2 vP;
    void main() {
      float d = length(vP), a = atan(vP.y, vP.x);
      if (d > 1.0) discard;
      float s = a * uN + log(d + 0.06) * 5.2 + uT * 3.4;
      float w = 0.5 + 0.5 * sin(s), w2 = 0.5 + 0.5 * sin(s * 2.0 + 1.3 + uT);
      float v = d + (w - 0.5) * 0.2;
      vec3 c = mix(uC, mix(uC, uB, 0.55), cut(0.22, v));
      c = mix(c, uB, cut(0.45, v));
      c = mix(c, uA, cut(0.72, v));
      // Crêtes d'écume, plus minces vers le centre.
      c = mix(c, uD, cut(0.985 - d * 0.1, w) * smoothstep(0.12, 0.35, d));
      c = mix(c, uD, cut(0.985, w2) * 0.5 * smoothstep(0.4, 0.7, d));
      gl_FragColor = vec4(c, uK);`);
  return { mesh: mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), m, 1), set: (t, k = 1) => ((u.uT!.value = t), (u.uK!.value = k)) };
}

// ————————————————————————————————————— Éclats
/** Forme de chaque éclat : volute, étincelle filante, étoile, orbe, débris, goutte. */
const PUFF = 0;
const STREAK = 1;
const STAR = 2;
const ORB = 3;
const CHIP = 4;
const RING = 5;
interface Kind { c: string[]; s: number[]; g: number; size: number; life: number; v: number }
const K = (c: string[], s: number[], g = 620, size = 1, life = 1, v = 1): Kind => ({ c, s, g, size, life, v });
const FX: Partial<Record<FxKind, Kind>> = {
  spark: K(['#fff6c8', '#ffd45c', '#ff9a3a'], [STREAK, STREAK, ORB], 420, 1, 0.8, 1.25),
  stone: K(['#c8b48e', '#a08a68', '#e8d8b0'], [CHIP, CHIP, PUFF], 760, 1.15),
  leaf: K(['#4fc04a', '#8ae04c', '#2f9a4a'], [CHIP], 240, 1, 1.4, 0.8),
  feather: K(['#ff5a8a', '#3fd0c0', '#ffd45c'], [CHIP], 180, 1.2, 1.6, 0.7),
  gold: K(['#ffd45c', '#fff0a0', '#ffae2e'], [STAR, ORB], 480, 1.1),
  free: K(['#ffd45c', '#7dff8a', '#ffffff', '#ff8ac0'], [STAR, CHIP, ORB], 420, 1.3, 1.3, 1.2),
  flame: K(['#ff7a2a', '#ffd45c', '#ff3d1f'], [STREAK, ORB], -160, 1.2, 0.9, 0.7),
  ember: K(['#ff8a2a', '#ffd45c', '#ff3d1f'], [ORB, STREAK], -140, 0.8, 1, 0.5),
  coin: K(['#ffe27a', '#fff6c8', '#ffc23a'], [STAR], 420, 1),
  water: K(['#8fe8ff', '#ffffff', '#4ac0e8'], [ORB, STREAK], 700, 1),
  sand: K(['#ffe0a0', '#e8b45c', '#fff2c8'], [PUFF, ORB], 260, 1.3, 1, 0.6),
  steam: K(['#ffffff', '#e8eef6', '#cfd8e6'], [PUFF], -120, 2.4, 1.1, 0.5),
  neon: K(['#5ffcff', '#ff6ad8', '#ffffff'], [ORB, STREAK], 60, 1, 1.1, 0.8),
  warp: K(['#c08aff', '#f0e0ff', '#8a5ae0'], [ORB, STAR], -60, 1.1, 1.1, 0.8),
  jam: K(['#c08aff', '#ff6ad8', '#ffffff'], [STAR, ORB], 100, 1),
  shock: K(['#fff6c8', '#ffd45c'], [STREAK], 300, 1.2, 0.8, 1.6),
};
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; max: number; s: number; g: number; c: THREE.Color; kind: number; r: number; spin: number }

/** Éclats du jeu : un seul maillage, une forme par sorte de choc. */
export class Bits {
  readonly mesh: THREE.Mesh;
  private list: Bit[] = [];
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private c: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;
  constructor(private tilt: number, private cap = 200) {
    const g = (this.geo = swarm(new THREE.PlaneGeometry(2, 2), cap));
    const at = (): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('pa', (this.a = at()));
    g.setAttribute('pb', (this.b = at()));
    g.setAttribute('pc', (this.c = at()));
    g.instanceCount = 0;
    this.mesh = mesh(g, shader({}, /* glsl */ `
      attribute vec4 pa, pb, pc;
      varying vec2 vP; varying vec3 vC; varying float vK, vAge;
      void main() {
        vP = position.xy; vC = pb.rgb; vK = pb.a; vAge = pc.y;
        vec4 mv;
        if (vK > 4.5) mv = modelViewMatrix * vec4(pa.x + position.x * pa.w, 2.5, pa.z - position.y * pa.w, 1.0);
        else {
          mv = modelViewMatrix * vec4(pa.xyz, 1.0);
          vec2 q = position.xy * pa.w * vec2(pc.z, 1.0);
          mv.xy += mat2(cos(pc.x), sin(pc.x), -sin(pc.x), cos(pc.x)) * q;
        }
        gl_Position = projectionMatrix * mv;
      }`, /* glsl */ `
      varying vec2 vP; varying vec3 vC; varying float vK, vAge;
      void main() {
        float d = length(vP), a = 1.0; vec3 c = vC;
        if (vK < 0.5) {
          float v = length(vP - vec2(-0.32, -0.12)) / 0.58;
          v = min(v, min(length(vP - vec2(0.36, -0.14)) / 0.5, length(vP - vec2(0.02, 0.26)) / 0.56));
          a = (1.0 - cut(1.0, v)) * cut(smoothstep(0.4, 1.0, vAge) * 2.0 - 0.02, length(vP - vec2(0.75, -0.7)));
          c = mix(vC * 0.74, vC, 1.0 - cut(0.86, length(vP - vec2(-0.16, 0.24))));
        } else if (vK < 1.5) {
          // Étincelle : pointe vive, traîne effilée.
          float w = (1.0 - abs(vP.x)) * 0.8;
          a = 1.0 - cut(w, abs(vP.y));
          c = mix(vC, vec3(1.0), (1.0 - cut(w * 0.45, abs(vP.y))) * step(-0.3, vP.x));
        } else if (vK < 2.5) {
          float t = atan(vP.y, vP.x);
          float r = 0.36 + 0.6 * pow(abs(cos(t * 2.0)), 5.0);
          a = 1.0 - cut(r, d);
          c = mix(vC, vec3(1.0), 1.0 - cut(r * 0.55, d));
        } else if (vK < 3.5) {
          a = min(1.0, (1.0 - cut(0.5, d)) + 0.55 * pow(max(0.0, 1.0 - d), 1.6));
          c = mix(vC, vec3(1.0), 1.0 - cut(0.3, d));
        } else if (vK < 4.5) {
          float v = abs(vP.x) * 0.62 + abs(vP.y);
          a = 1.0 - cut(0.82, v);
          c = mix(mix(vC * 0.7, vC, cut(0.0, vP.y + vP.x * 0.3)), vec3(0.03, 0.01, 0.005), cut(0.6, v) * 0.8);
        } else a = (1.0 - cut(1.0, d)) * cut(0.62 + vAge * 0.34, d) * 0.9;
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);`), 5);
  }
  private push(k: Kind, i: number, x: number, z: number): void {
    if (this.list.length >= this.cap) this.list.shift();
    const a = Math.random() * 6.283;
    const v = (60 + Math.random() * 150) * k.v;
    const float = k.g < 0;
    this.list.push({
      x, y: 18, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: float ? 30 + Math.random() * 50 : (110 + Math.random() * 190) * Math.min(1, k.v), t: 0, max: (0.45 + Math.random() * 0.5) * k.life,
      s: (3.4 + Math.random() * 3.6) * k.size, g: k.g, c: new THREE.Color(k.c[i % k.c.length]), kind: k.s[i % k.s.length]!, r: Math.random() * 6.283, spin: (Math.random() - 0.5) * 12,
    });
  }
  emit(kind: FxKind, x: number, y: number, n: number): void {
    const k = FX[kind] ?? FX.spark!;
    for (let i = 0; i < n; i++) this.push(k, i, x, y);
    // Choc franc : une onde part au ras du sol.
    if (n >= 8) this.list.push({ x, y: 2, z: y, vx: 0, vy: 0, vz: 0, t: 0, max: 0.32, s: 16 + Math.min(n, 30) * 1.3, g: 0, c: new THREE.Color(k.c[0]), kind: RING, r: 0, spin: 0 });
  }
  clear(): void {
    this.list = [];
  }
  update(dt: number): void {
    this.list = this.list.filter((b) => (b.t += dt) < b.max).slice(-this.cap);
    const [st, ct] = [Math.sin(this.tilt), Math.cos(this.tilt)];
    this.list.forEach((b, i) => {
      const age = b.t / b.max;
      if (b.kind !== RING) {
        const drag = b.g < 200 ? Math.exp(-2.6 * dt) : 1;
        b.vy -= b.g * dt;
        b.vx *= drag;
        b.vz *= drag;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += b.vy * dt;
        if (b.y < 2) (b.y = 2), (b.vy *= -0.45);
        b.r += b.spin * dt;
      }
      let s = b.s * (1 - age ** 3);
      let r = b.r;
      let stretch = 1;
      if (b.kind === RING) s = b.s * (0.25 + 0.75 * (1 - (1 - age) ** 3));
      else if (b.kind === PUFF) s = b.s * (0.5 + age * 0.9);
      else if (b.kind === STREAK) {
        // Orientée selon sa vitesse, telle que la caméra la voit.
        const sy = b.vy * ct - b.vz * st;
        r = Math.atan2(sy, b.vx);
        stretch = 1.4 + Math.min(3, Math.hypot(b.vx, sy) / 90);
        s *= 0.55;
      }
      this.a.setXYZW(i, b.x, b.y, b.z, s);
      this.b.setXYZW(i, b.c.r, b.c.g, b.c.b, b.kind);
      this.c.setXYZW(i, r, age, stretch, 0);
    });
    this.geo.instanceCount = this.list.length;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}
