import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Collider } from "./world";

export type AirportPhase = "approach" | "landing" | "taxi" | "takeoff" | "climb";
export interface AirportState {
  phase: AirportPhase;
  landingCount: number;
  nextTouchdownIn: number;
  speed: number;
}

const RUNWAY_X = 53;
const CYCLE = 60;
const TOUCHDOWN = 8;
const GROUND_HEIGHT = 1.34;
const clamp = THREE.MathUtils.clamp;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** An original, compact Canberra-inspired airport. Distances are game-world metres. */
export function createAirport(asphalt?: THREE.Texture, name = "Canberra", firstLivery = 0) {
  const root = new THREE.Group();
  root.name = name + " Airport";
  const field = new GeometryBatch();
  const solid = new GeometryBatch();
  const glass = new GeometryBatch();
  const luminous = new GeometryBatch();
  buildAirfield(field, luminous);
  const airfield = field.finish({ map: asphalt ?? null, roughness: 0.93 });
  // Project the same aggregate across the runway, apron, skid marks and painted lines.
  const vertices = airfield.geometry.getAttribute("position");
  const uv = new THREE.BufferAttribute(new Float32Array(vertices.count * 2), 2);
  for (let i = 0; i < vertices.count; i++) uv.setXY(i, vertices.getX(i) * 0.28, vertices.getZ(i) * 0.28);
  airfield.geometry.setAttribute("uv", uv);
  if (asphalt) airfield.material.color.setScalar(1.66);
  airfield.castShadow = false;
  root.add(airfield);
  solid.offsetX = glass.offsetX = luminous.offsetX = 6;
  buildTerminal(solid, glass, luminous);
  solid.offsetX = glass.offsetX = luminous.offsetX = 0;
  // Arrivals face the town, with the terminal behind the camera.
  for (const z of [-9.45, -6.95]) solid.box([0.1, 2.1, 0.1], "#667378", [38.3, 1.05, z]);
  solid.box([0.12, 0.85, 3.84], "#edf2ed", [38.43, 1.83, -8.2]);
  solid.box([0.13, 0.08, 3.84], "#ffbf48", [38.43, 2.27, -8.2]);
  const welcome = makeLabel(name.toUpperCase(), 3.72, 0.73, "#ffffff", "#16444b");
  welcome.position.set(38.5, 1.83, -8.2);
  welcome.rotation.y = Math.PI / 2;
  root.add(welcome);
  root.add(solid.finish(), glass.finish({ metalness: 0.55, roughness: 0.17 }), luminous.finish({ emissive: "#ffffff", emissiveIntensity: 0.5 }));

  const terminalSign = makeLabel(root.name.toUpperCase(), 9, 0.48, "#f9f1d2", "#25495c");
  terminalSign.position.set(67.72, 2.59, -4);
  terminalSign.rotation.y = -Math.PI / 2;
  root.add(terminalSign);
  const windsock = buildWindsock(root);
  const aircraft = buildAirliner("#e84839", "#fcbf49");
  aircraft.name = "southern-sky-flight";
  root.add(aircraft);
  const trackingTarget = new THREE.Object3D();
  trackingTarget.position.y = 0.65;
  aircraft.add(trackingTarget);
  const parked = buildAirliner("#177f99", "#69d2b9");
  parked.name = "parked-capital-air";
  parked.scale.setScalar(0.72);
  parked.position.set(71.7, GROUND_HEIGHT * 0.72 + 0.04, 13);
  parked.rotation.y = -Math.PI / 2;
  root.add(parked);

  const shadow = makeContactShadow();
  root.add(shadow);
  const groundCrew = createGroundCrew(shadow);
  root.add(groundCrew.root);
  const smokeMaterial = new THREE.MeshBasicMaterial({ color: "#e0e4db", transparent: true, opacity: 0, depthWrite: false });
  const touchdownSmoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5), smokeMaterial, 4);
  touchdownSmoke.frustumCulled = false;
  root.add(touchdownSmoke);
  const smokeTransform = new THREE.Object3D();
  const state: AirportState = { phase: "approach", landingCount: 0, nextTouchdownIn: TOUCHDOWN, speed: 0 };
  const colliders: Collider[] = [
    { kind: "box", id: "arrivals-sign", center: [38.4, -8.2], halfSize: [0.12, 1.92] },
    { kind: "box", id: "airport-terminal", center: [71, -4], halfSize: [3.6, 8.6] },
    { kind: "circle", id: "airport-tower", center: [68, -24], radius: 1.4 },
  ];
  let offset = 0;
  let previousTime = -0.001;
  let lastElapsed = 0;
  let livery = 0;
  let arrivalNumber = firstLivery;
  const position = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const behind = new THREE.Vector3();

  function update(elapsed: number) {
    const time = Math.max(0, elapsed - offset);
    const t = time % CYCLE;
    const nextLivery = (arrivalNumber + Math.floor((time + 5) / CYCLE)) % 2;
    if (nextLivery !== livery) {
      swapLivery(aircraft, livery === 0);
      livery = nextLivery;
    }
    // A monotonic counter makes touchdown detection independent of frame rate.
    const landings = Math.floor((time - TOUCHDOWN) / CYCLE) - Math.floor((previousTime - TOUCHDOWN) / CYCLE);
    if (time >= previousTime && landings > 0) state.landingCount += landings;
    previousTime = Math.max(previousTime, time);
    lastElapsed = elapsed;
    sampleFlight(t, position);
    sampleFlight((t + 0.025) % CYCLE, ahead);
    sampleFlight((t - 0.025 + CYCLE) % CYCLE, behind);
    aircraft.position.copy(position);
    aircraft.rotation.order = "XYZ";
    const dx = ahead.x - behind.x;
    const dz = ahead.z - behind.z;
    aircraft.rotation.y = Math.atan2(dx, dz);
    const pitch = t < 8 ? THREE.MathUtils.lerp(0.01, 0.085, smooth(clamp((t - 5.2) / 2.8, 0, 1)))
      : t < 10 ? 0.085 * (1 - smooth((t - 8) / 2))
      : t >= 40 && t < 48 ? 0.16 * Math.sin(clamp((t - 40) / 5, 0, 1) * Math.PI / 2)
      : t >= 48 && t < 55 ? 0.08 : 0;
    // Keep the main tyres planted while the nose gear gently settles after flare.
    aircraft.position.y += Math.max(0, 0.6 * Math.sin(pitch) - 1.2 * (1 - Math.cos(pitch)));
    aircraft.rotation.x = -pitch * Math.cos(aircraft.rotation.y);
    aircraft.rotation.z = pitch * Math.sin(aircraft.rotation.y);
    if (t > 48 && t < 59) aircraft.rotateZ(-0.22 * Math.sin((t - 48) / 11 * Math.PI * 2));
    state.phase = t > 56 ? "approach" : t < 8 ? "approach" : t < 18 ? "landing" : t < 37 ? "taxi" : t < 46 ? "takeoff" : "climb";
    state.speed = ahead.distanceTo(behind) / 0.05;
    state.nextTouchdownIn = t <= TOUCHDOWN ? TOUCHDOWN - t : CYCLE - t + TOUCHDOWN;
    const gearExtension = t < 48 ? 1 : t > 56 ? smooth(clamp((t - 56) / 2, 0, 1)) : 1 - smooth(clamp((t - 48) / 2, 0, 1));
    animateAircraft(elapsed, gearExtension, t - TOUCHDOWN);
  }

  /** Nose +Z; yaw turns toward +X, positive pitch lifts the nose, positive bank lowers the right wing. */
  function fly(position: THREE.Vector3, yaw: number, pitch: number, bank: number, gear: number, speed: number, elapsed: number, rollout = -1) {
    if (![position.x, position.y, position.z, yaw, pitch, bank, gear, speed, elapsed].every(Number.isFinite)) return;
    lastElapsed = elapsed;
    aircraft.position.copy(position);
    aircraft.rotation.set(-pitch, yaw, -bank, "YXZ");
    state.speed = Math.max(0, speed);
    state.phase = rollout >= 0 ? "landing" : position.y > GROUND_HEIGHT + 0.3 ? (pitch < -0.02 ? "approach" : "climb") : speed > 3 ? "takeoff" : "taxi";
    state.nextTouchdownIn = Infinity;
    animateAircraft(elapsed, clamp(gear, 0, 1), rollout);
  }

  function animateAircraft(elapsed: number, gearExtension: number, smokeAge: number) {
    const position = aircraft.position;
    const gear = aircraft.getObjectByName("landing-gear")!;
    gear.scale.y = Math.max(0.04, gearExtension);
    gear.visible = gearExtension > 0.04;
    const beacon = aircraft.getObjectByName("beacon")!;
    beacon.visible = Math.sin(elapsed * 6.5) > 0.35;
    const strobe = aircraft.getObjectByName("strobes")!;
    strobe.visible = elapsed % 1.3 < 0.075 || (elapsed + 0.16) % 1.3 < 0.075;
    shadow.position.set(position.x, 0.17, position.z);
    shadow.rotation.z = -aircraft.rotation.y;
    shadow.scale.setScalar(1 + Math.max(0, position.y - GROUND_HEIGHT) * 0.045);
    (shadow.material as THREE.MeshBasicMaterial).opacity = 0.4 * Math.exp(-Math.max(0, position.y - GROUND_HEIGHT) * 0.19);
    shadow.visible = position.z > -44 && position.z < 33;
    touchdownSmoke.visible = smokeAge >= 0 && smokeAge < 1.3;
    if (touchdownSmoke.visible) {
      smokeMaterial.opacity = 0.34 * (1 - smokeAge / 1.3);
      for (let i = 0; i < 4; i++) {
        smokeTransform.position.set(RUNWAY_X + (i % 2 ? -0.93 : 0.93), 0.27 + smokeAge * 0.22, -12 - Math.floor(i / 2) * 0.35 - smokeAge * 0.5);
        smokeTransform.scale.set(0.15 + smokeAge * 0.43, 0.1 + smokeAge * 0.22, 0.2 + smokeAge * 0.5);
        smokeTransform.updateMatrix();
        touchdownSmoke.setMatrixAt(i, smokeTransform.matrix);
      }
      touchdownSmoke.instanceMatrix.needsUpdate = true;
    }
    groundCrew.update(elapsed);
    windsock.rotation.y = -0.45 + Math.sin(elapsed * 0.65) * 0.13;
    windsock.rotation.z = Math.sin(elapsed * 2.4) * 0.06;
  }

  function requestArrival(elapsed = lastElapsed) {
    // Called during the spotter camera cut, so replay is deliberately immediate.
    arrivalNumber += 1;
    offset = elapsed;
    previousTime = -0.001;
    update(elapsed);
  }

  update(0);
  return { root, colliders, aircraft, trackingTarget, state, update, requestArrival, fly, get livery() { return livery; } };
}

