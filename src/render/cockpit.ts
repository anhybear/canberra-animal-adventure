import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export interface CockpitData {
  route?: string;
  /** World metres per second, shown as km/h. */
  speed: number;
  /** Metres above the ground. */
  altitude: number;
  pitch: number;
  bank: number;
  yaw: number;
  gear: number;
  elapsed: number;
  aspect: number;
  aisle?: number;
}

const clamp = THREE.MathUtils.clamp;
const TAU = Math.PI * 2;
const degrees = THREE.MathUtils.radToDeg;

/** Camera-local cockpit: forward is -Z; attach root to the perspective camera. */
export function createCockpit() {
  const root = new THREE.Group();
  root.name = "airliner-cockpit";
  const panel = new THREE.Group();
  const canopy = new THREE.Group();
  const cabin = createCabin();
  panel.name = "flight-deck-panel";
  canopy.name = "windshield-frame";
  canopy.position.y = 0.09;
  root.add(panel, canopy, cabin);
  const shell = new CockpitBatch();
  const trim = new CockpitBatch();

  // A sloped flight deck and a deep, rounded glare shield make the panel feel built.
  shell.box([2.56, 0.34, 0.16], "#344b54", [0, -0.54, -1.10], [-0.10, 0, 0]);
  shell.box([2.66, 0.04, 0.12], "#172e37", [0, -0.335, -1.045], [-0.06, 0, 0]);
  shell.box([2.5, 0.017, 0.025], "#779392", [0, -0.337, -0.984]);
  shell.box([2.58, 0.13, 0.16], "#21343d", [0, -0.765, -0.99]);
  shell.box([0.49, 0.48, 0.38], "#2a3f48", [0.05, -0.94, -0.9], [-0.15, 0, 0]);
  for (const side of [-1, 1]) {
    shell.box([0.31, 0.25, 0.55], "#293e47", [side * 1.14, -0.61, -0.77], [0, side * 0.1, 0]);
    shell.box([0.3, 0.04, 0.5], "#60757a", [side * 1.14, -0.47, -0.77]);
    trim.box([0.026, 0.017, 0.42], "#c9b37c", [side * 1.01, -0.44, -0.78]);
    // Sill vents, stitching, and the little amber panel-light strips.
    for (let i = 0; i < 7; i++) shell.box([0.028, 0.008, 0.11], "#122b34", [side * (0.95 + i * 0.043), -0.292, -1.06]);
    trim.box([0.54, 0.009, 0.012], "#e0bc78", [side * 0.58, -0.35, -0.994]);
    for (let i = 0; i < 6; i++) shell.box([0.012, 0.006, 0.012], "#809092", [side * (0.15 + i * 0.11), -0.291, -0.983]);
  }
  panel.add(shell.finish(), trim.finish(true));

  const framing = new CockpitBatch();
  const lining = new CockpitBatch();
  for (const side of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 1.11, -0.46, -0.81),
      new THREE.Vector3(side * 1.02, 0.17, -1.02),
      new THREE.Vector3(side * 0.83, 0.78, -1.15),
    );
    framing.add(new THREE.TubeGeometry(curve, 20, 0.041, 6, false), "#354c55");
    const inner = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side * 1.07, -0.46, -0.82),
      new THREE.Vector3(side * 0.982, 0.17, -1.025),
      new THREE.Vector3(side * 0.795, 0.78, -1.155),
    );
    lining.add(new THREE.TubeGeometry(inner, 20, 0.009, 5, false), "#91a4a0");
    for (const y of [-0.31, 0.3, 0.68]) {
      framing.add(new THREE.SphereGeometry(0.012, 6, 4), "#a3b1ae", [side * (1.04 - (y + 0.31) * 0.18), y, -0.94 - (y + 0.31) * 0.18]);
    }
    // Short sun visors stay tucked into the upper corners.
    framing.box([0.39, 0.09, 0.035], "#425960", [side * 0.68, 0.78, -1.09], [0.12, 0, side * 0.06]);
  }
  const arch = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.83, 0.78, -1.15), new THREE.Vector3(0, 0.92, -1.19), new THREE.Vector3(0.83, 0.78, -1.15));
  framing.add(new THREE.TubeGeometry(arch, 28, 0.044, 6, false), "#263e48");
  canopy.add(framing.finish(), lining.finish());

  const primary = instrument("primary-flight-display", 0.53, 0.265, 512, 384);
  const navigation = instrument("navigation-display", 0.46, 0.265, 384, 384);
  const systems = instrument("engine-display", 0.29, 0.265, 256, 384);
  primary.root.position.set(-0.43, -0.49, -0.98);
  navigation.root.position.set(0.14, -0.49, -0.98);
  systems.root.position.set(0.59, -0.49, -0.98);
  panel.add(primary.root, navigation.root, systems.root);

  // A small, tangible mode-control shelf, with recessed knobs and glowing keys.
  const controls = new CockpitBatch();
  for (let i = 0; i < 5; i++) {
    controls.box([0.072, 0.027, 0.02], i === 2 ? "#b2d1a6" : "#677c7e", [-0.34 + i * 0.17, -0.30, -0.95]);
    controls.add(new THREE.CylinderGeometry(0.025, 0.025, 0.035, 10), "#b2bcb4", [-0.4 + i * 0.2, -0.30, -0.947], [Math.PI / 2, 0, 0]);
    controls.box([0.006, 0.014, 0.004], "#e8dfbb", [-0.4 + i * 0.2, -0.294, -0.926]);
  }
  panel.add(controls.finish());
  const placard = textPlate("SOUTHERN SKY  •  FLIGHT DECK", 0.62, 0.032, "#d8dec9", "#253e48");
  placard.position.set(0, -0.35, -0.97);
  panel.add(placard);

  const yoke = createYoke();
  yoke.position.set(-0.04, -0.38, -0.59);
  yoke.scale.setScalar(0.7);
  panel.add(yoke);
  const stem = new CockpitBatch();
  stem.add(new THREE.CylinderGeometry(0.026, 0.038, 0.43, 10), "#546b70", [-0.04, -0.55, -0.72], [0.68, 0, 0]);
  panel.add(stem.finish());

  let previousAspect = 0;
  let previousFrame = -1;
  function update(data: CockpitData) {
    const aspect = Math.max(0.3, data.aspect);
    // Move the entire interior as one piece so the flight deck is visible
    // through the door all the way down the aisle. Hide it once seated.
    const aisle = data.aisle ?? 0;
    cabin.visible = aisle > 0;
    root.position.z = -4.95 * aisle;
    root.position.y = -0.08 * aisle;
    if (aspect !== previousAspect) {
      const portrait = aspect < 0.9;
      panel.scale.x = clamp(aspect / 1.4, 0.25, 1.7);
      panel.scale.y = portrait ? 1.19 : aspect < 1.5 ? 1.055 : 1;
      canopy.scale.x = clamp(aspect / 1.25, 0.3, 1.9);
      cabin.scale.x = clamp(aspect / 1.42, 0.52, 1.28);
      primary.root.position.x = portrait ? 0 : -0.43;
      primary.root.scale.x = portrait ? 2.04 : 1;
      navigation.root.visible = systems.root.visible = !portrait;
      placard.scale.x = portrait ? 1.5 : 1;
      previousAspect = aspect;
      previousFrame = -1;
    }
    yoke.rotation.z = -clamp(data.bank * 1.2, -0.65, 0.65);
    yoke.rotation.x = -clamp(data.pitch * 0.6, -0.18, 0.18);
    yoke.position.z = -0.59 + clamp(data.pitch * 0.12, -0.025, 0.025);
    const frame = Math.floor(data.elapsed * 20);
    if (frame !== previousFrame) {
      drawPrimary(primary.context, data);
      primary.texture.needsUpdate = true;
      if (navigation.root.visible) {
        drawNavigation(navigation.context, data);
        drawSystems(systems.context, data);
        navigation.texture.needsUpdate = systems.texture.needsUpdate = true;
      }
      previousFrame = frame;
    }
  }
  update({ speed: 0, altitude: 0, pitch: 0, bank: 0, yaw: 0, gear: 1, elapsed: 0, aspect: 4 / 3 });
  return { root, update };
}

