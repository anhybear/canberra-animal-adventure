import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { collectibles, landmarks, type CollectibleDefinition } from "../assets/manifest";

export interface CollectibleObject { id: string; pivot: THREE.Object3D }
export type Collider =
  | { kind: "box"; id: string; center: [number, number]; halfSize: [number, number] }
  | { kind: "circle"; id: string; center: [number, number]; radius: number };
export interface TreeObstacle { x: number; z: number; radius: number; minY: number; maxY: number; trunkRadius: number; climbHeight: number; canopyHeight: number }
export interface WorldBuild {
  root: THREE.Group;
  ground: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  water: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  landmarkBeacons: Map<string, THREE.Object3D>;
  colliders: Collider[];
  treeObstacles: TreeObstacle[];
  balloons: THREE.Group[];
  asphaltMap: THREE.Texture;
  update: (elapsed: number, aerial?: boolean, player?: { x: number; z: number }) => void;
}

export type V3 = [number, number, number];
const TAU = Math.PI * 2;
const suburbanRoutes: Array<Array<[number, number]>> = [
  [[28, -39], [28, -51], [12, -67], [-9, -75], [-38, -62], [-62, -31], [-72, -7], [-63, 29], [-48, 48], [-28, 65], [11, 72], [28, 60], [28, 42]],
  [[-25, -39], [-32, -49], [-38, -62]],
  [[-25, 42], [-28, 53], [-28, 65]],
  [[28, -39], [35, -48], [50, -50], [65, -55]],
  [[28, 42], [42, 38], [57, 40], [68, 46]],
];
const suburbanCurves = suburbanRoutes.map((points) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.25));
const suburbanRoadSamples = suburbanCurves.flatMap((curve) => curve.getSpacedPoints(Math.ceil(curve.getLength() / 2)));

const shorePoints = [
  [-40, -1], [-35, -4.5], [-28, -6.2], [-16, -5.3], [-5, -5.8],
  [7, -4.6], [20, -6.3], [30, -4.4], [38, -2.5], [39, 0.3],
  [33, 3.4], [25, 5.1], [13, 5.6], [1, 4.9], [-10, 4.5],
  [-21, 6.2], [-31, 4.6], [-37, 2.8],
];
const shoreline = new THREE.CatmullRomCurve3(shorePoints.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "catmullrom", 0.35).getPoints(160);