/** +Z is the aircraft's nose. The taxiway gives every departure a full runway. */
function sampleFlight(t: number, out: THREE.Vector3) {
  if (t < 8) {
    const u = t / 8;
    // Linear glideslope followed by a gently flattened flare, meeting the tarmac tangentially.
    const height = t < 5.6 ? 10.5 - t * 1.35 : GROUND_HEIGHT + 1.6 * Math.pow((8 - t) / 2.4, 1.7);
    out.set(RUNWAY_X, height, -56 + u * 44);
  } else if (t < 18) {
    const u = (t - 8) / 10;
    out.set(RUNWAY_X, GROUND_HEIGHT, -12 + 32 * (1.72 * u - 0.72 * u * u));
  } else if (t < 22) {
    const angle = (t - 18) / 4 * Math.PI;
    out.set(57 - 4 * Math.cos(angle), GROUND_HEIGHT, 20 + 4 * Math.sin(angle));
  } else if (t < 31) {
    out.set(61, GROUND_HEIGHT, 20 - (t - 22) / 9 * 50);
  } else if (t < 35) {
    const angle = (t - 31) / 4 * Math.PI;
    out.set(57 + 4 * Math.cos(angle), GROUND_HEIGHT, -30 - 4 * Math.sin(angle));
  } else if (t < 37) {
    out.set(RUNWAY_X, GROUND_HEIGHT, -30 + Math.PI * (1 - Math.pow(1 - (t - 35) / 2, 2)));
  } else if (t < 48) {
    const u = t - 37;
    out.set(RUNWAY_X, GROUND_HEIGHT + Math.pow(Math.max(0, u - 5), 1.4) * 0.82, -30 + Math.PI + 0.48 * u * u);
  } else {
    const u = (t - 48) / 12;
    // A continuous airborne circuit, staying outside the playable town.
    if (!circuit) {
      const points = [
      new THREE.Vector3(53, GROUND_HEIGHT + Math.pow(6, 1.4) * 0.82, 31.2215926536),
      new THREE.Vector3(56, 19, 63), new THREE.Vector3(92, 25, 51),
      new THREE.Vector3(102, 25, -35), new THREE.Vector3(78, 21, -85),
      new THREE.Vector3(53, 13.5, -72), new THREE.Vector3(53, 10.5, -56),
    ];
      circuit = new THREE.CatmullRomCurve3(points, false, "centripetal");
    }
    out.copy(circuit.getPoint(u));
  }
}
let circuit: THREE.CatmullRomCurve3 | undefined;

