import * as THREE from 'three';
import { Scenery, material, random, surfaceTexture, type Collider, type TreeObstacle } from './world';
import type { TownPlan, TownScenery } from './regions';

const TAU = Math.PI * 2;
export const outback: TownPlan = {
  id: 'outback', name: 'Outback', code: 'ASP', raceName: 'Red Dirt Dash',
  landmarks: [
    { id: 'outback-roadhouse', name: 'Red Earth Roadhouse', shortName: 'Roadhouse', position: [19, 6, 3], radius: 8, color: '#e9ba70' },
    { id: 'outback-gorge', name: 'Sandstone Gorge Lookout', shortName: 'Gorge', position: [-30, 8, -23], radius: 8, color: '#e88f5b' },
    { id: 'outback-creek', name: 'Ghost Gum Creek', shortName: 'Ghost Gums', position: [-8, 7, -39], radius: 8, color: '#b4c5a0' },
    { id: 'outback-bore', name: 'Spinifex Windmill Bore', shortName: 'Windmill', position: [-29, 9, 19], radius: 8, color: '#e5d5aa' },
    { id: 'outback-opal', name: 'Opal Ridge Truck Works', shortName: 'Opal Works', position: [8, 7, 33], radius: 9, color: '#e2b552' },
  ],
  raceRoute: [[6, -10], [11, -24], [7, -31], [-12, -39], [-32, -24], [-35, -1], [-30, 21], [0, 29], [0, 8]],
  leaves: [[-5, 1], [9, -7], [25, -10], [19, -21], [3, -31], [-9, -43], [-20, -32], [-34, -20], [-38, -5], [-30, 14], [-23, 22], [-9, 27], [7, 28], [20, 32]],
  build: createOutback,
};

