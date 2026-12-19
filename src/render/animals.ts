import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type AnimalDefinition } from "../assets/manifest";

export interface AnimalPose {
  climbing?: boolean;
  swimming?: boolean;
  crouching?: boolean;
  verticalVelocity?: number;
}

export interface AnimalRig {
  root: THREE.Group;
  head: THREE.Object3D;
  body: THREE.Object3D;
  legs: THREE.Object3D[];
  tail?: THREE.Object3D;
  scarf: THREE.Object3D;
  setGoldenScarf: (enabled: boolean) => void;
  update: (time: number, speed: number, airborne: boolean, pose?: AnimalPose) => void;
}

type Point = [number, number, number];
type Coat = "koala" | "koala-body" | "cream" | "ear" | "jaguar" | "spots" | "limb" | "tail";
interface Limb { hip: THREE.Group; knee: THREE.Bone; paw: THREE.Group; rear: boolean; side: number; upper: number; lower: number; baseZ: number }

/** Original, +Z-facing characters. Animation lives below root so world/jump transforms survive. */
export function createAnimalRig(animal: AnimalDefinition): AnimalRig {
  const koala = animal.id === "koala";
  const root = new THREE.Group();
  root.name = `${animal.id}-rig`;
  const motion = new THREE.Group();
  root.add(motion);
  const coat = furMaterial(koala ? "koala" : "jaguar");
  const faceCoat = koala ? coat : furMaterial("spots");
  const limbCoat = koala ? coat : furMaterial("limb");
  const bodyCoat = koala ? furMaterial("koala-body") : coat;
  const cream = furMaterial("cream");
  cream.color.set(koala ? "#f5f4ec" : "#fff0d8");
  const earInside = koala ? furMaterial("ear") : material("#bd8a68");
  const dark = material(koala ? "#353a39" : "#382319", 0.72);
  const noseMaterial = material(koala ? "#303638" : "#52382e", 0.37);
  const glint = material("#fff8e8", 0.19);
  const irisMaterial = material(koala ? "#74462b" : "#b59d49", 0.38);
  const pupilMaterial = material("#111918", 0.2);
  const mouthMaterial = material(koala ? "#545b52" : "#77553d", 0.95);

  let spine: THREE.Mesh<THREE.SphereGeometry> | undefined;
  let spineRest: Float32Array | undefined;
  const body = new THREE.Group();
  body.name = "breathing-body";
  body.position.y = koala ? 0.75 : 0.9;
  motion.add(body);
  if (koala) {
    const torso = oval(body, bodyCoat, [0, 0, -0.18], [0.6, 0.57, 0.8], 32);
    // Slightly broader hips and narrower shoulders give a continuous pear-shaped silhouette.
    const positions = torso.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      positions.setX(i, positions.getX(i) * (1 - y * 0.07));
      positions.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.86));
    }
    torso.geometry.computeVertexNormals();
    koalaShag(body, bodyCoat);
  } else {
    spine = oval(body, coat, [0, 0, -0.04], [0.46, 0.34, 1.12], 32);
    const positions = spine.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const z = positions.getZ(i);
      const shoulders = Math.exp(-Math.pow((z - 0.48) / 0.36, 2));
      const haunches = Math.exp(-Math.pow((z + 0.58) / 0.3, 2));
      positions.setX(i, positions.getX(i) * (0.9 + shoulders * 0.15 + haunches * 0.15));
      const y = positions.getY(i);
      positions.setY(i, y * (y < 0 ? 0.78 + shoulders * 0.14 + haunches * 0.12 : 0.91 + shoulders * 0.18 + haunches * 0.12));
    }
    spine.geometry.computeVertexNormals();
    spineRest = new Float32Array(positions.array);
    oval(body, cream, [0, -0.22, 0.04], [0.29, 0.12, 0.75]);

  }

  const neck = new THREE.Group();
  neck.position.set(0, koala ? 0.99 : 1.03, koala ? 0.43 : 0.88);
  motion.add(neck);
  if (!koala) neck.rotation.x = -0.28;
  oval(neck, faceCoat, [0, 0, 0], koala ? [0.32, 0.33, 0.28] : [0.34, 0.35, 0.47], 24);
  if (!koala) oval(neck, cream, [0, -0.04, 0.32], [0.22, 0.26, 0.085], 20);
  const head = new THREE.Group();
  head.name = "head-pivot";
  head.position.set(0, koala ? 1.15 : 1.21, koala ? 0.58 : 1.02);
  motion.add(head);
  const skull = oval(head, faceCoat, [0, 0, 0], koala ? [0.52, 0.44, 0.43] : [0.43, 0.33, 0.4], 28);
  if (!koala) {
    const positions = skull.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const jaw = Math.max(0, -positions.getY(i));
      positions.setX(i, positions.getX(i) * (1 + jaw * 0.1));
      const z = positions.getZ(i);
      const bridge = Math.exp(-Math.pow(positions.getX(i) / 0.35, 2) - Math.pow((positions.getY(i) + 0.1) / 0.45, 2)) * Math.max(0, z) * 0.12;
      positions.setZ(i, z * (1 - jaw * 0.06 - Math.max(0, positions.getY(i)) * 0.14) + bridge);
    }
    skull.geometry.computeVertexNormals();
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.21, 0.27);
  head.add(jaw);
  oval(jaw, cream, [0, -0.02, 0.02], koala ? [0.31, 0.16, 0.22] : [0.26, 0.13, 0.2]);
  for (const side of [-1, 1]) {
    if (koala) {
      oval(head, coat, [side * 0.36, -0.14, 0.12], [0.18, 0.2, 0.23]);
      oval(head, cream, [side * 0.28, -0.18, 0.29], [0.14, 0.12, 0.12]);
      for (let i = 0; i < 3; i++) {
        const tuft = oval(head, coat, [side * (0.44 + i * 0.012), -0.08 - i * 0.055, 0.06], [0.07, 0.105, 0.13], 12);
        tuft.rotation.z = side * (0.6 + i * 0.22);
      }
    } else {
      oval(head, cream, [side * 0.13, -0.13, 0.4], [0.17, 0.13, 0.17]);
      // The heavy cheek and short broad muzzle distinguish a jaguar from a slim leopard.
      oval(head, faceCoat, [side * 0.26, -0.1, 0.12], [0.17, 0.18, 0.23]);
      for (let whisker = 0; whisker < 3; whisker++) {
        stroke(head, cream, [[side * 0.2, -0.135 - whisker * 0.027, 0.53], [side * 0.37, -0.11 - whisker * 0.036, 0.55], [side * (0.51 - whisker * 0.025), -0.07 - whisker * 0.052, 0.49]], 0.0026, 4);
      }
    }
  }
  const nose = oval(head, noseMaterial, [0, koala ? -0.025 : -0.065, koala ? 0.436 : 0.55], koala ? [0.155, 0.235, 0.125] : [0.13, 0.062, 0.065]);
  nose.rotation.x = -0.08;
  if (!koala) {
    const positions = nose.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) positions.setX(i, positions.getX(i) * (0.85 + positions.getY(i) * 0.25));
    nose.geometry.computeVertexNormals();
  }
  oval(head, glint, [koala ? -0.043 : -0.035, koala ? 0.09 : -0.04, koala ? 0.545 : 0.603], koala ? [0.021, 0.038, 0.008] : [0.025, 0.01, 0.007]);
  for (const side of [-1, 1]) {
    oval(head, dark, [side * (koala ? 0.078 : 0.06), koala ? -0.145 : -0.09, koala ? 0.525 : 0.59], [0.025, 0.015, 0.014]);
  }
  stroke(head, mouthMaterial, [[-0.125, -0.213, 0.475], [-0.075, -0.25, 0.505], [0, -0.26, 0.51], [0.075, -0.25, 0.505], [0.125, -0.213, 0.475]], koala ? 0.0065 : 0.0055);

  const snack = new THREE.Group();
  snack.position.set(0.055, -0.25, 0.515);
  snack.rotation.set(-0.4, -0.25, 0.18);
  snack.visible = false;
  if (koala) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(-0.055, -0.09, 0.012, -0.21);
    shape.quadraticCurveTo(0.075, -0.08, 0, 0);
    const leafMaterial = material("#6b8f4f");
    leafMaterial.side = THREE.DoubleSide;
    snack.add(new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), leafMaterial));
    stroke(snack, material("#adc27a"), [[0, 0.008, 0.003], [0.012, -0.08, 0.003], [0.012, -0.19, 0.003]], 0.0025, 4);
    head.add(snack);
  }
  const eyes: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * (koala ? 0.25 : 0.225), koala ? 0.075 : 0.075, koala ? 0.345 : 0.31);
    eye.rotation.y = side * 0.22;
    head.add(eye);
    eyes.push(eye);
    eye.scale.setScalar(koala ? 0.9 : 0.82);
    oval(eye, cream, [0, 0.01, -0.014], [0.11, 0.109, 0.035]);
    oval(eye, dark, [0, 0, 0], [0.094, 0.099, 0.043]);
    oval(eye, irisMaterial, [0, -0.002, 0.033], [0.073, 0.079, 0.025]);
    oval(eye, pupilMaterial, [0, 0.002, 0.053], [0.047, 0.062, 0.015]);
    oval(eye, glint, [-0.022, 0.031, 0.066], [0.022, 0.024, 0.009], 12);
    oval(eye, glint, [0.025, -0.027, 0.064], [0.009, 0.01, 0.005], 8);
  }

  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.name = side < 0 ? "left-ear" : "right-ear";
    ear.position.set(side * (koala ? 0.44 : 0.3), koala ? 0.29 : 0.25, koala ? -0.025 : -0.09);
    ear.rotation.z = -side * (koala ? 0.28 : 0.14);
    head.add(ear);
    ears.push(ear);
    const r = koala ? 0.28 : 0.125;
    ear.rotation.y = side * (koala ? 0.035 : 0.12);
    const back = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18, Math.PI, Math.PI), koala ? coat : dark);
    back.position.y = 0.07;
    back.scale.set(1, 1.08, 0.55);
    back.castShadow = true;
    ear.add(back);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.85, r * 0.15, 8, 32), koala ? coat : dark);
    rim.position.y = 0.07;
    rim.scale.y = 1.08;
    rim.castShadow = true;
    ear.add(rim);
    earCup(ear, earInside, r * 0.8);
    if (koala) {
      earFringe(ear, cream, r);
    } else {
      // Ocelli remain on the back; the forward-facing surface is a real recessed ear cup.
      oval(ear, cream, [0, 0.08, -r * 0.55], [0.052, 0.051, 0.014]);
    }
  }

  const limbs: Limb[] = [];
  for (const rear of [true, false]) {
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * (koala ? 0.4 : 0.345), (rear ? (koala ? 0.595 : 0.705) : (koala ? 0.65 : 0.83)), rear ? (koala ? -0.46 : -0.64) : (koala ? 0.45 : 0.64));
      hip.name = `${rear ? "hind" : "front"}-${side < 0 ? "left" : "right"}-leg`;
      motion.add(hip);
      const upperLength = koala ? 0.31 : (rear ? 0.38 : 0.4);
      const lowerLength = koala ? 0.28 : (rear ? 0.34 : 0.36);
      const knee = skinnedLimb(hip, limbCoat, upperLength, lowerLength, rear, koala);
      const paw = new THREE.Group();
      paw.name = "contact-paw";
      paw.position.set(0, -lowerLength, 0);
      knee.add(paw);
      oval(paw, faceCoat, [0, 0, 0.065], [koala ? 0.16 : (rear ? 0.16 : 0.18), 0.105, koala ? 0.21 : 0.23]);
      const toes = koala && rear ? [-1.5, -0.5, 0.5, 1.5] : [-1, 0, 1];
      for (const toe of toes) {
        oval(paw, faceCoat, [toe * 0.06, -0.012, 0.18], koala ? [0.032, 0.045, 0.09] : [0.045, 0.055, 0.065], 12);
        if (koala) stroke(paw, dark, [[toe * 0.06, -0.016, 0.245], [toe * 0.06, -0.025, 0.28], [toe * 0.06, -0.052, 0.286]], 0.007, 4);
      }
      if (koala) {
        oval(paw, dark, [0, -0.077, 0.07], [0.115, 0.025, 0.15], 12);
        for (let thumb = 0; thumb < (rear ? 1 : 2); thumb++) {
          const finger = oval(paw, coat, [side * 0.125, 0.005, 0.075 - thumb * 0.075], [0.055, 0.055, 0.095], 12);
          finger.rotation.y = side * 0.65;
          if (!rear) stroke(paw, dark, [[side * 0.17, 0.002, 0.14 - thumb * 0.075], [side * 0.19, -0.012, 0.155 - thumb * 0.075], [side * 0.19, -0.035, 0.155 - thumb * 0.075]], 0.007, 4);
        }
      }
      if (!koala) {
        oval(paw, dark, [0, -0.084, 0.045], [0.09, 0.024, 0.105], 12);
        for (const toe of [-1, 0, 1]) oval(paw, dark, [toe * 0.062, -0.075, 0.165], [0.025, 0.018, 0.035], 8);
      }
      const limb = { hip, knee, paw, rear, side, upper: upperLength, lower: lowerLength, baseZ: hip.position.z };
      solveLimb(limb, 0.105 - hip.position.y, 0);
      paw.rotation.x = -hip.rotation.x - knee.rotation.x;
      limbs.push(limb);
    }
  }

  let tail: THREE.Group | undefined;
  const tailJoints: THREE.Bone[] = [];
  if (!koala) {
    tail = new THREE.Group();
    tail.position.set(0, 0.8, -0.98);
    motion.add(tail);
    const tailMaterial = furMaterial("tail");
    const profile: THREE.Vector2[] = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      profile.push(new THREE.Vector2((0.035 + t * 0.04) * Math.min(1, Math.sqrt(t / 0.06)), -1.2 + t * 1.2));
    }
    const geometry = new THREE.LatheGeometry(profile, 12).rotateX(Math.PI / 2);
    const positions = geometry.attributes.position;
    const indices: number[] = [], weights: number[] = [];
    for (let i = 0; i < positions.count; i++) {
      const along = THREE.MathUtils.clamp(-positions.getZ(i) / 0.24, 0, 5);
      const bone = Math.min(4, Math.floor(along));
      const blend = along - bone;
      indices.push(bone, bone + 1, 0, 0);
      weights.push(1 - blend, blend, 0, 0);
    }
    geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
    for (let i = 0; i < 6; i++) {
      const joint = new THREE.Bone();
      if (i > 0) {
        joint.position.z = -0.24;
        tailJoints[i - 1].add(joint);
      }
      tailJoints.push(joint);
    }
    const skin = new THREE.SkinnedMesh(geometry, tailMaterial);
    skin.add(tailJoints[0]);
    skin.bind(new THREE.Skeleton(tailJoints));
    skin.castShadow = true;
    skin.receiveShadow = true;
    skin.frustumCulled = false;
    tail.add(skin);
  }

  const scarfMaterial = material(koala ? "#d95d46" : "#268d8b", 0.9);

  const scarf = new THREE.Group();
  scarf.name = "adventure-scarf";
  scarf.position.set(0, koala ? 0.94 : 0.93, koala ? 0.49 : 1.01);
  motion.add(scarf);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(koala ? 0.405 : 0.37, 0.065, 8, 32), scarfMaterial);
  collar.rotation.x = Math.PI / 2 + (koala ? 0.6 : 0.45);
  collar.position.y = koala ? 0.185 : 0.13;
  scarf.add(collar);
  const bibShape = new THREE.Shape();
  bibShape.moveTo(-0.255, 0.015);
  bibShape.quadraticCurveTo(0, -0.045, 0.255, 0.015);
  bibShape.quadraticCurveTo(0.18, -0.18, 0, -0.31);
  bibShape.quadraticCurveTo(-0.18, -0.18, -0.255, 0.015);
  const bib = new THREE.Mesh(new THREE.ExtrudeGeometry(bibShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, steps: 1 }), scarfMaterial);
  bib.position.set(0, -0.015, koala ? 0.355 : 0.325);
  bib.rotation.x = -0.16;
  scarf.add(bib);
  oval(scarf, scarfMaterial, [0.34, -0.02, 0.13], [0.105, 0.09, 0.11]);
  const ribbon = new THREE.Group();
  ribbon.position.set(0.35, -0.04, 0.1);
  ribbon.rotation.x = 0.35;
  scarf.add(ribbon);
  const ribbonShape = new THREE.Shape();
  ribbonShape.moveTo(-0.07, 0);
  ribbonShape.lineTo(0.07, 0);
  ribbonShape.lineTo(0.1, -0.4);
  ribbonShape.lineTo(0.01, -0.35);
  ribbonShape.lineTo(-0.065, -0.42);
  ribbonShape.closePath();
  const cloth = new THREE.Mesh(new THREE.ExtrudeGeometry(ribbonShape, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, steps: 1 }), scarfMaterial);
  ribbon.add(cloth);
  // Two real cloth strips sit over the shoulders, readable from the chase camera.
  const backKnot: Point = [0, koala ? 0.38 : 0.31, koala ? -0.46 : -0.38];
  oval(scarf, scarfMaterial, backKnot, [0.105, 0.045, 0.075]);
  const streamerMaterial = scarfMaterial.clone();
  streamerMaterial.side = THREE.DoubleSide;
  const streamers = scarfStreamers(streamerMaterial, koala);
  streamers.mesh.position.set(...backKnot);
  scarf.add(streamers.mesh);
  const medalMaterial = material("#ffde7a", 0.32, 0.48);
  const medal = oval(scarf, medalMaterial, [0, -0.11, koala ? 0.415 : 0.385], [0.086, 0.095, 0.026]);
  medal.visible = false;

  // Merge only siblings sharing a material: expressive joints remain independently animated.
  // Medal visibility stays separate from the ordinary scarf geometry.
  const separate = new Set<THREE.Object3D>([medal, streamers.mesh]);
  if (spine) separate.add(spine);
  batchStatic(motion, separate);
  let lastTime = -1;
  let stride = 0;
  let running = 0;
  let gaitSpeed = 0;
  let gold = false;
  let wasAirborne = false;
  let landing = 0;
  let climbing = 0;
  let swimming = 0;
  let crouching = 0;
  const inverseMotion = new THREE.Quaternion();
  const footTarget = new THREE.Vector3();
  const modeTarget = new THREE.Vector3();
  const normalScarf = scarfMaterial.color.clone();
  return {
    root, head, body, legs: limbs.map((limb) => limb.hip), tail, scarf,
    setGoldenScarf(enabled) {
      if (enabled === gold) return;
      gold = enabled;
      scarfMaterial.color.copy(enabled ? new THREE.Color("#eebc43") : normalScarf);
      streamerMaterial.color.copy(scarfMaterial.color);
      scarfMaterial.metalness = enabled ? 0.18 : 0;
      streamerMaterial.metalness = scarfMaterial.metalness;
      scarfMaterial.roughness = enabled ? 0.56 : 0.9;
      streamerMaterial.roughness = scarfMaterial.roughness;
      medal.visible = enabled;
    },
    update(time, speed, airborne, pose = {}) {
      const dt = lastTime < 0 ? 1 / 60 : THREE.MathUtils.clamp(time - lastTime, 0, 0.15);
      lastTime = time;
      const pace = Math.abs(speed);
      const target = Math.min(1, pace / (koala ? 8 : 11));
      const ease = 1 - Math.exp(-dt * 10);
      running += (target - running) * ease;
      gaitSpeed += (pace - gaitSpeed) * (1 - Math.exp(-dt * 16));
      climbing += ((pose.climbing ? 1 : 0) - climbing) * ease;
      swimming += ((pose.swimming ? 1 : 0) - swimming) * ease;
      crouching += ((pose.crouching ? 1 : 0) - crouching) * (1 - Math.exp(-dt * 22));
      if (wasAirborne && !airborne && !pose.climbing && !pose.swimming) landing = 1;
      else landing *= Math.exp(-dt * 10);
      wasAirborne = airborne;
      const compressed = Math.max(crouching, landing * 0.8);
      const gallop = THREE.MathUtils.smoothstep(gaitSpeed, koala ? 3.1 : 4.5, koala ? 5.6 : 8.5);
      // Full strides first, then shorter contacts: speed = 2 * reach * cadence / stance.
      // Cadence stays bounded instead of spinning the feet faster at sprint speeds.
      const cadence = Math.min(koala ? 2.15 : 2.3, 1 + gaitSpeed * (koala ? 0.16 : 0.13));
      const reach = Math.min(koala ? 0.46 : 0.55, gaitSpeed * 0.68 / (2 * cadence));
      const stance = gaitSpeed > 0.04 ? Math.min(0.68, 2 * reach * cadence / gaitSpeed) : 0.68;
      if (pace > 0.04) stride += dt * (pose.climbing ? 3 + Math.min(pace, 3) * 3 : pose.swimming ? 3 + Math.min(pace, 4) * 1.1 : Math.PI * 2 * cadence);
      const lope = Math.sin(stride * 2);
      const groundedBlend = (1 - climbing) * (1 - swimming) * (airborne ? 0 : 1);
      const travelLower = Math.min(1, gaitSpeed / 1.6) * (koala ? 0.1 : 0.11) * groundedBlend;
      motion.position.set(0, (1 + lope) * 0.012 * gallop * running - travelLower - compressed * (koala ? 0.11 : 0.16) + climbing * 0.12, climbing * 0.65);
      motion.rotation.x = THREE.MathUtils.lerp(airborne ? -0.08 : lope * running * gallop * 0.035 + compressed * 0.035, -0.95, climbing);
      motion.rotation.x = THREE.MathUtils.lerp(motion.rotation.x, -0.025 + Math.sin(time * 2) * 0.012, swimming);
      motion.rotation.z = Math.sin(stride) * running * 0.012 * (1 - climbing) * (1 - swimming);
      body.scale.y = 1 + Math.sin(time * 2.4) * 0.012 * (1 - running) - compressed * 0.035;
      body.scale.z = 1 + lope * running * gallop * 0.025;
      if (spine && spineRest) {
        const positions = spine.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const z = spineRest[i * 3 + 2];
          positions.setY(i, spineRest[i * 3 + 1] + (1 - z * z) * lope * running * gallop * 0.14 * (1 - swimming));
        }
        positions.needsUpdate = true;
        spine.geometry.computeVertexNormals();
      }
      head.position.y = (koala ? 1.15 : 1.21) + swimming * (koala ? 0.23 : 0.2);
      neck.position.y = (koala ? 0.99 : 1.03) + swimming * 0.1;
      neck.scale.y = 1 + swimming * 0.25;
      scarf.position.y = (koala ? 0.94 : 0.93) + swimming * 0.06;
      head.rotation.x = -motion.rotation.x * 0.55 + Math.sin(time * 1.7) * 0.014 * (1 - running) - swimming * 0.07 + compressed * 0.06;
      head.rotation.y = Math.sin(time * 0.79) * 0.065 * (1 - running) * (1 - climbing);
      head.rotation.z = Math.sin(time * 0.63) * 0.018 * (1 - running);
      const idle = (1 - running) * (1 - swimming);
      const sniffWindow = time % 9;
      if (!koala && sniffWindow > 5.6 && sniffWindow < 7.2) {
        const sniff = Math.sin((sniffWindow - 5.6) / 1.6 * Math.PI);
        head.rotation.y += sniff * Math.sin(time * 1.4) * 0.17 * idle;
        head.rotation.x += sniff * (0.035 + Math.sin(time * 13) * 0.012) * idle;
      }
      const nibbling = koala ? climbing * (1 - Math.min(1, pace * 3)) : 0;
      jaw.rotation.x = nibbling * (0.025 + Math.sin(time * 8.5) * 0.025);
      snack.visible = nibbling > 0.05;
      snack.scale.setScalar(nibbling * (0.94 + Math.sin(time * 8.5) * 0.06));
      head.rotation.z += nibbling * 0.025;
      head.rotation.x += nibbling * Math.sin(time * 8.5) * 0.012;
      inverseMotion.copy(motion.quaternion).invert();
      for (const limb of limbs) {
        const walkOffset = (limb.rear ? 0 : Math.PI * 0.5) + (limb.side < 0 ? 0 : Math.PI);
        const gallopOffset = (limb.rear ? Math.PI : 0) + (limb.side < 0 ? 0 : 0.55);
        const phaseShift = Math.atan2(Math.sin(gallopOffset - walkOffset), Math.cos(gallopOffset - walkOffset));
        const phase = stride + walkOffset + phaseShift * gallop;
        const cycle = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
        let step: number, lift = 0;
        if (cycle < stance) {
          step = reach * (1 - 2 * cycle / stance);
        } else {
          const swing = (cycle - stance) / (1 - stance);
          step = reach * (-1 + 2 * THREE.MathUtils.smoothstep(swing, 0, 1));
          lift = Math.sin(swing * Math.PI) * ((koala ? 0.07 : 0.085) + gallop * 0.1) * Math.min(1, gaitSpeed / 0.6);
        }
        // Scapula/hip travel extends a planted stride without stretching the skin or legs.
        limb.hip.position.z = limb.baseZ + step * (koala ? 0.25 : 0.3) * groundedBlend;
        footTarget.set(limb.hip.position.x, 0.105 + lift, limb.baseZ + step);
        if (airborne && !pose.climbing && !pose.swimming) {
          const descending = THREE.MathUtils.smoothstep(-(pose.verticalVelocity ?? 0), 0.5, 4);
          footTarget.y = limb.hip.position.y - THREE.MathUtils.lerp(limb.rear ? 0.26 : 0.31, limb.rear ? 0.48 : 0.55, descending);
          footTarget.z = limb.baseZ + (limb.rear ? -0.23 : 0.28);
        }
        const gripPhase = stride + (limb.side < 0 ? 0 : Math.PI) + (limb.rear ? Math.PI : 0);
        const gripMove = Math.min(1, pace);
        modeTarget.set(limb.hip.position.x * 0.94, (limb.rear ? 0.23 : 1.12) + Math.sin(gripPhase) * 0.11 * gripMove,
          (limb.rear ? 0.44 : 0.445) - Math.max(0, Math.cos(gripPhase)) * 0.085 * gripMove);
        footTarget.lerp(modeTarget, climbing);
        const paddle = stride + (limb.side < 0 ? 0 : Math.PI) + (limb.rear ? Math.PI * 0.5 : 0);
        modeTarget.set(limb.hip.position.x, limb.hip.position.y - 0.31 - Math.sin(paddle) * 0.095, limb.baseZ + Math.cos(paddle) * 0.24);
        footTarget.lerp(modeTarget, swimming);
        footTarget.sub(motion.position).applyQuaternion(inverseMotion);
        solveLimb(limb, footTarget.y - limb.hip.position.y, footTarget.z - limb.hip.position.z);
        limb.paw.rotation.x = -limb.hip.rotation.x - limb.knee.rotation.x - motion.rotation.x - climbing * Math.PI / 2 + swimming * Math.sin(paddle) * 0.3;
      }
      const blinkPhase = (time + (koala ? 0 : 1.7)) % 5.3;
      const blink = blinkPhase < 0.18 ? Math.sin(blinkPhase / 0.18 * Math.PI) : 0;
      eyes.forEach((eye) => { eye.scale.y = (koala ? 0.9 : 0.82) * (1 - blink * 0.94); });
      ears.forEach((ear, index) => {
        const side = index === 0 ? -1 : 1;
        ear.rotation.z = -side * (koala ? 0.28 : 0.14) + Math.sin(time * 2.3 + index * 1.8) * 0.025;
        const flickTime = (time + index * 2.3) % 7.4;
        const flick = flickTime < 0.28 ? Math.sin(flickTime / 0.28 * Math.PI * 2) * 0.16 : 0;
        ear.rotation.x = (airborne ? -0.14 : 0) + Math.sin(time * 1.1 + index * 2.7) * 0.025 + flick * idle - swimming * 0.12;
      });
      tailJoints.forEach((joint, index) => {
        joint.rotation.y = Math.sin(time * 2.1 - index * 0.55) * (0.065 + running * 0.07 + swimming * 0.035);
        const curve = [-0.22, -0.07, 0.035, 0.095, 0.065, -0.02][index];
        joint.rotation.x = curve * (airborne ? 0.6 : 1 - swimming * 0.3) + (airborne ? 0.015 : 0) + Math.sin(time * 1.7 - index * 0.5) * 0.025;
      });
      ribbon.rotation.x = 0.35 + running * 0.85 + Math.sin(time * 12) * running * 0.09;
      ribbon.rotation.z = Math.sin(time * 7) * (0.025 + running * 0.08);
      streamers.update(time, running, airborne);
    },
  };
}