class GeometryBatch {
  private parts: THREE.BufferGeometry[] = [];
  offsetX = 0;
  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]) {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    if (source !== geometry) geometry.dispose();
    source.deleteAttribute("uv");
    const c = new THREE.Color(color);
    const colors = new Float32Array(source.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) { colors[i] = c.r; colors[i + 1] = c.g; colors[i + 2] = c.b; }
    source.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    source.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(position[0] + this.offsetX, position[1], position[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(...scale)));
    this.parts.push(source);
  }
  box(size: [number, number, number], color: THREE.ColorRepresentation, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0]) {
    this.add(new THREE.BoxGeometry(...size), color, position, rotation);
  }
  finish(properties: THREE.MeshStandardMaterialParameters = {}) {
    const geometry = mergeGeometries(this.parts, false)!;
    this.parts.forEach(part => part.dispose());
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, ...properties }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function buildAirfield(batch: GeometryBatch, lights: GeometryBatch) {
  batch.box([8.4, 0.07, 72], "#74766c", [53, 0.045, -5]);
  batch.box([7.3, 0.045, 70], "#3b4445", [53, 0.09, -5]);
  batch.box([3.5, 0.04, 54], "#68706b", [61, 0.09, -5]);
  batch.box([16.5, 0.05, 36], "#9ca69c", [67, 0.09, -2]);
  for (const z of [-30, 20]) batch.box([8, 0.04, 4.3], "#68706b", [57, 0.09, z]);
  for (const x of [49.55, 56.45]) batch.box([0.095, 0.02, 68], "#f3f0d9", [x, 0.125, -5]);
  for (let z = -31; z < 26; z += 6) batch.box([0.13, 0.025, 2.8], "#fff8df", [53, 0.13, z]);
  for (const z of [-36, 26]) {
    for (const x of [-2.7, -2.1, -1.5, 1.5, 2.1, 2.7]) batch.box([0.36, 0.025, 3.4], "#fff8e4", [53 + x, 0.13, z]);
  }
  for (const x of [51.2, 54.8]) batch.box([0.65, 0.025, 3], "#fff8e4", [x, 0.13, -12]);
  for (let z = -38; z <= 30; z += 4) {
    for (const x of [49.1, 56.9]) {
      batch.box([0.12, 0.12, 0.12], "#495057", [x, 0.15, z]);
      lights.box([0.1, 0.075, 0.1], "#fff4c2", [x, 0.24, z]);
    }
    lights.box([0.09, 0.07, 0.09], "#5bafff", [59, 0.2, z]);
  }
  for (let i = 0; i < 7; i++) lights.box([0.2, 0.055, 0.17], "#70ffa6", [50.2 + i * 0.93, 0.18, -39]);
  for (let z = -40; z > -53; z -= 3) {
    lights.box([0.17, 0.1, 0.14], "#ffedbe", [53, 0.18, z]);
    if (z === -49) for (let x = 50; x <= 56; x++) lights.box([0.17, 0.1, 0.14], "#ffedbe", [x, 0.18, z]);
  }
  for (let i = 0; i < 4; i++) {
    batch.box([0.35, 0.2, 0.32], "#e8e8dc", [47.3, 0.2, -15 + i * 0.6]);
    lights.box([0.14, 0.12, 0.04], i < 2 ? "#ff6655" : "#ffffff", [47.3, 0.28, -15.18 + i * 0.6]);
  }
  batch.box([0.06, 0.02, 49], "#e6ba45", [61, 0.13, -5]);
  // Displaced rubber streaks tell the landing story without a heavy decal system.
  for (let i = 0; i < 18; i++) batch.box([0.05 + i % 3 * 0.025, 0.012, 1.7 + i % 5], "#303a3c", [52.1 + (i % 6) * 0.36, 0.145, -9 + Math.floor(i / 6) * 5]);
  addRunwayNumber(batch, 53, -30, false);
  addRunwayNumber(batch, 53, 20, true);
  // Low open spotter rail, safely below the child's view of the runway.
  for (let z = -19; z <= -5; z += 2) batch.box([0.07, 0.65, 0.07], "#758b88", [44.5, 0.33, z]);
  batch.box([0.08, 0.07, 14], "#a7b3a7", [44.5, 0.61, -12]);
  batch.box([4.5, 0.08, 7], "#d3c6a5", [41.6, 0.045, -12]);
  batch.box([1.6, 0.13, 0.5], "#ab7950", [40.4, 0.55, -15]);
  for (const x of [39.85, 40.95]) batch.box([0.1, 0.5, 0.4], "#4e6668", [x, 0.25, -15]);
}

