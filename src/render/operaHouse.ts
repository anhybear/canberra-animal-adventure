import * as THREE from 'three';
import { material, random, type Collider, type Scenery } from './world';

type Point = THREE.Vector3;
type Surface = (u: number, v: number) => Point;
type Rib = (t: number) => Point;
const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix = (a: Point, b: Point, t: number) => a.clone().lerp(b, t);
const deck = 1.38;
const stepStart = -10.85, stepEnd = -14.65;

export function podiumHeight(x: number, z: number) {
  if (x < 10.05 || x > 21.62 || z < -24 || z > stepStart) return .12;
  const t = THREE.MathUtils.clamp((z - stepStart) / ((x < 13.35 ? -12.6 : stepEnd) - stepStart), 0, 1);
  return THREE.MathUtils.lerp(.12, deck, t);
}

// The roof is clipped from a sphere. Its centre lies on the perpendicular
// through the three corners' circumcentre, on the inside of the vault.
function shell(foot: Point, peak: Point, tail: Point, radius: number): Surface {
  const a = peak.clone().sub(foot), b = tail.clone().sub(foot);
  const normal = a.clone().cross(b);
  const offset = b.clone().multiplyScalar(a.lengthSq()).addScaledVector(a, -b.lengthSq())
    .cross(normal).multiplyScalar(.5 / normal.lengthSq());
  if (normal.x * foot.x < 0) normal.negate();
  const centre = foot.clone().add(offset).addScaledVector(normal.normalize(), -Math.sqrt(radius ** 2 - offset.lengthSq()));
  const axis = point(0, centre.y, centre.z);
  const ridgeRadius = peak.distanceTo(axis);
  return (u, v) => {
    // A plane through the hall centreline cuts the ridge. Each radial rib
    // follows a great circle from the same springing point to that ridge.
    const ridge = mix(peak, tail, u).sub(axis).setLength(ridgeRadius).add(axis);
    return mix(foot, ridge, v).sub(centre).setLength(radius).add(centre);
  };
}

function roofTiles() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const c = canvas.getContext('2d')!, rand = random(249);
  c.fillStyle = '#bdbab4';
  c.fillRect(0, 0, 512, 768);
  // Herringbone tile lids radiate out from each foot. Wider joints stay
  // visible from the ferry while the small tiles blend away with distance.
  for (let x = 0; x < 512; x += 32) {
    c.fillStyle = '#a9a8a2';
    c.fillRect(x, 0, 1.85, 768);
    for (let y = 0; y <= 768; y += 9) {
      for (let j = 0; j < 2; j++) {
        c.save();
        c.translate(x + 16, y);
        c.transform(j ? 1 : -1, -.52, 0, 1, 0, 0);
        c.fillStyle = rand() > .5 ? '#f2efe7' : '#f9f8ef';
        c.fillRect(0, 0, 15, 8);
        if ((y / 9) % 10 === 0) {
          c.fillStyle = '#adaba3';
          c.fillRect(0, 0, 15, 2.5);
        }
        c.restore();
      }
    }
  }
  // Deepen the joints beside the edge beams and at the springings.
  const shadow = c.createLinearGradient(0, 0, 0, 768);
  shadow.addColorStop(0, 'rgba(99,71,43,.04)');
  shadow.addColorStop(.6, 'rgba(99,71,43,0)');
  shadow.addColorStop(1, 'rgba(99,71,43,.32)');
  c.fillStyle = shadow;
  c.fillRect(0, 0, 512, 768);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ color: '#fffbf6', map: texture, roughness: .48, side: THREE.DoubleSide });
}