/** Feet remain on the ground during stance; elbows and knees bend in opposite directions. */
function solveLimb(limb: Limb, y: number, z: number) {
  const reach = limb.upper + limb.lower - 0.002;
  y = THREE.MathUtils.clamp(y, -reach, reach);
  const horizontalReach = Math.sqrt(Math.max(0, reach * reach - y * y));
  z = THREE.MathUtils.clamp(z, -horizontalReach, horizontalReach);
  const distance = Math.max(0.04, Math.hypot(y, z));
  const cosine = THREE.MathUtils.clamp((distance * distance - limb.upper * limb.upper - limb.lower * limb.lower) / (2 * limb.upper * limb.lower), -1, 1);
  const knee = Math.acos(cosine) * (limb.rear ? 1 : -1);
  limb.hip.rotation.x = Math.atan2(-z, -y) - Math.atan2(limb.lower * Math.sin(knee), limb.upper + limb.lower * Math.cos(knee));
  limb.knee.rotation.x = knee;
}

/** A continuous two-bone skin avoids exposed ball joints when a leg bends. */
function skinnedLimb(parent: THREE.Group, coat: THREE.Material, upper: number, lower: number, rear: boolean, koala: boolean) {
  const shoulder = rear ? 0.205 : (koala ? 0.17 : 0.185);
  const wrist = koala ? 0.112 : 0.1;
  const profile = [
    [0, -upper - lower - 0.06], [wrist * 0.72, -upper - lower - 0.02],
    [wrist, -upper - lower * 0.8], [wrist * 1.04, -upper - lower * 0.35],
    [wrist * 1.12, -upper], [shoulder * 0.88, -upper * 0.52],
    [shoulder, -0.04], [shoulder * 0.95, 0.075], [shoulder * 0.7, 0.18], [shoulder * 0.4, rear ? 0.23 : 0.29], [0, rear ? 0.28 : 0.38],
  ];
  const smoothProfile = new THREE.SplineCurve(profile.map(([radius, y]) => new THREE.Vector2(radius, y))).getPoints(32);
  smoothProfile.forEach((point) => { point.x = Math.max(0, point.x); });
  const geometry = new THREE.LatheGeometry(smoothProfile, 18);
  const positions = geometry.attributes.position;
  const indices: number[] = [], weights: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const lowerWeight = 1 - THREE.MathUtils.smoothstep(positions.getY(i), -upper - 0.09, -upper + 0.12);
    indices.push(0, 1, 0, 0);
    weights.push(1 - lowerWeight, lowerWeight, 0, 0);
    // Muscles are a little deeper fore/aft than side-to-side.
    positions.setZ(i, positions.getZ(i) * (rear ? 1.17 : 1.05));
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
  geometry.computeVertexNormals();
  const upperBone = new THREE.Bone();
  const knee = new THREE.Bone();
  knee.position.y = -upper;
  upperBone.add(knee);
  const skin = new THREE.SkinnedMesh(geometry, coat);
  skin.add(upperBone);
  skin.bind(new THREE.Skeleton([upperBone, knee]));
  skin.castShadow = true;
  skin.receiveShadow = true;
  // The small rig stays visible while its skin bends beyond the bind-pose sphere.
  skin.frustumCulled = false;
  parent.add(skin);
  return knee;
}

