import * as THREE from "three";
import { airportSpot, collectibles, landmarks, raceRoute, type CollectibleDefinition } from "../assets/manifest";
import type { TownId, TownPlan } from "./regions";
import { addCollectibles, createWorld, groundHeight, isLake, surfaceTexture } from "./world";
import { sydney } from "./sydney";
import { snowy } from "./snowy";
import { outback } from "./outback";

const canberra: TownPlan = {
  id: "canberra", name: "Canberra", code: "CBR", raceName: "Bridge Dash",
  landmarks: landmarks.slice(0, -1), raceRoute, leaves: [],
  build: () => ({ ...createWorld(), groundHeight, isWater: isLake }),
};

function destination(plan: TownPlan) {
  const airport = plan.id === "canberra" ? airportSpot : {
    ...airportSpot, id: plan.id + "-airport", name: plan.name + " Airport",
  };
  const items: CollectibleDefinition[] = plan.id === "canberra" ? collectibles :
    plan.leaves.map(([x, z], i) => ({ id: plan.id + "-leaf-" + i, position: [x, 0.9, z] }));
  return { ...plan, walkRadius: plan.walkRadius ?? 57, airport, landmarks: [...plan.landmarks, airport], items };
}

export const towns = [canberra, sydney, snowy, outback].map(destination);
export type Town = typeof towns[number];
export function townById(id: TownId) {
  return towns.find(town => town.id === id) ?? towns[0];
}

// Only the active town creates geometry, image buffers, animations and collision data.
// All four small recipes ship with the game so the first flight works offline.
export function buildTown(town: Town) {
  const scenery = town.build();
  const landmarkBeacons = scenery.landmarkBeacons ?? new Map<string, THREE.Object3D>();
  if (!scenery.landmarkBeacons) {
    const gem = new THREE.OctahedronGeometry(0.38);
    const gold = new THREE.MeshStandardMaterial({ color: "#ffe195", emissive: "#947821", emissiveIntensity: 0.25, roughness: 0.38, metalness: 0.3 });
    for (const l of town.landmarks) {
      const beacon = new THREE.Mesh(gem, gold);
      const [x, y, z] = l.position;
      beacon.position.set(x, Math.max(scenery.groundHeight(x, z) + 2.4, y), z);
      landmarkBeacons.set(l.id, beacon);
      scenery.root.add(beacon);
    }
  }
  const collectiblePivots = addCollectibles(scenery.root, town.items);
  for (const { pivot } of collectiblePivots) {
    pivot.userData.ground = scenery.groundHeight(pivot.position.x, pivot.position.z);
  }
  return {
    ...scenery, landmarkBeacons, collectiblePivots,
    isWater: scenery.isWater ?? (() => false),
    asphaltMap: scenery.asphaltMap ?? surfaceTexture("asphalt"),
  };
}
