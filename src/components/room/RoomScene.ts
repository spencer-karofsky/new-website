// The bedroom: a color render you walk into, which a lidar sweep from the rover turns
// into a point cloud. Plain Three.js, no framework, so React only mounts and talks to it.

import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import * as T from "./textures";
import { PROJECTS, FACTS } from "./data";
import { NU_LOGO } from "./logo";

// Room, in meters. x runs from the bed wall to the dresser wall, z from the window
// wall to the door wall, y is up.
const W = 3.9;
const D = 4.6;
const H = 2.45;

const NIGHTLIGHT = new THREE.Vector3(2.12, 0.27, 0.03);

// The lidar point cloud is parked for now. Flip this to bring back the sweep,
// the point cloud and the color/lidar divider.
export const LIDAR_MODE = false;

const CORAL_E = new THREE.Color("#ff8877");

export type Pick = { kind: "project" | "story" | "fact"; id: string } | null;

export type RoomOptions = {
  reduced: boolean;
  label: HTMLElement;
  onSelect: (pick: Pick) => void;
  onPhase: (phase: "intro" | "room") => void;
  debug?: { at: number; freeze: boolean; hover?: string };
};

export type RoomHandle = {
  select: (pick: Pick) => void;
  home: () => void;
  skip: () => void;
  replay: () => void;
  setSplit: (f: number) => void;
  look: (pick: Pick) => void;
  dispose: () => void;
};

// ---------------------------------------------------------------- shaders

const wipe = {
  uOrigin: { value: new THREE.Vector3() },
  uR: { value: -1 },
};

// Every color material discards fragments the lidar wave has already passed, and
// glows faintly along the wavefront.
function patch(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uOrigin = wipe.uOrigin;
    sh.uniforms.uR = wipe.uR;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;\nuniform vec3 uOrigin;\nuniform float uR;")
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        if (uR > 0.0) {
          float d = distance(vWP, uOrigin);
          if (d < uR) discard;
          float e = exp(-pow((d - uR) / 0.05, 2.0));
          gl_FragColor.rgb += vec3(0.57, 0.62, 0.88) * e * 1.1;
        }`,
      );
  };
  return m;
}

const POINT_VS = /* glsl */ `
uniform float uTime, uR, uPx, uHover, uFocus, uDim;
uniform vec3 uOrigin;
attribute vec3 aColor;
attribute float aKind, aId, aRand, aShade;
varying vec3 vC;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = distance(position, uOrigin);
  float rev = step(d, uR);
  float front = exp(-pow((uR - d) / 0.07, 2.0)) * rev;
  vec3 c; float a; float s;
  float hov = (1.0 - step(0.5, abs(aId - uHover))) * step(0.5, aId);
  float foc = step(0.5, uFocus) * step(0.5, abs(aId - uFocus));
  if (aKind < 0.5) {
    // the room: dim slate, a little of its true color
    vec3 slate = vec3(0.30, 0.40, 0.60);
    c = mix(slate, aColor, 0.32) * (0.45 + 0.85 * aShade);
    a = 0.15 + 0.48 * aShade; s = 0.0095;
  } else if (aKind < 1.5) {
    // a project: warm coral and cream, scanned by a slow band of light
    float lum = dot(aColor, vec3(0.3, 0.59, 0.11));
    c = mix(vec3(1.0, 0.50, 0.42), vec3(1.0, 0.93, 0.86), smoothstep(0.35, 0.85, lum));
    c = mix(c, aColor, 0.22);
    float band = fract(position.y * 2.2 - uTime * 0.22 + aId * 0.17);
    c += vec3(1.0, 0.9, 0.8) * exp(-pow((band - 0.5) / 0.035, 2.0)) * 0.6;
    a = 0.55; s = 0.0056;
    c = mix(c, vec3(1.0, 0.97, 0.93), hov * 0.3);
    s *= 1.0 + hov * 0.15;
    a = min(1.0, a + hov * 0.2);
    a *= 1.0 - step(0.5, uHover) * (1.0 - hov) * 0.4;
  } else if (aKind < 2.5) {
    // pencil lines on the floor sketches glow brightest
    c = vec3(0.98, 0.95, 0.9); a = 1.0; s = 0.0042;
  } else if (aKind < 3.5) {
    c = aColor * 0.6 + 0.08; a = 0.22; s = 0.006;
  } else {
    // hidden fun facts twinkle
    float tw = pow(0.5 + 0.5 * sin(uTime * 1.7 + aRand * 40.0), 8.0);
    c = vec3(1.0, 0.86, 0.62); a = 0.15 + 0.85 * tw; s = 0.008 + 0.02 * tw;
  }
  a *= 1.0 - foc * 0.75;
  c += vec3(0.57, 0.62, 0.88) * front * 1.6;
  s *= 1.0 + front * 1.5;
  float dim = aKind > 1.5 && aKind < 2.5 ? 1.0 : uDim;
  vA = a * rev * dim * smoothstep(0.2, 0.75, -mv.z);
  vC = c;
  gl_PointSize = clamp(s * uPx * (0.85 + aRand * 0.3) / max(0.05, -mv.z), 1.0, uPx * 0.012);
}`;

const POINT_FS = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float f = smoothstep(0.5, 0.1, length(p));
  if (f * vA < 0.004) discard;
  gl_FragColor = vec4(vC, vA * f);
}`;

const THREAD_VS = /* glsl */ `
uniform float uProg, uPx, uTime, uAlpha;
attribute float aT;
attribute vec3 aColor;
varying vec3 vC;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float on = step(aT, uProg);
  float head = exp(-pow((uProg - aT) / 0.05, 2.0));
  vC = aColor * 1.2 + head * 0.6;
  vA = on * uAlpha * (0.6 + 0.4 * sin(aT * 80.0 - uTime * 5.0));
  gl_PointSize = min((0.016 + head * 0.018) * uPx / max(0.05, -mv.z), uPx * 0.02);
}`;

// ---------------------------------------------------------------- building helpers

type Tagged = THREE.Mesh & { userData: { tag: string; density?: number; canvas?: HTMLCanvasElement } };

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) {
  const key = color + rough + JSON.stringify(extra);
  let m = matCache.get(key);
  if (!m) {
    m = patch(new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
    matCache.set(key, m);
  }
  return m;
}
function texMat(cv: HTMLCanvasElement, extra: THREE.MeshStandardMaterialParameters = {}) {
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, ...extra }));
  m.userData.canvas = cv;
  return m;
}

function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  m: THREE.Material,
  pos: [number, number, number],
  o: { rot?: [number, number, number]; tag?: string; density?: number; cast?: boolean; recv?: boolean; scale?: [number, number, number] } = {},
) {
  const me = new THREE.Mesh(geo, m) as unknown as Tagged;
  me.position.set(...pos);
  if (o.rot) me.rotation.set(...o.rot);
  if (o.scale) me.scale.set(...o.scale);
  me.castShadow = o.cast ?? true;
  me.receiveShadow = o.recv ?? true;
  me.userData.tag = o.tag ?? "room";
  if (o.density !== undefined) me.userData.density = o.density;
  const cv = (m as THREE.MeshStandardMaterial).userData?.canvas;
  if (cv) me.userData.canvas = cv;
  parent.add(me);
  return me;
}

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const rbox = (w: number, h: number, d: number, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
const cyl = (rt: number, rb: number, h: number, n = 24) => new THREE.CylinderGeometry(rt, rb, h, n);
const sph = (r: number, n = 20) => new THREE.SphereGeometry(r, n, Math.round(n * 0.75));

// A wall-aligned frame: local x runs along the wall, y up, z into the room.
function wallFrame(root: THREE.Object3D, which: "back" | "right" | "left" | "front") {
  const g = new THREE.Group();
  if (which === "right") {
    g.position.set(W, 0, 0);
    g.rotation.y = -Math.PI / 2;
  } else if (which === "left") {
    g.position.set(0, 0, D);
    g.rotation.y = Math.PI / 2;
  } else if (which === "front") {
    g.position.set(W, 0, D);
    g.rotation.y = Math.PI;
  }
  root.add(g);
  return g;
}

function wallWithHoles(g: THREE.Object3D, len: number, holes: [number, number, number, number][], m: THREE.Material) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(len, 0);
  s.lineTo(len, H);
  s.lineTo(0, H);
  s.lineTo(0, 0);
  for (const [x0, y0, x1, y1] of holes) {
    const p = new THREE.Path();
    p.moveTo(x0, y0);
    p.lineTo(x0, y1);
    p.lineTo(x1, y1);
    p.lineTo(x1, y0);
    p.lineTo(x0, y0);
    s.holes.push(p);
  }
  return mesh(g, new THREE.ShapeGeometry(s), m, [0, 0, 0], { cast: false });
}

function rectPlane(g: THREE.Object3D, x0: number, y0: number, x1: number, y1: number, m: THREE.Material, z = 0, tag = "room", density?: number) {
  return mesh(g, new THREE.PlaneGeometry(x1 - x0, y1 - y0), m, [(x0 + x1) / 2, (y0 + y1) / 2, z], { cast: false, tag, density });
}