function scarfStreamers(material: THREE.Material, koala: boolean) {
  const vertices: number[] = [], indices: number[] = [];
  const rows = 12;
  for (const side of [-1, 1]) {
    const first = vertices.length / 3;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      for (let column = 0; column < 3; column++) {
        const width = (side < 0 ? 0.15 : 0.13) * (1 - t * 0.14);
        const z = -t * (side < 0 ? 0.77 : 0.65);
        const along = (z + (koala ? 0.21 : 0.67)) / (koala ? 0.8 : 1.12);
        const x = side * (0.065 + t * 0.13) + (column - 1) * width * 0.5;
        const across = x / (koala ? 0.6 : 0.46);
        const surface = koala ? 0.75 + 0.57 * Math.pow(Math.max(0, 1 - along * along - across * across), 0.43) : 0.9 + 0.34 * Math.sqrt(Math.max(0, 1 - along * along - across * across));
        vertices.push(x,
          surface - (koala ? 1.32 : 1.24) + 0.014 + (column === 1 ? 0.006 : 0),
          z + (row === rows && column === 1 ? 0.07 : 0));
        if (row < rows && column < 2) {
          const a = first + row * 3 + column;
          indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "fluttering-scarf-tails";
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return { mesh, update(time: number, running: number, airborne: boolean) {
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const t = Math.floor(i % ((rows + 1) * 3) / 3) / rows;
      const side = i < (rows + 1) * 3 ? -1 : 1;
      positions.setXYZ(i,
        vertices[i * 3] + Math.sin(time * 5 - t * 4 + side) * t * (0.012 + running * 0.045),
        vertices[i * 3 + 1] + Math.sin(time * 7 - t * 5 + side) * t * (0.006 + running * 0.025) + t * (running * 0.09 + (airborne ? 0.04 : 0)),
        vertices[i * 3 + 2]);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  } };
}

function material(color: string, roughness = 0.92, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function oval(parent: THREE.Object3D, material: THREE.Material, position: Point, scale: Point, segments = 16) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, segments, Math.max(8, Math.round(segments * 0.65))), material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function earCup(parent: THREE.Group, material: THREE.Material, radius: number) {
  const vertices: number[] = [], uvs: number[] = [], indices: number[] = [];
  const rings = 6, sides = 32;
  for (let row = 0; row <= rings; row++) {
    const t = row / rings;
    for (let col = 0; col <= sides; col++) {
      const angle = col / sides * Math.PI * 2;
      vertices.push(Math.cos(angle) * radius * t, 0.07 + Math.sin(angle) * radius * t * 1.08, radius * (t * t * 0.34 - 0.18));
      uvs.push((Math.cos(angle) * t + 1) / 2, (Math.sin(angle) * t + 1) / 2);
      if (row < rings && col < sides) {
        const a = row * (sides + 1) + col, b = a + sides + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  parent.add(mesh);
}

/** Opaque tapered strands add a shaggy silhouette without transparent fur-shell overdraw. */
function earFringe(parent: THREE.Group, material: THREE.Material, radius: number) {
  const vertices: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i < 96; i++) {
    const angle = i / 96 * Math.PI * 2;
    const length = 0.03 + (Math.sin(i * 17.3) + 1) * 0.018;
    const base = vertices.length / 3;
    for (const [offset, distance, z] of [[-0.035, radius * 0.87, 0.025], [0.035, radius * 0.87, 0.025], [0.008 * Math.sin(i), radius + length, Math.sin(i * 4.7) * 0.035]]) {
      vertices.push(Math.cos(angle + offset) * distance, 0.07 + Math.sin(angle + offset) * distance * 1.08, z);
      normals.push(Math.cos(angle) * 0.7, Math.sin(angle) * 0.7, 0.7);
      uvs.push(i / 96, distance / (radius + 0.06));
    }
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  parent.add(new THREE.Mesh(geometry, material));
}

function koalaShag(parent: THREE.Group, material: THREE.Material) {
  const vertices: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  const normal = new THREE.Vector3(), tangent = new THREE.Vector3(), across = new THREE.Vector3();
  for (let i = 0; i < 900; i++) {
    const y = 1 - 2 * (i + 0.5) / 900;
    const angle = i * 2.399963;
    const r = Math.sqrt(1 - y * y);
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    // Keep the chest and pale rump clear; the shoulders and upper back carry longer guard hairs.
    if (y < -0.38 || z > 0.65) continue;
    const centre = new THREE.Vector3(x * 0.6 * (1 - y * 0.07), Math.sign(y) * Math.pow(Math.abs(y), 0.86) * 0.57, z * 0.8 - 0.18);
    normal.set(x / 0.6, y / 0.57, z / 0.8).normalize();
    tangent.set(-z, 0, x).normalize();
    across.crossVectors(normal, tangent).normalize();
    const base = vertices.length / 3;
    const length = 0.009 + (Math.sin(i * 19) + 1) * 0.007;
    for (const [width, outward, down] of [[-0.0045, -0.002, 0], [0.0045, -0.002, 0], [0, length, -0.021]]) {
      const point = centre.clone().addScaledVector(tangent, width).addScaledVector(normal, outward).addScaledVector(across, down);
      vertices.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push((Math.atan2(z, -x) / (2 * Math.PI) + 1) % 1, 1 - Math.acos(y) / Math.PI);
    }
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  parent.add(new THREE.Mesh(geometry, material));
}

function stroke(parent: THREE.Object3D, material: THREE.Material, points: Point[], radius: number, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 4), radius, sides, false), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function batchStatic(group: THREE.Object3D, separate: Set<THREE.Object3D>) {
  for (const child of [...group.children]) {
    if (child instanceof THREE.SkinnedMesh || !(child instanceof THREE.Mesh)) batchStatic(child, separate);
  }
  const batches = new Map<THREE.Material, THREE.Mesh[]>();
  for (const child of group.children) {
    if (child instanceof THREE.Mesh && !(child instanceof THREE.SkinnedMesh) && !Array.isArray(child.material) && !separate.has(child)) {
      const list = batches.get(child.material) ?? [];
      list.push(child);
      batches.set(child.material, list);
    }
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue;
    const nonIndexed = meshes.some((mesh) => mesh.geometry.index === null);
    const geometries = meshes.map((mesh) => {
      mesh.updateMatrix();
      // Extruded cloth is non-indexed; all inputs to a batch must use the same layout.
      const geometry = nonIndexed && mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      return geometry.applyMatrix4(mesh.matrix);
    });
    const combined = mergeGeometries(geometries);
    geometries.forEach((geometry) => geometry.dispose());
    if (!combined) continue;
    const mesh = new THREE.Mesh(combined, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (const original of meshes) {
      group.remove(original);
      original.geometry.dispose();
    }
    group.add(mesh);
  }
}

/** Baked colour + fine hair grain, with no alpha layers or fur-shell overdraw on mobile. */
function furMaterial(kind: Coat) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  let seed = 8219 + kind.length * 103;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const grey = kind.startsWith("koala");
  const pale = kind === "cream" || kind === "ear";
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, pale ? "#d4d1bf" : grey ? "#858f8d" : "#a86c2e");
  gradient.addColorStop(0.28, pale ? "#e4e0cd" : grey ? "#9ba5a1" : "#d69b47");
  gradient.addColorStop(0.6, pale ? "#eeead9" : grey ? "#adb6ad" : "#e7b55f");
  gradient.addColorStop(1, pale ? "#f1eddd" : grey ? "#bbc2b7" : kind === "jaguar" ? "#f3e7cd" : "#f3d595");
  if (kind === "jaguar") gradient.addColorStop(0.8, "#e8cb99");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 512);
  if (kind === "ear") {
    const inner = ctx.createRadialGradient(512, 256, 20, 512, 256, 350);
    inner.addColorStop(0, "#9ca99d");
    inner.addColorStop(0.5, "#c6cdbb");
    inner.addColorStop(1, "#e9e8d8");
    ctx.fillStyle = inner;
    ctx.fillRect(0, 0, 1024, 512);
  }
  if (kind === "koala-body") {
    for (const [x, y, radius] of [[256, 300, 145], [768, 310, 110]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.76);
      const patch = ctx.createRadialGradient(0, 0, radius * 0.32, 0, 0, radius);
      patch.addColorStop(0, "rgba(236,232,212,0.95)");
      patch.addColorStop(0.65, "rgba(226,225,209,0.85)");
      patch.addColorStop(1, "rgba(226,225,209,0)");
      ctx.fillStyle = patch;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }
  }
  if (!grey && !pale) {
    if (kind === "tail") {
      ctx.fillStyle = "#483025";
      for (let y = 45; y < 280; y += 78) {
        for (let x = 45; x < 1024; x += 145) {
          ctx.beginPath();
          ctx.ellipse(x + (y % 3) * 20, y, 25 + random() * 14, 10 + random() * 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (const y of [300, 365, 430]) ctx.fillRect(0, y, 1024, 18);
      ctx.fillRect(0, 482, 1024, 30);
    } else {
      const spotted = kind === "spots" || kind === "limb";
      const marks: Array<{ x: number; y: number; radius: number }> = [];
      for (let attempt = 0; attempt < 1800 && marks.length < (spotted ? 145 : 85); attempt++) {
        const x = random() * 1024, y = 22 + random() * 468;
        const radius = (spotted ? 3 : 10) + random() * (spotted ? 5 : 15);
        if (marks.some((mark) => {
          const dx = Math.min(Math.abs(mark.x - x), 1024 - Math.abs(mark.x - x));
          return Math.hypot(dx, mark.y - y) < (mark.radius + radius) * (spotted ? 1.2 : 1.35);
        })) continue;
        marks.push({ x, y, radius });
      }
      for (const { x, y, radius } of marks) {
        const angle = random() * Math.PI * 2;
        const stretch = 0.7 + random() * 0.55;
        const petals = Array.from({ length: 4 + Math.floor(random() * 4) }, () => ({ gap: random() * 0.2, length: 0.55 + random() * 0.35, width: radius * (0.25 + random() * 0.2) }));
        const centreX = (random() - 0.5) * radius * 0.6;
        const centreY = (random() - 0.5) * radius * 0.6;
        const shade = ["#3d2e23", "#473527", "#53402c"][Math.floor(random() * 3)];
        for (const wrap of [-1024, 0, 1024]) {
          ctx.save();
          ctx.translate(x + wrap, y);
          ctx.rotate(kind === "limb" ? 0 : angle);
          if (spotted) {
            ctx.fillStyle = shade;
            ctx.beginPath();
            ctx.ellipse(0, 0, radius * (kind === "limb" ? 2.8 : 1.15), radius * stretch, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(152,95,36,0.30)";
            ctx.beginPath();
            ctx.ellipse(0, 0, radius, radius * stretch, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = shade;
            ctx.lineCap = "round";
            petals.forEach((petal, i) => {
              const start = (i + petal.gap) / petals.length * Math.PI * 2;
              ctx.lineWidth = petal.width;
              ctx.beginPath();
              ctx.ellipse(centreX * 0.14, centreY * 0.14, radius * (1 + Math.sin(i * 2.3 + angle) * 0.08), radius * stretch * (1 + Math.cos(i * 1.9) * 0.07), 0, start, start + petal.length / petals.length * Math.PI * 2);
              ctx.stroke();
            });
            ctx.fillStyle = shade;
            ctx.beginPath();
            ctx.ellipse(centreX, centreY, radius * 0.21, radius * 0.2, angle, 0, Math.PI * 2);
            ctx.fill();
            if (radius > 18) {
              ctx.beginPath();
              ctx.ellipse(-radius * 0.3, radius * 0.2, radius * 0.13, radius * 0.16, -angle, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }
      if (kind === "spots") {
        // Larger cheek/temple marks, distinct from the small forehead freckles.
        ctx.fillStyle = "#483428";
        for (const x of [36, 500, 1010]) {
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.ellipse(x + Math.sin(i * 1.7) * 26, 230 + i * 32, 12 - i, 7, i * 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }
  // Fine, directional strands soften the spots and catch light as a shallow bump map.
  for (let i = 0; i < 48000; i++) {
    const x = random() * 1024;
    const y = random() * 512;
    ctx.strokeStyle = random() > 0.45 ? `rgba(255,248,222,${grey || pale ? 0.15 : 0.1})` : "rgba(35,27,17,0.09)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (random() - 0.5) * 2, y + 2 + random() * (grey || pale ? 6 : 3));
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, bumpMap: map, bumpScale: grey || pale ? 0.024 : 0.009 });
}