function addRunwayNumber(batch: GeometryBatch, x: number, z: number, reverse: boolean) {
  const glyphs = reverse ? ["3", "5"] : ["1", "7"];
  const patterns: Record<string, string[]> = { "1": ["010", "110", "010", "010", "111"], "7": ["111", "001", "010", "010", "010"], "3": ["111", "001", "111", "001", "111"], "5": ["111", "100", "111", "001", "111"] };
  glyphs.forEach((glyph, index) => patterns[glyph].forEach((row, r) => [...row].forEach((pixel, c) => {
    if (pixel !== "1") return;
    const sign = reverse ? -1 : 1;
    batch.box([0.22, 0.02, 0.37], "#f9f7e5", [x + sign * ((index - 0.5) * 1.05 + (c - 1) * 0.23), 0.14, z + sign * (r - 2) * 0.38]);
  })));
}

function buildTerminal(batch: GeometryBatch, glass: GeometryBatch, lights: GeometryBatch) {
  batch.box([6.4, 2.65, 16], "#dddac8", [65, 1.4, -4]);
  glass.box([0.045, 2.05, 15.7], "#45848c", [61.77, 1.55, -4]);
  glass.box([6.3, 1.6, 0.045], "#5c9296", [65, 1.7, -12.03]);
  for (let z = -11.6; z < 4; z += 1.05) batch.box([0.15, 2.25, 0.08], "#b6c7bf", [61.69, 1.5, z]);
  batch.box([6.9, 0.19, 16.7], "#e9e6d9", [64.8, 2.86, -4], [0, 0, -0.035]);
  batch.box([0.18, 0.18, 16.8], "#f7bd5d", [61.28, 2.91, -4]);
  for (let i = 0; i < 7; i++) glass.box([2.1, 0.055, 1.2], "#23485d", [65.3, 3.03, -10.6 + i * 2]);
  for (const z of [-8, 0]) {
    batch.box([2.7, 0.9, 0.85], "#d2d6cc", [60.6, 1.35, z]);
    glass.box([2.5, 0.37, 0.03], "#3b697b", [60.5, 1.45, z - 0.44]);
    batch.box([0.15, 1.1, 0.55], "#7c8b8b", [59.5, 0.55, z]);
  }
  // Tapered tower with a panoramic dark glass cab, outside the runway sightline.
  batch.add(new THREE.CylinderGeometry(0.52, 0.88, 5.7, 8), "#d1d6c6", [62, 2.87, -24]);
  batch.add(new THREE.CylinderGeometry(1.23, 0.85, 0.35, 8), "#c5cabe", [62, 5.75, -24]);
  glass.add(new THREE.CylinderGeometry(1.17, 1.08, 1.05, 8), "#215569", [62, 6.4, -24]);
  batch.add(new THREE.CylinderGeometry(1.3, 1.3, 0.14, 8), "#e4e3cf", [62, 7, -24]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    batch.box([0.065, 1.2, 0.065], "#c3d0c8", [62 + Math.cos(a) * 1.11, 6.4, -24 + Math.sin(a) * 1.11]);
  }
  batch.box([0.055, 1.3, 0.055], "#d2dad4", [62, 7.65, -24]);
  lights.add(new THREE.SphereGeometry(0.09, 6, 4), "#ff5742", [62, 8.33, -24]);
  for (const z of [-18, 18]) {
    batch.box([0.08, 4, 0.08], "#768e8f", [68.5, 2, z]);
    batch.box([1.2, 0.12, 0.18], "#a6b6ad", [68.5, 4, z]);
    lights.box([1.08, 0.04, 0.15], "#ffe8b3", [68.5, 3.92, z]);
  }
}