// A double-hung window with a cellular shade, looking out at a dark street.
function windowAt(g: THREE.Object3D, x0: number, x1: number, seed: number, lights: THREE.Object3D) {
  const y0 = 0.86;
  const y1 = 2.2;
  const white = mat("#ece8dd", 0.6);
  const view = texMat(T.windowView(seed), { emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.22 });
  view.emissiveMap = view.map;
  mesh(g, new THREE.PlaneGeometry(x1 - x0, y1 - y0), view, [(x0 + x1) / 2, (y0 + y1) / 2, -0.15], { cast: false, density: 700 });
  const jd = 0.15;
  mesh(g, box(0.02, y1 - y0, jd), white, [x0 + 0.01, (y0 + y1) / 2, -jd / 2]);
  mesh(g, box(0.02, y1 - y0, jd), white, [x1 - 0.01, (y0 + y1) / 2, -jd / 2]);
  mesh(g, box(x1 - x0, 0.02, jd), white, [(x0 + x1) / 2, y1 - 0.01, -jd / 2]);
  // trim and sill
  const t = 0.075;
  mesh(g, box(t, y1 - y0 + t, 0.02), white, [x0 - t / 2, (y0 + y1) / 2 + t / 2, 0.01]);
  mesh(g, box(t, y1 - y0 + t, 0.02), white, [x1 + t / 2, (y0 + y1) / 2 + t / 2, 0.01]);
  mesh(g, box(x1 - x0 + 2 * t, t, 0.02), white, [(x0 + x1) / 2, y1 + t / 2, 0.01]);
  mesh(g, box(x1 - x0 + 0.16, 0.03, 0.2), white, [(x0 + x1) / 2, y0 - 0.015, -0.04]);
  mesh(g, box(x1 - x0 + 0.1, 0.05, 0.02), white, [(x0 + x1) / 2, y0 - 0.06, 0.01]);
  // sashes: six over six
  const ym = (y0 + y1) / 2;
  mesh(g, box(x1 - x0, 0.05, 0.05), white, [(x0 + x1) / 2, ym, -0.08]);
  for (const [a, b] of [
    [y0, ym],
    [ym, y1],
  ]) {
    mesh(g, box(0.012, b - a, 0.02), white, [x0 + (x1 - x0) / 2, (a + b) / 2, -0.1]);
    for (let k = 1; k < 3; k += 1) mesh(g, box(x1 - x0, 0.012, 0.02), white, [(x0 + x1) / 2, a + ((b - a) * k) / 3, -0.1]);
  }
  // shade pulled a third of the way down
  const shade = mat("#cbbb9c", 0.95);
  mesh(g, box(x1 - x0 - 0.02, 0.36, 0.03), shade, [(x0 + x1) / 2, y1 - 0.2, -0.03]);
  // cool light from outside
  const rl = new THREE.RectAreaLight("#7d9ad6", 2.6, x1 - x0, y1 - y0);
  g.updateMatrixWorld(true);
  rl.position.copy(g.localToWorld(new THREE.Vector3((x0 + x1) / 2, ym, -0.05)));
  lights.add(rl);
  rl.lookAt(g.localToWorld(new THREE.Vector3((x0 + x1) / 2, ym - 0.6, 2)));
}

// Six-panel door leaf, drawn on its own +z face.
function doorPanels(g: THREE.Object3D, w: number, h: number, m: THREE.Material) {
  const rows: [number, number][] = [
    [0.06, 0.3],
    [0.36, 0.68],
    [0.74, 0.94],
  ];
  for (const [a, b] of rows) {
    for (const c of [-1, 1]) mesh(g, box(w * 0.33, (b - a) * h, 0.008), m, [c * w * 0.22, -h / 2 + ((a + b) / 2) * h, 0.02], { cast: false });
  }
}

// ---------------------------------------------------------------- the scene