function createCabin() {
  const cabin = new THREE.Group(), interior = new CockpitBatch(), lamps = new CockpitBatch();
  cabin.name = "passenger-cabin";
  const rows = [1.4, 2.48, 3.56, 4.64];
  interior.box([3.25, 0.08, 6.6], "#334951", [0, -1.22, 2.18]);
  interior.box([0.82, 0.02, 5.8], "#193442", [0, -1.17, 2.49]);
  interior.box([3.28, 0.08, 6.6], "#c2dcdf", [0, 0.97, 2.18]);
  lamps.box([0.81, 0.02, 4.71], "#dbe8e4", [0, 0.91, 3.01]);
  interior.box([3.2, 0.6, 0.13], "#cbd6d6", [0, -1.02, -1.05]);
  interior.box([1.22, 0.43, 0.15], "#ced8d8", [0, 0.76, 0.56]);
  for (const side of [-1, 1]) {
    interior.box([1.12, 2.13, 0.14], "#d9e1e0", [side * 1.08, -0.13, 0.56]);
    interior.box([0.065, 1.82, 0.18], "#73878d", [side * 0.51, -0.3, 0.56]);
    interior.box([0.016, 0.018, 5.8], "#f7bd55", [side * 0.34, -1.155, 2.49]);
    interior.box([0.79, 0.58, 1.67], "#556975", [side * 1.29, -0.92, -0.25]);
    interior.box([0.12, 1.16, 1.76], "#e5e6de", [side * 1.55, -0.05, -0.21]);
    lamps.box([0.082, 0.014, 4.91], "#fff1bd", [side * 0.57, 0.914, 3]);
    const wall = new THREE.Shape();
    wall.moveTo(-0.54, -1.2); wall.lineTo(0.54, -1.2); wall.lineTo(0.54, 0.82); wall.lineTo(-0.54, 0.82);
    wall.closePath();
    const window = new THREE.Path();
    window.absellipse(0, 0.095, 0.2, 0.32, 0, TAU, true, 0);
    wall.holes.push(window);
    for (const z of rows) {
      // Recessed window surrounds frame the real apron beyond the cabin.
      const skin = new THREE.ExtrudeGeometry(wall, { depth: 0.07, bevelEnabled: false });
      interior.add(skin, "#e5e9df", [side * 1.526, 0, z - 0.18], [0, side * Math.PI / 2, 0]);
      const rim = new THREE.TorusGeometry(1, 0.116, 6, 24).scale(0.205, 0.324, 0.25);
      interior.add(rim, "#b6c5cc", [side * 1.519, 0.095, z - 0.18], [0, Math.PI / 2, 0]);
      // Bins follow the crown of the fuselage. Recessed catches face the aisle.
      interior.add(new RoundedBoxGeometry(0.94, 0.43, 1.068, 2, 0.096), "#d0dcda", [side * 1.13, 0.71, z - 0.14], [0, 0, side * 0.19]);
      interior.box([0.024, 0.045, 0.21], "#5a6c70", [side * 0.658, 0.63, z - 0.14]);
      lamps.box([0.08, 0.016, 0.86], "#fff6d0", [side * 0.91, 0.442, z - 0.14], [0, 0, side * 0.19]);
      for (const seat of [0.67, 1.21]) {
        const x = side * seat;
        interior.box([0.3, 0.47, 0.29], "#263d4b", [x, -0.965, z - 0.09]);
        interior.add(new RoundedBoxGeometry(0.49, 0.16, 0.54, 1, 0.055), "#195567", [x, -0.73, z - 0.18]);
        interior.add(new RoundedBoxGeometry(0.5, 1.01, 0.14, 2, 0.069), "#165263", [x, -0.34, z], [0.105, 0, 0]);
        interior.add(new RoundedBoxGeometry(0.43, 0.22, 0.17, 2, 0.055), "#217d85", [x, 0.095, z + 0.038], [0.105, 0, 0]);
        interior.box([0.29, 0.12, 0.014], "#f4ebcb", [x, 0.128, z + 0.124], [0.105, 0, 0]);
        interior.box([0.29, 0.02, 0.016], "#e6ad46", [x, 0.069, z + 0.119]);
        interior.add(new RoundedBoxGeometry(0.394, 0.315, 0.047, 1, 0.022), "#adbdbe", [x, -0.266, z + 0.088], [0.105, 0, 0]);
        interior.box([0.106, 0.04, 0.023], "#536a73", [x, -0.106, z + 0.125]);
        interior.box([0.23, 0.08, 0.009], "#f4c14d", [x - 0.025, -0.487, z + 0.06]);
        interior.box([0.16, 0.06, 0.009], "#dfedeb", [x + 0.067, -0.497, z + 0.067]);
        interior.box([0.36, 0.16, 0.032], "#0b394c", [x, -0.577, z + 0.068], [0.105, 0, 0]);
        interior.add(new RoundedBoxGeometry(0.071, 0.074, 0.48, 1, 0.033), "#344e59", [x - side * 0.253, -0.53, z - 0.135]);
      }
    }
  }
  const sign = textPlate("FLIGHT DECK", 0.88, 0.14, "#fff3b8", "#174655");
  sign.position.set(0, 0.665, 0.65);
  cabin.add(interior.finish(), lamps.finish(true), sign);
  return cabin;
}

