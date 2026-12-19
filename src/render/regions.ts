import type * as THREE from "three";
import type { LandmarkDefinition } from "../assets/manifest";
import type { Collider, TreeObstacle, V3 } from "./world";

export type TownId = "canberra" | "sydney" | "snowy" | "outback";

export interface TownPlan {
  id: TownId;
  name: string;
  code: string;
  raceName: string;
  walkRadius?: number;
  landmarks: LandmarkDefinition[];
  raceRoute: [number, number][];
  leaves: [number, number][];
  build: () => TownScenery;
}

export interface TownScenery {
  root: THREE.Group;
  ground?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  landmarkBeacons?: Map<string, THREE.Object3D>;
  asphaltMap?: THREE.Texture;
  colliders: Collider[];
  treeObstacles: TreeObstacle[];
  groundHeight: (x: number, z: number) => number;
  ride?: { name: string; stop: string; vehicle: THREE.Object3D; eye: V3; chase: V3; aim: V3 };
  isWater?: (x: number, z: number) => boolean;
  water?: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  update?: (elapsed: number, aerial?: boolean, player?: { x: number; z: number }) => void;
}