/** The same shoreline drives the mesh and splashes; bridge decks stay dry. */
export function isLake(x: number, z: number): boolean {
  if (Math.abs(z) > 7 || Math.abs(x) > 40) return false;
  if ([0, -25, 28].some((bridgeX) => Math.abs(x - bridgeX) < (bridgeX === 0 ? 2.25 : 1.65))) return false;
  let inside = false;
  for (let i = 0, j = shoreline.length - 1; i < shoreline.length; j = i++) {
    const a = shoreline[i], b = shoreline[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export function groundHeight(x: number, z: number): number {
  if (Math.abs(z) < 7.1 && [0, 28].some((bx) => Math.abs(x - bx) < (bx === 0 ? 2.2 : 1.6))) return 0.185;
  if (z > -6 && z < 7.1 && Math.abs(x + 25) < 1.6) return 0.185;
  if (Math.abs(x - 28) < 1.6 && Math.abs(z) >= 7.1 && Math.abs(z) < 8.7) return THREE.MathUtils.lerp(0.185, 0.055, (Math.abs(z) - 7.1) / 1.6);
  return Math.max(0.055, terrainHeight(x, z));
}

function terrainHeight(x: number, z: number) {
  const radius = Math.hypot(x, z);
  if (radius <= 94) return -0.06;
  const fade = THREE.MathUtils.smoothstep(radius, 94, 147);
  const ridge = 21 + Math.sin(x * 0.022 + z * 0.013) * 10 + Math.sin(z * 0.033 - x * 0.017) * 7 + Math.sin(x * 0.085) * Math.cos(z * 0.061) * 3;
  const runwayClearance = Math.max(THREE.MathUtils.smoothstep(Math.abs(x - 53), 10, 27), THREE.MathUtils.smoothstep(radius, 110, 145));
  return Math.max(0, ridge) * fade * runwayClearance - 0.06;
}

export function random(seed = 9) {
  let value = seed;
  return () => { value = (Math.imul(value, 1664525) + 1013904223) >>> 0; return value / 4294967296; };
}

export function texture(kind: "grass" | "stone" | "water"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const rand = random(kind === "grass" ? 3 : 19);
  ctx.fillStyle = kind === "grass" ? "#879c62" : kind === "stone" ? "#d9d3be" : "#8095a2";
  ctx.fillRect(0, 0, 256, 256);
  if (kind === "water") {
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const value = Math.round(128 + 35 * Math.sin(x * TAU / 32 + Math.sin(y * TAU / 64) * 2) + 24 * Math.sin(y * TAU / 16 + Math.sin(x * TAU / 128)));
        ctx.fillStyle = `rgb(${value},${value},${value})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else {
    for (let i = 0; i < 20000; i++) {
      const light = rand() > 0.55;
      ctx.fillStyle = light ? `rgba(255,250,209,${rand() * 0.19})` : `rgba(36,55,25,${rand() * 0.15})`;
      ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 3, 1 + rand() * 3);
    }
    if (kind === "grass") {
      for (let i = 0; i < 1400; i++) {
        const x = rand() * 256, y = rand() * 256;
        ctx.strokeStyle = rand() > 0.5 ? "rgba(226,228,146,.18)" : "rgba(43,81,37,.18)";
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rand() * 3 - 1.5, y - 2 - rand() * 4); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = "rgba(89,86,70,.14)";
      for (let y = 0; y < 256; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
        for (let x = (y % 128) ? 64 : 0; x < 256; x += 128) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 64); ctx.stroke();
        }
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (kind !== "water") map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Bake static details once, keeping architecture and hundreds of trees to a few draws. */
export class Scenery {
  private pieces = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();
  constructor(private cellSize = 0) {}
  private transform = new THREE.Object3D();
  add(geometry: THREE.BufferGeometry, material: THREE.Material, position: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], rotation: V3 = [0, 0, 0], color?: THREE.Color) {
    this.transform.position.set(...position); this.transform.scale.set(...scale); this.transform.rotation.set(...rotation); this.transform.updateMatrix();
    const baked = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    baked.applyMatrix4(this.transform.matrix);
    // All primitives share these attributes; extruded shapes have no UV need here.
    if (!baked.getAttribute("uv")) baked.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(baked.getAttribute("position").count * 2), 2));
    const vertices = baked.getAttribute("position");
    const uvScale = material.userData.worldUVScale as number | undefined;
    if (uvScale) {
      const uv = baked.getAttribute("uv");
      for (let i = 0; i < vertices.count; i++) uv.setXY(i, vertices.getX(i) * uvScale, vertices.getZ(i) * uvScale);
    }
    if (color) {
      const colors = new Float32Array(vertices.count * 3);
      for (let i = 0; i < vertices.count; i++) color.toArray(colors, i * 3);
      baked.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    }
    const cell = this.cellSize ? `${Math.floor(position[0] / this.cellSize)},${Math.floor(position[2] / this.cellSize)}` : "";
    const key = `${material.uuid}:${cell}`;
    const bucket = this.pieces.get(key) ?? { material, geometries: [] };
    bucket.geometries.push(baked); this.pieces.set(key, bucket);
  }
  box(material: THREE.Material, position: V3, size: V3, rotation: V3 = [0, 0, 0]) { this.add(cube, material, position, size, rotation); }
  sphere(material: THREE.Material, position: V3, size: V3) { this.add(sphere, material, position, size); }
  cylinder(material: THREE.Material, position: V3, radius: number, height: number, rotation: V3 = [0, 0, 0]) { this.add(cylinder, material, position, [radius, height, radius], rotation); }
  beam(material: THREE.Material, from: V3, to: V3, radius: number) {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
    const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()));
    this.add(branch, material, a.add(b).multiplyScalar(0.5).toArray() as V3, [radius, direction.length(), radius], [rotation.x, rotation.y, rotation.z]);
  }
  finish(root: THREE.Group, shadows = true) {
    for (const { material, geometries } of this.pieces.values()) {
      const merged = mergeGeometries(geometries, false)!;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = shadows && !material.transparent && !material.userData.noShadow; mesh.receiveShadow = shadows;
      root.add(mesh);
      geometries.forEach((geometry) => geometry.dispose());
    }
    this.pieces.clear();
  }
}
const cube = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(1, 10, 7);
const canopy = new THREE.SphereGeometry(1, 10, 7);
const distantCanopy = new THREE.SphereGeometry(1, 7, 5);
const hillsideCanopy = new THREE.SphereGeometry(1, 6, 4);
const canopyPositions = canopy.getAttribute("position");
for (let i = 0; i < canopyPositions.count; i++) {
  const x = canopyPositions.getX(i), y = canopyPositions.getY(i), z = canopyPositions.getZ(i);
  const r = 1 + Math.sin(x * 13 + z * 8) * Math.cos(y * 11 + z * 5) * 0.2;
  canopyPositions.setXYZ(i, x * r, y * r, z * r);
}
canopy.computeVertexNormals();
function foliageTexture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!, rand = random(87);
  ctx.fillStyle = "#93a97a"; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256, y = rand() * 256, angle = rand() * TAU;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = ["#b7c89e", "#829866", "#647e51", "#cbd8ad", "#95ad80"][i % 5];
    ctx.beginPath(); ctx.ellipse(0, 0, 1.1 + rand(), 3 + rand() * 4, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 1);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}
const cylinder = new THREE.CylinderGeometry(0.8, 1, 1, 10);
const branch = new THREE.CylinderGeometry(0.8, 1, 1, 6);
const leafCard = new THREE.PlaneGeometry(1, 1);
const canopyColors = ["#738b62", "#92a26c", "#afbc81", "#648775"].map((color) => new THREE.Color(color));
export function material(color: string, roughness = 0.85) { return new THREE.MeshStandardMaterial({ color, roughness }); }

export function createWorld(): WorldBuild {
  const root = new THREE.Group(); root.name = "Canberra park";
  const staticWorld = new Scenery();
  const landmarkBeacons = new Map<string, THREE.Object3D>();
  const treeObstacles: TreeObstacle[] = [];
  const wind = { value: 0 };
  const grassMap = texture("grass"); grassMap.repeat.set(208, 208);
  const stoneMap = texture("stone"); stoneMap.repeat.set(2, 2);
  const foliage = foliageTexture();
  const leafFringe = leafyFringeTexture();
  const barkMap = surfaceTexture("bark"), pavementMap = surfaceTexture("pavers"), asphaltMap = surfaceTexture("asphalt");
  const palette = {
    lawn: new THREE.MeshStandardMaterial({ color: "#bed391", map: grassMap, roughness: 1 }),
    stone: new THREE.MeshStandardMaterial({ color: "#f2e8ce", map: stoneMap, roughness: 0.92 }),
    white: material("#f1eee2"), dark: material("#293d42"), glass: material("#457781", 0.24),
    road: new THREE.MeshStandardMaterial({ color: "#858b86", map: asphaltMap, roughness: 0.96 }), path: new THREE.MeshStandardMaterial({ color: "#e3d1ab", map: pavementMap, bumpMap: pavementMap, bumpScale: 0.018, roughness: 0.95 }), sand: material("#d3bc92"), curb: material("#d6d7c4"),
    bark: new THREE.MeshStandardMaterial({ color: "#e4d9bf", map: barkMap, bumpMap: barkMap, bumpScale: 0.07, roughness: 1 }), wood: material("#a78453"),
    brass: material("#d8ac50", 0.42), copper: material("#77998c", 0.5),
    canopy: new THREE.MeshStandardMaterial({ vertexColors: true, map: foliage, bumpMap: foliage, bumpScale: 0.11, roughness: 0.98 }),
    fringe: new THREE.MeshStandardMaterial({ vertexColors: true, map: leafFringe, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }),
    leaf: ["#738b62", "#92a26c", "#afbc81", "#648775"].map((color) => new THREE.MeshStandardMaterial({ color, map: foliage, bumpMap: foliage, bumpScale: 0.12, roughness: 0.95 })),
    flower: material("#f3d56e"), red: material("#bf6549"), rock: material("#a6ab95"),
  };
  palette.fringe.userData.noShadow = true;
  palette.path.userData.noShadow = palette.road.userData.noShadow = true;
  palette.path.userData.worldUVScale = 0.25;
  palette.road.userData.worldUVScale = 0.35;
  palette.road.userData.roadSurface = true;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 128), palette.lawn);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.045; ground.receiveShadow = true; root.add(ground);
  const waterMap = texture("water"); waterMap.repeat.set(11, 3);
  const water = addLake(root, staticWorld, palette, waterMap);
  addPaths(staticWorld, palette);
  addBridges(staticWorld, palette);
  addLandmarks(root, staticWorld, palette, landmarkBeacons, treeObstacles, wind);
  addLandscape(root, palette, treeObstacles);
  addParkDetails(staticWorld, palette);
  addHorizon(root, palette, treeObstacles);
  staticWorld.finish(root);
  const life = addLakeLife(root, palette);
  const balloons = addBalloons(root, palette);
  const updateTraffic = addTraffic(root);
  return {
    root, ground, water, landmarkBeacons, treeObstacles, balloons, asphaltMap,
    colliders: [
      { kind: "box", id: "parliament-building", center: [0, -28], halfSize: [4.7, 3.35] },
      { kind: "circle", id: "questacon-building", center: [-24, -10], radius: 3.25 },
      { kind: "box", id: "memorial-building", center: [0, 29], halfSize: [3.9, 2.55] },
      { kind: "circle", id: "telstra-tower", center: [30, 20], radius: 2.3 },
      { kind: "circle", id: "arboretum-dome", center: [-32, 22], radius: 2.15 },
    ],
    update(elapsed, aerial = false, player) {
      updateTraffic(elapsed, player);
      wind.value = elapsed;
      waterMap.offset.set(elapsed * 0.009, elapsed * 0.006);
      balloons.forEach((balloon, i) => {
        balloon.position.y = (aerial ? 39 + i * 7 : balloon.userData.y) + Math.sin(elapsed * 0.2 + i * 2) * 0.35;
        balloon.position.x = balloon.userData.x + Math.sin(elapsed * 0.045 + i) * 1.5;
        balloon.rotation.z = Math.sin(elapsed * 0.18 + i) * 0.025;
      });
      for (let i = 0; i < life.length; i++) {
        const item = life[i];
        item.position.y = (i < 2 ? 0.14 : i < 4 ? 0.125 : 0.095) + Math.sin(elapsed * 1.2 + i * 1.9) * 0.02;
        item.rotation.z = Math.sin(elapsed * 0.8 + i) * 0.025;
        if (i > 1) {
          item.position.x = item.userData.x + Math.sin(elapsed * 0.09 + i) * 1.8;
          item.position.z = item.userData.z + Math.cos(elapsed * 0.09 + i) * 0.55;
          const phase = elapsed * 0.09 + i;
          item.rotation.y = Math.atan2(-1.8 * Math.cos(phase), 0.55 * Math.sin(phase));
          if (item.userData.wake) item.userData.wake.position.y = (0.075 - item.position.y) / item.scale.y;
        }
      }
    },
  };
}
type Palette = Record<
  "lawn" | "stone" | "white" | "dark" | "glass" | "road" | "path" | "sand" | "curb" |
  "bark" | "canopy" | "fringe" | "wood" | "brass" | "copper" | "flower" | "red" | "rock",
  THREE.MeshStandardMaterial
> & { leaf: THREE.MeshStandardMaterial[] };

function lakeShape(scale = 1) {
  return new THREE.Shape(shoreline.map((p) => new THREE.Vector2(p.x * scale, -p.z * scale)));
}
export function reflectionMap(ground = "#547d70", horizon = "#d5e6d8") {
  const reflectionCanvas = document.createElement("canvas"); reflectionCanvas.width = 512; reflectionCanvas.height = 256;
  const context = reflectionCanvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#5399ce"); gradient.addColorStop(0.4, "#b6ddeb"); gradient.addColorStop(0.51, horizon); gradient.addColorStop(0.62, ground); gradient.addColorStop(1, ground);
  context.fillStyle = gradient; context.fillRect(0, 0, 512, 256);
  context.fillStyle = "rgba(255,255,241,.6)";
  for (let i = 0; i < 16; i++) { context.beginPath(); context.ellipse((i * 97) % 512, 37 + (i * 31) % 73, 15 + (i % 3) * 12, 2.5 + i % 4, -0.1, 0, TAU); context.fill(); }
  const reflection = new THREE.CanvasTexture(reflectionCanvas); reflection.mapping = THREE.EquirectangularReflectionMapping; reflection.colorSpace = THREE.SRGBColorSpace;
  return reflection;
}
function addLake(root: THREE.Group, batch: Scenery, p: Palette, normal: THREE.Texture) {
  const shore = new THREE.Mesh(new THREE.ShapeGeometry(lakeShape(1.035)), p.sand);
  shore.rotation.x = -Math.PI / 2; shore.position.y = 0.012; shore.receiveShadow = true; root.add(shore);
  const waterGeometry = new THREE.ShapeGeometry(lakeShape());
  const uv = waterGeometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + 40) / 80, (uv.getY(i) + 7) / 14);
  const water = new THREE.Mesh(waterGeometry, new THREE.MeshStandardMaterial({
    color: "#559c9f", roughness: 0.23, metalness: 0.36, envMap: reflectionMap(), envMapIntensity: 0.7, bumpMap: normal, bumpScale: 0.22,
  }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.055; water.receiveShadow = true; root.add(water);
  const rand = random(7);
  for (let i = 0; i < shoreline.length - 1; i += 3) {
    const point = shoreline[i];
    if ([0, -25, 28].some((x) => Math.abs(point.x - x) < 3)) continue;
    const x = point.x * 1.025, z = point.z * 1.045;
    if (i % 9 === 0) batch.sphere(p.rock, [x, 0.13, z], [0.35 + rand() * 0.3, 0.2, 0.22 + rand() * 0.3]);
    if (i % 6 === 0) for (let j = 0; j < 6; j++) {
      const reedX = x + (rand() - 0.5) * 0.9, reedZ = z + (rand() - 0.5) * 0.6, height = 0.35 + rand() * 0.6;
      batch.beam(p.leaf[1], [reedX, 0.06, reedZ], [reedX + 0.06, height, reedZ], 0.022);
      if (j % 2 === 0) batch.cylinder(p.wood, [reedX + 0.06, height - 0.06, reedZ], 0.035, 0.18);
    }
  }
  return water;
}

function path(batch: Scenery, mat: THREE.Material, from: [number, number], to: [number, number], width: number, height = 0.025) {
  const dx = to[0] - from[0], dz = to[1] - from[1];
  batch.box(mat, [(from[0] + to[0]) / 2, height, (from[1] + to[1]) / 2], [width, 0.035, Math.hypot(dx, dz)], [0, Math.atan2(dx, dz), 0]);
}
function addPaths(batch: Scenery, p: Palette) {
  // A generous central promenade frames Parliament from the starting meadow.
  for (const [a, b] of [[7, 25.8], [-7, -24.5], [-31.7, -45], [31.7, 45]]) {
    path(batch, p.path, [0, a], [0, b], 4.4);
    for (const x of [-2.3, 2.3]) path(batch, p.curb, [x, a], [x, b], 0.14, 0.045);
  }
  const roads: Array<Array<[number, number]>> = [
    [[-25, 7.1], [-25, 42]],
    [[-25, -6], [-29.5, -6], [-29.5, -14.5], [-25, -19], [-25, -39]],
    [[28, -7.1], [28, -39]],
    [[28, 7.1], [28, 12.5], [25, 16.5], [25, 23.5], [28, 27.5], [28, 42]],
  ];
  for (const road of roads) for (let i = 1; i < road.length; i++) {
    const from = road[i - 1], to = road[i];
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz), rotation = Math.atan2(dx, dz);
    path(batch, p.road, from, to, 3.2);
    for (const end of [from, to]) batch.cylinder(p.road, [end[0], 0.024, end[1]], 1.63, 0.035);
    for (let distance = 0.7; distance < length - 0.6; distance += 3) batch.box(p.white, [from[0] + dx * distance / length, 0.051, from[1] + dz * distance / length], [0.09, 0.012, 1.2], [0, rotation, 0]);
    for (const side of [-1, 1]) {
      const ox = dz / length * side * 2.1, oz = -dx / length * side * 2.1;
      path(batch, p.path, [from[0] + ox, from[1] + oz], [to[0] + ox, to[1] + oz], 0.65);
    }
  }
  path(batch, p.path, [-38, -20], [35, -20], 2.2);
  path(batch, p.path, [-38, 16], [34, 16], 2.2);
  path(batch, p.path, [28, -12], [42, -12], 2.7);
  path(batch, p.path, [-25, 22], [-35, 22], 2.1);
  path(batch, p.path, [28, 20], [34, 20], 2.1);
  path(batch, p.path, [-24, -6.8], [-24, -4.8], 2.5);
  for (const z of [-8.3, 8.3]) {
    for (let i = 0; i < 20; i++) {
      const x = -38 + i * 3.8;
      path(batch, p.path, [x, z + Math.sin(x * 0.15) * 0.7], [x + 3.85, z + Math.sin((x + 3.85) * 0.15) * 0.7], 1.3);
    }
  }
  for (const x of [-25, 28]) for (const z of [-20, 16]) for (let i = -3; i <= 3; i++) batch.box(p.white, [x + i * 0.37, 0.064, z + 2], [0.2, 0.014, 1.15]);
  for (const z of [-45, 45]) batch.add(new THREE.CircleGeometry(2.25, 32), p.path, [0, 0.044, z], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  for (const curve of suburbanCurves) {
    roadRibbon(batch, p.path, curve, 3.7, 0.035);
    roadRibbon(batch, p.road, curve, 2.65, 0.056);
    const length = curve.getLength();
    for (let d = 1.3; d < length - 1; d += 4.2) {
      const point = curve.getPointAt(d / length), tangent = curve.getTangentAt(d / length);
      batch.box(p.white, [point.x, 0.065, point.z], [0.075, 0.01, 1.3], [0, Math.atan2(tangent.x, tangent.z), 0]);
    }
  }
  for (const points of [
    [[0, -45], [3, -55], [-3, -65], [-9, -75]],
    [[0, 45], [-7, 51], [-18, 58], [-28, 65]],
    [[-38, -20], [-47, -18], [-61, -10], [-72, -7]],
    [[-38, 16], [-49, 22], [-63, 29]],
    [[34, 16], [36, 23], [34, 31], [28, 42]],
    [[35, -20], [35, -16], [35, -12], [42, -12]],
  ]) roadRibbon(batch, p.path, new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))), 1.5, 0.04);

}

function addBridges(batch: Scenery, p: Palette) {
  for (const x of [0, -25, 28]) {
    const width = x === 0 ? 4.4 : 3.2;
    const start = x === -25 ? -6 : -7.1, end = 7.1, middle = (start + end) / 2, length = end - start;
    batch.box(p.stone, [x, 0.09, middle], [width, 0.14, length]);
    batch.box(x === 0 ? p.path : p.road, [x, 0.169, middle], [width - 0.28, 0.025, length]);
    for (const side of [-1, 1]) {
      const railX = x + side * (width / 2 - 0.06);
      batch.box(p.stone, [railX, 0.23, middle], [0.18, 0.28, length]);
      batch.box(p.white, [railX, 0.95, middle], [0.09, 0.09, length]);
      batch.box(p.white, [railX, 0.58, middle], [0.055, 0.055, length]);
      for (let z = start; z <= end; z += 0.7) batch.box(p.white, [railX, 0.58, z], [0.055, 0.72, 0.055]);
      for (const z of [start, end]) {
        batch.box(p.stone, [railX, 0.65, z], [0.42, 1.2, 0.42]);
        batch.sphere(p.brass, [railX, 1.3, z], [0.17, 0.17, 0.17]);
      }
    }
    if (x !== 0) for (let z = -6; z <= 6; z += 3) batch.box(p.white, [x, 0.187, z], [0.09, 0.01, 1.2]);
  }
  for (const side of [-1, 1]) {
    const outer = side * 8.7, inner = side * 7.1;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([26.4, 0.055, outer, 29.6, 0.055, outer, 26.4, 0.185, inner, 29.6, 0.185, inner], 3));
    geometry.setIndex(side < 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]); geometry.computeVertexNormals();
    batch.add(geometry, p.road); geometry.dispose();
  }

}

function addLandmarks(root: THREE.Group, batch: Scenery, p: Palette, beacons: Map<string, THREE.Object3D>, treeObstacles: TreeObstacle[], wind: { value: number }) {
  for (const landmark of landmarks) {
    if (landmark.id === "airport") continue;
    const [x, , z] = landmark.position;
    let beaconHeight = 3.4;
    if (landmark.id === "parliament") {
      batch.box(p.stone, [x, 0.8, z], [9.2, 1.6, 6.2]);
      batch.box(p.white, [x, 1.7, z + 0.25], [9.35, 0.24, 5.4]);
      batch.box(p.glass, [x, 1.02, z + 3.12], [4.8, 1.22, 0.05]);
      for (let i = -4; i <= 4; i++) batch.box(p.white, [x + i * 0.59, 1.04, z + 3.18], [0.09, 1.32, 0.14]);
      batch.box(p.white, [x, 1.95, z + 2.8], [5.8, 0.3, 1.1]);
      for (const side of [-1, 1]) {
        batch.box(p.leaf[2], [x + side * 3.25, 2.03, z - 0.3], [2.45, 0.4, 4.8], [0, 0, -side * 0.13]);
        batch.box(p.white, [x + side * 4.45, 2, z - 0.3], [0.12, 0.24, 4.9]);
        for (const depth of [-1.5, 1.5]) batch.beam(p.white, [x + side * 2.15, 1.9, z + depth], [x + side * 0.22, 6.65, z], 0.115);
      }
      batch.cylinder(p.white, [x, 6.8, z], 0.055, 3.3);
      addAustralianFlag(root, x, 7.85, z, wind);
      for (const side of [-1, 1]) for (let planting = 0; planting < 6; planting++) {
        batch.sphere(p.leaf[1], [x + side * 4.78, 0.22, z - 2.35 + planting * 0.9], [0.3, 0.24 + (planting % 2) * 0.08, 0.4]);
      }
      for (let i = 0; i < 4; i++) batch.box(p.stone, [x, 0.04 + i * 0.045, z + 3.45 - i * 0.14], [6 - i * 0.3, 0.09, 0.28]);
      beaconHeight = 4.5;
    } else if (landmark.id === "questacon") {
      batch.cylinder(p.white, [x, 1.35, z], 2.85, 2.7);
      batch.cylinder(p.stone, [x, 2.73, z], 2.95, 0.17);
      batch.cylinder(p.white, [x, 2.91, z], 1.5, 0.24);
      for (let i = 0; i < 12; i++) {
        const angle = i * TAU / 12;
        batch.box(p.glass, [x + Math.sin(angle) * 2.61, 1.5, z + Math.cos(angle) * 2.61], [0.82, 1.26, 0.08], [0, angle, 0]);
        batch.box(p.stone, [x + Math.sin(angle) * 2.76, 1.4, z + Math.cos(angle) * 2.76], [0.13, 2.6, 0.15], [0, angle, 0]);
      }
      batch.box(p.red, [x, 1.15, z + 2.65], [1.6, 2.3, 0.4]);
      batch.box(p.glass, [x, 0.95, z + 2.9], [1.12, 1.9, 0.05]);
      batch.box(p.white, [x, 2.35, z + 3], [2.2, 0.15, 1.1]);
      for (let i = 0; i < 3; i++) batch.add(new THREE.TorusGeometry(0.82, 0.055, 6, 32), i === 1 ? p.brass : p.red, [x - 4.1, 1.24, z + 1.1], [1, 1, 1], [i * 0.8, i * 1.05, 0]);
      batch.cylinder(p.stone, [x - 4.1, 0.16, z + 1.1], 0.95, 0.25);
      beaconHeight = 4.2;
    } else if (landmark.id === "war-memorial") {
      batch.box(p.stone, [x, 1.1, z], [7.6, 2.2, 4.9]);
      batch.box(p.stone, [x, 2.45, z + 0.25], [3.2, 1.25, 3.1]);
      batch.add(new THREE.SphereGeometry(1.65, 20, 10, 0, TAU, 0, Math.PI / 2), p.copper, [x, 3.05, z + 0.25], [1, 0.78, 1]);
      batch.cylinder(p.copper, [x, 4.38, z + 0.25], 0.06, 0.3);
      for (const side of [-1, 1]) {
        batch.box(p.copper, [x + side * 2.72, 2.25, z], [2.05, 0.15, 4.85]);
        for (let i = 0; i < 3; i++) {
          const wx = x + side * (1.65 + i * 0.76);
          batch.box(p.dark, [wx, 1.1, z - 2.47], [0.43, 1.15, 0.055]);
          batch.add(new THREE.CircleGeometry(0.215, 12, 0, Math.PI), p.dark, [wx, 1.675, z - 2.51], [1, 1, 1], [0, Math.PI, 0]);
        }
      }
      batch.box(p.dark, [x, 0.95, z - 2.48], [1.3, 1.9, 0.06]);
      batch.add(new THREE.CircleGeometry(0.65, 18, 0, Math.PI), p.dark, [x, 1.9, z - 2.52], [1, 1, 1], [0, Math.PI, 0]);
      for (let i = 0; i < 3; i++) batch.box(p.stone, [x, 0.04 + i * 0.05, z - 2.8 + i * 0.12], [4.4 - i * 0.2, 0.1, 0.25]);
      batch.box(p.stone, [x, 0.035, z - 6.5], [2.5, 0.08, 5]);
      batch.box(p.glass, [x, 0.085, z - 6.5], [2.15, 0.04, 4.65]);
      for (const side of [-1, 1]) for (let i = 0; i < 8; i++) batch.sphere(p.red, [x + side * 1.6, 0.15, z - 4.5 - i * 0.5], [0.13, 0.09, 0.13]);
      beaconHeight = 5.2;
    } else if (landmark.id === "telstra") {
      batch.cylinder(p.stone, [x, 0.3, z], 2.2, 0.6);
      batch.cylinder(p.white, [x, 5.3, z], 0.39, 10.3);
      for (const h of [6.9, 8]) {
        batch.cylinder(p.white, [x, h - 0.3, z], 1.42, 0.18);
        batch.cylinder(p.glass, [x, h, z], 1.22, 0.48);
        batch.cylinder(p.white, [x, h + 0.3, z], 1.43, 0.16);
      }
      batch.cylinder(p.white, [x, 11.2, z], 0.09, 4.2);
      batch.cylinder(p.dark, [x, 12.6, z], 0.04, 2.4);
      for (const h of [9.3, 10, 10.6]) batch.cylinder(p.white, [x, h, z], 0.58, 0.11);
      beaconHeight = 9.8;
    } else if (landmark.id === "arboretum") {
      batch.cylinder(p.stone, [x, 0.23, z], 2, 0.46);
      batch.add(new THREE.SphereGeometry(2, 24, 10, 0, TAU, 0, Math.PI / 2), p.glass, [x, 0.46, z], [1, 0.6, 1]);
      for (let i = 0; i < 11; i++) {
        const angle = i * Math.PI / 10;
        batch.add(new THREE.TorusGeometry(2.04, 0.04, 4, 24, Math.PI), p.wood, [x, 0.46, z], [1, 0.6, 1], [0, angle, 0]);
      }
      batch.box(p.wood, [x, 0.12, z + 2.1], [4.2, 0.2, 1.1]);
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) tree(batch, p, x + side * (3.9 + i * 0.6), z - 3.7 + i * 2.6, 2.8 + i * 0.3, i + 20, treeObstacles);
      beaconHeight = 3.5;
    }
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), new THREE.MeshStandardMaterial({ color: "#ffe195", emissive: "#947821", emissiveIntensity: 0.25, roughness: 0.38, metalness: 0.3 }));
    beacon.position.set(x, beaconHeight, z); beacon.name = `${landmark.id}-beacon`; root.add(beacon); beacons.set(landmark.id, beacon);
    const signZ = landmark.id === "war-memorial" ? z - 3.9 : z + (landmark.id === "parliament" ? 4.4 : 3.8);
    const signX = x + (landmark.id === "parliament" ? 3.35 : 2.3);
    sign(root, batch, p, landmark.shortName.toUpperCase(), signX, signZ, landmark.id === "war-memorial" ? Math.PI : 0);
  }
}

function sign(root: THREE.Group, batch: Scenery, p: Palette, text: string, x: number, z: number, rotation: number) {
  const canvas = document.createElement("canvas"); canvas.width = 768; canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#253f37"; ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = "#bfa66a"; ctx.lineWidth = 6; ctx.strokeRect(10, 10, 748, 172);
  ctx.fillStyle = "#fff4d5"; ctx.font = "600 45px sans-serif"; ctx.textAlign = "center"; ctx.fillText(text, 384, 91);
  ctx.fillStyle = "#baccad"; ctx.font = "24px sans-serif"; ctx.fillText("C A N B E R R A  •  E X P L O R E", 384, 143);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide }));
  label.position.set(x, 1.15, z); label.rotation.y = rotation; root.add(label);
  for (const side of [-1, 1]) batch.box(p.wood, [x + side * 1.12, 0.55, z], [0.1, 1.1, 0.1]);
}

function tree(batch: Scenery, p: Palette, x: number, z: number, height: number, seed: number, obstacles: TreeObstacle[]) {
  obstacles.push({ x, z, radius: height * 0.51, minY: height * 0.47, maxY: height * 1.05, trunkRadius: height * 0.043, climbHeight: height * 0.4, canopyHeight: height * 0.62 });
  const rand = random(seed * 41 + 3);
  const leanX = (rand() - 0.5) * 0.6, leanZ = (rand() - 0.5) * 0.5;
  batch.beam(p.bark, [x, 0, z], [x + leanX * 0.3, height * 0.39, z + leanZ * 0.3], height * 0.043);
  batch.beam(p.bark, [x + leanX * 0.3, height * 0.39, z + leanZ * 0.3], [x + leanX, height * 0.69, z + leanZ], height * 0.032);
  if (Math.hypot(x, z) < 43) for (let root = 0; root < 3; root++) {
    const angle = root * TAU / 3 + seed;
    batch.beam(p.bark, [x + Math.cos(angle) * height * 0.085, 0.02, z + Math.sin(angle) * height * 0.085], [x, height * 0.12, z], height * 0.027);
  }
  for (let i = 0; i < (Math.hypot(x, z) > 47 && height < 7 ? 3 : 5); i++) {
    const angle = i * 2.4 + rand(), spread = height * (0.14 + rand() * 0.13);
    const bx = x + leanX + Math.cos(angle) * spread, bz = z + leanZ + Math.sin(angle) * spread;
    const by = height * (0.62 + rand() * 0.25);
    batch.beam(p.bark, [x + leanX * 0.75, height * (0.38 + i * 0.045), z + leanZ * 0.75], [bx, by, bz], height * 0.018);
    const tint = canopyColors[(seed + i) % canopyColors.length];
    const distant = Math.hypot(x, z) > 47 && height < 7;
    const crownScale = distant ? 0.57 : 0.42 + rand() * 0.15;
    batch.add(distant ? distantCanopy : canopy, p.canopy, [bx, by + height * 0.08, bz], [height * (0.18 + rand() * 0.04) * crownScale, height * (0.12 + rand() * 0.06) * crownScale, height * (0.17 + rand() * 0.05) * crownScale], [0, angle, 0], tint);
    for (let card = 0; card < (distant ? 2 : 3); card++) {
      batch.add(leafCard, p.fringe, [bx, by + height * 0.065, bz],
        [height * (0.46 + rand() * 0.1), height * (0.34 + rand() * 0.1), 1],
        [0.2 + card * 0.26, angle + card * (distant ? Math.PI / 2 : Math.PI / 3), (rand() - 0.5) * 0.5], tint);
    }
  }
}
function addLandscape(root: THREE.Group, p: Palette, obstacles: TreeObstacle[]) {
  const batch = new Scenery(32), distant = new Scenery(32), undergrowth = new Scenery();
  const rand = random(101);
  for (let i = 0; i < 390; i++) {
    const angle = rand() * TAU, radius = 12 + Math.sqrt(rand()) * 72;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    if (x > 34.5 && z > -45 && z < 34 || Math.abs(x - 53) < 12 || Math.abs(z) < 10.3 && Math.abs(x) < 43) continue;
    if (Math.abs(x) < 5 || Math.abs(x + 25) < 3.2 || Math.abs(x - 28) < 3.2 || Math.abs(z + 20) < 2 || Math.abs(z - 16) < 2) continue;
    if (landmarks.some((landmark) => Math.hypot(x - landmark.position[0], z - landmark.position[2]) < 7)) continue;
    if (suburbanRoadSamples.some((point) => Math.hypot(x - point.x, z - point.z) < 3.4)) continue;
    if (collectibles.some((item) => Math.hypot(x - item.position[0], z - item.position[2]) < 2.3)) continue;
    tree(Math.hypot(x, z) > 43 ? distant : batch, p, x, z, 3.3 + rand() * 3, i + 1, obstacles);
  }
  for (const [x, z, h] of [[-7, 7.2, 4.6], [7, 8.1, 4.9], [-11, -13, 5.2], [11, -12, 4.7], [-9, 21, 4.7], [10, 24, 5.6], [-38, 10, 5.5], [35, 10, 5]]) tree(batch, p, x, z, h, Math.abs(x * 4), obstacles);
  for (const [x, z, h] of [[-18, -38, 8], [-39, -33, 8.8], [-43, 31, 8.2], [19, 36, 7.8], [-17, 43, 8.6], [31, -36, 7.4]]) tree(batch, p, x, z, h, 920 + Math.abs(x), obstacles);
  for (const [cx, cz] of [[-69, -38], [-69, 35], [-33, 72], [17, 78], [75, 50], [73, -59]]) {
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4;
      tree(distant, p, cx + Math.cos(a) * 2.8, cz + Math.sin(a) * 2.8, 3.6 + rand() * 1.8, 700 + i + Math.abs(cx), obstacles);
    }
  }
  // A line of gum trees behind the airport apron.
  for (let i = 0; i < 9; i++) tree(distant, p, 78 + (i % 3) * 1.6, -28 + i * 6.3, 4 + i % 3, 420 + i, obstacles);
  // Tufts and wildflowers are baked into four meshes, not individual draw calls.
  const blade = new THREE.BufferGeometry(), bladeVertices: number[] = [];
  for (let strand = 0; strand < 3; strand++) {
    const a = strand * 2.4, dx = Math.cos(a), dz = Math.sin(a), h = 0.22 + strand * 0.055;
    const point = (width: number, y: number, bend: number) => [dx * width - dz * bend, y, dz * width + dx * bend];
    const left = point(-0.014, 0, 0), right = point(0.014, 0, 0), middleLeft = point(-0.009, h * 0.6, 0.035), middleRight = point(0.009, h * 0.6, 0.035), tip = point(0, h, 0.1);
    bladeVertices.push(...left, ...right, ...middleLeft, ...right, ...middleRight, ...middleLeft, ...middleLeft, ...middleRight, ...tip);
  }
  blade.setAttribute("position", new THREE.Float32BufferAttribute(bladeVertices, 3)); blade.computeVertexNormals();
  for (let i = 0; i < 850; i++) {
    const habitat = obstacles[i % obstacles.length];
    const x = i % 3 ? habitat.x + (rand() - 0.5) * habitat.radius * 2 : (rand() - 0.5) * 100;
    const z = i % 3 ? habitat.z + (rand() - 0.5) * habitat.radius * 2 : (rand() - 0.5) * 100;
    if (x > 37 && z > -45 && z < 34 || Math.abs(x) < 3 || Math.abs(x + 25) < 3 || Math.abs(x - 28) < 3 || Math.abs(z + 20) < 1.6 || Math.abs(z - 16) < 1.6 || Math.abs(z) < 10) continue;
    if (landmarks.some((l) => Math.hypot(x - l.position[0], z - l.position[2]) < 5)) continue;
    undergrowth.add(blade, p.leaf[i % 4], [x, 0, z], [0.6 + rand(), 0.3 + rand() * 0.6, 0.6 + rand()], [0, rand() * TAU, 0]);
    if (i % 11 === 0) undergrowth.sphere(p.flower, [x, 0.16, z], [0.06, 0.05, 0.06]);
  }
  const litter = new THREE.PlaneGeometry(1, 1);
  for (const habitat of obstacles) {
    if (Math.hypot(habitat.x, habitat.z) > 43) continue;
    for (let leaf = 0; leaf < 12; leaf++) {
      const a = rand() * TAU, radius = 0.35 + rand() * habitat.radius * 0.6;
      undergrowth.add(litter, leaf % 3 ? p.wood : p.sand, [habitat.x + Math.cos(a) * radius, -0.024, habitat.z + Math.sin(a) * radius], [0.025 + rand() * 0.035, 0.09 + rand() * 0.13, 1], [-Math.PI / 2, 0, a]);
    }
  }
  litter.dispose(); blade.dispose();
  batch.finish(root); distant.finish(root, false); undergrowth.finish(root, false);
}

function addParkDetails(batch: Scenery, p: Palette) {
  for (const [x, z, rot] of [[-5.5, 8.7, 0], [6, -8.5, Math.PI], [-17, 8, 0], [17, 7.8, 0], [-10, -8.2, Math.PI], [9, 17.8, Math.PI], [-29, 14, 0]]) {
    for (let j = 0; j < 3; j++) batch.box(p.wood, [x, 0.43, z + (j - 1) * 0.14], [1.8, 0.08, 0.11], [0, rot, 0]);
    batch.box(p.wood, [x, 0.8, z - Math.cos(rot) * 0.2], [1.8, 0.36, 0.08]);
    for (const side of [-1, 1]) batch.box(p.dark, [x + side * 0.65, 0.24, z], [0.06, 0.48, 0.42]);
  }
  for (const z of [-22, -15, 10, 19, 36]) for (const side of [-1, 1]) {
    const x = side * 3.2;
    batch.cylinder(p.dark, [x, 1.27, z], 0.045, 2.54);
    batch.box(p.dark, [x, 2.6, z], [0.36, 0.07, 0.36]);
    batch.box(p.white, [x, 2.43, z], [0.23, 0.27, 0.23]);
    batch.cylinder(p.dark, [x, 0.13, z], 0.13, 0.26);
  }
  // Picnic tables, a timber jetty, and small flower beds make the shore feel used.
  for (const [x, z] of [[-14, 12], [16, -12], [-36, 14]]) {
    batch.box(p.wood, [x, 0.72, z], [1.7, 0.1, 0.9]);
    for (const side of [-1, 1]) {
      batch.box(p.wood, [x, 0.4, z + side * 0.72], [1.8, 0.08, 0.28]);
      batch.beam(p.dark, [x + side * 0.65, 0.05, z - 0.6], [x + side * 0.65, 0.68, z + 0.3], 0.04);
      batch.beam(p.dark, [x + side * 0.65, 0.05, z + 0.6], [x + side * 0.65, 0.68, z - 0.3], 0.04);
    }
  }
  for (let i = 0; i < 18; i++) batch.box(p.wood, [-15, 0.14, 3.8 + i * 0.18], [2.2, 0.13, 0.15]);
  for (const x of [-16, -14]) for (const z of [3.8, 6.6]) batch.cylinder(p.wood, [x, 0.4, z], 0.085, 0.8);
  for (const [x, z] of [[-6, -23], [6, -23], [-5.5, 23], [5.5, 23]]) {
    batch.box(p.stone, [x, 0.15, z], [1.7, 0.3, 1]);
    for (let i = 0; i < 7; i++) {
      batch.sphere(p.leaf[0], [x - 0.65 + i * 0.2, 0.35, z], [0.24, 0.22, 0.32]);
      batch.sphere(i % 2 === 0 ? p.flower : p.red, [x - 0.65 + i * 0.2, 0.57, z + (i % 2 ? 0.1 : -0.1)], [0.1, 0.06, 0.1]);
    }
  }
}

// Wooded gullies cut across the grass instead of spacing trees evenly up the hills.
function woodland(x: number, z: number) {
  const gully = Math.sin(x * 0.14 + Math.sin(z * 0.09) * 2.25) + Math.cos(z * 0.19 - x * 0.04);
  const clearing = THREE.MathUtils.smoothstep(Math.abs(x - 53), 11, 21);
  return THREE.MathUtils.smoothstep(gully + Math.sin(x * 0.36 + z * 0.29) * 0.46, -0.1, 1.46) * clearing;
}

function addHorizon(root: THREE.Group, p: Palette, existingTrees: TreeObstacle[]) {
  const rand = random(33);
  // Contiguous terrain continues beyond the flight camera's far plane: no scenery cutaways.
  const rings = [82, 94, 104, 116, 130, 147, 168, 193, 225, 264, 310, 380], segments = 112;
  const terrainPositions: number[] = [], terrainIndices: number[] = [];
  for (const radius of rings) for (let i = 0; i < segments; i++) {
    const a = i / segments * TAU, x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    terrainPositions.push(x, terrainHeight(x, z), z);
  }
  for (let ring = 0; ring < rings.length - 1; ring++) for (let i = 0; i < segments; i++) {
    const a = ring * segments + i, b = ring * segments + (i + 1) % segments, c = a + segments, d = b + segments;
    terrainIndices.push(a, d, c, a, b, d);
  }
  const terrainGeometry = new THREE.BufferGeometry();
  terrainGeometry.setAttribute("position", new THREE.Float32BufferAttribute(terrainPositions, 3)); terrainGeometry.setIndex(terrainIndices); terrainGeometry.computeVertexNormals();
  const normals = terrainGeometry.getAttribute("normal"), colors: number[] = [], uv: number[] = [];
  const green = new THREE.Color("#bed391"), blue = new THREE.Color("#c7e3ff"), stone = new THREE.Color("#d0c4b1");
  for (let i = 0; i < terrainPositions.length / 3; i++) {
    const x = terrainPositions[i * 3], z = terrainPositions[i * 3 + 2], radius = Math.hypot(x, z);
    const color = green.clone().lerp(blue, THREE.MathUtils.smoothstep(radius, 100, 235)).lerp(stone, Math.min(0.5, (1 - normals.getY(i)) * 1.8));
    const variation = THREE.MathUtils.smoothstep(radius, 94, 125);
    color.multiplyScalar(1 + (Math.sin(x * 0.13 + z * 0.08) * 0.11 + Math.cos(x * 0.047 - z * 0.032) * 0.08 - 0.48 * woodland(x, z)) * variation);
    colors.push(color.r, color.g, color.b); uv.push(0.5 + x / 800, 0.5 - z / 800);
  }
  terrainGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3)); terrainGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const terrain = new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, map: p.lawn.map, roughness: 1 }));
  terrain.name = "Brindabella terrain"; root.add(terrain);
  // The distant stands share a forked trunk and four angled sprays of leaves.
  // Sample the sloping triangles directly so the roots stay planted at the ridge.
  const limbs = mergeGeometries([
    new THREE.CylinderGeometry(0.018, 0.039, 0.75, 5, 1, true).translate(0, 0.32, 0),
    ...[-1, 1].map(s => new THREE.CylinderGeometry(0.009, 0.018, 0.37, 4, 1, true)
      .rotateZ(s * 0.74).translate(-s * 0.119, 0.55, 0)),
  ])!;
  const foliage = mergeGeometries([
    new THREE.PlaneGeometry(1.16, 0.74).rotateX(0.31).translate(0, 0.72, 0),
    new THREE.PlaneGeometry(1.05, 0.76).rotateX(-0.32).rotateY(1.45).translate(0, 0.74, 0),
    new THREE.PlaneGeometry(0.76, 0.58).rotateX(0.5).rotateY(0.67).translate(-0.2, 0.66, 0),
    new THREE.PlaneGeometry(0.68, 0.6).rotateX(-0.43).rotateY(-0.74).translate(0.22, 0.63, 0),
  ])!;
  const bark = new THREE.InstancedMesh(limbs, p.bark, 4500);
  const groves = new THREE.InstancedMesh(foliage, new THREE.MeshLambertMaterial({
    map: p.fringe.map, side: THREE.DoubleSide, alphaTest: 0.2,
  }), bark.count);
  groves.name = "Eucalypt groves";
  const scatter = random(848), trunk = new THREE.Object3D();
  let trees = 0;
  function plant(x: number, y: number, z: number, h: number) {
    trunk.position.set(x, y, z);
    trunk.scale.set(h * 0.88, h * (0.77 + scatter() * 0.52), h * 0.9);
    trunk.rotation.y = scatter() * TAU;
    trunk.updateMatrix();
    groves.setMatrixAt(trees, trunk.matrix);
    bark.setMatrixAt(trees, trunk.matrix);
    groves.setColorAt(trees++, canopyColors[Math.floor(scatter() * canopyColors.length)]);
  }
  for (let i = 0; i < groves.count; i++) {
    const t = 3 * Math.floor(scatter() * 14 * segments);
    const a = terrainIndices[t] * 3, b = terrainIndices[t + 1] * 3, c = terrainIndices[t + 2] * 3;
    const u = Math.sqrt(scatter()), v = scatter() * u;
    const at = (axis: number) => (1 - u) * terrainPositions[a + axis] + (u - v) * terrainPositions[b + axis] + v * terrainPositions[c + axis];
    const x = at(0), z = at(2);
    if (Math.hypot(x, z) < 93 || Math.abs(x - 53) < 11 || scatter() > 0.055 + woodland(x, z)) continue;
    plant(x, at(1), z, 1.9 + scatter() * 3.2);
  }
  const city = new Scenery();
  const facades = [material("#c7c6b5"), material("#b3c1bd"), material("#d5c3a8"), material("#deded1")];
  const lots: { x: number; z: number; width: number; depth: number }[] = [];
  function claimLot(x: number, z: number, width: number, depth: number) {
    if (suburbanRoadSamples.some(pt => Math.abs(pt.x - x) < width / 2 + 1.95 && Math.abs(pt.z - z) < depth / 2 + 1.95)) return false;
    if (existingTrees.some(tree => Math.abs(tree.x - x) < width / 2 + 0.85 && Math.abs(tree.z - z) < depth / 2 + 0.85)) return false;
    if (lots.some(lot => Math.abs(lot.x - x) < (width + lot.width) / 2 + 0.55 && Math.abs(lot.z - z) < (depth + lot.depth) / 2 + 0.55)) return false;
    lots.push({ x, z, width, depth });
    return true;
  }
  // City blocks read from both the lakeshore and the aircraft circling behind them.
  const avenue = -64;
  path(city, p.road, [-37, avenue], [23, avenue], 1.9);
  path(city, p.curb, [-37, avenue], [23, avenue], 2.5, 0.01);
  for (let i = 0; i < 28; i++) {
    const side = i < 14 ? -1 : 1;
    const x = -32 + i % 14 * 4.05, z = avenue + side * 3.7, width = 1.85 + rand() * 1.5, depth = 2.1 + rand() * 1.6;
    const height = (Math.abs(x) < 6 ? 0.6 : 1) * (1.7 + rand() * 5.4), facade = facades[i % facades.length];
    if (Math.abs(x) < 5 || !claimLot(x, z, width, depth)) continue;
    city.box(p.rock, [x, -0.017, z], [3.92, 0.05, 4.55]);
    city.box(p.path, [x, 0.015, avenue + side * 1.85], [width * 0.74, 0.025, 1.6]);
    city.box(facade, [x, height / 2, z], [width, height, depth]);
    if (i % 5 === 0) {
      city.box(facade, [x - width * 0.16, height + 0.65, z], [width * 0.67, 1.3, depth * 0.7]);
      city.box(p.dark, [x - width * 0.16, height + 1.33, z], [width * 0.69, 0.08, depth * 0.72]);
    } else if (i % 5 === 1) {
      city.add(new THREE.ConeGeometry(1, 0.65, 4), p.red, [x, height + 0.3, z], [width * 0.78, 1, depth * 0.78], [0, Math.PI / 4, 0]);
    } else {
      city.box(p.white, [x, height + 0.05, z], [width + 0.12, 0.12, depth + 0.12]);
      if (i % 3 === 0) city.box(p.rock, [x + width * 0.22, height + 0.22, z - depth * 0.15], [width * 0.28, 0.35, depth * 0.3]);
    }
    for (let y = 0.65; y < height - 0.3; y += i % 3 === 0 ? 0.85 : 0.65) {
      if (i % 4 === 0) {
        for (let column = -1; column <= 1; column++) city.box(p.glass, [x + column * width * 0.26, y, z + depth / 2 + 0.015], [width * 0.15, 0.33, 0.025]);
      } else city.box(p.glass, [x, y, z + depth / 2 + 0.015], [width * 0.8, 0.25 + (i % 2) * 0.13, 0.025]);
      city.box(p.glass, [x, y, z - depth / 2 - 0.015], [width * 0.7, 0.34, 0.025]);
      for (const side of [-1, 1]) city.box(p.glass, [x + side * (width / 2 + 0.015), y, z], [0.025, 0.29, depth * 0.67]);
    }
  }
  // A short ridge and sloping hips leave a deep eave above the verandah.
  const roof = new THREE.BufferGeometry();
  roof.setAttribute("position", new THREE.Float32BufferAttribute([
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5, -0.22, 1, 0, 0.22, 1, 0,
  ], 3));
  roof.setIndex([0, 4, 1, 4, 5, 1, 1, 5, 2, 2, 5, 3, 5, 4, 3, 3, 4, 0]);
  const hipped = roof.toNonIndexed();
  hipped.computeVertexNormals();
  const roofColors = [p.red, material("#768486"), material("#a79b7c")];
  const streets = [[-62, -31], [-63, 29], [-28, 65], [11, 72], [68, 46], [65, -55], [-9, -75], [-72, -7], [-48, 48]];
  for (const [cx, cz] of streets) {
    path(city, p.road, [cx - 10, cz], [cx + 10, cz], 1.65);
    path(city, p.curb, [cx - 10, cz], [cx + 10, cz], 2.02, 0.01);
    for (const end of [cx - 10, cx + 10]) {
      city.cylinder(p.curb, [end, 0, cz], 1.37, 0.04);
      city.cylinder(p.road, [end, 0.02, cz], 1.19, 0.036);
    }
    for (let house = 0; house < 10; house++) {
      const front = house < 5 ? 1 : -1;
      const x = cx - 8 + (house % 5) * 4, z = cz - 3.25 * front, h = 0.95 + rand() * 0.42;
      const width = 2.35 + rand() * 0.65, depth = 2.1 + rand() * 0.52;
      if (Math.hypot(x, z) < 60 || Math.abs(x - 53) < 6 || !claimLot(x, z, width, depth)) continue;
      const rise = 0.48 + rand() * 0.21;
      const roofMat = roofColors[Math.floor(rand() * roofColors.length)];
      const porch = z + front * (depth / 2 + 0.2);
      city.box(facades[house % facades.length], [x, h / 2, z], [width, h, depth]);
      city.box(p.dark, [x, h, z], [width + 0.32, 0.075, depth + 0.32]);
      city.add(hipped, roofMat, [x, h + 0.035, z], [width + 0.34, rise, depth + 0.34]);
      city.box(roofMat, [x, h + rise + 0.04, z], [width * 0.52, 0.06, 0.09]);
      for (const side of [-1, 1]) {
        city.box(p.glass, [x - width * 0.2, h * 0.55, z + side * (depth / 2 + 0.02)], [0.95, 0.44, 0.03]);
        city.box(p.glass, [x + side * (width / 2 + 0.02), h * 0.55, z], [0.03, 0.42, 0.8]);
        city.box(p.white, [x + side * width * 0.41, h * 0.43, porch + front * 0.18], [0.065, h * 0.86, 0.065]);
      }
      city.box(p.white, [x, h * 0.89, porch], [width * 0.92, 0.075, 0.56], [front * 0.14, 0, 0]);
      city.box(p.wood, [x + width * 0.25, h * 0.39, z + front * (depth / 2 + 0.025)], [0.4, h * 0.78, 0.035]);
      city.box(p.stone, [x + width * 0.25, 0.012, cz - front * 1.56], [0.66, 0.035, 1.46]);
      city.box(p.leaf[0], [x - 0.72, 0.14, cz - front * 1.27], [1.83, 0.34, 0.36]);
      if (house % 2 === 0) city.box(p.rock, [x - width * 0.18, h + 0.4, z], [0.28, 0.93, 0.3]);
      else city.box(p.dark, [x, h + 0.5 * rise + 0.07, (depth + 0.34) / 4 + z], [1.3, 0.035, 0.78], [Math.atan2(rise, depth / 2 + 0.17), 0, 0]);
    }
  }
  hipped.dispose();
  roof.dispose();
  city.finish(root, false);
  // Continue the ridgeline gums into the spaces between the outer streets.
  const shadows = lots.map(({ x, z, width, depth }) => ({ x, z, radius: Math.max(width, depth) * 1.12 }));
  for (let i = 0; i < 560 && trees < groves.count; i++) {
    const a = scatter() * TAU, r = 62 + scatter() * 31;
    const x = r * Math.sin(a), z = r * Math.cos(a);
    if (Math.abs(x - 53) < 10 || (x > 36 && z > -45 && z < 34)) continue;
    if (Math.abs(z - avenue) < 2.5 && x > -39 && x < 25) continue;
    if (streets.some(([cx, cz]) => Math.abs(cx - x) < 12 && Math.abs(cz - z) < 2.4)) continue;
    if (suburbanRoadSamples.some(pt => Math.hypot(pt.x - x, pt.z - z) < 2.85)) continue;
    if (lots.some(lot => Math.abs(lot.x - x) < lot.width / 2 + 1.6 && Math.abs(lot.z - z) < lot.depth / 2 + 1.6)) continue;
    const h = 2.3 + scatter() * 2.9;
    plant(x, -0.05, z, h);
    shadows.push({ x, z, radius: h * 0.55 });
  }
  groves.count = bark.count = trees;
  root.add(groves, bark);
  addGroundShadows(root, [...existingTrees, ...shadows]);
}

export function addCollectibles(root: THREE.Group, items: CollectibleDefinition[]) {
  const pivots: CollectibleObject[] = [];
  const shape = new THREE.Shape(); shape.moveTo(0, -0.66);
  shape.bezierCurveTo(-0.42, -0.12, -0.4, 0.35, 0.13, 0.76);
  shape.bezierCurveTo(0.25, 0.27, 0.47, -0.21, 0, -0.66);
  const leafGeometry = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.045, bevelThickness: 0.035, curveSegments: 10 });
  const leafMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.23, emissive: "#756b11", emissiveIntensity: 0.32 });
  const veinMaterial = new THREE.MeshStandardMaterial({ color: "#fff6c2", roughness: 0.5, emissive: "#cfb732", emissiveIntensity: 0.28 });
  const ringMaterial = new THREE.MeshStandardMaterial({ color: "#ffe8a1", roughness: 0.4, emissive: "#b19836", emissiveIntensity: 0.4, transparent: true, opacity: 0.65 });
  const veinBatch = new Scenery();
  veinBatch.beam(veinMaterial, [0, -0.69, 0.095], [0.12, 0.63, 0.095], 0.018);
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) veinBatch.beam(veinMaterial, [0.015 + i * 0.022, -0.35 + i * 0.21, 0.099], [side * (0.2 - i * 0.015) + 0.03, -0.2 + i * 0.21, 0.099], 0.01);
  const veins = new THREE.Group(); veinBatch.finish(veins);
  const veinMesh = veins.children[0] as THREE.Mesh;
  for (const [geometry, color] of [[leafGeometry, new THREE.Color("#ecdf64")], [veinMesh.geometry, new THREE.Color("#fff6c2")]] as const) {
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  const completeLeaf = mergeGeometries([leafGeometry, veinMesh.geometry], false)!;
  for (const item of items) {
    const pivot = new THREE.Group(); pivot.name = item.id; pivot.position.set(...item.position);
    const leaf = new THREE.Mesh(completeLeaf, leafMaterial); leaf.rotation.z = -0.32; leaf.castShadow = true; pivot.add(leaf);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.027, 6, 40), ringMaterial); ring.rotation.x = -Math.PI / 2; ring.position.y = -0.65; pivot.add(ring);
    root.add(pivot); pivots.push({ id: item.id, pivot });
  }
  return pivots;
}

function addLakeLife(root: THREE.Group, p: Palette) {
  const life: THREE.Group[] = [];
  for (const [i, x, z] of [[0, 12, -0.7], [1, -17, -1]]) {
    const boat = new THREE.Group(), batch = new Scenery();
    batch.sphere(i === 0 ? p.white : p.red, [0, 0.06, 0], [0.42, 0.18, 1.05]);
    batch.box(p.wood, [0, 0.18, 0], [0.6, 0.07, 1.3]);
    batch.cylinder(p.white, [0, 1.23, 0], 0.025, 2.2);
    const sail = new THREE.BufferGeometry(); sail.setAttribute("position", new THREE.Float32BufferAttribute([0.02, 0.37, -0.02, 0.02, 2.3, -0.02, 0.02, 0.37, 0.9, -0.02, 0.37, 0.9, -0.02, 2.3, -0.02, -0.02, 0.37, -0.02], 3)); sail.computeVertexNormals();
    batch.add(sail, p.white); sail.dispose(); batch.finish(boat);
    boat.position.set(x, 0.14, z); boat.rotation.y = i ? 1.1 : -0.6; root.add(boat); life.push(boat);
  }
  const swanBlack = material("#28332e"), cygnetGrey = material("#b0b6a7"), billRed = material("#bd4a3d");
  const wakeCanvas = document.createElement("canvas"); wakeCanvas.width = wakeCanvas.height = 128;
  const ctx = wakeCanvas.getContext("2d")!;
  ctx.lineCap = "round";
  for (let ripple = 0; ripple < 4; ripple++) {
    ctx.strokeStyle = `rgba(224,244,231,${0.35 - ripple * 0.065})`; ctx.lineWidth = 1.7 - ripple * 0.2;
    const start = 18 + ripple * 15;
    ctx.beginPath(); ctx.moveTo(54, start); ctx.quadraticCurveTo(35, start + 20, 12 - ripple, 118); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(74, start); ctx.quadraticCurveTo(93, start + 20, 116 + ripple, 118); ctx.stroke();
  }
  const wakeMaterial = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wakeCanvas), transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const swan = new THREE.Group(), batch = new Scenery(), adult = i < 2, coat = adult ? swanBlack : cygnetGrey;
    batch.sphere(coat, [0, 0.08, 0], [0.23, 0.18, 0.43]);
    for (const side of [-1, 1]) {
      batch.sphere(coat, [side * 0.15, 0.24, 0.04], [0.15, 0.1, 0.31]);
      if (adult) {
        batch.sphere(p.white, [side * 0.195, 0.21, 0.04], [0.024, 0.028, 0.13]);
        for (let feather = 0; feather < 3; feather++) batch.add(new THREE.ConeGeometry(0.043, 0.19, 5), coat, [side * 0.18, 0.31, 0.16 + feather * 0.055], [1, 1, 1], [0.6, 0, -side * 0.4]);
      }
    }
    const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.14, -0.26), new THREE.Vector3(0, 0.34, -0.4), new THREE.Vector3(0, 0.68, -0.33), new THREE.Vector3(0, 0.86, -0.49), new THREE.Vector3(0, 0.85, -0.61)]);
    batch.add(new THREE.TubeGeometry(neck, 12, 0.052, 6, false), coat);
    batch.sphere(coat, [0, 0.85, -0.64], [0.087, 0.08, 0.13]);
    batch.sphere(adult ? billRed : p.dark, [0, 0.825, -0.79], [0.043, 0.031, 0.115]);
    if (adult) batch.sphere(p.white, [0, 0.827, -0.855], [0.041, 0.027, 0.016]);
    for (const side of [-1, 1]) batch.sphere(adult ? billRed : p.dark, [side * 0.078, 0.872, -0.68], [0.012, 0.012, 0.014]);
    batch.add(new THREE.ConeGeometry(0.11, 0.25, 6), coat, [0, 0.15, 0.44], [1, 1, 1], [Math.PI / 2, 0, 0]);
    batch.finish(swan);
    if (!adult) swan.scale.setScalar(0.61);
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.75), wakeMaterial);
    wake.rotation.x = -Math.PI / 2; wake.position.set(0, -0.065, 1.05); swan.add(wake); swan.userData.wake = wake;
    swan.userData.x = 6.3 + i * 0.72; swan.userData.z = 1.8 + i % 2 * 0.68; root.add(swan); life.push(swan);
  }
  return life;
}

function addBalloons(root: THREE.Group, p: Palette) {
  const balloons: THREE.Group[] = [];
  const profile = new THREE.SplineCurve([
    new THREE.Vector2(0.22, 0), new THREE.Vector2(0.6, 0.4), new THREE.Vector2(1.4, 1.2),
    new THREE.Vector2(1.87, 2.2), new THREE.Vector2(1.75, 3.1), new THREE.Vector2(1.1, 3.85), new THREE.Vector2(0, 4.15),
  ]).getPoints(24);
  const striped = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const colors = ["#d27452", "#f5c774", "#fff3cc", "#537f83", "#de8b5b", "#ffe5a3", "#f3efdb", "#547b8d"].map((c) => new THREE.Color(c));
  for (let i = 0; i < 2; i++) {
    const balloon = new THREE.Group(), batch = new Scenery();
    // Sculpt the seams into the fabric, including a shallow valley between gores.
    const shell = new THREE.LatheGeometry(profile, 64);
    const points = shell.getAttribute("position");
    for (let j = 0; j < points.count; j++) {
      const x = points.getX(j), z = points.getZ(j);
      const r = 1 - 0.022 * Math.cos(16 * Math.atan2(x, z));
      points.setXYZ(j, x * r, points.getY(j), z * r);
    }
    shell.computeVertexNormals();
    const geometry = shell.toNonIndexed();
    shell.dispose();
    const position = geometry.getAttribute("position"), vertexColors = new Float32Array(position.count * 3);
    for (let j = 0; j < position.count; j += 3) {
      let x = 0, z = 0;
      for (let k = 0; k < 3; k++) { x += position.getX(j + k); z += position.getZ(j + k); }
      const angle = (Math.atan2(x, z) + TAU) % TAU;
      const color = colors[(Math.floor(angle / TAU * 16) + i * 3) % colors.length];
      for (let k = 0; k < 3; k++) color.toArray(vertexColors, (j + k) * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(vertexColors, 3));
    const envelope = new THREE.Mesh(geometry, striped); balloon.add(envelope);
    batch.box(p.wood, [0, -0.86, 0], [0.58, 0.43, 0.5]);
    batch.box(p.brass, [0, -0.61, 0], [0.63, 0.06, 0.55]);
    for (const x of [-0.23, 0.23]) for (const z of [-0.2, 0.2]) batch.beam(p.dark, [x, -0.63, z], [x * 0.7, 0.08, z * 0.7], 0.012);
    batch.cylinder(p.dark, [0, -0.23, 0], 0.07, 0.18);
    batch.finish(balloon);
    const x = i === 0 ? -25 : 33, y = i === 0 ? 12 : 18, z = i === 0 ? -42 : -66;
    balloon.position.set(x, y, z); balloon.scale.setScalar(i === 0 ? 1 : 1.25);
    balloon.userData.x = x; balloon.userData.y = y; balloon.name = "Canberra balloon festival";
    root.add(balloon); balloons.push(balloon);
  }
  return balloons;
}

export function surfaceTexture(kind: "bark" | "pavers" | "asphalt") {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!, rand = random(kind === "bark" ? 443 : 312);
  ctx.fillStyle = kind === "bark" ? "#b4ae96" : kind === "pavers" ? "#d2cbb6" : "#b7bdb8";
  ctx.fillRect(0, 0, 256, 256);
  if (kind === "pavers") {
    for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
      const v = 196 + Math.floor(rand() * 16), x = col * 64 + (row % 2) * 32;
      ctx.fillStyle = `rgb(${v + 10},${v + 5},${v - 9})`; ctx.fillRect(x + 0.6, row * 32 + 0.6, 62.8, 30.8);
      ctx.strokeStyle = "rgba(249,244,226,.3)"; ctx.lineWidth = 0.65;
      ctx.beginPath(); ctx.moveTo(x + 1, row * 32 + 31); ctx.lineTo(x + 1, row * 32 + 1); ctx.lineTo(x + 63, row * 32 + 1); ctx.stroke();
    }
  } else if (kind === "bark") {
    const wash = ctx.createLinearGradient(0, 0, 0, 256);
    wash.addColorStop(0, "#d7cfb3"); wash.addColorStop(0.7, "#c6bfa9"); wash.addColorStop(1, "#969080");
    ctx.fillStyle = wash; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = rand() * 256, y = rand() * 256, width = 1 + rand() * 7, height = 8 + rand() * 64;
      ctx.fillStyle = ["#948c77", "#aba68d", "#e4dbc1", "#beb79e"][i % 4];
      ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - width, y + height * 0.35, x + width, y + height * 0.65, x, y + height);
      ctx.bezierCurveTo(x + width * 1.3, y + height * 0.65, x + width * 1.7, y + height * 0.25, x, y); ctx.fill();
    }
  }
  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,255,241,.07)" : "rgba(35,43,30,.07)";
    ctx.fillRect(rand() * 256, rand() * 256, 0.4 + rand() * 1.4, 0.4 + rand() * 1.4);
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4; return map;
}

function addGroundShadows(root: THREE.Group, footprints: { x: number; z: number; radius: number }[]) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!, gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, "rgba(24,37,18,.45)"); gradient.addColorStop(0.25, "rgba(24,37,18,.25)");
  gradient.addColorStop(0.7, "rgba(24,37,18,.09)"); gradient.addColorStop(1, "rgba(24,37,18,0)");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
  const batch = new Scenery(), plane = new THREE.PlaneGeometry(1, 1);
  for (const {x, z, radius} of footprints) batch.add(plane, shadowMaterial, [x, -0.032, z], [radius * 2.2, radius * 2.2, 1], [-Math.PI / 2, 0, 0]);
  batch.finish(root, false); plane.dispose();
}

function leafyFringeTexture() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!, rand = random(551);
  for (let branch = 0; branch < 9; branch++) {
    const angle = branch * 2.4, length = 55 + rand() * 53;
    const endX = 128 + Math.cos(angle) * length, endY = 126 + Math.sin(angle) * length * 0.72;
    ctx.strokeStyle = "#918971"; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(128, 145); ctx.quadraticCurveTo((128 + endX) / 2, endY - 12, endX, endY); ctx.stroke();
    for (let i = 0; i < 80; i++) {
      const t = 0.15 + rand() * 0.85, spread = 5 + t * 21;
      const x = 128 + (endX - 128) * t + (rand() - 0.5) * spread;
      const y = 145 + (endY - 145) * t + (rand() - 0.5) * spread;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.8 + rand() * 1.6);
      ctx.fillStyle = ["#c5d0af", "#e1e5ca", "#a8ba92", "#d0dbbc"][i % 4];
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.bezierCurveTo(-3.2, -2, -2, 5, 0, 9); ctx.bezierCurveTo(2.7, 2, 2.3, -4, 0, -7); ctx.fill();
      ctx.restore();
    }
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}

function addAustralianFlag(root: THREE.Group, x: number, y: number, z: number, wind: { value: number }) {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#12365d"; ctx.fillRect(0, 0, 512, 256);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 256, 128); ctx.clip();
  ctx.strokeStyle = "#f4f2df"; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(256, 128); ctx.moveTo(256, 0); ctx.lineTo(0, 128); ctx.stroke();
  ctx.strokeStyle = "#b24e46"; ctx.lineWidth = 9; ctx.stroke();
  ctx.fillStyle = "#f4f2df"; ctx.fillRect(104, 0, 48, 128); ctx.fillRect(0, 42, 256, 44);
  ctx.fillStyle = "#b24e46"; ctx.fillRect(115, 0, 26, 128); ctx.fillRect(0, 52, 256, 24); ctx.restore();
  const star = (cx: number, cy: number, radius: number, points = 7) => {
    ctx.fillStyle = "#fff9e9"; ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points - Math.PI / 2, r = i % 2 ? radius * 0.43 : radius;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  };
  star(128, 192, 30); star(385, 42, 19); star(331, 112, 19); star(443, 106, 19); star(385, 213, 19); star(414, 153, 12, 5);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const flagMaterial = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide });
  flagMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = wind;
    shader.vertexShader = "uniform float breeze;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat cloth = (position.x + .7) / 1.4; transformed.z += sin(cloth * 7. - breeze * 3.) * .085 * cloth; transformed.y += sin(cloth * 9. - breeze * 2.6) * .02 * cloth;");
  };
  flagMaterial.customProgramCacheKey = () => "canberra-cloth-flag";
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7, 10, 4), flagMaterial);
  flag.position.set(x + 0.7, y, z); root.add(flag);
}

function roadRibbon(batch: Scenery, material: THREE.Material, curve: THREE.CatmullRomCurve3, width: number, y: number) {
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 1.5)), vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const previous = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
    const tangent = next.clone().sub(previous).normalize(), point = points[i];
    vertices.push(point.x + tangent.z * width / 2, y, point.z - tangent.x * width / 2, point.x - tangent.z * width / 2, y, point.z + tangent.x * width / 2);
    if (i < points.length - 1) { const j = i * 2; indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  batch.add(geometry, material); geometry.dispose();
}

function addTraffic(root: THREE.Group) {
  const traffic = new THREE.Group(); traffic.name = "Park traffic"; root.add(traffic);
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.06 });
  const tyre = new THREE.CylinderGeometry(1, 1, 1, 10);
  const route = new THREE.CurvePath<THREE.Vector3>(); route.add(suburbanCurves[0]);
  const eastRoad = new THREE.CatmullRomCurve3([[28, 42], [28, 27.5], [25, 23.5], [25, 16.5], [28, 12.5], [28, 7.1], [28, -7.1], [28, -39]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.12);
  route.add(eastRoad);
  const length = route.getLength(), outerLength = suburbanCurves[0].getLength();
  const cars: Array<{ root: THREE.Group; distance: number; speed: number; cruise: number; axle: number; length: number; wheelTravel: number }> = [];
  const white = "#e5e7dc", black = "#252d2c", glass = "#405f67", silver = "#a3ada8";
  for (let kind = 0; kind < 3; kind++) {
    const vehicle = new THREE.Group(), batch = new Scenery();
    vehicle.name = ["Fire engine", "Tipper truck", "Airport bus"][kind];
    const body = ["#b94b3f", "#d9a546", "#467a91"][kind], axle = kind === 2 ? 1.14 : 0.96;
    const part = (geometry: THREE.BufferGeometry, color: string, pos: V3, size: V3, rotation: V3 = [0, 0, 0]) => batch.add(geometry, paint, pos, size, rotation, new THREE.Color(color));
    const box = (color: string, pos: V3, size: V3, rotation: V3 = [0, 0, 0]) => part(cube, color, pos, size, rotation);
    box(black, [0, 0.32, 0], [1.02, 0.19, kind === 2 ? 3.25 : 2.73]);
    if (kind === 2) {
      box(body, [0, 0.83, 0], [1.18, 1.02, 3.3]);
      box(white, [0, 1.38, 0], [1.2, 0.17, 3.35]);
      box(glass, [0, 1.05, -1.66], [1.05, 0.49, 0.025]);
      for (const side of [-1, 1]) {
        box(glass, [side * 0.596, 1.05, 0.03], [0.025, 0.42, 2.92]);
        box("#d8bd79", [side * 0.61, 0.63, 0], [0.025, 0.075, 3.27]);
        for (let post = 0; post < 6; post++) box(white, [side * 0.615, 1.06, -1.26 + post * 0.52], [0.035, 0.44, 0.055]);
      }
      box(black, [-0.62, 0.77, -1.08], [0.025, 0.92, 0.055]);
      box(silver, [0, 0.38, -1.72], [1.2, 0.13, 0.09]);
      for (const side of [-1, 1]) box("#fff1c4", [side * 0.43, 0.58, -1.675], [0.19, 0.13, 0.035]);
    } else {
      box(body, [0, 0.9, -0.93], [1.15, 1.08, 1.08]);
      box(glass, [0, 1.08, -1.478], [1.01, 0.44, 0.025], [-0.08, 0, 0]);
      for (const side of [-1, 1]) {
        box(glass, [side * 0.584, 1.08, -0.9], [0.025, 0.4, 0.69]);
        box(silver, [side * 0.6, 0.78, -0.62], [0.025, 0.035, 0.15]);
        box("#fff1c4", [side * 0.42, 0.59, -1.49], [0.2, 0.13, 0.035]);
      }
      box(black, [0, 0.72, -1.49], [0.54, 0.2, 0.025]);
      for (let grille = 0; grille < 3; grille++) box(silver, [0, 0.66 + grille * 0.055, -1.51], [0.51, 0.018, 0.02]);
      box(silver, [0, 0.36, -1.53], [1.2, 0.14, 0.12]);
      if (kind === 0) {
        box(body, [0, 0.91, 0.51], [1.16, 1.05, 1.64]);
        for (const side of [-1, 1]) {
          box(silver, [side * 0.588, 0.85, 0.5], [0.025, 0.55, 1.35]);
          box(white, [side * 0.61, 0.52, 0.5], [0.025, 0.075, 1.63]);
          for (let shutter = 0; shutter < 5; shutter++) box("#75847f", [side * 0.605, 0.63 + shutter * 0.1, 0.5], [0.018, 0.018, 1.3]);
          box(silver, [side * 0.22, 1.51, 0.35], [0.045, 0.06, 1.93]);
        }
        for (let rung = 0; rung < 9; rung++) box(silver, [0, 1.52, -0.47 + rung * 0.2], [0.48, 0.045, 0.045]);
        box(black, [0, 1.48, -0.93], [0.86, 0.06, 0.19]);
        for (const side of [-1, 1]) box(side < 0 ? "#d35246" : "#588fc2", [side * 0.29, 1.56, -0.93], [0.22, 0.12, 0.18]);
      } else {
        box("#bd8937", [0, 0.59, 0.5], [1.13, 0.15, 1.65]);
        for (const side of [-1, 1]) box(body, [side * 0.55, 0.83, 0.5], [0.085, 0.5, 1.66]);
        for (const z of [-0.32, 1.32]) box(body, [0, 0.83, z], [1.17, 0.5, 0.085]);
        for (let load = 0; load < 7; load++) part(hillsideCanopy, load % 2 ? "#989b8d" : "#777e73", [(load % 3 - 1) * 0.29, 0.86, -0.04 + Math.floor(load / 3) * 0.43], [0.25, 0.18, 0.28]);
      }
    }
    for (const side of [-1, 1]) box("#bc4c3d", [side * 0.43, 0.48, kind === 2 ? 1.67 : 1.36], [0.15, 0.1, 0.03]);
    batch.finish(vehicle, false);
    (vehicle.children[0] as THREE.Mesh).receiveShadow = true;
    vehicle.userData.axle = axle;
    traffic.add(vehicle);
    cars.push({ root: vehicle, distance: kind === 0 ? outerLength + eastRoad.getLength() * 0.85 : outerLength * (kind === 1 ? 0.62 : 0.18), speed: 0, wheelTravel: 0, cruise: [3.15, 2.65, 2.9][kind], axle, length: kind === 2 ? 3.45 : 3.05 });
  }
  const wheelParts = new Scenery(), wheelTemplate = new THREE.Group();
  wheelParts.add(tyre, paint, [0, 0, 0], [0.27, 0.18, 0.27], [0, 0, Math.PI / 2], new THREE.Color(black));
  for (const side of [-1, 1]) wheelParts.add(tyre, paint, [side * 0.105, 0, 0], [0.115, 0.025, 0.115], [0, 0, Math.PI / 2], new THREE.Color(silver));
  wheelParts.finish(wheelTemplate, false);
  const wheels = new THREE.InstancedMesh((wheelTemplate.children[0] as THREE.Mesh).geometry, paint, 12);
  wheels.name = "Rolling tyres"; wheels.frustumCulled = false; wheels.receiveShadow = true; traffic.add(wheels);
  tyre.dispose();
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!, gradient = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  gradient.addColorStop(0, "rgba(24,32,23,.5)"); gradient.addColorStop(0.55, "rgba(24,32,23,.28)"); gradient.addColorStop(1, "rgba(24,32,23,0)"); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.85, 3.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }), 3);
  shadows.frustumCulled = false; shadows.name = "Vehicle contact shadows"; traffic.add(shadows);
  const dummy = new THREE.Object3D(), tangent = new THREE.Vector3(), previous = new THREE.Vector3(), next = new THREE.Vector3();
  const fraction = (value: number) => THREE.MathUtils.euclideanModulo(value, length) / length;
  const sample = (distance: number, target: THREE.Vector3) => {
    route.getPoint(fraction(distance), target);
    route.getPoint(fraction(distance - 0.25), previous);
    route.getPoint(fraction(distance + 0.25), next);
    tangent.copy(next).sub(previous).normalize();
    target.x += tangent.z * 0.55; target.z -= tangent.x * 0.55;
    return target;
  };
  const position = new THREE.Vector3(), front = new THREE.Vector3(), rear = new THREE.Vector3();
  let last = 0;
  const update = (elapsed: number, player?: { x: number; z: number }) => {
    const dt = THREE.MathUtils.clamp(elapsed - last, 0, 0.1); last = elapsed;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i]; sample(car.distance, position);
      let targetSpeed = car.cruise, blocked = false;
      for (const other of cars) if (other !== car) {
        const gap = (other.distance - car.distance + length) % length, clearance = (car.length + other.length) / 2 + 1.2;
        targetSpeed = Math.min(targetSpeed, car.cruise * THREE.MathUtils.clamp((gap - clearance) / 5, 0, 1));
      }
      if (player) {
        const dx = player.x - position.x, dz = player.z - position.z;
        const ahead = dx * tangent.x + dz * tangent.z, across = Math.abs(dx * tangent.z - dz * tangent.x);
        if (across < 1.5 && ahead > -car.length / 2 - 0.9) {
          const clearance = car.length / 2 + 1.25;
          targetSpeed = Math.min(targetSpeed, car.cruise * THREE.MathUtils.clamp((ahead - clearance) / 3.7, 0, 1));
          blocked = ahead < clearance + 0.15;
        }
      }
      car.speed = blocked ? 0 : THREE.MathUtils.clamp(targetSpeed, Math.max(0, car.speed - dt * 5), car.speed + dt * 0.9);
      car.distance = (car.distance + car.speed * dt) % length;
      car.wheelTravel += car.speed * dt;
      sample(car.distance, position);
      const heading = Math.atan2(-tangent.x, -tangent.z);
      sample(car.distance + car.axle, front); sample(car.distance - car.axle, rear);
      const frontY = groundHeight(front.x, front.z), rearY = groundHeight(rear.x, rear.z);
      car.root.position.set(position.x, (frontY + rearY) / 2, position.z);
      car.root.rotation.set(Math.atan2(frontY - rearY, car.axle * 2), heading, 0, "YXZ");
      car.root.userData.speed = car.speed;
      car.root.updateMatrix();
      let wheel = i * 4;
      for (const side of [-1, 1]) for (const axle of [-car.axle, car.axle]) {
        dummy.position.set(side * 0.59, 0.27, axle); dummy.rotation.set(-car.wheelTravel / 0.27, 0, 0); dummy.updateMatrix();
        dummy.matrix.premultiply(car.root.matrix); wheels.setMatrixAt(wheel++, dummy.matrix);
      }
      dummy.position.set(position.x, groundHeight(position.x, position.z) + 0.008, position.z); dummy.rotation.set(0, heading, 0); dummy.updateMatrix(); shadows.setMatrixAt(i, dummy.matrix);
    }
    shadows.instanceMatrix.needsUpdate = true; wheels.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return update;
}