export function createRoomScene(cv: HTMLCanvasElement, opts: RoomOptions): RoomHandle {
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  RectAreaLightUniformsLib.init();

  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const Q = small ? 0.45 : 1; // point budget

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#07070c");
  const camera = new THREE.PerspectiveCamera(56, 1, 0.02, 60);

  const colorRoot = new THREE.Group(); // everything in the color render
  const lights = new THREE.Group();
  scene.add(colorRoot, lights);

  // ---------------------------------------------------------------- the room

  const WALL = mat("#2f5064", 0.92);
  const TRIM = mat("#ece8dd", 0.55);
  const WOOD = mat("#6e3a20", 0.6);
  const BEIGE = mat("#a99b80", 0.9);

  const floorTex = texMat(T.carpet(), { roughness: 1 });
  (floorTex.map as THREE.Texture).wrapS = (floorTex.map as THREE.Texture).wrapT = THREE.RepeatWrapping;
  (floorTex.map as THREE.Texture).repeat.set(6, 7);
  mesh(colorRoot, new THREE.PlaneGeometry(W, D), floorTex, [W / 2, 0, D / 2], { rot: [-Math.PI / 2, 0, 0], cast: false, density: 1700 });
  mesh(colorRoot, new THREE.PlaneGeometry(W, D), mat("#c9ccd3", 0.95), [W / 2, H, D / 2], { rot: [Math.PI / 2, 0, 0], cast: false, density: 700 });

  const back = wallFrame(colorRoot, "back");
  const right = wallFrame(colorRoot, "right");
  const left = wallFrame(colorRoot, "left");
  const front = wallFrame(colorRoot, "front");

  wallWithHoles(back, W, [[1.78, 0.86, 2.6, 2.2]], WALL);
  wallWithHoles(right, D, [[1.88, 0.86, 2.7, 2.2]], WALL);
  wallWithHoles(left, D, [], WALL);
  // front wall: door (local 2.85 to 3.7) and closet (0.85 to 2.3)
  const DOOR = [2.85, 3.7];
  const CLOSET = [0.82, 2.3];
  const DH = 2.04;
  rectPlane(front, 0, 0, CLOSET[0], H, WALL);
  rectPlane(front, CLOSET[0], DH, CLOSET[1], H, WALL);
  rectPlane(front, CLOSET[1], 0, DOOR[0], H, WALL);
  rectPlane(front, DOOR[0], DH, DOOR[1], H, WALL);
  rectPlane(front, DOOR[1], 0, W, H, WALL);

  windowAt(back, 1.78, 2.6, 3, lights);
  windowAt(right, 1.88, 2.7, 5, lights);

  // baseboards
  for (const [g, len] of [
    [back, W],
    [right, D],
    [left, D],
  ] as [THREE.Object3D, number][]) {
    mesh(g, box(len, 0.1, 0.014), TRIM, [len / 2, 0.05, 0.007], { cast: false });
  }
  mesh(front, box(CLOSET[0], 0.1, 0.014), TRIM, [CLOSET[0] / 2, 0.05, 0.007], { cast: false });
  mesh(front, box(DOOR[0] - CLOSET[1], 0.1, 0.014), TRIM, [(CLOSET[1] + DOOR[0]) / 2, 0.05, 0.007], { cast: false });
  mesh(front, box(W - DOOR[1], 0.1, 0.014), TRIM, [(DOOR[1] + W) / 2, 0.05, 0.007], { cast: false });

  // closet: double six-panel doors
  for (const [a, b] of [
    [CLOSET[0], (CLOSET[0] + CLOSET[1]) / 2],
    [(CLOSET[0] + CLOSET[1]) / 2, CLOSET[1]],
  ]) {
    const leaf = new THREE.Group();
    leaf.position.set((a + b) / 2, DH / 2, -0.02);
    front.add(leaf);
    mesh(leaf, box(b - a - 0.01, DH - 0.01, 0.035), TRIM, [0, 0, 0], { tag: "room" });
    doorPanels(leaf, b - a, DH, mat("#e6e1d5", 0.5));
  }
  for (const s of [-1, 1]) mesh(front, sph(0.022, 12), mat("#9c9ca4", 0.3, { metalness: 0.8 }), [(CLOSET[0] + CLOSET[1]) / 2 + s * 0.06, 1.0, 0.03]);
  // casings
  for (const [a, b] of [CLOSET, DOOR]) {
    mesh(front, box(0.07, DH + 0.07, 0.02), TRIM, [a - 0.035, (DH + 0.07) / 2, 0.01]);
    mesh(front, box(0.07, DH + 0.07, 0.02), TRIM, [b + 0.035, (DH + 0.07) / 2, 0.01]);
    mesh(front, box(b - a + 0.14, 0.07, 0.02), TRIM, [(a + b) / 2, DH + 0.035, 0.01]);
  }
  // door jambs through the wall thickness
  for (const x of DOOR) mesh(front, box(0.02, DH, 0.13), TRIM, [x, DH / 2, -0.065], { cast: false });
  mesh(front, box(DOOR[1] - DOOR[0], 0.02, 0.13), TRIM, [(DOOR[0] + DOOR[1]) / 2, DH, -0.065], { cast: false });
  // the bedroom door, swung open against the wall
  {
    const hinge = new THREE.Group();
    hinge.position.set(DOOR[1] - 0.02, 0, 0.0);
    hinge.rotation.y = Math.PI / 2 - 0.12;
    front.add(hinge);
    const leaf = new THREE.Group();
    leaf.position.set(-(DOOR[1] - DOOR[0]) / 2, DH / 2, 0.02);
    hinge.add(leaf);
    mesh(leaf, box(DOOR[1] - DOOR[0] - 0.02, DH - 0.01, 0.04), TRIM, [0, 0, 0]);
    doorPanels(leaf, DOOR[1] - DOOR[0], DH, mat("#e6e1d5", 0.5));
    mesh(leaf, sph(0.022, 12), mat("#9c9ca4", 0.3, { metalness: 0.8 }), [-(DOOR[1] - DOOR[0]) / 2 + 0.08, -0.05, 0.04]);
  }
  // light switch and a framed letter between the closet and the door
  mesh(front, box(0.07, 0.12, 0.01), TRIM, [2.48, 1.22, 0.005]);

  // ---------------------------------------------------------------- hallway
  {
    const HALL = 2.4;
    mesh(colorRoot, new THREE.PlaneGeometry(3.6, HALL), mat("#4b3222", 0.55), [0.9, 0, D + 0.13 + HALL / 2], { rot: [-Math.PI / 2, 0, 0], cast: false, density: 500 });
    mesh(colorRoot, new THREE.PlaneGeometry(3.6, HALL), mat("#ddd3bf", 0.95), [0.9, H, D + 0.13 + HALL / 2], { rot: [Math.PI / 2, 0, 0], cast: false, density: 300 });
    mesh(colorRoot, new THREE.PlaneGeometry(3.6, H), BEIGE, [0.9, H / 2, D + 0.13 + HALL], { rot: [0, Math.PI, 0], cast: false, density: 500 });
    mesh(colorRoot, new THREE.PlaneGeometry(HALL, H), BEIGE, [-0.9, H / 2, D + 0.13 + HALL / 2], { rot: [0, Math.PI / 2, 0], cast: false, density: 500 });
    // hall side of the door wall
    const hall = new THREE.Group();
    hall.position.set(0, 0, D + 0.13);
    colorRoot.add(hall);
    const wx0 = W - DOOR[1];
    const wx1 = W - DOOR[0];
    rectPlane(hall, -0.9, 0, wx0, H, BEIGE, 0, "room", 500);
    rectPlane(hall, wx0, DH, wx1, H, BEIGE, 0, "room", 500);
    rectPlane(hall, wx1, 0, 2.7, H, BEIGE, 0, "room", 500);
    mesh(colorRoot, new THREE.PlaneGeometry(HALL, H), BEIGE, [2.7, H / 2, D + 0.13 + HALL / 2], { rot: [0, -Math.PI / 2, 0], cast: false, density: 500 });
    // railing down the stairs
    const rail = mat("#2b1a12", 0.5);
    mesh(colorRoot, box(0.05, 0.05, 1.7), rail, [-0.55, 0.92, D + 1.2]);
    for (let z = D + 0.45; z < D + 2.05; z += 0.13) mesh(colorRoot, cyl(0.014, 0.016, 0.9, 8), TRIM, [-0.55, 0.45, z]);
  }

  // ---------------------------------------------------------------- ceiling
  mesh(colorRoot, cyl(0.2, 0.2, 0.1, 32), mat("#efe9dc", 0.8, { emissive: "#3a3328" }), [W / 2, H - 0.05, D / 2 + 0.2]);
  mesh(colorRoot, cyl(0.06, 0.07, 0.035, 20), TRIM, [1.0, H - 0.018, D - 0.5]);
  mesh(colorRoot, box(0.28, 0.01, 0.16), mat("#b9b9bd", 0.6), [W / 2 + 0.3, H - 0.005, 0.9]);

  // ---------------------------------------------------------------- furniture

  // bed: red wooden frame, headboard on the left wall, quilt, pillows, grey throw
  const BEDZ: [number, number] = [0.52, 2.02];
  const BED_LEN = 2.08;
  {
    const RED = mat("#7a1f1d", 0.55);
    const bz = (BEDZ[0] + BEDZ[1]) / 2;
    const bw = BEDZ[1] - BEDZ[0];
    // headboard: posts and slats
    for (const z of BEDZ) mesh(colorRoot, box(0.08, 1.05, 0.08), RED, [0.06, 0.525, z]);
    mesh(colorRoot, box(0.07, 0.08, bw), RED, [0.06, 1.0, bz]);
    mesh(colorRoot, box(0.07, 0.08, bw), RED, [0.06, 0.62, bz]);
    for (let k = 0; k < 13; k += 1) mesh(colorRoot, box(0.03, 0.36, 0.045), RED, [0.06, 0.8, BEDZ[0] + 0.1 + (k * (bw - 0.2)) / 12]);
    // tower fan resting on top of the headboard
    mesh(colorRoot, cyl(0.07, 0.07, 0.62, 20), mat("#141419", 0.4), [0.07, 1.12, bz + 0.25], { rot: [Math.PI / 2, 0, 0] });
    // rails, footboard
    for (const z of BEDZ) mesh(colorRoot, box(BED_LEN, 0.16, 0.04), RED, [BED_LEN / 2, 0.23, z]);
    for (const z of BEDZ) mesh(colorRoot, box(0.06, 0.5, 0.06), RED, [BED_LEN, 0.25, z]);
    mesh(colorRoot, box(0.05, 0.12, bw), RED, [BED_LEN, 0.44, bz]);
    // mattress and quilt
    mesh(colorRoot, box(BED_LEN - 0.1, 0.24, bw - 0.04), mat("#ddd6c8", 0.95), [BED_LEN / 2, 0.42, bz]);
    const quilt = texMat(T.quilt(), { roughness: 0.95 });
    mesh(colorRoot, rbox(BED_LEN - 0.04, 0.05, bw + 0.08, 0.02), quilt, [BED_LEN / 2 + 0.02, 0.57, bz], { density: 3200 });
    mesh(colorRoot, box(BED_LEN - 0.04, 0.3, 0.012), quilt, [BED_LEN / 2 + 0.02, 0.43, BEDZ[1] + 0.045], { density: 3200 });
    mesh(colorRoot, box(BED_LEN - 0.04, 0.3, 0.012), quilt, [BED_LEN / 2 + 0.02, 0.43, BEDZ[0] - 0.045], { density: 2200 });
    mesh(colorRoot, box(0.012, 0.22, bw + 0.08), quilt, [BED_LEN + 0.045, 0.47, bz], { density: 3200 });
    // pillow shams
    for (const [z, rz] of [
      [bz - 0.32, 0.25],
      [bz + 0.3, -0.18],
    ]) {
      mesh(colorRoot, rbox(0.62, 0.12, 0.6, 0.05), quilt, [0.4, 0.72, z], { rot: [rz * 0.15, 0, -0.3], density: 3200 });
    }
    // grey throw folded across the foot of the bed
    mesh(colorRoot, rbox(0.5, 0.05, bw + 0.06, 0.02), mat("#9c9aa0", 1), [BED_LEN - 0.32, 0.62, bz], { density: 2600 });
  }

  // nightstand beside the headboard
  mesh(colorRoot, box(0.44, 0.6, 0.42), mat("#4a2418", 0.6), [0.24, 0.3, 0.24]);

  // panda on its red beanbag, on a wooden chest by the door
  {
    mesh(colorRoot, box(0.42, 0.32, 0.72), WOOD, [0.22, 0.16, 3.05]);
    mesh(colorRoot, sph(0.36, 28), mat("#b0202e", 0.9), [0.42, 0.3, 2.45], { scale: [1, 0.8, 1] });
    // a giant panda sitting on the beanbag, facing into the room
    const BLK = mat("#18171b", 0.95);
    const WHT = mat("#eeede8", 1);
    const panda = new THREE.Group();
    panda.position.set(0.42, 0, 2.45);
    panda.rotation.y = 0.7;
    colorRoot.add(panda);
    const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 14);
    // body, with the black band over the shoulders
    mesh(panda, sph(0.2, 28), WHT, [0, 0.66, 0], { scale: [1, 1.08, 0.92] });
    mesh(panda, sph(0.2, 28), BLK, [0, 0.77, -0.035], { scale: [0.97, 0.4, 0.88] });
    // a limb is one capsule from joint to paw, so it always connects
    const limb = (from: [number, number, number], to: [number, number, number], r: number) => {
      const a = new THREE.Vector3(...from);
      const b = new THREE.Vector3(...to);
      const d = b.clone().sub(a);
      const m = mesh(panda, cap(r, d.length()), BLK, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    // arms from the shoulders down to paws resting on the belly
    for (const s of [-1, 1]) {
      limb([s * 0.155, 0.79, 0.0], [s * 0.085, 0.6, 0.15], 0.058);
      mesh(panda, sph(0.064, 16), BLK, [s * 0.08, 0.59, 0.16]);
    }
    // back legs stretched forward, sitting
    for (const s of [-1, 1]) {
      limb([s * 0.1, 0.52, 0.02], [s * 0.13, 0.5, 0.25], 0.075);
      mesh(panda, sph(0.052, 14), mat("#3a3238", 0.95), [s * 0.13, 0.5, 0.318], { scale: [1, 1, 0.45] });
    }
    // head
    mesh(panda, sph(0.15, 28), WHT, [0, 0.95, 0.02], { scale: [1.05, 0.93, 0.95] });
    for (const s of [-1, 1]) {
      mesh(panda, sph(0.048, 16), BLK, [s * 0.105, 1.065, -0.01], { scale: [1, 1, 0.6] });
      // teardrop eye patches, eyes with a glint
      mesh(panda, sph(0.048, 16), BLK, [s * 0.058, 0.962, 0.142], { scale: [0.75, 1.15, 0.45], rot: [0, 0, s * 0.55] });
      mesh(panda, sph(0.012, 10), mat("#2a2a30", 0.2), [s * 0.056, 0.968, 0.163]);
      mesh(panda, sph(0.0045, 8), mat("#ffffff", 0.3), [s * 0.052, 0.973, 0.173]);
    }
    // muzzle and nose
    mesh(panda, sph(0.058, 18), WHT, [0, 0.9, 0.12], { scale: [1.1, 0.78, 0.85] });
    mesh(panda, sph(0.02, 12), BLK, [0, 0.915, 0.172], { scale: [1.35, 0.8, 0.8] });
    mesh(panda, box(0.004, 0.022, 0.004), BLK, [0, 0.89, 0.17]);
  }

  // dresser on the right wall
  const DRESSER_X = W - 0.48;
  const DRESSER_Z: [number, number] = [0.58, 1.58];
  {
    const dz = (DRESSER_Z[0] + DRESSER_Z[1]) / 2;
    const dw = DRESSER_Z[1] - DRESSER_Z[0];
    mesh(colorRoot, box(0.48, 0.78, dw), mat("#8a4a28", 0.6), [W - 0.24, 0.47, dz]);
    mesh(colorRoot, box(0.5, 0.03, dw + 0.03), mat("#7a3f22", 0.5), [W - 0.24, 0.875, dz]);
    for (const s of [-1, 1]) for (const zz of [DRESSER_Z[0] + 0.03, DRESSER_Z[1] - 0.03]) mesh(colorRoot, box(0.04, 0.1, 0.04), WOOD, [W - 0.24 + s * 0.2, 0.05, zz]);
    const KNOB = mat("#9a5a30", 0.5);
    const rows: [number, number, number][] = [
      [0.74, 0.18, 3],
      [0.53, 0.2, 2],
      [0.29, 0.22, 1],
    ];
    for (const [y, hgt, n] of rows) {
      for (let i = 0; i < n; i += 1) {
        const z0 = DRESSER_Z[0] + 0.03 + (i * (dw - 0.06)) / n;
        const z1 = DRESSER_Z[0] + 0.03 + ((i + 1) * (dw - 0.06)) / n;
        mesh(colorRoot, box(0.015, hgt, z1 - z0 - 0.02), mat("#93522e", 0.55), [DRESSER_X - 0.005, y, (z0 + z1) / 2]);
        mesh(colorRoot, sph(0.022, 12), KNOB, [DRESSER_X - 0.02, y, (z0 + z1) / 2]);
      }
    }
  }
  // flag shelf of shot glasses above the dresser, camels on top
  {
    const shelf = texMat(T.flagShelf(), { roughness: 0.6 });
    mesh(right, box(0.9, 0.46, 0.07), shelf, [1.06, 1.8, 0.035], { density: 5000 });
    for (let i = 0; i < 5; i += 1) mesh(right, box(0.05, 0.08 + (i % 2) * 0.03, 0.02), mat("#c69a68", 0.7), [0.75 + i * 0.08, 2.08, 0.04]);
    mesh(right, sph(0.05, 12), mat("#1b1a20", 0.6), [1.38, 2.1, 0.04], { scale: [1, 1.6, 1] });
  }

  // bookshelf in the far corner
  const SHELF_X: [number, number] = [3.0, 3.78];
  {
    const SW = mat("#5a2a1a", 0.55);
    const sx = (SHELF_X[0] + SHELF_X[1]) / 2;
    const sw = SHELF_X[1] - SHELF_X[0];
    const sd = 0.32;
    const sh = 1.22;
    for (const x of SHELF_X) mesh(colorRoot, box(0.025, sh, sd), SW, [x, sh / 2, sd / 2]);
    mesh(colorRoot, box(sw, sh, 0.015), SW, [sx, sh / 2, 0.008]);
    const ys = [0.03, 0.32, 0.62, 0.92, sh];
    for (const y of ys) mesh(colorRoot, box(sw, 0.025, sd), SW, [sx, y, sd / 2]);
    const r = (() => {
      let s = 9;
      return () => ((s = (s * 16807) % 2147483647) / 2147483647);
    })();
    const BOOKS = ["#2a3d6b", "#c9c2b0", "#8c2b2b", "#e4dfd2", "#3d5a4a", "#d8a84e", "#1d1d24", "#6d4c7d", "#b8432f"];
    for (let k = 0; k < 3; k += 1) {
      let x = SHELF_X[0] + 0.03;
      const y = ys[k] + 0.013;
      while (x < SHELF_X[1] - 0.06) {
        const bw = 0.025 + r() * 0.035;
        const bh = 0.17 + r() * 0.08;
        if (k === 1 && x > SHELF_X[0] + 0.48 && x < SHELF_X[0] + 0.66) {
          // the red SRK box
          mesh(colorRoot, box(0.18, 0.2, 0.2), mat("#b3242a", 0.7), [x + 0.09, y + 0.1, 0.18]);
          x += 0.2;
          continue;
        }
        mesh(colorRoot, box(bw, bh, 0.2 + r() * 0.04), mat(BOOKS[Math.floor(r() * BOOKS.length)], 0.8), [x + bw / 2, y + bh / 2, 0.16], { density: 3000 });
        x += bw + 0.004;
      }
    }
    // a couple of shoe boxes on top
    mesh(colorRoot, box(0.34, 0.1, 0.22), mat("#efeee9", 0.8), [sx - 0.05, sh + 0.06, 0.14]);
    mesh(colorRoot, box(0.3, 0.08, 0.2), mat("#e3e1da", 0.8), [sx - 0.04, sh + 0.15, 0.14]);
  }

  // painting on the window wall
  mesh(back, box(0.62, 0.62, 0.025), texMat(T.painting(), { roughness: 0.7 }), [1.05, 1.66, 0.0125], { density: 9000 });

  // armchair in the corner by the closet, wrestling blanket over the back
  {
    const chair = new THREE.Group();
    chair.position.set(W - 0.5, 0, D - 0.72);
    chair.rotation.y = Math.PI * 0.78;
    colorRoot.add(chair);
    const CREAM = mat("#e3d3bd", 0.95);
    mesh(chair, rbox(0.84, 0.32, 0.8, 0.06), CREAM, [0, 0.2, 0]);
    mesh(chair, rbox(0.62, 0.14, 0.6, 0.06), CREAM, [0, 0.42, 0.06]);
    mesh(chair, rbox(0.84, 0.52, 0.2, 0.08), CREAM, [0, 0.62, -0.32]);
    for (const s of [-1, 1]) mesh(chair, rbox(0.16, 0.3, 0.78, 0.07), CREAM, [s * 0.36, 0.48, 0.01]);
    mesh(chair, rbox(0.8, 0.06, 0.36, 0.02), mat("#8f9298", 1), [0, 0.86, -0.32], { rot: [-0.25, 0, 0] });
    mesh(chair, box(0.5, 0.18, 0.01), mat("#3c63b8", 0.9), [0, 0.72, -0.43]);
  }

  // ---------------------------------------------------------------- the nightlight
  const nightlight = new THREE.Group();
  nightlight.position.copy(NIGHTLIGHT);
  colorRoot.add(nightlight);
  mesh(nightlight, box(0.07, 0.11, 0.01), TRIM, [0, 0, 0]);
  const NL_GLOW = new THREE.MeshStandardMaterial({ color: "#ffd9a8", emissive: "#ffb46a", emissiveIntensity: 3 });
  patch(NL_GLOW);
  mesh(nightlight, sph(0.03, 16), NL_GLOW, [0, -0.005, 0.02], { scale: [1, 1.1, 0.6], cast: false, tag: "nightlight" });

  const nlLight = new THREE.PointLight("#ffaa5c", 4, 6, 1.4);
  nlLight.position.set(NIGHTLIGHT.x, NIGHTLIGHT.y, NIGHTLIGHT.z + 0.08);
  nlLight.castShadow = true;
  nlLight.shadow.mapSize.set(1024, 1024);
  nlLight.shadow.bias = -0.003;
  nlLight.shadow.radius = 4;
  lights.add(nlLight);

  const hallLight = new THREE.PointLight("#ffc48a", 2.4, 8, 1.5);
  hallLight.position.set(0.9, 2.2, D + 2.0);
  hallLight.castShadow = true;
  hallLight.shadow.mapSize.set(1024, 1024);
  hallLight.shadow.bias = -0.003;
  lights.add(hallLight);
  const hemi = new THREE.HemisphereLight("#9aa8d6", "#4a3a2c", 1.6);
  lights.add(hemi);
  // a soft fill from the ceiling fixture so the whole room reads, not just the nightlight's corner
  const fill = new THREE.PointLight("#ffe6c4", 2.2, 9, 1.1);
  fill.position.set(W / 2, H - 0.25, D / 2 + 0.2);
  lights.add(fill);
  lights.add(new THREE.AmbientLight("#fff3e6", 0.35));

  // ---------------------------------------------------------------- projects

  const projectRoots = new Map<string, THREE.Group>();
  const proj = (id: string, pos: [number, number, number], rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.y = rotY;
    g.userData.id = id;
    colorRoot.add(g);
    projectRoots.set(id, g);
    return g;
  };
  const projMats = new Map<string, THREE.MeshStandardMaterial[]>();
  const P = (id: string, parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], rot?: [number, number, number], density = 30000) => {
    // each project gets its own copy of its materials so it can glow on its own
    const src = m as THREE.MeshStandardMaterial;
    const own = src.clone();
    own.userData = { canvas: src.userData?.canvas, baseE: own.emissive.clone(), baseI: own.emissiveIntensity };
    if (!projMats.has(id)) projMats.set(id, []);
    projMats.get(id)!.push(own);
    return mesh(parent, geo, own, pos, { rot, tag: id, density });
  };

  // the rover: off-white shell, charcoal frame, signal orange, arm at the front
  const rover = proj("rover", [2.56, 0, 1.32], -0.55);
  {
    const SHELL = mat("#e8e4dc", 0.55);
    const CHAR = mat("#2b2a30", 0.6);
    const ORANGE = mat("#ff6a2a", 0.5);
    const TIRE = mat("#16151a", 0.9);
    P("rover", rover, rbox(0.2, 0.05, 0.3, 0.012), CHAR, [0, 0.06, 0]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        P("rover", rover, cyl(0.055, 0.055, 0.05, 20), TIRE, [sx * 0.13, 0.055, sz * 0.1], [0, 0, Math.PI / 2]);
        P("rover", rover, cyl(0.03, 0.03, 0.052, 12), ORANGE, [sx * 0.13, 0.055, sz * 0.1], [0, 0, Math.PI / 2]);
      }
    }
    P("rover", rover, rbox(0.2, 0.055, 0.27, 0.015), SHELL, [0, 0.115, -0.01]);
    P("rover", rover, rbox(0.19, 0.05, 0.24, 0.015), SHELL, [0, 0.17, -0.02]);
    P("rover", rover, box(0.202, 0.008, 0.2), ORANGE, [0, 0.143, -0.02]);
    // stereo camera bar on the second level
    P("rover", rover, rbox(0.12, 0.022, 0.02, 0.006), CHAR, [0, 0.165, 0.105]);
    for (const s of [-1, 1]) P("rover", rover, cyl(0.007, 0.007, 0.006, 12), mat("#5a7cff", 0.2), [s * 0.03, 0.165, 0.117], [Math.PI / 2, 0, 0]);
    // roll bar
    const bar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.09, 0.195, -0.1),
      new THREE.Vector3(-0.08, 0.25, -0.08),
      new THREE.Vector3(0, 0.26, -0.08),
      new THREE.Vector3(0.08, 0.25, -0.08),
      new THREE.Vector3(0.09, 0.195, -0.1),
    ]);
    P("rover", rover, new THREE.TubeGeometry(bar, 20, 0.008, 8), CHAR, [0, 0, 0]);
    // tube bumper, angled down
    const bump = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.09, 0.09, 0.15),
      new THREE.Vector3(-0.06, 0.05, 0.19),
      new THREE.Vector3(0.06, 0.05, 0.19),
      new THREE.Vector3(0.09, 0.09, 0.15),
    ]);
    P("rover", rover, new THREE.TubeGeometry(bump, 20, 0.008, 8), CHAR, [0, 0, 0]);
    // low front lidar
    P("rover", rover, cyl(0.028, 0.03, 0.03, 20), CHAR, [0, 0.085, 0.16]);
    P("rover", rover, cyl(0.022, 0.022, 0.012, 20), ORANGE, [0, 0.105, 0.16]);
    // arm reaching for a sketch
    P("rover", rover, cyl(0.03, 0.035, 0.03, 20), CHAR, [0, 0.21, 0.06]);
    P("rover", rover, rbox(0.03, 0.17, 0.03, 0.01), SHELL, [0, 0.28, 0.1], [0.55, 0, 0]);
    P("rover", rover, rbox(0.026, 0.15, 0.026, 0.01), SHELL, [0, 0.31, 0.22], [-1.0, 0, 0]);
    P("rover", rover, sph(0.022, 14), ORANGE, [0, 0.355, 0.16]);
    for (const s of [-1, 1]) P("rover", rover, box(0.008, 0.045, 0.012), CHAR, [s * 0.014, 0.25, 0.29], [-0.3, 0, 0]);
  }
  rover.updateMatrixWorld(true);
  const LIDAR = rover.localToWorld(new THREE.Vector3(0, 0.1, 0.16));

  // the cube, on the floor among the sketches
  {
    const g = proj("cube", [2.16, 0.031, 1.95], 0.5);
    const C = ["#ff8877", "#929fe0", "#eee6e5", "#c2b4d6", "#90a6ed", "#f2c230"];
    let k = 0;
    for (let i = -1; i <= 1; i += 1)
      for (let j = -1; j <= 1; j += 1)
        for (let l = -1; l <= 1; l += 1) {
          P("cube", g, rbox(0.019, 0.019, 0.019, 0.003), mat(C[(k += 1) % 6], 0.4), [i * 0.0205, j * 0.0205, l * 0.0205], undefined, 60000);
        }
  }

  // the monitor, leaning against the bookshelf, running code
  {
    const g = proj("monitor", [3.33, 0, 0.5], -0.15);
    P("monitor", g, box(0.56, 0.35, 0.03), mat("#121216", 0.4), [0, 0.2, 0], [-0.18, 0, 0]);
    const scr = texMat(T.code(), { emissive: "#ffffff", emissiveIntensity: 0.55 });
    scr.emissiveMap = scr.map;
    P("monitor", g, new THREE.PlaneGeometry(0.52, 0.31), scr, [0, 0.202, 0.0165], [-0.18, 0, 0], 40000);
  }

  // the globe in front of the shelf
  {
    const g = new THREE.Group();
    g.position.set(2.78, 0, 0.36);
    colorRoot.add(g);
    mesh(g, cyl(0.07, 0.09, 0.02, 20), mat("#2a2420", 0.5), [0, 0.01, 0]);
    mesh(g, cyl(0.008, 0.008, 0.1, 8), mat("#2a2420", 0.5), [0, 0.06, 0]);
    mesh(g, sph(0.15, 28), mat("#a9b69a", 0.6), [0, 0.25, 0], { density: 6000 });
  }

  // DALL-E prints, taped above the headboard, noise on the left to the image on the right
  {
    const g = proj("dalle", [0, 0, 0]);
    const N = 5;
    for (let i = 0; i < N; i += 1) {
      const z = 1.82 - i * 0.26;
      const pm = texMat(T.print(i, N), { roughness: 0.6, emissive: "#ffffff", emissiveIntensity: 0.18 });
      pm.emissiveMap = pm.map;
      P("dalle", g, new THREE.PlaneGeometry(0.22, 0.22), pm, [0.012, 1.48 + (i % 2) * 0.03, z], [0, Math.PI / 2, (i - 2) * 0.03], 40000);
      P("dalle", g, new THREE.PlaneGeometry(0.06, 0.02), mat("#d9d4c6", 0.8), [0.014, 1.6 + (i % 2) * 0.03, z], [0, Math.PI / 2, 0.3], 20000);
    }
  }

  // the watch winder on the dresser
  const TOP = 0.89;
  {
    const g = proj("winder", [W - 0.26, TOP, 1.02], -Math.PI / 2);
    P("winder", g, rbox(0.17, 0.14, 0.15, 0.012), mat("#1f3f2c", 0.85), [0, 0.07, 0]);
    P("winder", g, box(0.13, 0.1, 0.004), mat("#9bb7c4", 0.1, { transparent: true, opacity: 0.35 }), [0, 0.072, 0.077]);
    P("winder", g, box(0.12, 0.09, 0.02), mat("#c8a878", 0.9), [0, 0.072, 0.05]);
    P("winder", g, new THREE.TorusGeometry(0.026, 0.006, 10, 24), mat("#d6d6dc", 0.25, { metalness: 0.9 }), [0, 0.075, 0.064]);
    P("winder", g, cyl(0.022, 0.022, 0.006, 24), mat("#141416", 0.3), [0, 0.075, 0.064], [Math.PI / 2, 0, 0]);
    P("winder", g, cyl(0.004, 0.004, 0.08, 8), mat("#d6d6dc", 0.2, { metalness: 0.9 }), [0, 0.135, 0.085], [0, 0, Math.PI / 2]);
  }
  // Boston map tile on the floor, layered like the print
  {
    const g = proj("map", [2.62, 0, 2.18], 0.25);
    P("map", g, box(0.4, 0.014, 0.3), mat("#2f5f8e", 0.6), [0, 0.007, 0]);
    P("map", g, new THREE.PlaneGeometry(0.4, 0.3), texMat(T.mapTile(), { roughness: 0.7 }), [0, 0.0145, 0], [-Math.PI / 2, 0, 0], 30000);
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i += 1) {
      const h = 0.01 + r() * 0.04;
      P("map", g, box(0.018 + r() * 0.02, h, 0.018 + r() * 0.02), mat(r() < 0.4 ? "#a94a37" : "#efece4", 0.6), [-0.17 + r() * 0.34, 0.015 + h / 2, -0.03 + r() * 0.16]);
    }
  }

  // the framed resume between the closet and the door
  {
    const g = proj("resume", [W - 2.575, 1.56, D - 0.012], Math.PI);
    P("resume", g, box(0.34, 0.44, 0.02), mat("#1a191e", 0.5), [0, 0, 0]);
    const sheet = document.createElement("canvas");
    sheet.width = 600;
    sheet.height = 800;
    T.drawResume(sheet, null);
    const pm = texMat(sheet, { roughness: 0.8 });
    P("resume", g, new THREE.PlaneGeometry(0.3, 0.4), pm, [0, 0, 0.0105]);
    const logo = new Image();
    logo.onload = () => {
      T.drawResume(sheet, logo);
      for (const m of projMats.get("resume") ?? []) if (m.map) m.map.needsUpdate = true;
    };
    logo.src = NU_LOGO;
  }

  // ---------------------------------------------------------------- the floor: sketches and scraps

  type SketchSpot = { kind: T.SketchKind; pos: THREE.Vector3 };
  const sketches: SketchSpot[] = [];
  const SKETCHES: [T.SketchKind, string, number, number, number][] = [
    // kind, paper, x, z, rotation
    ["rover", "white", 2.3, 1.02, 0.3],
    ["manual", "white", 2.0, 1.32, -0.25],
    ["arm", "white", 2.86, 0.98, -0.5],
    ["matrix", "white", 2.4, 1.72, 0.9],
    ["drone", "blue", 2.95, 1.55, 0.2],
    ["gear", "yellow", 2.82, 1.88, -0.7],
    ["map", "green", 3.05, 2.3, 0.6],
    ["rover", "red", 1.72, 2.82, 0.8],
    ["manual", "yellow", 2.32, 0.62, 1.2],
  ];
  SKETCHES.forEach(([kind, paper, x, z, ry], i) => {
    const m = texMat(T.sketch(kind, paper, 100 + i), { roughness: 0.95 });
    const me = mesh(colorRoot, new THREE.PlaneGeometry(0.28, 0.21), m, [x, 0.003 + i * 0.0006, z], { rot: [-Math.PI / 2, 0, ry], tag: "sketch", cast: false });
    sketches.push({ kind, pos: new THREE.Vector3(x, 0.01, z) });
    void me;
  });
  // crumpled pages, duct tape, string, a pencil, a flashlight, construction paper scraps
  {
    let s = 21;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (const [x, z] of [
      [2.05, 1.65],
      [3.1, 1.2],
      [1.85, 2.1],
    ]) {
      const geo = new THREE.IcosahedronGeometry(0.045, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i += 1) p.setXYZ(i, p.getX(i) * (0.75 + r() * 0.5), p.getY(i) * (0.75 + r() * 0.5), p.getZ(i) * (0.75 + r() * 0.5));
      geo.computeVertexNormals();
      mesh(colorRoot, geo, mat("#efebe2", 1, { flatShading: true }), [x, 0.04, z], { tag: "sketch" });
    }
    mesh(colorRoot, new THREE.TorusGeometry(0.05, 0.022, 14, 32), mat("#8e9096", 0.45, { metalness: 0.3 }), [2.12, 0.024, 0.86], { rot: [Math.PI / 2, 0, 0], tag: "sketch" });
    const str = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.15, 0.004, 0.9),
      new THREE.Vector3(2.3, 0.004, 0.8),
      new THREE.Vector3(2.5, 0.004, 0.95),
      new THREE.Vector3(2.55, 0.004, 1.15),
      new THREE.Vector3(2.7, 0.004, 1.12),
    ]);
    mesh(colorRoot, new THREE.TubeGeometry(str, 60, 0.0025, 5), mat("#f2ede0", 0.9), [0, 0, 0], { tag: "sketch", cast: false });
    mesh(colorRoot, cyl(0.0045, 0.0045, 0.17, 6), mat("#f0c330", 0.6), [2.15, 0.006, 1.5], { rot: [Math.PI / 2, 0, 1.1], tag: "sketch" });
    mesh(colorRoot, cyl(0.022, 0.018, 0.16, 16), mat("#1d1d22", 0.4), [2.62, 0.022, 0.74], { rot: [Math.PI / 2, 0, 0.7], tag: "sketch" });
    for (const [c, x, z, ry] of [
      ["#d8584a", 2.72, 1.55, 0.4],
      ["#f1d35a", 2.5, 2.42, -0.8],
      ["#5d84c4", 2.0, 0.95, 1.1],
    ] as [string, number, number, number][]) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0.09, 0.01);
      sh.lineTo(0.07, 0.08);
      sh.lineTo(-0.02, 0.05);
      mesh(colorRoot, new THREE.ShapeGeometry(sh), mat(c, 0.95, { side: THREE.DoubleSide }), [x, 0.006, z], { rot: [-Math.PI / 2, 0, ry], tag: "sketch", cast: false });
    }
  }

  // ---------------------------------------------------------------- facts

  const FACT_SPOTS: Record<string, [number, number, number]> = {
    "f-rovers": [1.4, 0.1, 1.3],
    "f-tape": [2.12, 0.07, 0.86],
    "f-screws": [DRESSER_X - 0.03, 0.53, 1.1],
    "f-panda": [0.42, 1.16, 2.45],
    "f-leather": [W - 1.55, 1.2, D - 0.04],
  };

  // ---------------------------------------------------------------- point cloud

  scene.updateMatrixWorld(true);
  const ids = PROJECTS.map((p) => p.id);
  const idIndex = (id: string) => ids.indexOf(id) + 1;

  const pixelCache = new Map<HTMLCanvasElement, ImageData>();
  const pixels = (c: HTMLCanvasElement) => {
    let d = pixelCache.get(c);
    if (!d) {
      d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
      pixelCache.set(c, d);
    }
    return d;
  };
  const tri = new THREE.Triangle();
  const area = (m: THREE.Mesh) => {
    const g = m.geometry;
    const p = g.attributes.position;
    const idx = g.index;
    const n = idx ? idx.count : p.count;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let sum = 0;
    for (let i = 0; i < n; i += 3) {
      const i0 = idx ? idx.getX(i) : i;
      const i1 = idx ? idx.getX(i + 1) : i + 1;
      const i2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(p, i0).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(p, i1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(p, i2).applyMatrix4(m.matrixWorld);
      sum += tri.set(a, b, c).getArea();
    }
    return sum;
  };

  const P_pos: number[] = [];
  const P_col: number[] = [];
  const P_kind: number[] = [];
  const P_id: number[] = [];
  const P_rand: number[] = [];
  const P_shade: number[] = [];
  const toL = new THREE.Vector3();
  const push = (v: THREE.Vector3, c: THREE.Color, kind: number, id: number, n?: THREE.Vector3) => {
    // lidar return strength: surfaces facing the sensor come back brighter
    let shade = 1;
    if (n) {
      toL.subVectors(LIDAR, v);
      const d = toL.length();
      shade = (0.2 + 0.8 * Math.abs(toL.normalize().dot(n))) * (1.25 / (1 + 0.22 * d));
    }
    P_shade.push(shade);
    P_pos.push(v.x, v.y, v.z);
    P_col.push(c.r, c.g, c.b);
    P_kind.push(kind);
    P_id.push(id);
    P_rand.push(Math.random());
  };

  const sp = new THREE.Vector3();
  const sn = new THREE.Vector3();
  const suv = new THREE.Vector2();
  const sc = new THREE.Color();
  if (LIDAR_MODE) colorRoot.traverse((o) => {
    const m = o as Tagged;
    if (!m.isMesh || !m.userData.tag) return;
    const tag = m.userData.tag;
    const isSketch = tag === "sketch";
    const isProject = idIndex(tag) > 0;
    const density = (m.userData.density ?? (isProject ? 30000 : isSketch ? (m.userData.canvas ? 200000 : 30000) : tag === "nightlight" ? 60000 : 2000)) * Q;
    const count = Math.min(isSketch ? 70000 : 60000, Math.max(isProject ? 60 : 12, Math.round(area(m) * density)));
    let sampler: MeshSurfaceSampler;
    try {
      sampler = new MeshSurfaceSampler(m).build();
    } catch {
      return;
    }
    const mm = Array.isArray(m.material) ? (m.material.find((x) => (x as THREE.MeshStandardMaterial).userData?.canvas) ?? m.material[0]) : m.material;
    const smat = mm as THREE.MeshStandardMaterial;
    const cvs: HTMLCanvasElement | undefined = smat.userData?.canvas;
    const img = cvs ? pixels(cvs) : null;
    const base = smat.color ? smat.color.clone().convertLinearToSRGB() : new THREE.Color(1, 1, 1);
    const hasUV = !!m.geometry.attributes.uv;
    for (let i = 0; i < count; i += 1) {
      sampler.sample(sp, sn, undefined, hasUV ? suv : undefined);
      sp.applyMatrix4(m.matrixWorld);
      sn.transformDirection(m.matrixWorld);
      if (img && hasUV) {
        const u = ((suv.x % 1) + 1) % 1;
        const v = ((suv.y % 1) + 1) % 1;
        const px = Math.min(img.width - 1, Math.floor(u * img.width));
        const py = Math.min(img.height - 1, Math.floor((1 - v) * img.height));
        const k = (py * img.width + px) * 4;
        sc.setRGB(img.data[k] / 255, img.data[k + 1] / 255, img.data[k + 2] / 255);
      } else sc.copy(base);
      if (isSketch && img) {
        const lum = sc.r * 0.3 + sc.g * 0.59 + sc.b * 0.11;
        const paperLum = (img.data[0] * 0.3 + img.data[1] * 0.59 + img.data[2] * 0.11) / 255;
        const isInk = Math.abs(lum - paperLum) > 0.2;
        if (isInk) push(sp, sc, 2, 0);
        else if (Math.random() < 0.06) push(sp, sc, 3, 0);
      } else if (isSketch) push(sp, sc, 3, 0);
      else if (tag === "nightlight") push(sp, new THREE.Color(1, 0.8, 0.55), 1, 0);
      else push(sp, sc, isProject ? 1 : 0, isProject ? idIndex(tag) : 0, isProject ? undefined : sn);
    }
  });
  // sparkles for the hidden facts
  if (LIDAR_MODE) for (const f of FACTS) {
    const at = FACT_SPOTS[f.id];
    if (!at) continue;
    for (let i = 0; i < 5; i += 1) {
      sp.set(at[0] + (Math.random() - 0.5) * 0.05, at[1] + (Math.random() - 0.5) * 0.05, at[2] + (Math.random() - 0.5) * 0.05);
      push(sp, new THREE.Color(1, 0.86, 0.6), 4, 0);
    }
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.Float32BufferAttribute(P_pos, 3));
  pGeo.setAttribute("aColor", new THREE.Float32BufferAttribute(P_col, 3));
  pGeo.setAttribute("aKind", new THREE.Float32BufferAttribute(P_kind, 1));
  pGeo.setAttribute("aId", new THREE.Float32BufferAttribute(P_id, 1));
  pGeo.setAttribute("aRand", new THREE.Float32BufferAttribute(P_rand, 1));
  pGeo.setAttribute("aShade", new THREE.Float32BufferAttribute(P_shade, 1));
  const pu = {
    uTime: { value: 0 },
    uR: { value: -1 },
    uOrigin: { value: LIDAR.clone() },
    uPx: { value: 600 },
    uHover: { value: 0 },
    uFocus: { value: 0 },
    uDim: { value: 1 },
  };
  const pMat = new THREE.ShaderMaterial({
    uniforms: pu,
    vertexShader: POINT_VS,
    fragmentShader: POINT_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  if (opts.debug) console.log("points", P_kind.length);
  const cloud = new THREE.Points(pGeo, pMat);
  cloud.frustumCulled = false;
  scene.add(cloud);
  wipe.uOrigin.value.copy(LIDAR);

  // ---------------------------------------------------------------- glows

  const glowTex = (() => {
    const c = T.canvas(128, 128, (x, w, h) => {
      const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(255,255,255,0.45)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const sprite = (color: string, size: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.set(size, size, 1);
    scene.add(s);
    return s;
  };
  const nlGlow = sprite("#ffb46a", 0.9);
  nlGlow.position.copy(NIGHTLIGHT).add(new THREE.Vector3(0, 0, 0.05));
  const flash = sprite("#ff8877", 0.5);
  flash.position.copy(LIDAR);
  flash.material.opacity = 0;

  // ---------------------------------------------------------------- threads

  const threadMat = new THREE.ShaderMaterial({
    uniforms: { uProg: { value: 0 }, uPx: pu.uPx, uTime: pu.uTime, uAlpha: { value: 0 } },
    vertexShader: THREAD_VS,
    fragmentShader: POINT_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const threads = new THREE.Points(new THREE.BufferGeometry(), threadMat);
  threads.frustumCulled = false;
  scene.add(threads);

  const centers = new Map<string, THREE.Vector3>();
  const radii = new Map<string, number>();
  const hitMeshes: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial();
  const bbox = new THREE.Box3();
  for (const [id, g] of projectRoots) {
    bbox.setFromObject(g);
    const c = bbox.getCenter(new THREE.Vector3());
    const s = bbox.getSize(new THREE.Vector3());
    centers.set(id, c);
    radii.set(id, Math.max(s.x, s.y, s.z) / 2);
    const pad = 0.05;
    const hm = new THREE.Mesh(new THREE.BoxGeometry(s.x + pad, s.y + pad, s.z + pad), hitMat);
    hm.position.copy(c);
    hm.visible = false;
    hm.userData.pick = { kind: "project", id };
    scene.add(hm);
    hitMeshes.push(hm);
  }
  {
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), hitMat);
    hm.position.copy(NIGHTLIGHT);
    hm.visible = false;
    hm.userData.pick = { kind: "story", id: "story" };
    scene.add(hm);
    hitMeshes.push(hm);
    centers.set("story", NIGHTLIGHT.clone().add(new THREE.Vector3(0.3, 0, 0.6)));
    radii.set("story", 0.5);
  }
  for (const f of FACTS) {
    const at = FACT_SPOTS[f.id];
    if (!at) continue;
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), hitMat);
    hm.position.set(...at);
    hm.visible = false;
    hm.userData.pick = { kind: "fact", id: f.id };
    scene.add(hm);
    hitMeshes.push(hm);
  }

  // a soft coral beacon over everything you can open, warm sparks where facts hide
  const beacons = new Map<string, THREE.Sprite>();
  for (const [id, c] of centers) {
    if (id === "story") continue;
    const sp = sprite("#ff8877", 0.14);
    sp.position.copy(c);
    sp.position.y += (radii.get(id) ?? 0.1) + 0.06;
    sp.material.opacity = 0;
    beacons.set(id, sp);
  }
  const sparks: THREE.Sprite[] = [];
  for (const f of FACTS) {
    const at = FACT_SPOTS[f.id];
    if (!at) continue;
    const sp = sprite("#ffd29a", 0.08);
    sp.position.set(...at);
    sp.material.opacity = 0;
    sparks.push(sp);
  }

  function buildThreads(id: string) {
    const p = PROJECTS.find((x) => x.id === id);
    const from = centers.get(id);
    if (!p || !from) return;
    const start = from.clone();
    start.y = Math.max(start.y, 0.05);
    const pos: number[] = [];
    const tt: number[] = [];
    const col: number[] = [];
    const targets: [THREE.Vector3, number[]][] = [];
    for (const s of sketches) if (p.sketches.includes(s.kind)) targets.push([s.pos, [0.95, 0.93, 0.88]]);
    for (const r of p.related) {
      const c = centers.get(r);
      if (c) targets.push([c, [1, 0.53, 0.47]]);
    }
    const tmp = new THREE.Vector3();
    for (const [to, c] of targets) {
      const dist = start.distanceTo(to);
      const mid = start.clone().lerp(to, 0.5);
      mid.y = Math.max(start.y, to.y) + 0.25 + dist * 0.3;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, to);
      const n = Math.max(12, Math.round(curve.getLength() / 0.022));
      for (let i = 0; i <= n; i += 1) {
        curve.getPoint(i / n, tmp);
        pos.push(tmp.x, tmp.y, tmp.z);
        tt.push(i / n);
        col.push(...c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aT", new THREE.Float32BufferAttribute(tt, 1));
    g.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
    threads.geometry.dispose();
    threads.geometry = g;
  }

  // ---------------------------------------------------------------- camera choreography

  type View = { pos: THREE.Vector3; target: THREE.Vector3 };
  const V = (p: [number, number, number], t: [number, number, number]): View => ({ pos: new THREE.Vector3(...p), target: new THREE.Vector3(...t) });
  const HALL_VIEW = V([0.58, 1.6, D + 1.55], [1.7, 0.85, 0.6]);
  const ENTER_VIEW = V([0.95, 1.55, D - 0.55], [2.45, 0.3, 1.25]);
  const HOME = V([0.7, 1.78, D - 0.35], [2.4, 0.45, 1.15]);

  const cam = { pos: HALL_VIEW.pos.clone(), target: HALL_VIEW.target.clone() };
  let fly: { from: View; to: View; t: number; dur: number } | null = null;
  let rest: View = HOME;
  const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const flyTo = (to: View, dur = 1.4) => {
    fly = { from: { pos: cam.pos.clone(), target: cam.target.clone() }, to, t: 0, dur };
    rest = to;
  };
  const viewFor = (id: string, centered = false): View => {
    let c = centers.get(id)!;
    const r = radii.get(id) ?? 0.2;
    if (id === "resume") {
      const pos = new THREE.Vector3(c.x, 1.5, D - 0.95);
      const side = new THREE.Vector3().subVectors(c, pos).cross(new THREE.Vector3(0, 1, 0)).normalize();
      return { pos, target: c.clone().addScaledVector(side, wide() && !centered ? 0.32 : 0) };
    }
    if (id === "dalle") {
      // straight on to the prints over the bed
      c = c.clone();
      const pos = new THREE.Vector3(1.55, 1.5, c.z);
      const side = new THREE.Vector3().subVectors(c, pos).cross(new THREE.Vector3(0, 1, 0)).normalize();
      return { pos, target: c.clone().addScaledVector(side, wide() && !centered ? 0.55 : 0) };
    }
    const dir = HOME.pos.clone().sub(c);
    dir.y = 0;
    dir.normalize();
    const dist = Math.max(0.85, r * 3.6);
    const pos = c.clone().addScaledVector(dir, dist);
    pos.y = c.y + dist * 0.8 + 0.2;
    pos.x = THREE.MathUtils.clamp(pos.x, 0.25, W - 0.25);
    pos.z = THREE.MathUtils.clamp(pos.z, 0.25, D - 0.25);
    pos.y = THREE.MathUtils.clamp(pos.y, 0.3, H - 0.15);
    // in a panel layout the subject sits left of center
    const side = new THREE.Vector3().subVectors(c, pos).cross(new THREE.Vector3(0, 1, 0)).normalize();
    const target = c.clone().addScaledVector(side, wide() && !centered ? dist * 0.32 : 0);
    return { pos, target };
  };

  const wide = () => cv.clientWidth > 900;

  // ---------------------------------------------------------------- state

  let phase: "intro" | "room" = opts.reduced ? "room" : "intro";
  let introT = opts.reduced ? 20 : (opts.debug?.at ?? 0);
  let time = 0;
  let hovered: Pick = null;
  let focused: Pick = null;
  let threadProg = 0;
  let idle = 0;
  const pointer = new THREE.Vector2(0, 0);
  if (opts.debug?.hover) setTimeout(() => { hovered = { kind: "project", id: opts.debug!.hover! }; buildThreads(opts.debug!.hover!); threadProg = 0.99; }, 50);
  const ndc = new THREE.Vector2(-9, -9);
  const raycaster = new THREE.Raycaster();
  let dirty = true;
  let split = 0;
  let markA = opts.reduced ? 1 : 0;

  const finishIntro = () => {
    introT = 20;
    phase = "room";
    if (LIDAR_MODE) {
      colorRoot.visible = false;
      lights.visible = false;
      wipe.uR.value = 30;
      pu.uR.value = 30;
    }
    nlGlow.material.opacity = 0.55;
    if (!fly) {
      cam.pos.copy(HOME.pos);
      cam.target.copy(HOME.target);
    }
    opts.onPhase("room");
  };
  if (opts.reduced || (opts.debug && opts.debug.at > 9)) finishIntro();
  else opts.onPhase("intro");

  // ---------------------------------------------------------------- input

  // Walking around: drag to look, scroll / pinch / WASD / arrows to move.
  let yaw = 0;
  let pitch = 0;
  let userView: View | null = null;
  let walking = 0; // seconds since the last walk input, for snappier easing
  const keys = new Set<string>();
  const canWalk = () => phase === "room" && !focused;
  const beginWalk = () => {
    // pick up from wherever the camera is now, even mid-flight
    if (fly) {
      rest = { pos: cam.pos.clone(), target: cam.target.clone() };
      fly = null;
    }
    if (!userView) {
      const d = rest.target.clone().sub(rest.pos).normalize();
      yaw = Math.atan2(d.x, d.z);
      pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      userView = { pos: rest.pos.clone(), target: rest.target.clone() };
    }
    walking = 0;
  };
  const applyWalk = (move: THREE.Vector3) => {
    const pos = userView!.pos.clone().add(move);
    pos.x = THREE.MathUtils.clamp(pos.x, 0.45, W - 0.45);
    pos.z = THREE.MathUtils.clamp(pos.z, 0.45, D - 0.45);
    pitch = THREE.MathUtils.clamp(pitch, -1.25, 1.0);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    userView = { pos, target: pos.clone().add(dir) };
    rest = userView;
  };
  const forward = () => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const rightV = () => new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));

  const pointers = new Map<number, { x: number; y: number }>();
  let downAt = { x: 0, y: 0 };
  let dragged = false;
  let pinch = 0;

  const onMove = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    pointer.copy(ndc);
    idle = 0;
    dirty = true;
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) dragged = true;
    if (!canWalk() || !dragged) return;
    if (pointers.size === 1) {
      beginWalk();
      yaw += (e.clientX - prev.x) * 0.0028;
      pitch += (e.clientY - prev.y) * 0.0028;
      applyWalk(new THREE.Vector3());
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) {
        beginWalk();
        applyWalk(forward().multiplyScalar((dist - pinch) * 0.008));
      }
      pinch = dist;
    }
  };
  const onDown = (e: PointerEvent) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downAt = { x: e.clientX, y: e.clientY };
      dragged = false;
    }
    pinch = 0;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {
      /* not all pointers can be captured */
    }
    onMove(e);
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinch = 0;
  };
  const onLeave = () => {
    ndc.set(-9, -9);
    dirty = true;
  };
  const onClick = () => {
    idle = 0;
    if (phase === "intro" || dragged) return;
    if (hovered) select(hovered);
    else if (focused) {
      opts.onSelect(null);
      home();
    }
  };
  const onWheel = (e: WheelEvent) => {
    if (!canWalk()) return;
    e.preventDefault();
    beginWalk();
    applyWalk(forward().multiplyScalar(THREE.MathUtils.clamp(-e.deltaY, -120, 120) * 0.0016));
  };
  const WALK_KEYS = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"];
  const onKeyDown = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    const k = e.key.toLowerCase();
    if (!WALK_KEYS.includes(k) || !canWalk()) return;
    if (k.startsWith("arrow")) e.preventDefault();
    keys.add(k);
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  const onBlur = () => keys.clear();
  cv.addEventListener("pointermove", onMove);
  cv.addEventListener("pointerdown", onDown);
  cv.addEventListener("pointerup", onUp);
  cv.addEventListener("pointercancel", onUp);
  cv.addEventListener("pointerleave", onLeave);
  cv.addEventListener("click", onClick);
  cv.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  function select(p: Pick) {
    if (!p) return home();
    focused = p;
    hovered = null;
    if (p.kind === "project") {
      pu.uFocus.value = idIndex(p.id);
      flyTo(viewFor(p.id));
    } else if (p.kind === "story") {
      pu.uFocus.value = 0;
      flyTo(wide() ? V([3.3, 0.62, 2.15], [1.85, 0.2, 0.45]) : V([2.95, 0.9, 2.6], [2.25, 0.15, 0.6]), 1.8);
    }
    opts.onSelect(p);
  }
  function home() {
    focused = null;
    pu.uFocus.value = 0;
    flyTo(userView ?? HOME, 1.3);
  }

  // ---------------------------------------------------------------- loop

  const label = opts.label;
  const proj2 = new THREE.Vector3();
  let w = 0;
  let h = 0;
  const resize = () => {
    const nw = cv.clientWidth;
    const nh = cv.clientHeight;
    if (nw === w && nh === h) return;
    w = nw;
    h = nh;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.fov = camera.aspect < 0.8 ? 72 : 56;
    camera.updateProjectionMatrix();
    pu.uPx.value = (h * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  };

  const K = (a: View, b: View, u: number, out: { pos: THREE.Vector3; target: THREE.Vector3 }) => {
    out.pos.lerpVectors(a.pos, b.pos, u);
    out.target.lerpVectors(a.target, b.target, u);
  };

  let last = performance.now();
  let raf = 0;
  const look = new THREE.Vector3();

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    resize();
    if (!opts.reduced) time += dt;
    pu.uTime.value = time;

    // ---- intro
    if (phase === "intro") {
      if (!opts.debug?.freeze) introT += dt;
      const t = introT;
      if (!LIDAR_MODE) {
        // walk in from the landing and settle where the whole room is in view
        if (t < 4.2) K(HALL_VIEW, ENTER_VIEW, ease(Math.min(1, t / 4.2)), cam);
        else K(ENTER_VIEW, HOME, ease(Math.min(1, (t - 4.2) / 3)), cam);
        markA = THREE.MathUtils.smoothstep(t, 6.2, 7.4);
        if (t > 7.4) finishIntro();
      } else {
      if (t < 4.2) K(HALL_VIEW, ENTER_VIEW, ease(Math.min(1, t / 4.2)), cam);
      else if (t > 5.2) K(ENTER_VIEW, HOME, ease(Math.min(1, (t - 5.2) / 3.2)), cam);
      // the nightlight clicks off
      const nlOn = t < 4.35 ? 1 : t < 4.42 ? 0.3 : t < 4.47 ? 0.8 : 0;
      nlLight.intensity = 4 * nlOn;
      NL_GLOW.emissiveIntensity = 3 * nlOn + 0.1;
      nlGlow.material.opacity = 0.75 * nlOn;
      hallLight.intensity = 2.4 * (1 - 0.35 * THREE.MathUtils.smoothstep(t, 4.3, 4.8));
      // the rover's lidar spins up and fires
      const f = t > 4.95 ? Math.exp(-(t - 4.95) / 0.35) * Math.min(1, (t - 4.95) / 0.06) : 0;
      flash.material.opacity = f;
      flash.scale.setScalar(0.15 + f * 0.6);
      const R = t < 5.05 ? -1 : 7.5 * (1 - (1 - Math.min(1, (t - 5.05) / 3.6)) ** 2.2);
      wipe.uR.value = R;
      pu.uR.value = R;
      if (t > 7.4 && nlGlow.material.opacity < 0.55) nlGlow.material.opacity = Math.min(0.55, (t - 7.4) * 0.5);
      if (t > 8.7) finishIntro();
      }
    } else {
      // ---- room: fly, drift, parallax
      if (fly) {
        fly.t += dt / fly.dur;
        const u = ease(Math.min(1, fly.t));
        cam.pos.lerpVectors(fly.from.pos, fly.to.pos, u);
        cam.target.lerpVectors(fly.from.target, fly.to.target, u);
        if (fly.t >= 1) fly = null;
      } else {
        walking += dt;
        const rate = walking < 0.6 ? 14 : 3;
        cam.pos.lerp(rest.pos, 1 - Math.exp(-dt * rate));
        cam.target.lerp(rest.target, 1 - Math.exp(-dt * rate));
      }
      // held keys walk and turn
      if (keys.size && canWalk()) {
        beginWalk();
        const m = new THREE.Vector3();
        if (keys.has("w") || keys.has("arrowup")) m.add(forward());
        if (keys.has("s") || keys.has("arrowdown")) m.sub(forward());
        if (keys.has("d")) m.add(rightV());
        if (keys.has("a")) m.sub(rightV());
        if (keys.has("arrowleft")) yaw += dt * 1.6;
        if (keys.has("arrowright")) yaw -= dt * 1.6;
        if (m.lengthSq() > 0) m.normalize().multiplyScalar(dt * 1.3);
        applyWalk(m);
      }
      // the room always stays lit
      idle += dt;
    }

    const par = opts.reduced || phase === "intro" ? 0 : 1;
    const breathe = opts.reduced ? 0 : Math.sin(time * 0.25) * 0.03;
    camera.position.copy(cam.pos);
    camera.position.y += breathe;
    look.copy(cam.target);
    const fwd = new THREE.Vector3().subVectors(cam.target, cam.pos).normalize();
    const rgt = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
    const k = focused ? 0.08 : userView ? 0.04 : 0.28;
    look.addScaledVector(rgt, pointer.x * k * par).addScaledVector(camera.up, pointer.y * k * 0.6 * par);
    camera.lookAt(look);
    camera.updateMatrixWorld();

    // ---- hover
    if (phase === "room" && (dirty || fly) && !opts.debug?.hover) {
      dirty = false;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(hitMeshes, false)[0];
      const p = (hit?.object.userData.pick as Pick) ?? null;
      const same = (a: Pick, b: Pick) => (a && b ? a.id === b.id : a === b);
      if (!same(p, hovered)) {
        hovered = p;
        threadProg = 0;
        if (p?.kind === "project") buildThreads(p.id);
        cv.style.cursor = p ? "pointer" : "";
      }
    }
    pu.uHover.value = hovered?.kind === "project" ? idIndex(hovered.id) : 0;
    const showThreads = hovered?.kind === "project";
    threadProg = showThreads ? Math.min(1, threadProg + dt * 1.4) : threadProg;
    threadMat.uniforms.uProg.value = ease(threadProg);
    threadMat.uniforms.uAlpha.value += ((showThreads ? 1 : 0) - threadMat.uniforms.uAlpha.value) * Math.min(1, dt * 8);

    // ---- label
    if (hovered && phase === "room") {
      let text = "";
      let at: THREE.Vector3 | undefined;
      if (hovered.kind === "project") {
        const p = PROJECTS.find((x) => x.id === hovered!.id)!;
        text = p.label;
        at = centers.get(p.id)!.clone();
        at.y += (radii.get(p.id) ?? 0.1) + 0.04;
      } else if (hovered.kind === "story") {
        text = "the nightlight";
        at = NIGHTLIGHT.clone().add(new THREE.Vector3(0, 0.12, 0));
      } else {
        const f = FACTS.find((x) => x.id === hovered!.id);
        text = f ? `something ${f.where}` : "";
        at = new THREE.Vector3(...(FACT_SPOTS[hovered.id] ?? [0, 0, 0])).add(new THREE.Vector3(0, 0.08, 0));
      }
      proj2.copy(at).project(camera);
      label.textContent = text;
      label.style.opacity = "1";
      label.style.transform = `translate(${((proj2.x + 1) / 2) * w}px, ${((1 - proj2.y) / 2) * h}px) translate(-50%, -130%)`;
    } else label.style.opacity = "0";

    // project beacons and fact sparks
    for (const [id, sp] of beacons) {
      const on = (hovered?.id === id ? 1 : 0) + (focused?.id === id ? 1 : 0);
      sp.material.opacity = markA * (focused && focused.id !== id ? 0.15 : 0.55 + 0.25 * Math.sin(time * 2 + sp.position.x * 7) + 0.3 * Math.min(1, on));
      const k = 0.13 + 0.06 * Math.min(1, on);
      sp.scale.set(k, k, 1);
    }
    for (const sp of sparks) sp.material.opacity = markA * (focused ? 0.2 : 1) * (0.1 + 0.9 * Math.max(0, Math.sin(time * 1.6 + sp.position.z * 9)) ** 6);
    for (const [id, mats] of projMats) {
      const on = hovered?.id === id ? 1 : 0;
      for (const m of mats) {
        const k = Math.min(1, dt * 10);
        m.emissive.lerp(on ? CORAL_E : (m.userData.baseE as THREE.Color), k);
        const goal = on ? Math.max(m.userData.baseI as number, 0.35) : (m.userData.baseI as number);
        m.emissiveIntensity += (goal - m.emissiveIntensity) * k;
      }
    }

    if (phase === "intro" || !LIDAR_MODE) {
      renderer.setScissorTest(false);
      renderer.render(scene, camera);
      return;
    }
    // room: color render left of the divider, lidar cloud to the right
    const sx = Math.round(split * w);
    renderer.setScissorTest(true);
    if (sx > 0) {
      renderer.setScissor(0, 0, sx, h);
      colorRoot.visible = true;
      lights.visible = true;
      cloud.visible = false;
      threads.visible = false;
      flash.visible = false;
      nlLight.intensity = 4;
      NL_GLOW.emissiveIntensity = 3;
      hallLight.intensity = 1.6;
      wipe.uR.value = -1;
      renderer.render(scene, camera);
    }
    if (sx < w) {
      renderer.setScissor(sx, 0, w - sx, h);
      colorRoot.visible = false;
      lights.visible = false;
      cloud.visible = true;
      threads.visible = true;
      flash.visible = true;
      wipe.uR.value = 30;
      renderer.render(scene, camera);
    }
  };
  raf = requestAnimationFrame(tick);

  return {
    select,
    home: () => home(),
    skip: () => {
      if (phase === "intro") finishIntro();
    },
    look: (p: Pick) => {
      idle = 0;
      if (!p) {
        focused = null;
        flyTo(userView ?? HOME, 1.3);
        return;
      }
      focused = p;
      if (p.kind === "project") flyTo(viewFor(p.id, true), 1.6);
      else if (p.kind === "story") flyTo(V([3.15, 0.85, 2.5], [2.15, 0.2, 0.7]), 1.8);
      else {
        const at = FACT_SPOTS[p.id];
        if (at) {
          const c = new THREE.Vector3(...at);
          const dir = HOME.pos.clone().sub(c).setY(0).normalize();
          flyTo({ pos: c.clone().addScaledVector(dir, 1.1).setY(c.y + 0.6), target: c }, 1.6);
        }
      }
    },
    setSplit: (f: number) => {
      split = THREE.MathUtils.clamp(f, 0, 1);
    },
    replay: () => {
      focused = null;
      hovered = null;
      pu.uFocus.value = 0;
      fly = null;
      colorRoot.visible = true;
      lights.visible = true;
      cloud.visible = true;
      threads.visible = true;
      flash.visible = true;
      phase = "intro";
      introT = 0;
      wipe.uR.value = -1;
      pu.uR.value = -1;
      cam.pos.copy(HALL_VIEW.pos);
      cam.target.copy(HALL_VIEW.target);
      rest = HOME;
      userView = null;
      opts.onPhase("intro");
    },
    dispose: () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener("pointermove", onMove);
      cv.removeEventListener("pointerdown", onDown);
      cv.removeEventListener("pointerup", onUp);
      cv.removeEventListener("pointercancel", onUp);
      cv.removeEventListener("pointerleave", onLeave);
      cv.removeEventListener("click", onClick);
      cv.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const x of mats) {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        }
      });
      matCache.clear();
      renderer.dispose();
    },
  };
}