/** A little electric baggage tractor follows a service loop clear of both aircraft. */
function createGroundCrew(aircraftShadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>) {
  const root = new THREE.Group();
  root.name = "airport-ground-crew";
  const tug = new THREE.Group();
  tug.name = "baggage-tug";
  const body = new GeometryBatch();
  body.box([1.05, 0.23, 1.65], "#edb641", [0, 0.43, 0]);
  body.box([0.92, 0.26, 0.68], "#f4ca54", [0, 0.65, 0.45]);
  body.box([0.94, 0.08, 0.3], "#efefdb", [0, 0.81, 0.6]);
  body.box([0.83, 0.58, 0.68], "#3e6f7b", [0, 0.94, -0.18]);
  body.box([1.01, 0.08, 0.82], "#fff0c4", [0, 1.27, -0.18]);
  for (const x of [-0.44, 0.44]) {
    for (const z of [-0.51, 0.15]) body.box([0.06, 0.66, 0.06], "#e7b54c", [x, 0.96, z]);
    body.box([0.07, 0.06, 0.72], "#edb641", [x, 0.79, -0.18]);
  }
  body.box([0.72, 0.14, 0.05], "#263b40", [0, 0.51, 0.85]);
  body.box([1.12, 0.12, 0.13], "#667879", [0, 0.35, 0.88]);
  for (const x of [-0.36, 0.36]) body.box([0.16, 0.1, 0.055], "#fff4c6", [x, 0.67, 0.81]);
  for (const x of [-0.57, 0.57]) for (const z of [-0.53, 0.53]) {
    body.add(new THREE.CylinderGeometry(0.23, 0.23, 0.17, 12), "#25333a", [x, 0.35, z], [0, 0, Math.PI / 2]);
    body.add(new THREE.CylinderGeometry(0.12, 0.12, 0.177, 10), "#bac7c3", [x, 0.35, z], [0, 0, Math.PI / 2]);
  }
  tug.add(body.finish({ roughness: 0.5 }));
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.13, 8), new THREE.MeshBasicMaterial({ color: "#ffd35a" }));
  beacon.position.set(0, 1.39, -0.18);
  tug.add(beacon);
  root.add(tug);
  const carts: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const cart = new THREE.Group();
    cart.name = `baggage-cart-${i + 1}`;
    const batch = new GeometryBatch();
    batch.box([0.92, 0.12, 1.05], "#c9d2c7", [0, 0.4, 0]);
    for (const x of [-0.48, 0.48]) {
      batch.box([0.055, 0.12, 1.09], "#e8bd51", [x, 0.56, 0]);
      for (const z of [-0.35, 0.35]) batch.add(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), "#2c3a3e", [x, 0.28, z], [0, 0, Math.PI / 2]);
    }
    for (let bag = 0; bag < 3; bag++) {
      const z = -0.32 + bag * 0.32;
      batch.box([0.62, 0.35 + (bag % 2) * 0.1, 0.27], ["#be6e68", "#47938e", "#dcac4f"][(bag + i) % 3], [0, 0.63, z]);
      batch.box([0.12, 0.055, 0.055], "#48565a", [0, 0.84 + (bag % 2) * 0.05, z]);
    }
    cart.add(batch.finish());
    root.add(cart);
    carts.push(cart);
  }
  const contacts = new THREE.InstancedMesh(aircraftShadow.geometry, aircraftShadow.material.clone(), 4);
  contacts.material.opacity = 0.48;
  contacts.frustumCulled = false;
  root.add(contacts);
  const hitches = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshStandardMaterial({ color: "#84958e", roughness: 0.7 }), 2);
  hitches.frustumCulled = false;
  root.add(hitches);
  const transform = new THREE.Object3D();
  const units = [tug, ...carts];
  const up = new THREE.Vector3(0, 1, 0);
  const front = new THREE.Vector3(), rear = new THREE.Vector3(), direction = new THREE.Vector3();
  function update(elapsed: number) {
    units.forEach((unit, index) => {
      const angle = elapsed * 0.2 - index * 0.98;
      unit.position.set(70.8 + Math.cos(angle) * 2.1, 0, -17.1 + Math.sin(angle) * 1.6);
      unit.rotation.y = Math.atan2(-2.1 * Math.sin(angle), 1.6 * Math.cos(angle));
      transform.position.set(unit.position.x, 0.15, unit.position.z);
      transform.rotation.set(-Math.PI / 2, 0, -unit.rotation.y);
      transform.scale.set(index === 0 ? 0.15 : 0.12, index === 0 ? 0.18 : 0.12, 1);
      transform.updateMatrix();
      contacts.setMatrixAt(index, transform.matrix);
    });
    // The parked aircraft also keeps a soft contact shadow when real shadows are culled.
    transform.position.set(71.7, 0.15, 13);
    transform.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    transform.scale.set(0.72, 0.72, 1);
    transform.updateMatrix();
    contacts.setMatrixAt(3, transform.matrix);
    contacts.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 2; i++) {
      const leader = units[i], follower = units[i + 1];
      front.set(0, 0.38, i === 0 ? -0.86 : -0.53).applyAxisAngle(up, leader.rotation.y).add(leader.position);
      rear.set(0, 0.38, 0.53).applyAxisAngle(up, follower.rotation.y).add(follower.position);
      direction.subVectors(front, rear);
      transform.position.copy(front).add(rear).multiplyScalar(0.5);
      transform.quaternion.setFromUnitVectors(up, direction.clone().normalize());
      transform.scale.set(1, direction.length(), 1);
      transform.updateMatrix();
      hitches.setMatrixAt(i, transform.matrix);
    }
    hitches.instanceMatrix.needsUpdate = true;
    beacon.visible = elapsed % 1.1 < 0.55;
  }
  return { root, update };
}