function instrument(name: string, width: number, height: number, pixelsWide: number, pixelsHigh: number) {
  const root = new THREE.Group();
  root.name = name;
  const frame = new CockpitBatch();
  frame.box([width + 0.065, height + 0.075, 0.043], "#162c35", [0, 0, 0]);
  frame.box([width + 0.025, height + 0.025, 0.012], "#758584", [0, 0, 0.024]);
  frame.box([width + 0.012, height + 0.012, 0.013], "#081e29", [0, 0, 0.032]);
  for (const x of [-width / 2 - 0.019, width / 2 + 0.019]) {
    for (const y of [-height / 2 - 0.02, height / 2 + 0.02]) {
      frame.add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 6), "#9baba8", [x, y, 0.026], [Math.PI / 2, 0, 0]);
    }
  }
  for (let i = 0; i < 5; i++) frame.box([width * 0.1, 0.013, 0.009], "#4a626a", [(i - 2) * width * 0.17, -height / 2 - 0.026, 0.029]);
  root.add(frame.finish());
  const canvas = document.createElement("canvas");
  canvas.width = pixelsWide;
  canvas.height = pixelsHigh;
  const context = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.name = `${name}-screen`;
  screen.position.z = 0.04;
  root.add(screen);
  return { root, context, texture };
}