// Each hall is authored along its own longitudinal axis, harbour to forecourt.
// Both sides share a ridge but have their own spherical centre.
export function addOperaHouse(batch: Scenery, colliders: Collider[], pavers: THREE.Texture) {
  const tiles = roofTiles();
  const ivory = material('#fff5e5', .54), reveal = material('#a59480');
  const bronze = material('#544037', .44), trim = material('#a58b69', .44);
  // Reflected sky above the warm light of the foyers. This is shared by
  // all faceted panes and leaves the highlights to the environment map.
  const glass = document.createElement('canvas');
  glass.width = 32; glass.height = 128;
  const g = glass.getContext('2d')!;
  const tint = g.createLinearGradient(0, 0, 0, 128);
  tint.addColorStop(0, '#172932');
  tint.addColorStop(.44, '#345964');
  tint.addColorStop(.68, '#253a41');
  tint.addColorStop(.78, '#673e28');
  tint.addColorStop(.88, '#85583c');
  tint.addColorStop(1, '#352e2b');
  g.fillStyle = tint;
  g.fillRect(0, 0, 32, 128);
  const glassMap = new THREE.CanvasTexture(glass);
  glassMap.colorSpace = THREE.SRGBColorSpace;
  const glazing = new THREE.MeshStandardMaterial({ map: glassMap, roughness: .28, metalness: .12 });
  const shade = material('#1a2121', .6);
  const granite = material('#bc937b'), sandstone = material('#d3aa8b'), ledge = material('#e6c7ac');
  for (const m of [granite, sandstone]) {
    m.map = pavers;
    m.color.multiplyScalar(1.5);
    m.userData.worldUVScale = .75;
  }
  for (const m of [ivory, reveal, glazing, shade, bronze, granite, sandstone, ledge]) m.side = THREE.DoubleSide;

  // Bake the roof, glass facets and trims into the same material batches
  // as the harbour, so individual panels never become separate draw calls.
  function patch(mat: THREE.Material, columns: number, rows: number, surface: Surface) {
    const positions: number[] = [], uv: number[] = [], faces: number[] = [];
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const u = i / columns, v = j / rows;
        const p = surface(u, v);
        positions.push(p.x, p.y, p.z);
        uv.push(u, v);
        if (i && j) {
          const b = positions.length / 3 - 1, a = b - columns - 2;
          faces.push(a, a + 1, b, b, b - 1, a);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    g.computeVertexNormals();
    batch.add(g, mat);
    g.dispose();
  }

  // The narrow glazing bars meet at their ends. A hollow square section
  // avoids drawing hidden caps at every bend in the roof.
  const bar = new THREE.CylinderGeometry(1, 1, 1, 4, 1, true);
  function seam(mat: THREE.Material, rib: Rib, n: number, r: number) {
    let a = rib(0);
    for (let j = 1; j <= n; j++) {
      const b = rib(j / n);
      batch.beam(mat, a.toArray(), b.toArray(), r, bar);
      a = b;
    }
  }

  function hall(x: number, z: number, angle: number, scale: number, tiers: number) {
    const small = tiers === 0;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const place = (p: Point) => point(x + scale * (p.x * cos + p.z * sin), deck + scale * p.y, z + scale * (p.z * cos - p.x * sin));
    const ribWidth = .024 * scale;
    if (!small) {
      // The concert hall steps out in three tiers. Next door the stage sits
      // over one tall wall with a ribbon window just below the roof.
      const terrace = (w: number, bottom: number, top: number, front: number, mat: THREE.Material) => {
        const c = place(point(0, ((top + bottom) / 2 - deck) / scale, (front + 5.8) / 2));
        batch.box(mat, c.toArray(), [w * scale, top - bottom, (5.8 - front) * scale], [0, angle, 0]);
      };
      for (let i = 0; i < tiers; i++) {
        const width = 4.68 - i * .15, front = -1.62 + i * .285;
        const start = i ? i * .41 + .12 : .12;
        const stop = i === tiers - 1 ? deck : .12 + (i + 1) * .41;
        terrace(width - .16, start, start + .145, front + .075, glazing);
        terrace(width, start + .145, stop, front, sandstone);
        terrace(width + .052, stop - .05, stop + .007, front - .025, ledge);
        for (let j = 1; j < 16; j++) {
          const p = place(point(width * (j / 16 - .5), (start + .073 - deck) / scale, front + .06));
          batch.box(bronze, p.toArray(), [.024, .146, .032], [0, angle, 0]);
        }
      }
      if (tiers === 1) {
        // The Joan Sutherland Theatre has a single high, vertically jointed
        // podium beneath the projecting upper window band.
        for (let j = 1; j < 20; j++) {
          const p = place(point(4.68 * (j / 20 - .5), (.72 - deck) / scale, -1.625));
          batch.box(reveal, p.toArray(), [.013, .912, .012], [0, angle, 0]);
        }
        const band = place(point(0, (1.22 - deck) / scale, -1.65));
        batch.box(shade, band.toArray(), [4.32 * scale, .097, .052], [0, angle, 0]);
        band.y += .07;
        batch.box(ledge, band.toArray(), [4.53 * scale, .049, .128], [0, angle, 0]);
      }
      // A bronze visor projects above the harbour-facing glass skirt.
      patch(bronze, 18, 1, (u, v) => place(point((u - .5) * 4.2, .01 + .18 * v,
        .81 - 1.96 * Math.sin(u * Math.PI) - .32 * v)));
      seam(trim, u => place(point((u - .5) * 4.2, .19, .49 - 1.96 * Math.sin(u * Math.PI))), 18, .016);
    }
    // Cut the north-facing arches at different stations. The last arch
    // faces the other way and meets its neighbour at the same ridge.
    const sections = small ? [
      [1.52, 0, 1.0, 1.96, 0, 1.21, 2.27],
      [1.53, 0, 3.34, 2.53, 5.0, 1.21, 2.27],
    ] : [
      // half span, upstand, foot station, crown height and station, rear ridge height and station
      [2.12, .54, .94, 2.54, -.49, 1.96, 2.80],
      [2.43, .24, 2.72, 3.67, 1.44, 2.83, 4.57],
      [2.64, 0, 4.94, 5.26, 3.27, 2.16, 7.77],
      [1.92, 0, 9.62, 3.10, 11.48, 2.16, 7.77],
    ];
    for (const side of [-1, 1]) {
      let lastBack: Rib | undefined;
      for (const [i, [w, y, s, h, tip, backH, backZ]] of sections.entries()) {
        const rear = i === sections.length - 1, facing = rear ? 1 : -1;
        const foot = point(w * side, y, s);
        const sail = shell(foot, point(0, h, tip), point(0, backH, backZ), small ? 4.75 : 7.75);
        const front = (t: number) => sail(0, t);
        // Concrete shoes carry the ribs on the edge of the podium.
        const pad = place(point(w * side * .98, y * .45 + .026, s));
        batch.box(reveal, pad.toArray(), [.19 * scale, (y + .079) * scale, .29 * scale], [0, angle, 0]);
        const back = (t: number) => sail(1, t);
        patch(tiles, 14, 18, (u, t) => place(sail(u, t)));
        if (side > 0) seam(bronze, u => place(sail(u, 1)), 13, ribWidth * .8);
        const lip = (t: number) => {
          const p = front(t);
          p.x *= .917;
          p.y -= .18 * t;
          p.z -= facing * (.17 - .1 * t);
          return p;
        };
        const inside = (t: number) => {
          const p = lip(t);
          p.x *= .958;
          p.z -= facing * (.12 + .29 * t);
          return p;
        };
        patch(ivory, 1, 17, (u, t) => place(mix(front(t), lip(t), u)));
        patch(reveal, 1, 17, (u, t) => place(mix(lip(t), inside(t), u)));
        seam(ivory, t => place(front(t)), 17, ribWidth * 1.4);
        seam(trim, t => place(inside(t)), 14, ribWidth * .87);
        seam(ivory, t => place(back(t)), 13, ribWidth);
        if (i === 0 || rear) {
          // Faceted bronze glass under each end arch folds back at the knees
          // and fans out over the harbour-facing terraces.
          const sill = (t: number) => point(side * w * .947 * Math.cos(t * Math.PI / 2), 0, s + facing * (Math.abs(s - tip) + .72) * Math.sin(t * Math.PI / 2));
          const knee = (t: number) => {
            const p = mix(sill(t), inside(t), .32);
            p.z -= facing * .97 * Math.sin(t * Math.PI / 2);
            return p;
          };
          const lintel = (t: number) => {
            const p = sill(t);
            p.y = .49 * Math.sin(t * Math.PI / 2);
            p.z += .055 * Math.sin(t * Math.PI / 2);
            return p;
          };
          if (rear) {
            // Recess the doors under the overhanging glass on the south.
            patch(shade, 13, 1, (t, v) => place(mix(sill(t), lintel(t), v)));
            seam(bronze, t => place(lintel(t)), 13, .052 * scale);
            for (let k = 0; k <= 13; k++) {
              const t = k / 13;
              batch.beam(trim, place(sill(t)).toArray(), place(lintel(t)).toArray(), .017 * scale, bar);
            }
          }
          for (const [a, b] of [[rear ? lintel : sill, knee], [knee, inside]]) {
            patch(glazing, 13, 3, (t, u) => place(mix(a(t), b(t), u)));
            for (let k = 0; k <= 13; k++) {
              const t = k / 13;
              batch.beam(bronze, place(a(t)).toArray(), place(b(t)).toArray(), ribWidth * .79, bar);
            }
            seam(trim, t => place(a(t)), 13, ribWidth * .69);
            for (const v of [1 / 3, 2 / 3]) seam(bronze, t => place(mix(a(t), b(t), v)), 13, ribWidth * .57);
          }
        }
        if (lastBack) {
          const ridge = lastBack(1);
          const joint = rear ? back : (t: number) => mix(foot, ridge, t);
          if (!rear) {
            patch(glazing, 1, 16, (u, t) => place(mix(inside(t), joint(t), u)));
            for (let k = 1; k < 16; k++) {
              const t = k / 16;
              batch.beam(bronze, place(inside(t)).toArray(), place(joint(t)).toArray(), .015 * scale, bar);
            }
            seam(ivory, t => place(joint(t)), 1, .042 * scale);
          }
          const edge = mix(lastBack(0), foot, .50);
          edge.y += small ? .38 : .57;
          edge.x *= .97;
          const valley = (t: number) => {
            const p = mix(edge, ridge, t);
            p.x += .14 * side * Math.sin(t * Math.PI);
            return p;
          };
          for (const rib of [lastBack, joint]) {
            patch(tiles, 6, 10, (u, t) => place(mix(rib(t), valley(t), u)));
            // Splayed webs either side of the joint cast a narrow shadow
            // along the tiled infill, including in the view from the quay.
            patch(ivory, 1, 10, (u, t) => {
              const p = mix(rib(t), valley(t), u * .14);
              p.x += .037 * side;
              return place(p);
            });
            const sill = rib(0);
            const pane = (u: number, t: number) => {
              const p = mix(sill, edge, u);
              p.y *= t;
              return place(p);
            };
            patch(glazing, 1, 1, pane);
            for (const u of [.2, .4, .6, .8]) batch.beam(bronze, pane(u, 0).toArray(), pane(u, 1).toArray(), .019 * scale, bar);
            seam(trim, u => pane(u, .66), 1, .02 * scale);
          }
          seam(ivory, t => place(valley(t)), 8, ribWidth * 1.3);
        }
        lastBack = back;
      }
    }
  }

  // Wide, shallow treads meet the forecourt. Both sides of the divide
  // use the same slope as the walking surface.
  const flagstones = new THREE.MeshStandardMaterial({ color: '#efc9af', map: pavers, roughness: .87 });
  flagstones.userData.worldUVScale = .51;
  batch.box(granite, [15.835, deck / 2, -19.325], [11.57, deck, 9.35]);
  batch.box(flagstones, [15.835, deck - .008, -19.325], [11.57, .035, 9.35]);
  batch.box(granite, [11.7, deck / 2, -13.625], [3.3, deck, 2.05]);
  for (const [left, right, end, count] of [[10.05, 13.35, -12.6, 12], [13.35, 21.62, stepEnd, 19]]) {
    const tread = (stepStart - end) / count;
    for (let i = 0; i < count; i++) {
      const height = podiumHeight((left + right) / 2, stepStart - (i + 1) * tread);
      const z = stepStart - (i + .5) * tread;
      batch.box(sandstone, [(left + right) / 2, height / 2, z], [right - left, height, tread]);
      batch.box(flagstones, [(left + right) / 2, height, z], [right - left, .028, tread + .014]);
    }
  }
  // Recessed theatre entrances, stone fins, cantilevered eaves and the
  // balustrades on the waterfront terraces.
  for (const x of [10.05, 21.62]) {
    const dir = x === 10.05 ? -1 : 1;
    const at = (out: number) => x + dir * out;
    const bays = dir < 0 ? 7 : 5;
    for (let bay = 0; bay < bays; bay++) {
      const z = -16.15 - bay * .92;
      batch.box(glazing, [at(.018), .50, z], [.045, .67, .88]);
      for (const offset of [-.424, -.22, 0, .22, .424])
        batch.box(bronze, [at(.053), .48, z + offset], [.074, .66, .026]);
      batch.box(granite, [at(.078), .53, z + .45], [.16, .8, .106]);
      batch.box(trim, [at(.052), .67, z], [.052, .036, .91]);
    }
    batch.box(shade, [at(.08), .81, -15.69 - bays * .46], [.2, .135, bays * .92 + .2]);
    batch.box(sandstone, [at(.125), .925, -15.69 - bays * .46], [.34, .155, bays * .92 + .3]);
    batch.box(ledge, [at(.09), 1.355, -19.32], [.35, .055, 9.34]);
    for (let i = 0; i < 24; i++) {
      batch.box(bronze, [at(.09), 1.49, -14.72 - i * .398], [.022, .22, .022]);
    }
    batch.box(bronze, [at(.09), 1.60, -19.30], [.023, .027, 9.21]);
    batch.box(trim, [at(.09), 1.48, -19.30], [.017, .014, 9.21]);
    batch.box(shade, [at(.033), 1.16, -22.28], [.069, .079, 2.43]);
    batch.box(ledge, [at(.078), 1.21, -22.28], [.16, .037, 2.52]);
  }
  hall(12.66, -27.48, .197, 1, 3);
  hall(19.48, -26.65, -.20, .79, 1);
  hall(11.70, -16.93, .018, .755, 0);
  bar.dispose();
  colliders.push(
    { kind: 'box', id: 'sydney-concert-hall', center: [13.22, -22.60], halfSize: [3.17, 6.50] },
    { kind: 'box', id: 'sydney-opera-theatre', center: [18.94, -22.70], halfSize: [2.68, 5.3] },
    { kind: 'box', id: 'sydney-bennelong', center: [11.7, -15.1], halfSize: [1.65, 2.5] }
  );
}