function buildWindsock(root: THREE.Group) {
  const poleBatch = new GeometryBatch();
  poleBatch.add(new THREE.CylinderGeometry(0.035, 0.05, 3, 8), "#e5dfcc", [46.8, 1.5, -25]);
  root.add(poleBatch.finish());
  const sock = new THREE.Group();
  sock.position.set(46.8, 2.9, -25);
  const batch = new GeometryBatch();
  for (let i = 0; i < 6; i++) {
    batch.add(new THREE.CylinderGeometry(0.27 - i * 0.031, 0.239 - i * 0.031, 0.23, 10, 1, true), i % 2 ? "#fff2d9" : "#ee7446", [0.13 + i * 0.225, -i * 0.014, 0], [0, 0, -Math.PI / 2]);
  }
  sock.add(batch.finish({ side: THREE.DoubleSide }));
  root.add(sock);
  return sock;
}

function buildAirliner(tailColor: string, accentColor: string) {
  const group = new THREE.Group();
  const body = new GeometryBatch();
  const glass = new GeometryBatch();
  const bright = new GeometryBatch();
  const fuselageProfile = [
    [0.015, -5.25], [0.18, -4.8], [0.36, -4.1], [0.53, -3.2], [0.64, -2.3],
    [0.67, -0.8], [0.67, 2.9], [0.59, 3.8], [0.4, 4.55], [0.18, 4.95], [0.015, 5.1],
  ].map(([radius, z]) => new THREE.Vector2(radius, z));
  // Use the same cross sections for the hull, doors, glazing and painted bands.
  const radiusAt = (z: number) => {
    const i = fuselageProfile.findIndex(p => p.y >= z);
    const a = fuselageProfile[i - 1], b = fuselageProfile[i];
    return THREE.MathUtils.mapLinear(z, a.y, b.y, a.x, b.x);
  };
  body.add(new THREE.LatheGeometry(fuselageProfile, 40), "#f5f2e8", [0, 0, 0], [Math.PI / 2, 0, 0]);
  // The lower belly is a subtle contrasting fairing.
  body.add(new THREE.SphereGeometry(1, 20, 12), "#bbc6c6", [0, -0.23, -0.1], [0, 0, 0], [0.58, 0.45, 3.7]);
  for (const side of [-1, 1]) {
    function panel(z0: number, z1: number, angle: number, span: number, offset: number) {
      const sections = fuselageProfile.filter(p => p.y > z0 && p.y < z1);
      const points = [z0, ...sections.map(p => p.y), z1].map(z => new THREE.Vector2(radiusAt(z) + offset, z));
      return new THREE.LatheGeometry(points, Math.ceil(span * 9), side * (Math.PI / 2 + angle) - span / 2, span).rotateX(Math.PI / 2);
    }
    body.add(wingGeometry(side), "#cbd4d4", [0, -0.1, 0]);
    // Raised blended winglet with livery colour.
    body.add(wingletGeometry(side), tailColor, [side * 5.9, -0.06, -2.1]);
    body.add(wingGeometry(side, true), "#d6dcd9", [0, 0.12, -3.75]);
    // A swept leading edge, two flaps and an outboard aileron on each wing.
    body.add(finGeometry([[1.8 * side, 0.7], [5.9 * side, -1.85], [5.9 * side, -1.91], [1.8 * side, 0.55]], 0.014), "#f4f6ef", [0, 0.01, 0]);
    const flapEdge = (x: number) => -1.35 - (x - 1.7) / 4.2;
    for (const [a, b] of [[1.74, 3.12], [3.16, 4.48], [4.52, 5.75]]) {
      const edge = (x: number) => [x * side, flapEdge(x)];
      const hinge = (x: number) => [x * side, flapEdge(x) + 0.58 - 0.081 * x];
      body.add(finGeometry([edge(a), hinge(a), hinge(b), edge(b)], 0.026), "#9daeb6", [0, -0.012, 0]);
      if (b < 5) body.add(new THREE.SphereGeometry(1, 10, 6), "#a2b5be", [side * b, -0.1, flapEdge(b)], [0, 0, 0], [0.065, 0.075, 0.37]);
    }
    // Pylon, nacelle, dark intake, inset fan cone, and metallic rim.
    body.box([0.18, 0.62, 1.05], "#b9c5c5", [side * 2.05, -0.38, 0.15]);
    body.add(new THREE.CylinderGeometry(0.43, 0.32, 1.6, 20, 1, true), "#e5e7dc", [side * 2.05, -0.67, 0.45], [Math.PI / 2, 0, 0]);
    body.add(new THREE.CylinderGeometry(0.322, 0.245, 0.28, 20), "#56636b", [side * 2.05, -0.67, -0.485], [Math.PI / 2, 0, 0]);
    body.add(new THREE.ConeGeometry(0.12, 0.25, 12), "#9aabae", [side * 2.05, -0.67, -0.72], [-Math.PI / 2, 0, 0]);
    body.add(new THREE.TorusGeometry(0.39, 0.055, 6, 20), "#a6b9be", [side * 2.05, -0.67, 1.26]);
    glass.add(new THREE.CircleGeometry(0.345, 20), "#182b35", [side * 2.05, -0.67, 1.24]);
    body.add(new THREE.ConeGeometry(0.11, 0.22, 12), "#98aeb4", [side * 2.05, -0.67, 1.28], [Math.PI / 2, 0, 0]);
    for (let blade = 0; blade < 12; blade++) {
      const angle = blade / 12 * Math.PI * 2;
      body.box([0.025, 0.23, 0.018], "#5d737f", [side * 2.05 + Math.sin(angle) * 0.2, -0.67 + Math.cos(angle) * 0.2, 1.25], [0, 0, -angle - 0.28]);
    }
    // Passenger windows are flush against the curved side, in a single batched mesh.
    for (let z = -2.82; z < 3.25; z += 0.32) {
      const x = Math.sqrt(radiusAt(z) ** 2 - 0.22 ** 2);
      glass.add(new THREE.SphereGeometry(1, 8, 6), "#244c64", [side * (x + 0.003), 0.22, z], [0, 0, side * Math.atan2(0.22, x)], [0.013, 0.083, 0.06]);
    }
    body.add(panel(-4.34, 3.78, 0.045, 0.12, 0.006), accentColor, [0, 0, 0]);
    for (const z of [-3.15, 3.48]) {
      body.add(panel(z - 0.182, z + 0.182, -0.015, 1.18, 0.012), "#9badb1", [0, 0, 0]);
      body.add(panel(z - 0.15, z + 0.15, -0.015, 1.09, 0.018), "#f2f1e9", [0, 0, 0]);
      glass.add(panel(z - 0.052, z + 0.052, 0.31, 0.2, 0.022), "#2c5567", [0, 0, 0]);
    }
    // Cockpit wraparound front and side panes.
    glass.add(cockpitGeometry(side, radiusAt), "#24465b", [0, 0, 0]);
    bright.add(new THREE.SphereGeometry(0.065, 8, 6), side < 0 ? "#ff3c38" : "#6fffa5", [side * 5.9, 0.13, -2.08]);
    bright.add(new THREE.SphereGeometry(0.07, 8, 6), "#fff8d2", [side * 1.05, -0.08, 0.62]);
  }
  // Vertical stabiliser: swept leading edge, tapered top, thick enough to shade.
  body.add(verticalTail(), tailColor, [0, 0.24, -3.35]);
  for (const side of [-1, 1]) body.add(new THREE.SphereGeometry(1, 10, 8), accentColor, [side * 0.085, 1.45, -4.3], [0, 0, -0.38], [0.025, 0.5, 0.23]);
  group.add(body.finish({ roughness: 0.38, metalness: 0.17 }), glass.finish({ roughness: 0.2, metalness: 0.4 }), bright.finish({ emissive: "#ffffff", emissiveIntensity: 0.7 }));
  const gear = new THREE.Group();
  gear.name = "landing-gear";
  const gearBatch = new GeometryBatch();
  for (const [x, z] of [[-0.93, -0.6], [0.93, -0.6], [0, 3.35]]) {
    const wheelRadius = x === 0 ? 0.19 : 0.24;
    gearBatch.box([0.09, 0.65, 0.09], "#9caeb1", [x, -0.7, z]);
    for (const side of [-1, 1]) {
      gearBatch.add(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.15, 12), "#252d32", [x + side * 0.12, -0.96, z], [0, 0, Math.PI / 2]);
      gearBatch.add(new THREE.CylinderGeometry(wheelRadius * 0.48, wheelRadius * 0.48, 0.154, 10), "#9ba7a7", [x + side * 0.12, -0.96, z], [0, 0, Math.PI / 2]);
    }
  }
  gear.add(gearBatch.finish());
  group.add(gear);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: "#ff5545" }));
  beacon.name = "beacon";
  beacon.position.set(0, 0.69, -0.1);
  group.add(beacon);
  const strobes = new THREE.Group();
  strobes.name = "strobes";
  const strobeMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  for (const x of [-5.95, 5.95]) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), strobeMaterial);
    light.position.set(x, 0.14, -2.15);
    strobes.add(light);
  }
  group.add(strobes);
  for (const side of [-1, 1]) {
    const name = makeLabel("SOUTHERN SKY", 3.3, 0.23, "#315368");
    name.position.set(side * 0.658, -0.14, 0.65);
    name.rotation.y = side * Math.PI / 2;
    group.add(name);
  }
  return group;
}