function drawPrimary(ctx: CanvasRenderingContext2D, data: CockpitData) {
  const speed = Math.max(0, data.speed * 3.6);
  const altitude = Math.max(0, data.altitude);
  const heading = ((degrees(data.yaw) % 360) + 360) % 360;
  ctx.fillStyle = "#071923"; ctx.fillRect(0, 0, 512, 384);
  ctx.font = "bold 19px monospace"; ctx.fillStyle = "#a6e4cb"; ctx.textAlign = "left";
  ctx.fillText("SOUTHERN SKY", 14, 28);
  ctx.textAlign = "right"; ctx.fillText(data.gear > 0.9 ? "GEAR DOWN" : data.gear < 0.1 ? "GEAR UP" : "GEAR", 498, 28);
  ctx.save();
  ctx.beginPath(); ctx.rect(91, 48, 330, 258); ctx.clip();
  ctx.translate(256, 185);
  ctx.rotate(-data.bank);
  ctx.translate(0, clamp(degrees(data.pitch), -60, 60) * 3.1);
  const sky = ctx.createLinearGradient(0, -260, 0, 0);
  sky.addColorStop(0, "#187ec0"); sky.addColorStop(1, "#70c9e5");
  ctx.fillStyle = sky; ctx.fillRect(-500, -700, 1000, 700);
  ctx.fillStyle = "#8d694c"; ctx.fillRect(-500, 0, 1000, 700);
  ctx.fillStyle = "#e7ead9"; ctx.fillRect(-500, -2, 1000, 4);
  ctx.strokeStyle = "#f3efdd"; ctx.fillStyle = "#f3efdd"; ctx.lineWidth = 2; ctx.font = "16px monospace";
  for (let pitch = -30; pitch <= 30; pitch += 5) {
    if (!pitch) continue;
    const y = -pitch * 3.1;
    const width = pitch % 10 ? 35 : 64;
    ctx.beginPath(); ctx.moveTo(-width, y); ctx.lineTo(width, y); ctx.stroke();
    if (pitch % 10 === 0) { ctx.textAlign = "right"; ctx.fillText(String(Math.abs(pitch)), -width - 8, y + 5); ctx.textAlign = "left"; ctx.fillText(String(Math.abs(pitch)), width + 8, y + 5); }
  }
  ctx.restore();
  // Fixed aircraft symbol and bank marks stay crisp against the moving horizon.
  ctx.strokeStyle = "#ffdc69"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(179, 185); ctx.lineTo(231, 185); ctx.lineTo(231, 197); ctx.moveTo(333, 185); ctx.lineTo(281, 185); ctx.lineTo(281, 197); ctx.stroke();
  ctx.beginPath(); ctx.arc(256, 185, 5, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "#f7f4dc"; ctx.lineWidth = 3;
  for (const angle of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
    const a = THREE.MathUtils.degToRad(angle);
    const radius = 104;
    ctx.beginPath(); ctx.moveTo(256 + Math.sin(a) * radius, 176 - Math.cos(a) * radius); ctx.lineTo(256 + Math.sin(a) * (radius + (angle % 30 === 0 ? 12 : 7)), 176 - Math.cos(a) * (radius + (angle % 30 === 0 ? 12 : 7))); ctx.stroke();
  }
  ctx.fillStyle = "#ffdc69"; ctx.beginPath(); ctx.moveTo(256, 60); ctx.lineTo(248, 48); ctx.lineTo(264, 48); ctx.closePath(); ctx.fill();
  drawTape(ctx, speed, 14, "KM/H", 20);
  drawTape(ctx, altitude, 430, "HEIGHT m", 20);
  ctx.fillStyle = "#102b35"; ctx.fillRect(91, 318, 330, 54);
  ctx.save(); ctx.beginPath(); ctx.rect(91, 318, 330, 54); ctx.clip();
  ctx.strokeStyle = "#b0c9cc"; ctx.fillStyle = "#d6e3d9"; ctx.font = "17px monospace"; ctx.textAlign = "center";
  for (let offset = -60; offset <= 60; offset += 10) {
    const value = Math.round(heading / 10) * 10 + offset;
    const x = 256 + (value - heading) * 3.1;
    ctx.beginPath(); ctx.moveTo(x, 321); ctx.lineTo(x, 329); ctx.stroke();
    const bearing = (value + 360) % 360;
    ctx.fillText(bearing === 0 ? "N" : bearing === 90 ? "E" : bearing === 180 ? "S" : bearing === 270 ? "W" : String(bearing).padStart(3, "0"), x, 352);
  }
  ctx.restore();
  ctx.fillStyle = "#ffdc69"; ctx.beginPath(); ctx.moveTo(256, 325); ctx.lineTo(249, 316); ctx.lineTo(263, 316); ctx.closePath(); ctx.fill();
}

function drawTape(ctx: CanvasRenderingContext2D, value: number, x: number, label: string, step: number) {
  ctx.fillStyle = "#203740"; ctx.fillRect(x, 49, 68, 257);
  ctx.save(); ctx.beginPath(); ctx.rect(x, 49, 68, 257); ctx.clip();
  ctx.font = "20px monospace"; ctx.textAlign = "right"; ctx.fillStyle = "#e2e8df"; ctx.strokeStyle = "#9fb8ba"; ctx.lineWidth = 2;
  for (let offset = -5; offset <= 5; offset++) {
    const tick = Math.floor(value / step) * step + offset * step;
    if (tick < 0) continue;
    const y = 180 - (tick - value) * 2;
    ctx.beginPath(); ctx.moveTo(x + 56, y); ctx.lineTo(x + 68, y); ctx.stroke();
    ctx.fillText(String(tick), x + 51, y + 7);
  }
  ctx.restore();
  ctx.fillStyle = "#071923"; ctx.fillRect(x - 3, 158, 74, 44);
  ctx.strokeStyle = "#d8e7de"; ctx.strokeRect(x - 3, 158, 74, 44);
  ctx.fillStyle = "#ffffff"; ctx.font = "bold 30px monospace"; ctx.textAlign = "center"; ctx.fillText(String(Math.round(value)), x + 34, 190);
  ctx.fillStyle = "#9ed6c9"; ctx.font = "bold 13px monospace"; ctx.fillText(label, x + 34, 292);
}

function drawNavigation(ctx: CanvasRenderingContext2D, data: CockpitData) {
  const heading = ((degrees(data.yaw) % 360) + 360) % 360;
  ctx.fillStyle = "#081b25"; ctx.fillRect(0, 0, 384, 384);
  ctx.font = "bold 19px monospace"; ctx.fillStyle = "#b1dfcd"; ctx.textAlign = "left"; ctx.fillText(data.route ?? "CANBERRA", 15, 28);
  ctx.textAlign = "right"; ctx.fillText("HDG " + String(Math.round(heading) % 360).padStart(3, "0"), 369, 28);
  const cx = 192, cy = 209;
  ctx.strokeStyle = "#244c58"; ctx.lineWidth = 2;
  for (const radius of [45, 90, 139]) { ctx.beginPath(); ctx.arc(cx, cy, radius, 0, TAU); ctx.stroke(); }
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-data.yaw);
  for (let bearing = 0; bearing < 360; bearing += 10) {
    const a = THREE.MathUtils.degToRad(bearing);
    const large = bearing % 30 === 0;
    ctx.strokeStyle = large ? "#c0d7d5" : "#597a83"; ctx.lineWidth = large ? 3 : 1;
    ctx.beginPath(); ctx.moveTo(Math.sin(a) * 139, -Math.cos(a) * 139); ctx.lineTo(Math.sin(a) * (large ? 126 : 132), -Math.cos(a) * (large ? 126 : 132)); ctx.stroke();
    if (large) {
      ctx.save(); ctx.translate(Math.sin(a) * 113, -Math.cos(a) * 113); ctx.rotate(data.yaw);
      ctx.fillStyle = "#d4e5df"; ctx.font = bearing % 90 ? "17px monospace" : "bold 23px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(bearing === 0 ? "N" : bearing === 90 ? "E" : bearing === 180 ? "S" : bearing === 270 ? "W" : String(bearing / 10), 0, 0); ctx.restore();
    }
  }
  ctx.restore();
  ctx.strokeStyle = "#64d1d6"; ctx.lineWidth = 2; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.moveTo(cx, cy - 100); ctx.lineTo(cx, cy - 23); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = "#ffdd72"; ctx.beginPath(); ctx.moveTo(cx, cy - 19); ctx.lineTo(cx + 7, cy + 1); ctx.lineTo(cx + 21, cy + 10); ctx.lineTo(cx + 21, cy + 15); ctx.lineTo(cx + 5, cy + 10); ctx.lineTo(cx + 4, cy + 23); ctx.lineTo(cx - 4, cy + 23); ctx.lineTo(cx - 5, cy + 10); ctx.lineTo(cx - 21, cy + 15); ctx.lineTo(cx - 21, cy + 10); ctx.lineTo(cx - 7, cy + 1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8fc6c2"; ctx.font = "16px monospace"; ctx.textAlign = "center"; ctx.fillText("SOUTHERN SKY", 192, 370);
}

function drawSystems(ctx: CanvasRenderingContext2D, data: CockpitData) {
  ctx.fillStyle = "#091c25"; ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = "#b8dfc8"; ctx.font = "bold 21px monospace"; ctx.textAlign = "center"; ctx.fillText("ENGINES", 128, 29);
  const power = clamp(data.speed / 28, 0, 1);
  for (let i = 0; i < 2; i++) {
    const x = 65 + i * 126, y = 115;
    ctx.lineWidth = 8; ctx.strokeStyle = "#29424a"; ctx.beginPath(); ctx.arc(x, y, 43, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    ctx.strokeStyle = "#8bd2b0"; ctx.beginPath(); ctx.arc(x, y, 43, Math.PI * 0.75, Math.PI * (0.75 + (0.27 + power * 0.73) * 1.5)); ctx.stroke();
    const a = Math.PI * (0.75 + (0.27 + power * 0.73) * 1.5);
    ctx.strokeStyle = "#f7dc84"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); ctx.stroke();
    ctx.fillStyle = "#edf2dd"; ctx.font = "bold 24px monospace"; ctx.fillText(String(Math.round(27 + power * 73)), x, 181);
    ctx.fillStyle = "#86afaf"; ctx.font = "14px monospace"; ctx.fillText(i ? "RIGHT" : "LEFT", x, 205);
  }
  ctx.fillStyle = "#203c43"; ctx.fillRect(20, 229, 216, 2);
  const down = data.gear > 0.9;
  ctx.fillStyle = down ? "#9bdcad" : "#e4c77c"; ctx.font = "bold 20px monospace"; ctx.fillText(down ? "GEAR DOWN" : data.gear < 0.1 ? "GEAR UP" : "GEAR MOVING", 128, 267);
  for (let i = 0; i < 3; i++) { ctx.fillStyle = down ? "#9cdfae" : "#40535b"; ctx.beginPath(); ctx.arc(77 + i * 51, 294, 10, 0, TAU); ctx.fill(); }
  ctx.fillStyle = "#90b8b4"; ctx.font = "16px monospace"; ctx.fillText("READY TO EXPLORE", 128, 357);
}

function createYoke() {
  const root = new THREE.Group();
  root.name = "pilot-yoke";
  const batch = new CockpitBatch();
  batch.box([0.19, 0.094, 0.065], "#253e49", [0, 0, 0]);
  batch.box([0.13, 0.055, 0.008], "#93a5a1", [0, 0, 0.038]);
  batch.box([0.3, 0.045, 0.055], "#2c414a", [0, -0.006, 0]);
  for (const side of [-1, 1]) {
    const grip = new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.12, -0.01, 0), new THREE.Vector3(side * 0.23, -0.06, 0.015), new THREE.Vector3(side * 0.215, 0.105, 0.015));
    batch.add(new THREE.TubeGeometry(grip, 10, 0.031, 8, false), "#1c303b");
    batch.add(new THREE.SphereGeometry(0.032, 8, 6), "#314b57", [side * 0.215, 0.105, 0.015]);
    batch.add(new THREE.SphereGeometry(0.012, 8, 6), side < 0 ? "#d87861" : "#a5cdb6", [side * 0.207, 0.119, 0.036]);
    for (let i = 0; i < 3; i++) batch.box([0.038, 0.006, 0.003], "#53676a", [side * 0.213, 0.012 + i * 0.021, 0.046]);
  }
  root.add(batch.finish());
  return root;
}

