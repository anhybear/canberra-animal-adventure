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
  const scenery = new Scenery(40), rand = random(3407);
  const colliders: Collider[] = [], treeObstacles: TreeObstacle[] = [];
  const groundHeight = (x: number, z: number) => {
    const airportFade = 1 - THREE.MathUtils.smoothstep(x, 32, 43);
    return airportFade * (0.18 + 0.17 * Math.sin(x * 0.13) * Math.cos(z * 0.11) + 0.09 * Math.sin(x * 0.32 + z * 0.19));
  };
  const dirtMap = desertTexture(); dirtMap.repeat.set(48, 48);
  const rockMap = desertTexture(true); rockMap.repeat.set(2, 2);
  const trackMap = dirtMap.clone(); trackMap.repeat.set(1, 1);
  const p = {
    sand: new THREE.MeshStandardMaterial({ map: dirtMap, color: '#fff2dd', roughness: 1, vertexColors: true }),
    rock: new THREE.MeshStandardMaterial({ map: rockMap, vertexColors: true, roughness: 1, bumpMap: rockMap, bumpScale: 0.14 }),
    track: new THREE.MeshStandardMaterial({ map: trackMap, vertexColors: true, transparent: true, depthWrite: false, roughness: 1 }),
    gravel: material('#a96b4f'), pale: material('#dbb38a'), rust: material('#96563b'), dark: material('#343b3c'),
    iron: material('#a6aaa0', 0.64), white: material('#e8dfc6'), cream: new THREE.MeshStandardMaterial({ color: '#d4c5a2', map: weatheredMetalTexture(), roughness: 0.96 }), ochre: material('#c6753f'),
    tyre: material('#2c2e2b'), glass: material('#46666b', 0.24), red: material('#9e4635'), yellow: material('#d3a33d'),
    bark: new THREE.MeshStandardMaterial({ map: surfaceTexture('bark'), color: '#fff9ee', roughness: 1 }),
    foliage: new THREE.MeshStandardMaterial({ map: foliageTexture(false), alphaTest: .36, alphaToCoverage: true, roughness: 1, side: THREE.DoubleSide }),
    scrub: new THREE.MeshStandardMaterial({ map: foliageTexture(true), alphaTest: .44, alphaToCoverage: true, roughness: 1, side: THREE.DoubleSide, vertexColors: true }),
    spinifex: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
    road: new THREE.MeshStandardMaterial({ map: surfaceTexture('asphalt'), color: '#686963', vertexColors: true, roughness: 1 }),
  };
  p.road.userData.roadSurface = true;
  const halfGrid = 88, innerGrid = 42, innerStep = 2.5;
  const groundGeometry = new THREE.PlaneGeometry(740, 740, halfGrid * 2, halfGrid * 2); groundGeometry.rotateX(-Math.PI / 2);
  const vertices = groundGeometry.getAttribute('position'), colors: number[] = [];
  const earth = new THREE.Color(), sand = new THREE.Color('#efbe86'), graded = new THREE.Color('#ed9d65'), grit = random(2701);
  // Keep the fine height grid near walkers, spend fewer vertices at the horizon.
  const outerStep = (370 - innerGrid * innerStep) / (halfGrid - innerGrid);
  const spread = (v: number) => Math.sign(v) * (Math.min(innerGrid, Math.abs(v)) * innerStep + Math.max(0, Math.abs(v) - innerGrid) * outerStep);
  for (let i = 0; i < vertices.count; i++) {
    const x = spread(i % (2 * halfGrid + 1) - halfGrid), z = spread(Math.floor(i / (2 * halfGrid + 1)) - halfGrid);
    vertices.setXYZ(i, x, groundHeight(x, z) - 0.06 - 0.04 * THREE.MathUtils.smoothstep(Math.hypot(x, z), 100, 150), z);
    groundGeometry.attributes.uv.setXY(i, x / 740, z / 740);
    const dune = z + x * 0.26 + 2.8 * Math.sin(x * 0.07) + 1.8 * Math.sin(z * 0.21);
    const wash = 0.19 + 0.17 * Math.sin(dune * 0.23) + 0.14 * Math.sin(dune * 0.57 + x * 0.05) + grit() * 0.23;
    const cleared = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x - 53) - 6, Math.abs(z + 5) - 40), 0, 3);
    earth.set('#b56140').lerp(sand, Math.max(0, wash)).lerp(graded, cleared * .83).toArray(colors, i * 3);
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
  ribbon(root, highway, 7.9, p.track, groundHeight, 0.05, 'shoulder');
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
  const kangaroo = crossingSign();
  for (let i = 0; i < 170; i++) {
    const t = i / 170, a = highway.getPointAt(t), direction = highway.getTangentAt(t), yaw = Math.atan2(direction.x, direction.z);
    stripe(a.x, a.z, yaw, 0.085, 0.78);
    if (i === 117 || i === 14) {
      const x = a.x + direction.z * 3.82, z = a.z - direction.x * 3.82, y = groundHeight(x, z);
      scenery.box(p.iron, [x, y + 1, z], [.08, 2, .08]);
      const plate = kangaroo.clone();
      plate.position.set(x - direction.x * .06, y + 1.84, z - direction.z * .06);
      plate.rotation.y = yaw + Math.PI; root.add(plate);
    }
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
    ribbon(root, road, 7.9, p.track, groundHeight, 0.05, 'shoulder');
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
    ribbon(root, curve, 2.9, p.track, groundHeight, 0.055, 'track');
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
  const rubble = new THREE.IcosahedronGeometry(1), chips = random(30);
  const stone = (x: number, z: number, size: number, m: THREE.Material = p.ochre) =>
    scenery.add(rubble, m, [x, groundHeight(x, z) + size * 0.1, z], [size, size * (0.32 + chips() * 0.45), size * 0.8], [chips() * 0.6, chips() * TAU, 0]);
  // Subsidiary spurs break up the skyline without extending the collision footprints.
  const spurs = new Scenery(85);
  for (const [x, z, rx, rz, height, seed] of formations) {
    const geo = sandstone(rx, rz, height, seed), mesh = new THREE.Mesh(geo, p.rock);
    mesh.position.set(x, groundHeight(x, z) - 0.2, z); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    if (seed <= 14) {
      for (const side of [-1, 1]) {
        const profile = sandstone(rx * .34, rz * .57, height * (.5 + .33 * chips()), 21 + seed + side);
        spurs.add(profile, p.rock, [x + rx * .57 * side, mesh.position.y, z + rz * .27 * Math.sin(seed * side)]);
        profile.dispose();
      }
    }
    if (Math.hypot(x, z) < 70) colliders.push({ kind: 'box', id: `outback-rock-${seed}`, center: [x, z], halfSize: [rx * 0.95, rz * 0.95] });
    for (let i = 0; i < 16; i++) {
      const angle = rand() * TAU, bx = x + Math.cos(angle) * rx * (0.8 + rand() * 0.4), bz = z + Math.sin(angle) * rz * (0.85 + rand() * 0.4);
      const size = 0.35 + rand() * 1.1;
      stone(bx, bz, size);
      if (seed <= 8) for (let n = 0; n < 3; n++) {
        const cx = bx + (chips() - 0.5) * 3.4, cz = bz + (chips() - 0.5) * 3.4;
        if (!nearRoad(cx, cz, 3.9) && trailDistance(cx, cz) > 1.7) stone(cx, cz, 0.13 + chips() * 0.5, p.rust);
      }
    }
  }
  spurs.finish(root);
  // Long, overlapping ranges dissolve into the atmosphere beyond the local mesas.
  for (let layer = 0; layer < 3; layer++) {
    const range = new THREE.BufferGeometry(), points: number[] = [], shades: number[] = [], indices: number[] = [];
    const rangeColor = new THREE.Color(['#995f4e', '#976e67', '#988587'][layer]);
    const radius = 175 + layer * 62;
    for (let i = 0; i <= 120; i++) {
      const angle = (i / 120 - .5) * Math.PI * 1.68;
      const r = radius + 11 * Math.sin(i * 0.21 + layer) + 6 * Math.sin(i * 0.61);
      const x = -45 - Math.cos(angle) * r, z = -12 + Math.sin(angle) * r * (1 + Math.max(0, -Math.cos(angle)) ** 2);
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
  const leaf = new THREE.PlaneGeometry(1, 1), crown = leaf.clone().rotateX(-Math.PI * .39);
  const shadePatch = new THREE.PlaneGeometry(1, 1); shadePatch.rotateX(-Math.PI / 2);
  const contact = new THREE.MeshBasicMaterial({ color: '#422e21', map: washTexture(), transparent: true, depthWrite: false });
  const farRandom = random(816), distantScenery = new Scenery(112);
  const shrubTints = ['#c7b477', '#9aaa80', '#afa777', '#8c9779', '#c8bfa0'].map(tint => new THREE.Color(tint));
  function shrub(x: number, z: number, h: number) {
    const angle = farRandom() * Math.PI, tint = shrubTints[Math.floor(farRandom() * shrubTints.length)];
    const width = h * (1.3 + farRandom() * .8);
    const y = groundHeight(x, z);
    distantScenery.add(shadePatch, contact, [x + .16 * h, y + .015, z - .12 * h], [width * 1.2, 1, width]);
    for (let i = 0; i < 2; i++) {
      distantScenery.add(leaf, p.scrub, [x, y + h * .35, z], [width, h * .94, 1], [.18 * (i - 1), angle + i * Math.PI / 2, 0], tint);
    }
    distantScenery.add(crown, p.scrub, [x, y + h * .43, z], [width * .9, width * .83, 1], [0, angle + 1, 0], tint);
  }
  // A branching floodplain across the open country beyond the runway threshold.
  for (const points of [
    [[126, -185], [110, -130], [119, -75], [111, -60], [116, -37], [103, -15], [108, 9], [96, 30], [110, 48], [104, 65], [139, 124], [167, 194]],
    [[-55, -57], [-30, -55], [-7, -62], [9, -58], [34, -76], [54, -70], [71, -75], [93, -65], [118, -75]],
    [[20, -111], [31, -99], [29, -90], [34, -76]],
    [[54, -70], [68, -66], [79, -69], [93, -65]],
    [[-75, 41], [-51, 61], [-39, 60], [-22, 76], [11, 71], [28, 89], [51, 90], [74, 106], [117, 95], [139, 124]],
  ]) {
    const branch = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const width = points.length > 5 ? 6.8 : 3;
    ribbon(root, branch, width, p.track, groundHeight, 0.02, 'creek');
    for (const point of branch.getSpacedPoints(Math.ceil(branch.getLength() / 2))) {
      const x = point.x + (farRandom() - .5) * width * 2.7, z = point.z + (farRandom() - .5) * width * 2.7;
      if ((x > 35 && x < 84 && Math.abs(z) < 60) || nearRoad(x, z, 5)) continue;
      shrub(x, z, .46 + farRandom() ** 2 * 1.85);
    }
  }
  const stationTrack = new THREE.CatmullRomCurve3([[42, 77], [72, 87], [94, 73], [125, 85], [153, 107], [179, 102]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  ribbon(root, stationTrack, 2.6, p.track, groundHeight, 0.03, 'track');
  // Soft, irregular gravel fans and runoff washes interrupt the red soil.
  const washMaterial = new THREE.MeshStandardMaterial({ color: '#d5bd99', map: contact.map, transparent: true, depthWrite: false, roughness: 1 });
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
  ribbon(root, creek, 5.7, p.track, groundHeight, 0.035, 'creek');
  for (let i = 0; i < 230; i++) {
    const at = creek.getPointAt(chips()), x = at.x + (chips() - .5) * 4.5, z = at.z + (chips() - .5) * 4.5;
    if (trailDistance(x, z) > 1.45) stone(x, z, .05 + chips() ** 2 * .27, i % 3 ? p.pale : p.gravel);
  }
  const grass = spinifexGeometry();
  const keepClear = (x: number, z: number) => Math.hypot(x - 19, z - 3) < 5 || outback.leaves.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 1.8) || x > 35 || nearRoad(x, z, 4.3) || trailDistance(x, z) < 1.9 ||
    (Math.abs(x - 19) < 10 && Math.abs(z + 8) < 8) || (Math.abs(x - 8) < 13 && Math.abs(z - 33) < 8) ||
    Math.hypot(x + 29, z - 19) < 5;
  for (let i = 0; i < 3500; i++) {
    const x = rand() * 175 - 105, z = rand() * 160 - 83;
    if (keepClear(x, z) || Math.sin(x * 0.21 + Math.sin(z * 0.1) * 2) * Math.cos(z * 0.18) < -0.1) continue;
    const scale = 0.42 + rand() * 0.8;
    scenery.add(grass, p.spinifex, [x, groundHeight(x, z), z], [scale, scale, scale], [0, rand() * TAU, 0]);
    if (i % 3 === 0) shrub(x, z, .35 + farRandom() * .67);
    if (i % 4 === 1) {
      for (let n = 0; n < 2; n++) {
        const tx = x + chips() * 1.6 - .8, tz = z + chips() * 1.6 - .8, size = .4 + chips() * .65;
        scenery.add(grass, p.spinifex, [tx, groundHeight(tx, tz), tz], [size, size, size], [0, chips() * TAU, 0]);
      }
    }
    if (i % 4 === 0) stone(x + 0.8, z, 0.13 + rand() * 0.17, p.gravel);
  }
  // Distant scrub comes in loose islands, leaving all airport ground unobstructed.
  for (let i = 0; i < 2600; i++) {
    const x = farRandom() * 350 - 145, z = farRandom() * 310 - 155;
    if ((x > -85 && x < 84 && Math.abs(z) < 63) || nearRoad(x, z, 5)) continue;
    if (Math.sin(x * .12 + z * .023) * Math.cos(z * .11) < .06) continue;
    const h = .5 + farRandom() ** 3 * 1.85;
    shrub(x, z, h);
    if (i % 3 === 0) shrub(x + 1, z + 1.1, h * .65);
  }
  distantScenery.finish(root, false);
  for (let i = 0; i < 47; i++) {
    const x = i < 12 ? -16 + rand() * 17 : -88 + rand() * 113;
    const z = i < 12 ? -49 + rand() * 21 : -63 + rand() * 124;
    if (keepClear(x, z)) continue;
    const y = groundHeight(x, z), height = 3 + rand() * 3.5, lean = (rand() - 0.5) * 1.3;
    const fork = x + lean * .55, bend = z + Math.sin(x) * .24;
    scenery.beam(p.bark, [x, y - .08, z], [fork, y + height * .4, bend], .23);
    scenery.beam(p.bark, [fork, y + height * .38, bend], [x + lean, y + height * .61, z + .2], .16);
    for (let b = 0; b < 6; b++) {
      const angle = b * 2.4, spread = 1.1 + rand(), tx = x + lean + Math.sin(angle) * spread, tz = z + Math.cos(angle) * spread, ty = y + height * (0.72 + rand() * 0.27);
      const elbow = (tx + fork) * .5 + Math.sin(b + x) * .27, ez = (tz + bend) * .5, ey = ty - height * (.12 + .09 * Math.cos(angle));
      scenery.beam(p.bark, [fork, y + height * .39, bend], [elbow, ey, ez], .105);
      scenery.beam(p.bark, [elbow, ey, ez], [tx, ty, tz], .067);
      scenery.beam(p.bark, [elbow, ey, ez], [tx + .47, ty + .26, tz - .42], .038);
      for (let n = 0; n < 29; n++) {
        const lx = tx + (rand() - 0.5) * 1.8, lz = tz + (rand() - 0.5) * 1.5, ly = ty + (rand() - 0.5) * 0.8;
        scenery.add(leaf, p.foliage, [lx, ly, lz], [.94, .86, 1], [(rand() - .5) * 2.5, rand() * TAU, rand() - .5]);
      }
    }
    treeObstacles.push({ x, z, radius: 2.5, minY: height * 0.55, maxY: height + 0.5, trunkRadius: 0.22, climbHeight: height * 0.55, canopyHeight: height * 0.8 });
  }
  leaf.dispose(); crown.dispose(); shadePatch.dispose(); grass.dispose();

  function box(m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    scenery.box(m, [x, groundHeight(x, z) + y, z], [sx, sy, sz]);
  }
  function sign(text: string, width: number, height: number, bg = '#62432c', ink = '#fff0ce') {
    const canvas = document.createElement('canvas'), w = canvas.width = width > 3 ? 1024 : 512;
    const h = canvas.height = Math.round(w * height / width);
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink; ctx.lineWidth = h * .035; ctx.strokeRect(h * .08, h * .08, w - h * .16, h * .84);
    ctx.fillStyle = ink; ctx.font = 'bold ' + Math.round(h * .68) + 'px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h * .53, w - h * .48);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 1 }));
  }
  function label(text: string, x: number, y: number, z: number, width: number, height: number, yaw = 0, bg?: string) {
    const mesh = sign(text, width, height, bg);
    mesh.position.set(x, groundHeight(x, z) + y, z); mesh.rotation.y = yaw; root.add(mesh);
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
  const roofY = groundHeight(19, -9) + 3.17;
  for (let x = 13.6; x < 24.5; x += .28) scenery.box(p.rust, [x, roofY, -9], [.035, .045, 5.9]);
  scenery.box(p.red, [19, groundHeight(19, -5.3) + 2.7, -5.3], [11, 0.15, 2.9], [0.1, 0, 0]);
  for (const x of [13.8, 17, 21, 24.2]) box(p.rust, x, 1.3, -4, 0.12, 2.6, 0.12);
  // The canopy fascia faces the stop. A second painted sign faces arrivals.
  const canopyY = groundHeight(19, -1.5) + 2.94;
  scenery.box(p.red, [19, canopyY, -1.5], [9.12, .45, 2.72]);
  scenery.box(p.yellow, [19, canopyY - .19, -1.5], [9.16, .08, 2.77]);
  const fascia = sign('RED EARTH ROADHOUSE', 6.1, .62, '#903629');
  fascia.position.set(19, canopyY + .08, -.105); root.add(fascia);
  box(p.red, 24.05, 2.25, -9, .1, .86, 4.62);
  label('ROADHOUSE', 24.11, 2.25, -9, 4.54, .78, Math.PI / 2, '#903629');
  for (const z of [-10.4, -8.9]) {
    box(p.dark, 24.04, 1.2, z, .08, .72, 1.16);
    for (let i = 0; i < 5; i++) box(p.iron, 24.1, .91 + i * .14, z, .08, .045, 1.12);
  }
  for (const x of [14, 24]) box(p.iron, x, 1.53, -6.58, .13, 3.06, .16);
  box(p.glass, 19, 1.59, -6.38, .84, .88, .05);
  box(p.iron, 19.42, .97, -6.34, .08, .22, .05);
  for (const x of [16, 22]) {
    box(p.white, x, 0.8, -1.4, 0.75, 1.6, 0.6); box(p.red, x, 0.35, -1.4, 0.8, 0.7, 0.64);
    box(p.dark, x, 1.13, -1.065, 0.52, 0.35, 0.04);
    box(p.white, x, .07, -1.4, 1.5, .14, 1.05);
    label(x === 16 ? 'DIESEL' : 'ULP 91', x, 1.46, -1.085, .68, .18, 0, x === 16 ? '#22544b' : '#96312b');
    for (const y of [1.08, 1.2]) box(p.iron, x, y, -1.04, .36, .065, .02);
    const base = groundHeight(x, -1.4);
    for (const side of [-1, 1]) {
      const hose = new THREE.CatmullRomCurve3([[.37, 1.36, -1.44], [.63, 1.18, -1.41], [.65, .32, -1.25], [.47, .34, -1.1], [.42, .92, -1.12]]
        .map(([dx, y, z]) => new THREE.Vector3(x + side * dx, base + y, z)));
      const tube = new THREE.TubeGeometry(hose, 12, .029, 5);
      scenery.add(tube, p.tyre); tube.dispose();
      box(p.dark, x + side * .415, .94, -1.12, .085, .23, .095);
      box(p.yellow, x + side * .415, 1.05, -1.12, .105, .075, .115);
    }
  }
  for (const x of [14.8, 23.2]) {
    box(p.rust, x, 1.4, -1.5, .14, 2.8, .14);
    box(p.yellow, x, .33, -1.5, .2, .66, .2);
    box(p.dark, x, .49, -1.5, .21, .09, .21);
  }
  for (const x of [16, 20]) {
    box(p.cream, x, 1, -15, 3.1, 2, 3.2); box(p.iron, x, 2.08, -15, 3.5, 0.12, 3.7);
    box(p.dark, x, 1.15, -13.36, 0.8, 1.65, 0.06);
    colliders.push({ kind: 'box', id: `outback-cabin-${x}`, center: [x, -15], halfSize: [1.55, 1.6] });
  }
  for (let i = 0; i < 3; i++) {
    box(p.rust, 15 + i * 3.5, 0.7, -4.6, 1.5, 0.12, 0.65);
    for (const dx of [-0.55, 0.55]) box(p.dark, 15 + i * 3.5 + dx, 0.36, -4.6, 0.08, 0.72, 0.5);
  }
  box(p.rust, 28.5, 2.12, -1, .17, 4.24, .17);
  box(p.rust, 28.5, 4.1, -1, 4.08, .88, .18);
  label('FUEL • FOOD • REST', 28.5, 4.1, -.89, 4, .83);
  label('DIESEL • ULP 91', 28.5, 4.1, -1.11, 4, .83, Math.PI);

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
  const fan = new Scenery();
  const brace = new THREE.TorusGeometry(1.14, .021, 4, 32);
  fan.add(brace, p.rust, [0, 0, -.035]); brace.dispose();
  fan.cylinder(p.rust, [0, 0, 0], 0.18, 0.35, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    fan.beam(p.iron, [0, 0, 0], [Math.sin(a) * 1.65, Math.cos(a) * 1.65, 0], 0.018);
    fan.box(p.iron, [Math.sin(a) * 1.25, Math.cos(a) * 1.25, 0], [0.3, 0.85, 0.035], [0.12, 0.25, -a]);
  }
  fan.finish(rotor);
  scenery.beam(p.rust, [wx, wy + 6.4, wz], [wx, wy + 6.4, wz - 2.6], 0.05);
  box(p.iron, wx, 6.4, wz - 2.4, 0.04, 0.8, 1.1);
  const tankY = groundHeight(-24, 18), tank = new THREE.CylinderGeometry(1.8, 1.8, 2.3, 32);
  scenery.add(tank, p.iron, [-24, tankY + 1.15, 18]);
  const ring = new THREE.TorusGeometry(1.8, .022, 4, 32);
  for (let y = .16; y < 2.32; y += .18) scenery.add(ring, p.iron, [-24, tankY + y, 18], [1, 1, 1], [Math.PI / 2, 0, 0]);
  scenery.beam(p.rust, [-25.87, tankY, 18], [-25.87, tankY + 2.55, 18], .055);
  scenery.beam(p.rust, [-25.87, tankY + 2.55, 18], [-25.36, tankY + 2.55, 18], .055);
  ring.dispose(); tank.dispose();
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
  label('OPAL RIDGE WORKS', 14, 3.17, 32.41, 6.5, .68, Math.PI);
  for (let y = .2; y < 2.8; y += .27) box(p.iron, 14, y, 32.67, 5.8, .035, .05);
  for (const x of [10.97, 17.03]) {
    box(p.yellow, x, .73, 32.63, .18, 1.46, .17);
    for (const y of [.47, .84, 1.21]) box(p.dark, x, y, 32.53, .18, .13, .03);
  }
  colliders.push({ kind: 'box', id: 'outback-opal-workshop', center: [14, 35], halfSize: [4.5, 2.25] });
  for (const [x, z, size] of [[-2, 35, 2.8], [-4, 40, 3.4], [2, 42, 2.2]]) {
    stone(x, z, size, p.pale);
    for (let i = 0; i < 18; i++) stone(x + (chips() - .5) * size * 1.9, z + (chips() - .5) * size * 1.6, size * (.08 + chips() * .27), p.pale);
  }
  rubble.dispose();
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
  for (let x = -1.5; x <= 1.5; x += .6) dump.box(p.yellow, [x, 2.3, -2.81], [.095, 1.24, .15]);
  for (const x of [-1.42, 1.42]) {
    dump.box(p.dark, [x, 1.48, -2.64], [.52, .25, .18]);
    dump.box(p.red, [x, 1.48, -2.745], [.38, .15, .05]);
  }
  dump.box(p.iron, [0, 2.94, -2.65], [3.5, .06, .26]);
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

  const warning = sign('ROAD TRAIN', 1.53, .29, '#ffcc31', '#1e211d');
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
      warning.position.set(0, .69, 2.664); group.add(warning);
      for (const side of [-1, 1]) {
        truck.beam(p.iron, [.45 * side, .7, 2.6], [.45 * side, 1.5, 2.6], .035);
        truck.beam(p.iron, [.45 * side, .91, 2.6], [.94 * side, .91, 2.6], .03);
        truck.beam(p.iron, [.45 * side, 1.28, 2.6], [.94 * side, 1.28, 2.6], .03);
        truck.box(p.cream, [.913 * side, 1.2, .23], [.035, .084, 1.69]);
        truck.box(p.cream, [.806 * side, 1.2, 1.74], [.03, .084, 1.2]);
        truck.cylinder(p.dark, [.96 * side, 3.04, -.9], .068, .055);
        truck.cylinder(p.iron, [.96 * side, 1.51, -.9], .097, 1.31);
      }
      truck.box(p.iron, [0, 0.68, 2.5], [2.08, 0.22, 0.18]);
      truck.box(p.dark, [0, 1.15, 2.4], [0.82, 0.65, 0.08]);
      for (let i = 0; i < 8; i++) truck.box(p.iron, [-0.35 + i * 0.1, 1.15, 2.45], [0.025, 0.58, 0.035]);
      for (const x of [-0.94, 0.94]) truck.beam(p.iron, [x, 0.65, 2.6], [x, 1.5, 2.6], 0.045);
      truck.beam(p.iron, [-0.94, 1.5, 2.6], [0.94, 1.5, 2.6], 0.045);
    } else {
      truck.box(p.cream, [0, 1.65, 0], [1.95, 1.65, 5.5]);
      truck.box(p.rust, [0, 2.5, 0], [2.02, 0.13, 5.6]);
      for (let z = -2.6; z < 2.7; z += .52) truck.box(p.red, [0, 2.571, z], [2, .024, .057]);
      truck.box(p.dark, [0, 1.65, -2.759], [.047, 1.62, .038]);
      if (unit === 3) {
        const rear = warning.clone(); rear.position.set(0, 1.72, -2.87); rear.rotation.y = Math.PI; group.add(rear);
      }
      for (const side of [-1, 1]) {
        truck.box(p.iron, [side * .59, 1.66, -2.795], [.045, 1.56, .055]);
        truck.box(p.dark, [side * .52, 1.2, -2.832], [.21, .052, .045]);
        truck.box(p.yellow, [side * .81, .67, -2.874], [.18, .09, .04]);
        for (let y = 1; y < 2.5; y += .64) truck.box(p.iron, [side * .89, y, -2.79], [.17, .09, .045]);
        for (let z = -2.6; z < 2.7; z += 0.32) truck.box(p.iron, [side * 0.99, 1.65, z], [0.045, 1.6, 0.035]);
        truck.box(p.red, [side * 1.01, 1.0, 0], [0.04, 0.12, 5.4]);
        for (let z = -2.4; z < 2.5; z += 0.9) truck.box(p.yellow, [side * 1.025, 0.85, z], [0.045, 0.08, 0.14]);
      }
      truck.beam(p.dark, [0, 0.55, 2.7], [0, 0.55, 3.9], 0.09);
      truck.box(p.red, [0, 0.62, -2.83], [1.8, 0.15, 0.05]);
    }
    for (const z of unit ? [-2.14, -1.2, -.26] : [-1.78, -.84, 1.6]) for (const side of [-1, 1]) {
      wheelMounts.push({ vehicle: group, x: side * 0.92, z });
      if (z < -1.7 || z > 0) truck.box(p.tyre, [side * 0.91, 0.56, z - 0.51], [0.36, 0.6, 0.04]);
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

function ribbon(root: THREE.Group, curve: THREE.CatmullRomCurve3, width: number, mat: THREE.Material, height: (x: number, z: number) => number, lift: number, kind: 'road' | 'shoulder' | 'track' | 'creek' = 'road') {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [], colors: number[] = [];
  const length = curve.getLength(), count = Math.ceil(length / (kind === 'creek' ? 0.9 : 1.05));
  const across = { road: 10, shoulder: 5, track: 8, creek: 6 }[kind], stride = across + 1;
  const rand = random(count), color = new THREE.Color();
  for (let i = 0; i <= count; i++) {
    const t = i / count, point = curve.getPointAt(t), tangent = curve.getTangentAt(t);
    const bank = kind === 'creek' ? 1 + 0.21 * Math.sin(i * 0.3) + 0.15 * Math.sin(i * 0.71) : 1;
    for (let col = 0; col <= across; col++) {
      const side = col / across * 2 - 1, edge = Math.abs(side);
      const spread = kind === 'road' ? 0 : (rand() - .5) * (kind === 'creek' ? .18 : .1);
      // End each gravel verge at the bitumen. A second full-width strip
      // under the road breaks through the depth buffer from the aircraft.
      const offset = kind === 'shoulder' ?
        Math.sign(side) * (edge < .4 ? 2.69 : (edge < .8 ? 3.22 : width * .5) + spread * 3) :
        (side + spread) * width * .5 * bank;
      const x = point.x + tangent.z * offset, z = point.z - tangent.x * offset;
      positions.push(x, height(x, z) + lift, z);
      uvs.push(offset * .25, t * length * .25);
      if (kind === 'road') {
        // Sun-bleached aggregate at the edges and two worn wheel paths per lane.
        const tint = edge === 1 ? '#ffcdab' : (col === 1 || col === 4 || col === 6 || col === 9) ? '#dededf' : '#ffffff';
        color.set(tint).multiplyScalar(.92 + rand() * .16).toArray(colors, colors.length);
        colors.push(1);
      } else {
        const fade = kind === 'shoulder' ? 1 : THREE.MathUtils.smoothstep(Math.min(i, count - i), 0, 3);
        const tint = kind === 'creek' ? (edge > .6 ? '#b38159' : '#ffe0ab') :
          kind === 'track' ? (edge === .5 ? '#efc794' : '#ae764f') : '#e5ac7c';
        color.set(tint).multiplyScalar(.75 + rand() * .45).toArray(colors, colors.length);
        colors.push(edge === 1 ? 0 : fade * (.64 + rand() * .36));
      }
    }
    if (i < count) for (let col = 0; col < across; col++) {
      if (kind === 'shoulder' && col === 2) continue;
      const a = i * stride + col; indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; root.add(mesh);
}

// Successive hard beds stand proud of softer, eroded seams. The entire
// stack shares the same joints, so gullies cut down through several beds.
function sandstone(rx: number, rz: number, height: number, seed: number) {
  const geo = new THREE.BufferGeometry(), positions: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [];
  const rand = random(935 * seed), shade = new THREE.Color();
  const sections = seed > 20 ? 16 : seed > 14 ? 32 : 64, stride = sections + 1;
  const faces = Array.from({ length: sections }, () => rand());
  const scarp = seed % 4, taper = [0.26, 0.04, -0.08, 0.17][scarp];
  const bedding = [0.32, 0.14, 1, 0.75][scarp] * (seed > 8 && seed < 21 ? .68 : 1), ironstone = new THREE.Color('#be6441');
  // Normalised elevation, radius and exposed stone colour, from scree to cap.
  const beds: [number, number, string][] = [
    [-0.09, 1.04, '#a86643'], [0.09, 0.93, '#cb784e'], [0.21, 0.8, '#ac593b'],
    [0.26, 0.78, '#8b432e'], [0.28, 0.79, '#d97b4d'], [0.37, 0.76, '#df8a58'],
    [0.4, 0.69, '#bd6741'], [0.52, 0.66, '#92432e'], [0.545, 0.69, '#c96840'],
    [0.62, 0.67, '#e88a54'], [0.68, 0.62, '#ad563c'], [0.72, 0.58, '#883f31'],
    [0.745, 0.61, '#d4784b'], [0.88, 0.6, '#de8551'], [0.91, 0.57, '#a4543a'],
    [0.925, 0.59, '#de8655'], [0.98, 0.55, '#efac71'], [1, 0.44, '#dd9060'],
    [1, 0.2, '#ce8352'], [1, 0, '#dc955e'],
  ];
  for (const [row, [t, width, tint]] of beds.entries()) {
    for (let i = 0; i <= sections; i++) {
      const j = i % sections, a = TAU * j / sections, cx = Math.cos(a), cz = Math.sin(a);
      const block = 1 / Math.pow(cx ** 6 + cz ** 6, 1 / 6);
      const joint = Math.max(0, faces[j] - 0.75) * 4;
      const lobe = Math.sin(3 * a + seed) * 0.06 + Math.sin(7 * a - seed) * 0.048;
      const rim = Math.min(1, width * 2.5);
      const dip = Math.sin(a + seed * 1.8);
      const notch = Math.max(0, Math.cos(a * 2 + seed) + 0.16) ** 3;
      const slope = [0.26, 0.16, 0.045, 0.09][scarp] * dip - (0.16 - scarp * 0.036) * notch;
      const edge = 1 + lobe + (faces[j] - 0.5) * 0.06 - joint * (0.04 + 0.14 * t);
      const face = 0.73 + 0.3 * (1 - t) ** 4 - 0.11 * t;
      const profile = THREE.MathUtils.lerp(Math.min(face, width * 1.22), width, bedding);
      const r = (profile - taper * t * rim) * edge * block;
      const x = cx * r + Math.sin(seed) * t * 0.14, z = cz * r + Math.cos(seed) * t * 0.1;
      const y = t * (0.91 + slope * rim) + rim * (0.015 * Math.sin(a * 5 + seed + t * 4) + 0.017 * (faces[j] - 0.5));
      positions.push(x * rx, Math.min(1, y) * height, z * rz);
      if (t === 1) uvs.push(x * rx / 8, z * rz / 8);
      else uvs.push(i / sections * Math.ceil((rx + rz) * .23), t * height / 11 + seed * .27);
      shade.set(tint).lerp(ironstone, 0.84 - bedding * 0.62).multiplyScalar(1 + rim * (0.3 * (faces[j] - 0.5) - 0.55 * joint + lobe)).toArray(colors, colors.length);
      if (row > 0 && i < sections) {
        const k = (row - 1) * stride + i;
        indices.push(k, k + stride, k + 1);
        if (row < beds.length - 1) indices.push(k + 1, k + stride, k + stride + 1);
      }
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices); geo.computeVertexNormals(); return geo;
}

// A spray of drooping lance-shaped gum leaves, or a whole clump of low scrub.
// Cut-out cards keep the ragged canopy edges cheap enough for the flight view.
function foliageTexture(scrub: boolean) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!, rand = random(scrub ? 34 : 41);
  ctx.fillStyle = 'rgba(115,130,85,.03)'; ctx.fillRect(0, 0, 128, 128);
  const leaves = scrub ? ['#909470', '#c9cfb1', '#bec494', '#ede7c1'] : ['#61734e', '#7e916b', '#92a47d', '#b6c29b'];
  for (let i = 0; i < (scrub ? 29 : 9); i++) {
    const x = 16 + rand() * 96, y = 14 + rand() * (scrub ? 68 : 40) + Math.abs(x - 64) * .46;
    ctx.strokeStyle = scrub ? '#796443' : '#766345'; ctx.lineWidth = scrub ? 1.6 : 1.2;
    ctx.beginPath(); ctx.moveTo(64, scrub ? 128 : 36); ctx.lineTo(x, y); ctx.stroke();
    for (let j = 0; j < (scrub ? 23 : 11); j++) {
      const dx = (rand() - .5) * 29, dy = (rand() - .5) * 27;
      ctx.fillStyle = leaves[Math.floor(rand() * leaves.length)];
      ctx.beginPath(); ctx.ellipse(x + dx, y + dy + (scrub ? 0 : 10), scrub ? 2.6 : 2.1, scrub ? 5.5 : 10 + rand() * 7, -dx * .044, 0, TAU); ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map;
}

function crossingSign() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffbf24'; ctx.strokeStyle = '#262720'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(128, 6); ctx.lineTo(250, 128); ctx.lineTo(128, 250); ctx.lineTo(6, 128); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#202320';
  ctx.fill(new Path2D('M35 146 Q64 148 97 123 Q105 111 124 111 Q144 110 155 86 L149 65 L162 79 L164 63 L170 80 L187 88 Q188 96 172 94 L164 110 L179 127 L177 137 L171 128 L157 121 Q147 130 134 134 L145 148 L121 173 L146 184 L147 190 L107 180 L127 152 L104 139 Q65 155 35 146Z'));
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.46, 1.46), new THREE.MeshStandardMaterial({ map, alphaTest: .5, side: THREE.DoubleSide }));
}

function spinifexGeometry() {
  const rand = random(91), positions: number[] = [], colors: number[] = [];
  const palette = ['#9b9860', '#c4b77b', '#807e4c', '#d5c28b'].map(c => new THREE.Color(c));
  for (let i = 0; i < 42; i++) {
    const angle = i * 2.4, spread = .09 + rand() * .51, length = .7 - spread * .73 + (rand() - .5) * .2;
    const x = Math.cos(angle), z = Math.sin(angle), width = .036;
    positions.push(x * .14 - z * width, 0, z * .14 + x * width, x * .14 + z * width, 0, z * .14 - x * width, x * spread, length, z * spread);
    for (let j = 0; j < 3; j++) palette[j === 2 ? i % palette.length : 2].toArray(colors, colors.length);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeVertexNormals(); return geo;
}

function desertTexture(rock = false) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = rock ? 256 : 512;
  const ctx = canvas.getContext('2d')!, rand = random(rock ? 411 : 913);
  ctx.fillStyle = rock ? '#c69d7a' : '#dcc0a0'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!rock) {
    // Gravel pavements alternate with wind-combed sand. Wrap each patch at the tile edge.
    for (let i = 0; i < 540; i++) {
      const x = rand() * 512, y = rand() * 512, spread = 4 + rand() * 34;
      const shade = i % 3 ? 'rgba(97,57,34,.18)' : 'rgba(255,235,196,.45)';
      for (let j = 0; j < 45; j++) {
        const dx = (rand() + rand() - 1) * spread;
        const px = (x + dx + 512) % 512, py = (y + dx * .26 + (rand() - .5) * spread * .57 + 512) % 512;
        ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(px, py, .6 + rand() * 2.6, .3 + rand() * 1.1, .26, 0, TAU); ctx.fill();
        if (j % 7 === 0) {
          ctx.fillStyle = 'rgba(68,41,28,.38)'; ctx.fillRect(px, py, 2.4, 1.8);
          ctx.fillStyle = 'rgba(255,240,209,.53)'; ctx.fillRect(px + .5, py - 1, 2.3, 1.1);
        }
      }
    }
    ctx.scale(2, 2);
  }
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = i % 3 ? `rgba(70,41,24,${0.03 + rand() * 0.12})` : `rgba(255,235,195,${0.05 + rand() * 0.23})`;
    ctx.fillRect(rand() * 256, rand() * 256, 0.6 + rand() * 2.2, 0.5 + rand() * 1.6);
  }
  if (rock) {
    for (let i = 0; i < 230; i++) {
      const x = rand() * 256, y = rand() * 256, length = 8 + rand() * 75;
      ctx.strokeStyle = i % 3 ? 'rgba(76,32,24,.26)' : 'rgba(252,176,119,.38)';
      ctx.lineWidth = 0.5 + rand() * 2.4;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 1; j <= 5; j++) ctx.lineTo(x + length * j / 5, y + rand() * 2.1);
      ctx.stroke();
      if (i % 7 === 0) {
        ctx.strokeStyle = 'rgba(70,31,26,.37)'; ctx.lineWidth = .85;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 9); ctx.lineTo(x + 1, y + 13); ctx.lineTo(x + 2, y + 18 + rand() * 14); ctx.stroke();
      }
    }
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