function createOutback(): TownScenery {
  const root = new THREE.Group(); root.name = 'Outback — red earth country';
  const scenery = new Scenery(28), rand = random(3407);
  const colliders: Collider[] = [], treeObstacles: TreeObstacle[] = [];
  const groundHeight = (x: number, z: number) => {
    const airportFade = 1 - THREE.MathUtils.smoothstep(x, 32, 43);
    return airportFade * (0.18 + 0.17 * Math.sin(x * 0.13) * Math.cos(z * 0.11) + 0.09 * Math.sin(x * 0.32 + z * 0.19));
  };
  const dirtMap = desertTexture(); dirtMap.repeat.set(105, 105);
  const rockMap = desertTexture(true); rockMap.repeat.set(2, 2);
  const trackMap = desertTexture(); trackMap.repeat.set(2, 2);
  const p = {
    sand: new THREE.MeshStandardMaterial({ map: dirtMap, color: '#f4e0c9', roughness: 1, vertexColors: true }),
    rock: new THREE.MeshStandardMaterial({ map: rockMap, vertexColors: true, roughness: 1, bumpMap: rockMap, bumpScale: 0.14 }),
    track: new THREE.MeshStandardMaterial({ map: trackMap, color: '#c49a79', roughness: 1 }),
    gravel: material('#a96b4f'), pale: material('#dbb38a'), rust: material('#96563b'), dark: material('#343b3c'),
    iron: material('#a6aaa0', 0.64), white: material('#e8dfc6'), cream: new THREE.MeshStandardMaterial({ color: '#d4c5a2', map: weatheredMetalTexture(), roughness: 0.96 }), ochre: material('#c6753f'),
    tyre: material('#2c2e2b'), glass: material('#46666b', 0.24), red: material('#9e4635'), yellow: material('#d3a33d'),
    bark: new THREE.MeshStandardMaterial({ map: surfaceTexture('bark'), color: '#f2ead6', roughness: 1 }),
    foliage: new THREE.MeshStandardMaterial({ color: '#7f8b60', roughness: 1, side: THREE.DoubleSide }),
    spinifex: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
    road: new THREE.MeshStandardMaterial({ map: surfaceTexture('asphalt'), color: '#686963', roughness: 1 }),
  };
  p.road.userData.roadSurface = true;
  const groundGeometry = new THREE.PlaneGeometry(740, 740, 240, 240); groundGeometry.rotateX(-Math.PI / 2);
  const vertices = groundGeometry.getAttribute('position'), colors: number[] = [];
  const earth = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i);
    vertices.setY(i, groundHeight(x, z) - 0.06);
    const wash = (Math.sin(x * 0.065 + Math.sin(z * 0.085) * 2) * Math.cos(z * 0.072) + Math.sin(x * 0.18 + z * 0.13) * 0.22) * 0.4 + 0.5;
    earth.set('#a15e3c').lerp(new THREE.Color('#dec09a'), wash * 0.86); earth.toArray(colors, i * 3);
  }
  groundGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); groundGeometry.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeometry, p.sand); ground.receiveShadow = true; root.add(ground);
  const horizonGround = new THREE.Mesh(new THREE.CircleGeometry(1800, 96), new THREE.MeshStandardMaterial({ color: '#ac7655', roughness: 1 }));
  horizonGround.rotation.x = -Math.PI / 2; horizonGround.position.y = -0.4; root.add(horizonGround);

  // A broad loop lets every articulated trailer follow the same travelled road.
  const highway = new THREE.CatmullRomCurve3([
    [-8, -12], [11, -23], [32, -13], [33, 13], [18, 41], [-10, 48], [-43, 32], [-48, 3], [-33, -10],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.3);
  const highwayBranches = [
    [[-48, 3], [-67, -4], [-85, 5], [-105, 16], [-155, 16], [-215, 44], [-290, 60], [-410, 84]],
    [[18, 41], [30, 58], [45, 83], [58, 125], [75, 175], [98, 260], [140, 340], [180, 460]],
  ].map(points => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z))));
  const roadPoints = [highway, ...highwayBranches].flatMap(road => road.getSpacedPoints(Math.ceil(road.getLength() / 0.65))).filter((_, i) => i % 3 === 0);
  const nearRoad = (x: number, z: number, width: number) =>
    roadPoints.some(v => (v.x - x) ** 2 + (v.z - z) ** 2 < width ** 2);
  ribbon(root, highway, 7.5, p.gravel, groundHeight, 0.05);
  ribbon(root, highway, 5.4, p.road, groundHeight, 0.075);
  const stripe = (x: number, z: number, yaw: number, width: number, length: number) => {
    const positions: number[] = [];
    for (const [dx, dz] of [[-width / 2, -length / 2], [width / 2, -length / 2], [-width / 2, length / 2], [width / 2, length / 2]]) {
      const px = x + dx * Math.cos(yaw) + dz * Math.sin(yaw), pz = z - dx * Math.sin(yaw) + dz * Math.cos(yaw);
      positions.push(px - x, groundHeight(px, pz) + 0.105, pz - z);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setIndex([0, 2, 1, 1, 2, 3]); geo.computeVertexNormals();
    scenery.add(geo, p.cream, [x, 0, z]); geo.dispose();
  };
  for (let i = 0; i < 170; i++) {
    const t = i / 170, a = highway.getPointAt(t), direction = highway.getTangentAt(t), yaw = Math.atan2(direction.x, direction.z);
    stripe(a.x, a.z, yaw, 0.085, 0.78);
    for (const side of [-1, 1]) {
      const x = a.x + direction.z * 2.42 * side, z = a.z - direction.x * 2.42 * side;
      stripe(x, z, yaw, 0.075, 1.47);
      if (i % 5 === 0) {
        const bx = a.x + direction.z * 3.65 * side, bz = a.z - direction.x * 3.65 * side;
        scenery.box(p.white, [bx, groundHeight(bx, bz) + 0.42, bz], [0.10, 0.84, 0.10]);
        scenery.box(side > 0 ? p.red : p.white, [bx, groundHeight(bx, bz) + 0.7, bz], [0.13, 0.12, 0.13]);
      }
    }
  }
  // Through-highways continue beyond the settlement instead of ending at the play area.
  for (const road of highwayBranches) {
    ribbon(root, road, 7.5, p.gravel, groundHeight, 0.05);
    ribbon(root, road, 5.4, p.road, groundHeight, 0.075);
    const marks = Math.ceil(road.getLength() / 2.1);
    for (let i = 0; i < marks; i++) {
      const t = i / marks, point = road.getPointAt(t), tangent = road.getTangentAt(t);
      stripe(point.x, point.z, Math.atan2(tangent.x, tangent.z), 0.08, 0.8);
    }
  }
  // Pale, worn tracks connect the highway and the walkable landmark approaches.
  const tracks: Array<Array<[number, number]>> = [
    [[41, -12], [29, -7], [15, -2], [0, 8]],
    [[0, 8], [-10, -7], [-24, -18], [-30, -24], [-20, -36], [-8, -40], [5, -32], [18, -22]],
    [[-35, 13], [-29, 19], [-17, 27], [7, 33], [24, 31]],
  ];
  for (const points of tracks) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    ribbon(root, curve, 2.5, p.track, groundHeight, 0.055);
  }
  const clearPaths: Array<Array<[number, number]>> = [...tracks, [[0, 8], ...outback.raceRoute]];
  const trailDistance = (x: number, z: number) => Math.min(...clearPaths.flatMap(points => points.slice(1).map(([bx, bz], i) => {
    const [ax, az] = points[i], dx = bx - ax, dz = bz - az, t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  })));

  const formations: Array<[number, number, number, number, number, number]> = [
    [-21, -20, 7, 5.4, 10.8, 1], [-43, -30, 8.4, 6.7, 12.5, 2], [-24, -45, 9, 5, 9.8, 3],
    [-45, -45, 12, 6, 11.2, 4], [11, -47, 9, 5, 8.3, 5], [-59, 15, 7, 8, 9, 6],
    [-65, -59, 19, 11, 13.2, 7], [-10, -79, 20, 10, 12.5, 8],
    [-102, -95, 48, 21, 24, 9], [-48, -118, 42, 17, 19, 10], [-3, -145, 36, 19, 22, 11],
    [-133, -30, 38, 23, 28, 12], [-117, 66, 48, 24, 23, 13], [-30, 119, 54, 21, 20, 14],
    [124, 52, 17, 12, 5.6, 15], [153, -28, 24, 14, 8.2, 16], [119, -102, 16, 9, 5.2, 17],
    [162, 121, 28, 15, 7.7, 18], [205, -126, 34, 19, 8.4, 19],
  ];
  for (const [x, z, rx, rz, height, seed] of formations) {
    const geo = sandstone(rx, rz, height, seed), mesh = new THREE.Mesh(geo, p.rock);
    mesh.position.set(x, groundHeight(x, z) - 0.2, z); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    if (Math.hypot(x, z) < 70) colliders.push({ kind: 'box', id: `outback-rock-${seed}`, center: [x, z], halfSize: [rx * 0.95, rz * 0.95] });
    for (let i = 0; i < 16; i++) {
      const angle = rand() * TAU, bx = x + Math.cos(angle) * rx * (0.8 + rand() * 0.4), bz = z + Math.sin(angle) * rz * (0.85 + rand() * 0.4);
      const size = 0.35 + rand() * 1.1;
      scenery.sphere(p.ochre, [bx, groundHeight(bx, bz) + size * 0.22, bz], [size, size * 0.55, size * 0.8]);
    }
  }
  // Long, overlapping ranges dissolve into the atmosphere beyond the local mesas.
  for (let layer = 0; layer < 3; layer++) {
    const range = new THREE.BufferGeometry(), points: number[] = [], shades: number[] = [], indices: number[] = [];
    const rangeColor = new THREE.Color(['#a36b56', '#a58373', '#ac9a87'][layer]);
    const radius = 175 + layer * 62;
    for (let i = 0; i <= 120; i++) {
      const angle = -Math.PI * 0.55 + i / 120 * Math.PI * 1.1;
      const r = radius + 11 * Math.sin(i * 0.21 + layer) + 6 * Math.sin(i * 0.61);
      const x = -45 - Math.cos(angle) * r, z = -12 + Math.sin(angle) * r;
      const height = (22 + layer * 9 + 8 * Math.sin(i * 0.19 + layer * 2) + 4 * Math.sin(i * 0.53) + 2 * Math.sin(i * 1.4)) * THREE.MathUtils.smoothstep(Math.min(i, 120 - i), 0, 12);
      for (let row = 0; row < 4; row++) {
        const t = row / 3;
        points.push(x * (1 + t * 0.045), row === 0 ? -0.3 : height * [0, 0.37, 0.83, 1][row], z * (1 + t * 0.045));
        rangeColor.clone().multiplyScalar(0.8 + row * 0.09).toArray(shades, shades.length);
      }
      if (i < 120) for (let row = 0; row < 3; row++) {
        const a = i * 4 + row; indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
      }
    }
    range.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); range.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3)); range.setIndex(indices); range.computeVertexNormals();
    root.add(new THREE.Mesh(range, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })));
  }
  // Low eastern ranges frame the airfield without entering its approach corridor.
  // Their nearest edge stays east of x=106, well beyond the runway and flight lane.
  for (let layer = 0; layer < 3; layer++) {
    const positions: number[] = [], colors: number[] = [], indices: number[] = [];
    const shade = new THREE.Color(['#b78e70', '#ae9983', '#a99b8b'][layer]);
    for (let i = 0; i <= 90; i++) {
      const a = -Math.PI * 0.45 + i / 90 * Math.PI * 0.9;
      const x = 90 + Math.cos(a) * (120 + layer * 70), z = Math.sin(a) * (185 + layer * 85);
      const ridge = ([7, 11, 42][layer] + Math.sin(i * 0.26) * (layer === 2 ? 8 : 2.5) + Math.sin(i * 0.73) * (layer === 2 ? 3.5 : 1.1)) * THREE.MathUtils.smoothstep(Math.min(i, 90 - i), 0, 9);
      for (let row = 0; row < 4; row++) {
        positions.push(x + [0, 13, 26, 75][row], ridge * [0, 0.65, 1, 0][row] - 0.2, z);
        shade.clone().multiplyScalar(0.88 + row * 0.07).toArray(colors, colors.length);
      }
      if (i < 90) for (let row = 0; row < 3; row++) { const j = i * 4 + row; indices.push(j, j + 4, j + 1, j + 1, j + 4, j + 5); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.setIndex(indices); geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })));
  }
  const easternCreek = new THREE.CatmullRomCurve3([[126, -185], [110, -130], [119, -75], [106, -9], [119, 62], [139, 124], [167, 194]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  ribbon(root, easternCreek, 5.2, p.gravel, groundHeight, 0.01);
  ribbon(root, easternCreek, 2.8, p.track, groundHeight, 0.023);
  const stationTrack = new THREE.CatmullRomCurve3([[42, 77], [72, 87], [94, 73], [125, 85], [153, 107], [179, 102]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  ribbon(root, stationTrack, 2.2, p.track, groundHeight, 0.03);
  // Soft, irregular gravel fans and runoff washes interrupt the red soil.
  const washMaterial = new THREE.MeshStandardMaterial({ color: '#d5bd99', map: washTexture(), transparent: true, depthWrite: false, roughness: 1 });
  for (const [x, z, sx, sz] of [[-14, 14, 9, 4], [-38, 6, 6, 11], [17, 22, 7, 3], [-15, -52, 14, 3], [-55, -19, 9, 4], [10, 52, 18, 6]]) {
    const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
    for (let ring = 0; ring <= 10; ring++) for (let j = 0; j <= 48; j++) {
      const angle = j / 48 * TAU, r = ring / 10, nx = Math.cos(angle) * r, nz = Math.sin(angle) * r;
      const px = x + nx * sx * (1 + 0.13 * Math.sin(angle * 7)), pz = z + nz * sz * (1 + 0.17 * Math.sin(angle * 9));
      positions.push(px, groundHeight(px, pz) + 0.02, pz); uvs.push(nx * 0.5 + 0.5, nz * 0.5 + 0.5);
      if (ring < 10 && j < 48) { const a = ring * 49 + j; indices.push(a, a + 1, a + 49, a + 1, a + 50, a + 49); }
    }
    const patch = new THREE.BufferGeometry(); patch.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); patch.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); patch.setIndex(indices); patch.computeVertexNormals();
    const mesh = new THREE.Mesh(patch, washMaterial); mesh.receiveShadow = true; root.add(mesh);
  }
  // A dry, gravel-bottomed creek winds around the ghost gum grove.
  const creek = new THREE.CatmullRomCurve3([[-47, -57], [-30, -55], [-13, -44], [-5, -35], [-11, -26], [-7, -18]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  ribbon(root, creek, 3.8, p.gravel, groundHeight, 0.05);
  ribbon(root, creek, 2.3, p.track, groundHeight, 0.07);
  const leaf = new THREE.CircleGeometry(1, 6); leaf.rotateX(-Math.PI / 2);
  const grass = spinifexGeometry();
  const keepClear = (x: number, z: number) => Math.hypot(x - 19, z - 3) < 5 || outback.leaves.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 1.8) || x > 35 || nearRoad(x, z, 4.3) || trailDistance(x, z) < 1.9 ||
    (Math.abs(x - 19) < 10 && Math.abs(z + 8) < 8) || (Math.abs(x - 8) < 13 && Math.abs(z - 33) < 8) ||
    Math.hypot(x + 29, z - 19) < 5;
  for (let i = 0; i < 3500; i++) {
    const x = rand() * 175 - 105, z = rand() * 160 - 83;
    if (keepClear(x, z) || Math.sin(x * 0.21 + Math.sin(z * 0.1) * 2) * Math.cos(z * 0.18) < -0.1) continue;
    const scale = 0.42 + rand() * 0.8;
    scenery.add(grass, p.spinifex, [x, groundHeight(x, z), z], [scale, scale, scale], [0, rand() * TAU, 0]);
    if (i % 4 === 0) scenery.sphere(p.gravel, [x + 0.8, groundHeight(x, z) + 0.06, z], [0.13 + rand() * 0.17, 0.12, 0.2]);
  }
  // Distant scrub comes in loose islands, leaving all airport ground unobstructed.
  const farRandom = random(816), distantScenery = new Scenery(85);
  for (let i = 0; i < 620; i++) {
    const x = 87 + farRandom() * 118, z = -170 + farRandom() * 340;
    if (Math.sin(x * 0.12 + z * 0.023) * Math.cos(z * 0.11) < 0.15 || nearRoad(x, z, 4.5)) continue;
    const scale = 0.7 + farRandom() * 1.2;
    distantScenery.add(grass, p.spinifex, [x, 0, z], [scale, scale, scale], [0, farRandom() * TAU, 0]);
    if (i % 9 === 0) distantScenery.sphere(p.gravel, [x + 0.9, 0.18, z], [0.7, 0.35, 0.5]);
  }
  distantScenery.finish(root, false);
  for (let i = 0; i < 47; i++) {
    const x = i < 12 ? -16 + rand() * 17 : -88 + rand() * 113;
    const z = i < 12 ? -49 + rand() * 21 : -63 + rand() * 124;
    if (keepClear(x, z)) continue;
    const y = groundHeight(x, z), height = 3 + rand() * 3.5, lean = (rand() - 0.5) * 1.3;
    scenery.beam(p.bark, [x, y, z], [x + lean, y + height * 0.6, z + 0.2], 0.2);
    for (let b = 0; b < 6; b++) {
      const angle = b * 2.4, spread = 1.1 + rand(), tx = x + lean + Math.sin(angle) * spread, tz = z + Math.cos(angle) * spread, ty = y + height * (0.72 + rand() * 0.27);
      scenery.beam(p.bark, [x + lean * 0.5, y + height * 0.38, z], [tx, ty, tz], 0.085);
      scenery.beam(p.bark, [tx, ty, tz], [tx + 0.4, ty + 0.4, tz - 0.3], 0.035);
      for (let n = 0; n < 29; n++) {
        const lx = tx + (rand() - 0.5) * 1.8, lz = tz + (rand() - 0.5) * 1.5, ly = ty + (rand() - 0.5) * 0.8;
        scenery.add(leaf, p.foliage, [lx, ly, lz], [0.16, 0.045, 0.38], [rand() * 0.6, rand() * TAU, rand() * 0.4]);
      }
    }
    treeObstacles.push({ x, z, radius: 2.5, minY: height * 0.55, maxY: height + 0.5, trunkRadius: 0.22, climbHeight: height * 0.55, canopyHeight: height * 0.8 });
  }
  leaf.dispose(); grass.dispose();

  function box(m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    scenery.box(m, [x, groundHeight(x, z) + y, z], [sx, sy, sz]);
  }
  function label(text: string, x: number, y: number, z: number, width: number, height: number, bg = '#62432c', ink = '#eee0ba') {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = ink; ctx.lineWidth = 7; ctx.strokeRect(15, 15, 994, 226);
    ctx.fillStyle = ink; ctx.font = 'bold 70px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 512, 134, 950);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 1 }));
    mesh.position.set(x, groundHeight(x, z) + y, z); root.add(mesh);
  }
  // Roadhouse: corrugated roof, deep verandah, screened windows and fuel court.
  box(p.cream, 19, 1.45, -9, 10, 2.9, 5);
  colliders.push({ kind: 'box', id: 'outback-roadhouse-building', center: [19, -9], halfSize: [5, 2.5] });
  for (const dx of [-3.6, -1.9, 1.9, 3.6]) {
    box(p.dark, 19 + dx, 1.55, -6.475, 1.25, 1.3, 0.06);
    box(p.glass, 19 + dx, 1.55, -6.43, 1.07, 1.15, 0.04);
    box(p.white, 19 + dx, 1.55, -6.39, 0.05, 1.2, 0.04);
  }
  box(p.red, 19, 1.15, -6.44, 1.15, 2.3, 0.1);
  box(p.iron, 19, 3.08, -9, 10.8, 0.16, 5.9);
  for (let x = 13.6; x < 24.5; x += 0.28) box(p.rust, x, 3.18, -9, 0.035, 0.045, 5.9);
  scenery.box(p.red, [19, groundHeight(19, -5.3) + 2.7, -5.3], [11, 0.15, 2.9], [0.1, 0, 0]);
  for (const x of [13.8, 17, 21, 24.2]) box(p.rust, x, 1.3, -4, 0.12, 2.6, 0.12);
  label('RED EARTH ROADHOUSE', 19, 3.45, -6.2, 8.8, 0.95);
  for (const x of [16, 22]) {
    box(p.white, x, 0.8, -1.4, 0.75, 1.6, 0.6); box(p.red, x, 0.35, -1.4, 0.8, 0.7, 0.64);
    box(p.dark, x, 1.13, -1.065, 0.52, 0.35, 0.04);
    for (const side of [-1, 1]) {
      scenery.beam(p.tyre, [x + side * 0.44, 1.3, -1.35], [x + side * 0.58, 0.36, -1.35], 0.035);
      scenery.beam(p.tyre, [x + side * 0.58, 0.36, -1.35], [x + side * 0.42, 0.9, -1.1], 0.035);
    }
  }
  box(p.cream, 19, 2.85, -1.5, 9, 0.15, 2.6);
  for (const x of [14.8, 23.2]) box(p.rust, x, 1.4, -1.5, 0.12, 2.8, 0.12);
  for (const x of [16, 20]) {
    box(p.cream, x, 1, -15, 3.1, 2, 3.2); box(p.iron, x, 2.08, -15, 3.5, 0.12, 3.7);
    box(p.dark, x, 1.15, -13.36, 0.8, 1.65, 0.06);
    colliders.push({ kind: 'box', id: `outback-cabin-${x}`, center: [x, -15], halfSize: [1.55, 1.6] });
  }
  for (let i = 0; i < 3; i++) {
    box(p.rust, 15 + i * 3.5, 0.7, -4.6, 1.5, 0.12, 0.65);
    for (const dx of [-0.55, 0.55]) box(p.dark, 15 + i * 3.5 + dx, 0.36, -4.6, 0.08, 0.72, 0.5);
  }
  box(p.rust, 28.5, 2.4, -1, 0.17, 4.8, 0.17); label('FUEL • FOOD • REST', 28.5, 4.1, -0.9, 4, 0.85);

  // A battered utility truck, spare tyres, drums and freight beside the verandah.
  const ute = new THREE.Group(), utility = new Scenery();
  utility.box(p.dark, [0, 0.48, 0], [1.6, 0.18, 3.6]);
  utility.box(p.white, [0, 0.85, 0.9], [1.65, 0.65, 1.7]);
  utility.box(p.glass, [0, 1.38, 0.5], [1.4, 0.62, 1.25]);
  utility.box(p.cream, [0, 1.73, 0.5], [1.65, 0.12, 1.5]);
  utility.box(p.iron, [0, 0.76, -1.1], [1.8, 0.1, 1.8]);
  for (const side of [-1, 1]) {
    utility.box(p.cream, [side * 0.84, 0.96, -1.1], [0.1, 0.4, 1.8]);
    utility.box(p.iron, [side * 0.78, 1.37, 0.5], [0.055, 0.7, 0.055]);
    utility.box(p.white, [side * 0.6, 0.95, 1.77], [0.3, 0.22, 0.045]);
    utility.beam(p.iron, [side * 0.9, 0.6, 1.92], [side * 0.9, 1.15, 1.92], 0.04);
    for (const z of [-1.15, 1.15]) {
      utility.cylinder(p.tyre, [side * 0.82, 0.43, z], 0.43, 0.27, [0, 0, Math.PI / 2]);
      utility.cylinder(p.iron, [side * 0.97, 0.43, z], 0.22, 0.05, [0, 0, Math.PI / 2]);
    }
  }
  utility.beam(p.iron, [-0.9, 1.15, 1.92], [0.9, 1.15, 1.92], 0.04);
  utility.box(p.dark, [0, 0.88, 1.77], [0.7, 0.3, 0.045]);
  utility.box(p.rust, [0.35, 1.05, -1.1], [0.5, 0.55, 0.4]);
  utility.cylinder(p.tyre, [-0.4, 1.0, -1.1], 0.38, 0.25);
  utility.finish(ute); ute.position.set(26, groundHeight(26, 4), 4); ute.rotation.y = 2.7; root.add(ute);
  colliders.push({ kind: 'circle', id: 'outback-parked-ute', center: [26, 4], radius: 1.9 });
  for (const [x, z] of [[12.5, -8], [12.5, -9], [25, -9]]) {
    scenery.cylinder(p.rust, [x, groundHeight(x, z) + 0.43, z], 0.3, 0.86);
    scenery.cylinder(p.dark, [x, groundHeight(x, z) + 0.87, z], 0.28, 0.025);
  }
  for (let i = 0; i < 4; i++) scenery.cylinder(p.tyre, [25, groundHeight(25, -5) + 0.13 + i * 0.25, -5], 0.4, 0.24);
  for (const x of [14, 24]) scenery.beam(p.rust, [x, 2.8, -6.1], [x, 0.2, -6.1], 0.045);
  for (let i = 0; i < 5; i++) {
    box(p.rust, 11.5, 0.7 + i * 0.3, -5.5, 0.06, 0.06, 2.7);
    if (i < 3) box(p.cream, 11.8, 0.35 + i * 0.42, -5.5, 0.6, 0.4, 0.7);
  }
  // Lattice wind pump and a ribbed stock-water tank.
  const wx = -29, wz = 19, wy = groundHeight(wx, wz);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    scenery.beam(p.iron, [wx + sx * 1.05, wy, wz + sz * 1.05], [wx + sx * 0.33, wy + 6, wz + sz * 0.33], 0.065);
    for (let tier = 0; tier < 4; tier++) {
      const lo = tier * 1.4, hi = lo + 1.4, a = 1.05 - lo * 0.12, b = 1.05 - hi * 0.12;
      scenery.beam(p.iron, [wx + sx * a, wy + lo, wz + sz * a], [wx - sx * b, wy + hi, wz + sz * b], 0.025);
    }
  }
  const rotor = new THREE.Group(); rotor.position.set(wx, wy + 6.4, wz + 0.4); root.add(rotor);
  const fan = new Scenery(); fan.cylinder(p.rust, [0, 0, 0], 0.18, 0.35, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    fan.beam(p.iron, [0, 0, 0], [Math.sin(a) * 1.65, Math.cos(a) * 1.65, 0], 0.018);
    fan.box(p.iron, [Math.sin(a) * 1.25, Math.cos(a) * 1.25, 0], [0.3, 0.85, 0.035], [0.12, 0.25, -a]);
  }
  fan.finish(rotor);
  scenery.beam(p.rust, [wx, wy + 6.4, wz], [wx, wy + 6.4, wz - 2.6], 0.05);
  box(p.iron, wx, 6.4, wz - 2.4, 0.04, 0.8, 1.1);
  scenery.cylinder(p.iron, [-24, groundHeight(-24, 18) + 1.15, 18], 1.8, 2.3);
  const ring = new THREE.TorusGeometry(1.78, 0.025, 4, 40);
  for (let y = 0.2; y < 2.35; y += 0.18) scenery.add(ring, p.dark, [-24, groundHeight(-24, 18) + y, 18], [1, 1, 1], [Math.PI / 2, 0, 0]);
  ring.dispose();
  colliders.push({ kind: 'circle', id: 'outback-water-tank', center: [-24, 18], radius: 1.8 });
  box(p.iron, -27, 0.35, 22, 4, 0.7, 1);
  box(p.dark, -27, 0.71, 22, 3.7, 0.02, 0.75);
  for (let i = 0; i < 13; i++) {
    const x = -38 + i * 1.5;
    box(p.rust, x, 0.6, 26, 0.08, 1.2, 0.08);
    if (i < 12) for (const y of [0.5, 0.9]) scenery.beam(p.iron, [x, groundHeight(x, 26) + y, 26], [x + 1.5, groundHeight(x + 1.5, 26) + y, 26], 0.012);
  }

  // Opal working yard: spoil heaps, conveyor, workshop, and an enormous haul truck.
  box(p.rust, 14, 1.7, 35, 9, 3.4, 4.5); box(p.iron, 14, 3.47, 35, 9.6, 0.18, 5.1);
  box(p.dark, 14, 1.4, 32.72, 5.8, 2.8, 0.06);
  label('OPAL RIDGE WORKS', 14, 3.25, 32.55, 6.5, 0.75);
  colliders.push({ kind: 'box', id: 'outback-opal-workshop', center: [14, 35], halfSize: [4.5, 2.25] });
  for (const [x, z, size] of [[-2, 35, 2.8], [-4, 40, 3.4], [2, 42, 2.2]]) scenery.sphere(p.pale, [x, groundHeight(x, z), z], [size, size * 0.72, size]);
  scenery.beam(p.dark, [-1, 0.5, 34], [-1, 3.7, 40], 0.24);
  for (const x of [-1.6, -0.4]) scenery.beam(p.yellow, [x, 0.7, 34], [x, 3.9, 40], 0.05);
  for (const z of [36, 39]) scenery.beam(p.iron, [-1, 0.1, z], [-1, (z - 34) * 0.5 + 0.7, z], 0.08);
  const dumpTruck = new THREE.Group(), dump = new Scenery();
  dump.box(p.dark, [0, 0.9, 0], [2.8, 0.35, 5.4]);
  dump.box(p.yellow, [0, 1.8, 1.75], [2.8, 1.4, 1.65]);
  dump.box(p.glass, [-0.65, 2.65, 1.7], [1.15, 0.95, 1.45]);
  dump.box(p.yellow, [-0.65, 3.2, 1.7], [1.5, 0.15, 1.8]);
  dump.box(p.dark, [0, 1.6, 2.62], [1.7, 0.6, 0.08]);
  dump.box(p.yellow, [0, 1.7, -0.9], [3.5, 0.2, 3.5]);
  for (const side of [-1, 1]) dump.box(p.yellow, [side * 1.65, 2.3, -0.9], [0.18, 1.25, 3.6], [0, 0, side * -0.13]);
  dump.box(p.yellow, [0, 2.3, -2.65], [3.4, 1.25, 0.2]);
  dump.box(p.yellow, [0, 2.4, 0.8], [3.5, 1.5, 0.2]);
  dump.box(p.yellow, [0, 3.2, 1.15], [3.6, 0.15, 1.1]);
  for (const x of [-1.5, 1.5]) for (const z of [-1.6, 1.7]) {
    dump.cylinder(p.tyre, [x, 0.85, z], 0.9, 0.65, [0, 0, Math.PI / 2]);
    dump.cylinder(p.yellow, [x * 1.23, 0.85, z], 0.43, 0.06, [0, 0, Math.PI / 2]);
    for (let a = 0; a < 12; a++) dump.box(p.dark, [x * 1.16, 0.85 + Math.sin(a / 12 * TAU) * 0.78, z + Math.cos(a / 12 * TAU) * 0.78], [0.12, 0.16, 0.28], [a / 12 * TAU, 0, 0]);
  }
  for (let i = 0; i < 6; i++) dump.box(p.iron, [1.43, 0.6 + i * 0.31, 1.8], [0.17, 0.06, 0.5]);
  for (let i = 0; i < 15; i++) dump.sphere(p.pale, [(rand() - 0.5) * 2.6, 1.9 + rand() * 0.5, -0.9 + (rand() - 0.5) * 2.6], [0.45, 0.35, 0.4]);
  dump.finish(dumpTruck); dumpTruck.position.set(5, groundHeight(5, 32), 32); dumpTruck.rotation.y = -0.45; root.add(dumpTruck);
  colliders.push({ kind: 'circle', id: 'outback-haul-truck', center: [5, 32], radius: 3.2 });

  // A linked tractor plus three independently steered trailers, not one rigid model.
  const roadTrain: THREE.Group[] = [];
  const wheelMounts: Array<{ vehicle: THREE.Group; x: number; z: number }> = [];
  const windscreen = new THREE.MeshStandardMaterial({ color: '#c4dde1', roughness: 0.2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const dashboard = new THREE.MeshStandardMaterial({ map: dashboardTexture(), roughness: 0.85 });
  const headlamp = new THREE.MeshStandardMaterial({ color: '#f8edcc', emissive: '#e9c980', emissiveIntensity: 0.22, roughness: 0.25 });
  const tyreGeometry = new THREE.TorusGeometry(0.34, 0.11, 7, 20);
  const steeringWheel = new THREE.Group();
  const steeringGeometry = new THREE.TorusGeometry(0.23, 0.025, 8, 32);
  const windowGeometry = new THREE.PlaneGeometry(1, 1);
  const hubGeometry = new THREE.CylinderGeometry(0.225, 0.225, 0.04, 16);

  for (let unit = 0; unit < 4; unit++) {
    const group = new THREE.Group(), truck = new Scenery(); group.name = unit ? `Road train trailer ${unit}` : 'Road train tractor';
    truck.box(p.dark, [0, 0.62, 0], [1.65, 0.22, unit ? 5.6 : 4.5]);
    if (unit === 0) {
      // A hollow cab permits a genuine through-the-windscreen passenger view.
      truck.box(p.red, [0, 1.06, 0.2], [1.8, 0.86, 1.8]);
      truck.box(p.red, [0, 1.67, -0.68], [1.8, 1.38, 0.13]);
      truck.box(p.red, [0, 2.39, 0.2], [1.94, 0.15, 1.96]);
      truck.box(p.red, [0, 1.15, 1.7], [1.6, 0.66, 1.35]);
      truck.box(p.red, [0, 1.51, 1.67], [1.58, 0.1, 1.34]);
      truck.box(p.iron, [0, 1.57, 1.75], [0.035, 0.015, 1.1]);
      truck.box(p.dark, [0, 1.48, 0.86], [1.64, 0.19, 0.42]);
      truck.box(p.dark, [0, 2.28, 1.15], [1.78, 0.08, 0.24]);
      truck.add(windowGeometry, windscreen, [0, 1.92, 1.12], [1.6, 0.72, 1]);
      truck.box(p.red, [0, 1.94, 1.135], [0.055, 0.77, 0.07]);
      truck.add(windowGeometry, dashboard, [-0.16, 1.58, 0.635], [1.1, 0.2, 1], [0, Math.PI, 0]);
      const steering = new Scenery();
      steering.add(steeringGeometry, p.tyre);
      steering.cylinder(p.dark, [0, 0, 0], .066, .06, [Math.PI / 2, 0, 0]);
      truck.beam(p.dark, [-0.43, 1.37, 0.79], [-0.43, 1.59, 0.46], 0.035);
      for (let spoke = 0; spoke < 3; spoke++) {
        const a = Math.PI + spoke / 3 * TAU;
        steering.beam(p.iron, [0, 0, 0], [Math.sin(a) * .225, Math.cos(a) * .225, 0], .015);
      }
      steering.finish(steeringWheel, false);
      steeringWheel.position.set(-0.43, 1.59, 0.46);
      steeringWheel.rotation.x = .45;
      group.add(steeringWheel);
      for (const x of [-0.44, 0.44]) {
        truck.box(p.dark, [x, 1.22, -0.13], [0.58, 0.16, 0.6]);
        truck.box(p.dark, [x, 1.53, -0.39], [0.58, 0.7, 0.13]);
        truck.beam(p.tyre, [x - 0.24, 1.57, 1.15], [x + 0.22, 1.7, 1.15], 0.012);
      }
      truck.beam(p.dark, [0.27, 1.18, 0.16], [0.27, 1.55, 0.24], 0.025);
      truck.sphere(p.tyre, [0.27, 1.57, 0.24], [0.055, 0.055, 0.055]);
      for (const x of [-0.64, -0.32, 0, 0.32, 0.64]) truck.box(p.yellow, [x, 2.49, 0.94], [0.13, 0.07, 0.16]);
      for (const side of [-1, 1]) {
        truck.add(windowGeometry, windscreen, [side * 0.9, 1.92, 0.25], [1.5, 0.72, 1], [0, Math.PI / 2, 0]);
        for (const z of [-0.58, 1.06]) truck.box(p.red, [side * 0.88, 1.93, z], [0.1, 0.82, 0.1]);
        truck.box(p.red, [side * 0.89, 1.51, 0.25], [0.11, 0.07, 1.6]);
        truck.box(p.iron, [side * 0.92, 1.32, -0.1], [0.05, 0.055, 0.22]);
        truck.box(p.iron, [side * 0.97, 0.78, 0.25], [0.23, 0.07, 0.8]);
        truck.box(p.iron, [side * 0.99, 0.57, 0.25], [0.27, 0.07, 0.8]);
        truck.box(p.red, [side * 0.88, 1.03, 1.7], [0.29, 0.14, 1.28]);
        truck.cylinder(p.iron, [side * 0.96, 1.8, -0.9], 0.07, 2.5);
        truck.cylinder(p.iron, [side * 0.8, 0.65, -0.65], 0.28, 1.1, [Math.PI / 2, 0, 0]);
        truck.box(p.dark, [side * 1.19, 1.99, 0.95], [0.16, 0.44, 0.09]);
        truck.box(p.glass, [side * 1.19, 1.99, 0.897], [0.12, 0.39, 0.015]);
        truck.cylinder(p.dark, [side * 1.19, 1.69, 0.95], 0.1, 0.06, [Math.PI / 2, 0, 0]);
        truck.beam(p.iron, [side * 0.9, 1.8, 0.8], [side * 1.15, 1.8, 0.85], 0.025);
        truck.box(headlamp, [side * 0.64, 1.08, 2.4], [0.25, 0.2, 0.07]);
        truck.box(p.yellow, [side * 0.78, 1.08, 2.405], [0.08, 0.17, 0.06]);
      }
      truck.box(p.iron, [0, 0.68, 2.5], [2.08, 0.22, 0.18]);
      truck.box(p.dark, [0, 1.15, 2.4], [0.82, 0.65, 0.08]);
      for (let i = 0; i < 8; i++) truck.box(p.iron, [-0.35 + i * 0.1, 1.15, 2.45], [0.025, 0.58, 0.035]);
      for (const x of [-0.94, 0.94]) truck.beam(p.iron, [x, 0.65, 2.6], [x, 1.5, 2.6], 0.045);
      truck.beam(p.iron, [-0.94, 1.5, 2.6], [0.94, 1.5, 2.6], 0.045);
    } else {
      truck.box(p.cream, [0, 1.65, 0], [1.95, 1.65, 5.5]);
      truck.box(p.rust, [0, 2.5, 0], [2.02, 0.13, 5.6]);
      for (const side of [-1, 1]) {
        for (let z = -2.6; z < 2.7; z += 0.32) truck.box(p.iron, [side * 0.99, 1.65, z], [0.045, 1.6, 0.035]);
        truck.box(p.red, [side * 1.01, 1.0, 0], [0.04, 0.12, 5.4]);
        for (let z = -2.4; z < 2.5; z += 0.9) truck.box(p.yellow, [side * 1.025, 0.85, z], [0.045, 0.08, 0.14]);
      }
      truck.beam(p.dark, [0, 0.55, 2.7], [0, 0.55, 3.9], 0.09);
      truck.box(p.red, [0, 0.62, -2.83], [1.8, 0.15, 0.05]);
    }
    for (const z of unit ? [-2.1, -1.45, -0.8] : [-1.5, -0.85, 1.6]) for (const side of [-1, 1]) {
      wheelMounts.push({ vehicle: group, x: side * 0.92, z });
      truck.box(p.tyre, [side * 0.91, 0.56, z - 0.51], [0.36, 0.6, 0.04]);
    }
    truck.finish(group); root.add(group); roadTrain.push(group);
  }
  // Shared instanced wheels roll independently of each articulated vehicle body.
  const wheelParts = new Scenery(), wheelTemplate = new THREE.Group();
  wheelParts.add(tyreGeometry, p.tyre, [0, 0, 0], [1, 1, 1.45], [0, Math.PI / 2, 0]);
  for (const side of [-1, 1]) {
    wheelParts.add(hubGeometry, p.iron, [side * 0.17, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    wheelParts.cylinder(p.dark, [side * 0.2, 0, 0], 0.085, 0.05, [0, 0, Math.PI / 2]);
    for (let bolt = 0; bolt < 6; bolt++) {
      const a = bolt / 6 * TAU;
      wheelParts.box(p.dark, [side * 0.2, Math.sin(a) * 0.15, Math.cos(a) * 0.15], [0.025, 0.032, 0.032]);
    }
  }
  for (let tread = 0; tread < 18; tread++) {
    const a = tread / 18 * TAU;
    wheelParts.box(p.tyre, [0, Math.sin(a) * 0.443, Math.cos(a) * 0.443], [0.25, 0.025, 0.05], [-a, 0, 0]);
  }
  wheelParts.finish(wheelTemplate);
  const rollingWheels = wheelTemplate.children.map(part => {
    const mesh = part as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const instances = new THREE.InstancedMesh(mesh.geometry, mesh.material, wheelMounts.length);
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage); instances.frustumCulled = false; instances.castShadow = true; instances.receiveShadow = true; root.add(instances); return instances;
  });
  const wheelMatrix = new THREE.Matrix4(), wheelRotation = new THREE.Matrix4(), wheelLocal = new THREE.Matrix4();
  tyreGeometry.dispose(); steeringGeometry.dispose(); windowGeometry.dispose(); hubGeometry.dispose();
  // Informational lookout, never a route onto the rock formations.
  box(p.rust, -30, 0.8, -23, 0.12, 1.6, 0.12); label('SANDSTONE COUNTRY', -30, 1.55, -22.9, 2.8, 0.6);
  for (const x of [-33, -31, -29, -27]) box(p.rust, x, 0.45, -26, 0.12, 0.9, 0.12);
  scenery.beam(p.rust, [-33, 0.85, -26], [-27, 0.85, -26], 0.055);
  scenery.finish(root);
  const length = highway.getLength();
  const axle = new THREE.Matrix4(), ahead = new THREE.Vector3();
  const update = (elapsed: number) => {
    rotor.rotation.z = elapsed * 0.65;
    roadTrain.forEach((group, i) => {
      const distance = elapsed * 2.4 + length * 0.13 - i * 6.65, t = ((distance / length) % 1 + 1) % 1;
      const front = highway.getPointAt(t), back = highway.getPointAt(((distance - (i ? 4.8 : 3)) / length % 1 + 1) % 1);
      const direction = front.clone().sub(back).normalize();
      group.position.set(front.x, groundHeight(front.x, front.z) + 0.045, front.z);
      const pitch = -Math.atan2(groundHeight(front.x, front.z) - groundHeight(back.x, back.z), front.distanceTo(back));
      group.rotation.set(pitch, Math.atan2(direction.x, direction.z), 0, 'YXZ');
      if (!i) {
        // Compare the road on either side of the cab so both tyres and wheel
        // turn into the bend, without a jump when the heading wraps at ±π.
        highway.getPointAt((t + 3 / length) % 1, ahead).sub(front);
        const angle = Math.atan2(direction.z * ahead.x - direction.x * ahead.z, direction.dot(ahead));
        const steer = THREE.MathUtils.clamp(angle, -.5, .5);
        axle.makeRotationY(steer);
        steeringWheel.rotation.z = -steer * 9;
      }
      group.updateMatrix();
    });
    wheelRotation.makeRotationX(elapsed * 2.4 / 0.45);
    wheelMounts.forEach(({ vehicle, x, z }, i) => {
      wheelLocal.makeTranslation(x, 0.45, z);
      if (vehicle === roadTrain[0] && z > 0) wheelLocal.multiply(axle);
      wheelLocal.multiply(wheelRotation);
      wheelMatrix.multiplyMatrices(vehicle.matrix, wheelLocal);
      for (const wheels of rollingWheels) wheels.setMatrixAt(i, wheelMatrix);
    });
    for (const wheels of rollingWheels) wheels.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { root, ground, treeObstacles, colliders, groundHeight, update, ride: { name: 'Ride the road train', stop: 'outback-roadhouse', vehicle: roadTrain[0], eye: [-0.43, 1.98, -0.17], chase: [3.5, 11, -22], aim: [0, 1.65, 7] } };
}

function ribbon(root: THREE.Group, curve: THREE.CatmullRomCurve3, width: number, mat: THREE.Material, height: (x: number, z: number) => number, lift: number) {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const count = Math.ceil(curve.getLength() / 0.7), across = Math.ceil(width / 0.6), stride = across + 1;
  for (let i = 0; i <= count; i++) {
    const t = i / count, point = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    for (let col = 0; col <= across; col++) {
      const side = col / across * 2 - 1;
      const x = point.x + tangent.z * width * 0.5 * side, z = point.z - tangent.x * width * 0.5 * side;
      positions.push(x, height(x, z) + lift, z); uvs.push(col / across * width * 0.25, i * 0.18);
    }
    if (i < count) for (let col = 0; col < across; col++) { const a = i * stride + col; indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; root.add(mesh);
}

function sandstone(rx: number, rz: number, height: number, seed: number) {
  const geo = new THREE.SphereGeometry(1, seed > 14 ? 24 : 64, seed > 14 ? 10 : 24), position = geo.getAttribute('position'), colors: number[] = [];
  const low = new THREE.Color('#9e482e'), high = new THREE.Color('#eda975'), shade = new THREE.Color();
  // Mix rounded domes, steep scarps and flat mesas. Bias the erosion to one face.
  const dome = seed % 3 === 1, mesa = seed % 3 === 0;
  const cap = mesa ? 13 : dome ? 2.4 : 5;
  for (let i = 0; i < position.count; i++) {
    const rawY = position.getY(i), t = (rawY + 1) / 2, angle = Math.atan2(position.getZ(i), position.getX(i));
    const crown = Math.pow(Math.max(0, 1 - Math.pow(t, cap)), mesa ? 0.19 : dome ? 0.46 : 0.33);
    const windward = 0.5 + 0.5 * Math.sin(angle + seed * 2.4);
    const fault = Math.pow(Math.max(0, Math.sin(angle * (5 + seed % 7) + seed + t * 0.77)), 8);
    const flutes = 1 + 0.036 * Math.sin(angle * 19 + seed) + 0.024 * Math.sin(angle * 31 + t * 5) + 0.09 * Math.sin(angle * (3 + seed % 4) + seed * 2);
    const fractured = 1 - (0.04 + windward * 0.13) * fault * Math.sin(t * Math.PI);
    const ledge = 1 + (mesa ? 0.04 : 0.014) * Math.sin(t * 53 + Math.sin(angle * 3)) + 0.012 * Math.sin(t * 117);
    const base = 0.78 + 0.22 * Math.pow(1 - t, 3);
    const radius = crown * flutes * ledge * base * fractured;
    const cut = crown * (windward * (mesa ? 0.08 : 0.28) + fault * 0.04);
    position.setXYZ(i, rx * (Math.cos(angle) * radius + 0.13 * t * Math.sin(seed)), height * t * (1 - cut), Math.sin(angle) * rz * radius);
    const band = Math.sin(t * 64 + Math.sin(angle * 3) * 0.65) * 0.1 + Math.sin(t * 21 + seed) * 0.08;
    shade.copy(low).lerp(high, THREE.MathUtils.clamp(0.22 + t * 0.6 + band - 0.24 * fault * crown, 0, 1)).toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals(); return geo;
}

function spinifexGeometry() {
  const rand = random(91), positions: number[] = [], colors: number[] = [];
  const palette = ['#9b9860', '#c4b77b', '#807e4c', '#d5c28b'].map(c => new THREE.Color(c));
  for (let i = 0; i < 42; i++) {
    const angle = i * 2.4, length = 0.3 + rand() * 0.48, spread = 0.2 + rand() * 0.46, x = Math.cos(angle), z = Math.sin(angle), width = 0.025;
    positions.push(-z * width, 0, x * width, z * width, 0, -x * width, x * spread, length, z * spread);
    for (let j = 0; j < 3; j++) palette[i % palette.length].toArray(colors, colors.length);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals(); return geo;
}

function desertTexture(rock = false) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!, rand = random(rock ? 411 : 913);
  ctx.fillStyle = rock ? '#c69d7a' : '#d1b39a'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = i % 3 ? `rgba(70,41,24,${0.03 + rand() * 0.12})` : `rgba(255,235,195,${0.05 + rand() * 0.23})`;
    ctx.fillRect(rand() * 256, rand() * 256, 0.6 + rand() * 2.2, 0.5 + rand() * 1.6);
  }
  if (rock) for (let y = 0; y < 256; y += 7 + rand() * 12) {
    ctx.strokeStyle = `rgba(95,53,31,${0.08 + rand() * 0.16})`; ctx.lineWidth = 0.5 + rand() * 2;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(80, y - 5, 170, y + 4, 256, y); ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}

function weatheredMetalTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!, rand = random(331);
  ctx.fillStyle = '#d8d4bc'; ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = '#c4c0a9'; ctx.fillRect(x, 0, 2, 256);
    ctx.fillStyle = '#e4dfca'; ctx.fillRect(x + 2, 0, 2, 256);
    for (const y of [18, 239]) { ctx.fillStyle = '#80745d'; ctx.fillRect(x + 7, y, 2, 2); }
  }
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(119,65,34,${rand() * 0.23})`;
    ctx.fillRect(rand() * 256, rand() > 0.3 ? 225 + rand() * 31 : rand() * 256, 1 + rand() * 4, 2 + rand() * 22);
  }
  const map = new THREE.CanvasTexture(canvas); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; return map;
}

function washTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!, pixels = ctx.createImageData(128, 128), rand = random(59);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const i = (y * 128 + x) * 4, r = Math.hypot(x - 64, y - 64) / 64;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 210 + rand() * 45;
    pixels.data[i + 3] = (1 - THREE.MathUtils.smoothstep(r + (rand() - 0.5) * 0.23, 0.35, 1)) * 110;
  }
  ctx.putImageData(pixels, 0, 0); const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map;
}

function dashboardTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#252a28'; ctx.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 5; i++) {
    const x = 56 + i * 101, r = i < 2 ? 45 : 32;
    ctx.fillStyle = '#a9a998'; ctx.beginPath(); ctx.arc(x, 64, r + 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#131c1b'; ctx.beginPath(); ctx.arc(x, 64, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#d9ddc3'; ctx.lineWidth = 2;
    for (let j = 0; j < 11; j++) { const a = Math.PI * 0.72 + j / 10 * Math.PI * 1.57; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 4), 64 + Math.sin(a) * (r - 4)); ctx.lineTo(x + Math.cos(a) * (r - 11), 64 + Math.sin(a) * (r - 11)); ctx.stroke(); }
    ctx.strokeStyle = '#e3b35c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x - r * 0.55, 64 - r * 0.45); ctx.stroke();
    ctx.fillStyle = '#e5e5ce'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(['km/h', 'RPM', 'AIR', 'OIL', 'FUEL'][i], x, 88);
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map;
}