function textPlate(text: string, width: number, height: number, color: string, background: string) {
  const canvas = document.createElement("canvas"); canvas.width = Math.round(64 * width / height); canvas.height = 64;
  const ctx = canvas.getContext("2d")!; ctx.fillStyle = background; ctx.fillRect(0, 0, 1024, 64); ctx.fillStyle = color;
  ctx.font = "600 38px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, canvas.width / 2, 34);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
}

class CockpitBatch {
  private geometries: THREE.BufferGeometry[] = [];
  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, position: [number, number, number] = [0, 0, 0], rotation: [number, number, number] = [0, 0, 0]) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    part.deleteAttribute("uv");
    const c = new THREE.Color(color), count = part.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
    part.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    part.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...position), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)), new THREE.Vector3(1, 1, 1)));
    this.geometries.push(part);
  }
  box(size: [number, number, number], color: THREE.ColorRepresentation, position: [number, number, number], rotation: [number, number, number] = [0, 0, 0]) {
    this.add(new THREE.BoxGeometry(...size), color, position, rotation);
  }
  finish(glow = false) {
    const geometry = mergeGeometries(this.geometries, false)!;
    this.geometries.forEach(part => part.dispose());
    const material = glow ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.63, metalness: 0.17 });
    const mesh = new THREE.Mesh(geometry, material);
    // Instruments remain camera-local and never cast giant shadows into the town.
    mesh.castShadow = mesh.receiveShadow = false;
    return mesh;
  }
}