function wingGeometry(side: number, tail = false) {
  const points = tail ? [[0, 0.5], [2.35 * side, -0.75], [2.4 * side, -1.15], [0, -0.65]]
    : [[0.45 * side, 1.1], [1.8 * side, 0.7], [5.9 * side, -1.85], [5.9 * side, -2.35], [1.7 * side, -1.35], [0.45 * side, -1.4]];
  return finGeometry(points, tail ? 0.07 : 0.11);
}

function finGeometry(points: number[][], thickness: number) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function verticalTail() {
  const shape = new THREE.Shape([new THREE.Vector2(-0.35, 0), new THREE.Vector2(-1.15, 2.25), new THREE.Vector2(-2.05, 2.35), new THREE.Vector2(-1.65, 0)]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: true, bevelSegments: 1, steps: 1, bevelSize: 0.035, bevelThickness: 0.02 });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(0.065, 0, 0);
  return geometry;
}

function swapLivery(aircraft: THREE.Group, teal: boolean) {
  const red = new THREE.Color("#e84839"), gold = new THREE.Color("#fcbf49");
  const blue = new THREE.Color("#177f99"), mint = new THREE.Color("#69d2b9");
  const replacements = teal ? [[red, blue], [gold, mint]] : [[blue, red], [mint, gold]];
  aircraft.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const color = object.geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
    if (!color) return;
    for (let i = 0; i < color.count; i++) {
      for (const [from, to] of replacements) {
        if (Math.abs(color.getX(i) - from.r) < 0.00001 && Math.abs(color.getY(i) - from.g) < 0.00001 && Math.abs(color.getZ(i) - from.b) < 0.00001) {
          color.setXYZ(i, to.r, to.g, to.b);
          break;
        }
      }
    }
    color.needsUpdate = true;
  });
}

