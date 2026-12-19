import * as THREE from "three";
import type { AnimalId } from "../assets/manifest";
import type { TownScenery } from "./regions";

// A fixed pool keeps splashes, sparkles and dust to one draw call during long runs.
export function createEffects(scene: THREE.Scene, { colliders, groundHeight }: TownScenery, raceRoute: [number, number][]) {
  const flakes = Array.from({ length: 72 }, () => ({
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), life: 0, size: 0,
  }));
  const sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial(), flakes.length);
  sparks.frustumCulled = false;
  scene.add(sparks);
  const dummy = new THREE.Object3D();
  // Short-range occlusion beneath paws and walls keeps subjects grounded even in shade.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const brush = canvas.getContext("2d")!;
  const fade = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, "#182019d9");
  fade.addColorStop(0.5, "#15211d79");
  fade.addColorStop(1, "#15211d00");
  brush.fillStyle = fade;
  brush.fillRect(0, 0, 96, 96);
  const shadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
  const plane = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
  const walls = new THREE.InstancedMesh(plane, shadow, colliders.length);
  colliders.forEach((c, index) => {
    const [w, h] = c.kind === "circle" ? [c.radius, c.radius] : c.halfSize;
    dummy.scale.set(w * 3.55, 1, h * 3.55);
    dummy.position.set(c.center[0], groundHeight(...c.center) + 0.002, c.center[1]);
    dummy.updateMatrix();
    walls.setMatrixAt(index, dummy.matrix);
  });
  const pads = { koala: new THREE.Mesh(plane, shadow.clone()), jaguar: new THREE.Mesh(plane, shadow.clone()) };
  scene.add(walls, pads.koala, pads.jaguar);
  const color = new THREE.Color();
  let cursor = 0;

  const gate = new THREE.Group();
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.126, 9, 56), new THREE.MeshStandardMaterial({
    color: "#ffaf24", emissive: "#f5840b", emissiveIntensity: 0.64,
  }));
  const trim = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.04, 6, 56), new THREE.MeshBasicMaterial({ color: "#fff7a0" }));
  gate.add(hoop, trim);
  // Four white bands make the hoop easy to see against clouds and sandstone.
  const stripe = new THREE.TorusGeometry(2.22, 0.132, 7, 4, 0.22);
  const ivory = new THREE.MeshBasicMaterial({ color: "#fff9de" });
  for (let i = 0; i < 4; i++) {
    const marker = new THREE.Mesh(stripe, ivory);
    marker.rotation.z = i * Math.PI / 2 - 0.11;
    gate.add(marker);
  }
  gate.visible = false;
  scene.add(gate);
  // Let the wings clear a scored hoop before its light fades in the chase camera.
  const passed = new THREE.Mesh(hoop.geometry, new THREE.MeshBasicMaterial({
    color: "#ffef94", transparent: true, depthWrite: false,
  }));
  passed.visible = false;
  scene.add(passed);
  const chevrons = new THREE.Group();
  const arrow = new THREE.Shape();
  arrow.moveTo(0, 0.46);
  arrow.lineTo(-0.49, -0.02);
  arrow.lineTo(-0.49, -0.3);
  arrow.lineTo(0, 0.04);
  arrow.lineTo(0.49, -0.3);
  arrow.lineTo(0.49, -0.02);
  arrow.closePath();
  const geometry = new THREE.ShapeGeometry(arrow);
  geometry.rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const arrow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: "#ffdb51", transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    arrow.position.z = -i * 0.68;
    chevrons.add(arrow);
  }
  scene.add(chevrons);
  return {
    contact(id: AnimalId, root: THREE.Object3D, ground: number) {
      const pad = pads[id];
      const h = Math.max(0, root.position.y - ground);
      pad.visible = root.visible && root.position.y >= ground - 0.12 && h < 2;
      if (!pad.visible) return;
      pad.scale.set(1.95 * root.scale.x + h, 1, (id === "koala" ? 2.2 : 3.6) * root.scale.z + h);
      pad.position.set(root.position.x, ground + 0.015, root.position.z);
      pad.rotation.y = root.rotation.y;
      pad.material.opacity = 0.66 * Math.exp(-2 * h);
    },
    skyRing(position: THREE.Vector3, target?: THREE.Vector3) {
      chevrons.visible = false;
      gate.visible = !!target;
      if (!target) return;
      gate.position.copy(target);
      gate.scale.setScalar(3.4);
      gate.lookAt(position);
    },
    passSkyRing() {
      passed.visible = gate.visible;
      passed.position.copy(gate.position);
      passed.quaternion.copy(gate.quaternion);
      passed.scale.copy(gate.scale);
      passed.material.opacity = 1;
    },
    guide(x: number, z: number, dx: number, dz: number, elapsed: number, checkpoint?: number) {
      const angle = Math.atan2(-dx, -dz);
      gate.visible = checkpoint !== undefined;
      if (checkpoint !== undefined) {
        const [gx, gz] = raceRoute[checkpoint];
        gate.scale.setScalar(1);
        gate.rotation.set(0, angle, 0);
        gate.position.set(gx, groundHeight(gx, gz) + 1.5, gz);
      }
      chevrons.visible = Math.hypot(dx, dz) > (gate.visible ? 4.5 : 6);
      if (!chevrons.visible) return;
      chevrons.rotation.y = angle;
      const cx = x - Math.sin(angle) * 3.6, cz = z - Math.cos(angle) * 3.6;
      chevrons.position.set(cx, groundHeight(cx, cz) + 0.3, cz);
      chevrons.children.forEach((child, i) => {
        (child as THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>).material.opacity =
          0.68 + 0.3 * Math.sin(elapsed * 5 - i * 1.28);
      });
    },
    clear() {
      passed.visible = gate.visible = chevrons.visible = false;
      flakes.forEach((flake) => { flake.life = 0; });
    },
    burst(x: number, y: number, z: number, tint: string, count = 18, size = 0.13) {
      for (let i = 0; i < count; i++) {
        const f = flakes[cursor];
        f.position.set(x, y, z);
        const angle = Math.random() * Math.PI * 2;
        const speed = count > 6 ? 2.8 : 1.2;
        f.velocity.set(Math.cos(angle) * speed, (0.5 + Math.random()) * speed * 1.6, Math.sin(angle) * speed);
        f.life = count > 6 ? 0.65 + Math.random() * 0.38 : 0.36;
        f.size = size * (0.5 + Math.random());
        sparks.setColorAt(cursor, color.set(i % 4 ? tint : "#fffbe6"));
        cursor = (cursor + 1) % flakes.length;
      }
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    },
    update(dt: number) {
      if (passed.visible) {
        passed.scale.addScalar(dt * 0.9);
        passed.material.opacity = Math.max(0, passed.material.opacity - dt * 0.68);
        passed.visible = passed.material.opacity > 0;
      }
      let count = 0;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.life = Math.max(0, f.life - dt);
        if (f.life > 0) {
          count = i + 1;
          f.velocity.y -= 9.8 * dt;
          f.position.addScaledVector(f.velocity, dt);
          dummy.position.copy(f.position);
          dummy.rotation.set(i, f.life * 6, i + f.life * 4);
        }
        dummy.scale.setScalar(f.size * Math.min(1, f.life * 3));
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      sparks.count = count;
      sparks.visible = count > 0;
      if (count) sparks.instanceMatrix.needsUpdate = true;
    },
  };
}
