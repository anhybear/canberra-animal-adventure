import * as THREE from "three";
import { buildTown, type Town } from "./towns";
import { createAirport } from "./airport";
import { createEffects } from "./effects";
import { addSky } from "./sky";
import { reflectLake } from "./lake";

export function createLevel(town: Town, renderer: THREE.WebGLRenderer, livery?: number) {
  const scene = new THREE.Scene();
  const world = buildTown(town);
  const airport = createAirport(world.asphaltMap, town.name, livery);
  scene.add(world.root, airport.root);
  world.colliders.push(...airport.colliders);
  const effects = createEffects(scene, world, town.raceRoute);
  const updateSky = addSky(scene, world, airport.root, town.id);
  const updateLake = reflectLake(renderer, world, town.id === "sydney");
  return { scene, world, airport, effects, updateSky, updateLake };
}

// Only call after the camera, cabin and animals have been detached for the next level.
// Removing a group alone doesn't free its GPU buffers, shadow maps or mirror targets.
export function releaseLevel(scene: THREE.Scene) {
  const shapes = new Set<THREE.BufferGeometry>();
  const paints = new Set<THREE.Material>();
  const images = new Set<THREE.Texture>();
  scene.traverse(node => {
    if (node instanceof THREE.DirectionalLight) node.shadow.dispose();
    if (node instanceof THREE.InstancedMesh) node.dispose();
    if (!(node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Line || node instanceof THREE.Sprite)) return;
    if (!(node instanceof THREE.Sprite)) shapes.add(node.geometry);
    if ("isReflector" in node && "dispose" in node && typeof node.dispose === "function") {
      node.dispose();
      return;
    }
    if (Array.isArray(node.material)) node.material.forEach(m => paints.add(m));
    else paints.add(node.material);
  });
  for (const material of paints) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) images.add(value);
    if (material instanceof THREE.ShaderMaterial) {
      for (const { value } of Object.values(material.uniforms)) if (value instanceof THREE.Texture) images.add(value);
    }
    material.dispose();
  }
  shapes.forEach(geometry => geometry.dispose());
  images.forEach(texture => texture.dispose());
  scene.clear();
}