function wingletGeometry(side: number) {
  const shape = new THREE.Shape([new THREE.Vector2(0.25, 0), new THREE.Vector2(-0.05, 0.7), new THREE.Vector2(-0.38, 0.77), new THREE.Vector2(-0.25, 0)]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: false });
  geometry.rotateY(-Math.PI / 2);
  geometry.rotateZ(-side * 0.16);
  return geometry;
}

function cockpitGeometry(side: number, radiusAt: (z: number) => number) {
  const vertices: number[] = [], indices: number[] = [];
  // Sweep the glazing back along the tapered nose, leaving slim white pillars.
  for (const [from, to] of [[0.034, 0.49], [0.525, 0.775], [0.8, 1]]) {
    for (let i = 0; i <= 6; i++) {
      const u = THREE.MathUtils.lerp(from, to, i / 6);
      const n = vertices.length / 3;
      for (const y of [0.37, 0.19]) {
        const tip = THREE.MathUtils.mapLinear(y, 0.4, 0.18, 4.55, 4.95);
        const z = THREE.MathUtils.lerp(tip, 3.84, u * u);
        const x = Math.sqrt(radiusAt(z) ** 2 - y ** 2);
        vertices.push(side * x * 1.024, y * 1.024, z + 0.006);
      }
      if (i > 0) indices.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(side > 0 ? indices : indices.reverse());
  geometry.computeVertexNormals();
  return geometry;
}

function makeLabel(text: string, width: number, height: number, color: string, background?: string) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(1024, Math.ceil(width / height * 96));
  canvas.height = 96;
  const context = canvas.getContext("2d")!;
  if (background) { context.fillStyle = background; context.fillRect(0, 0, canvas.width, 96); }
  context.fillStyle = color;
  context.font = "600 65px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, canvas.width / 2, 52, canvas.width - 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: !background, depthWrite: Boolean(background), polygonOffset: true, polygonOffsetFactor: -1 }));
}

function makeContactShadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(15,28,38,0.7)");
  gradient.addColorStop(0.55, "rgba(15,28,38,0.35)");
  gradient.addColorStop(1, "rgba(15,28,38,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 13), new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
