export type AnimalId = "koala" | "jaguar";

export interface AnimalDefinition {
  id: AnimalId;
  name: string;
  skill: string;
  color: string;
  accent: string;
  scale: number;
  speed: number;
  dash: number;
}

export interface LandmarkDefinition {
  id: string;
  name: string;
  shortName: string;
  position: [number, number, number];
  radius: number;
  color: string;
}

export interface CollectibleDefinition {
  id: string;
  position: [number, number, number];
}

export const animals: AnimalDefinition[] = [
  { id: "koala", name: "Koala", skill: "Hop", color: "#939aa0", accent: "#eef2ec", scale: 0.5, speed: 5.6, dash: 10.2 },
  { id: "jaguar", name: "Jaguar", skill: "Pounce", color: "#d99743", accent: "#2a1a12", scale: 0.6, speed: 10.4, dash: 17 },
];

export const airportSpot: LandmarkDefinition = {
  id: "airport", name: "Canberra Airport", shortName: "Airport", position: [41, 0, -12], radius: 5.7, color: "#55d4fc",
};

export const landmarks: LandmarkDefinition[] = [
  {
    id: "parliament", name: "Parliament House", shortName: "Parliament", position: [0, 0, -28], radius: 6.1, color: "#d8e7dc",
  },
  {
    id: "questacon", name: "Questacon", shortName: "Questacon", position: [-24, 0, -10], radius: 5.4, color: "#f3ca6b",
  },
  {
    id: "arboretum", name: "National Arboretum", shortName: "Arboretum", position: [-32, 0, 22], radius: 5.6, color: "#78b66a",
  },
  {
    id: "war-memorial", name: "Australian War Memorial", shortName: "Memorial", position: [0, 0, 29], radius: 5.6, color: "#c8d0c4",
  },
  {
    id: "telstra", name: "Telstra Tower", shortName: "Telstra Tower", position: [30, 0, 20], radius: 5, color: "#a8bed8",
  },
  airportSpot,
];

export const collectibles: CollectibleDefinition[] = [
  { id: "gumleaf-bridge", position: [0, 0.9, 2] },
  { id: "gumleaf-flag", position: [13, 0.9, -17] },
  { id: "gumleaf-questacon", position: [-18, 0.9, 9] },
  { id: "gumleaf-lake", position: [21, 0.9, 11] },
  { id: "gumleaf-west", position: [-36, 0.9, -1] },
  { id: "gumleaf-east", position: [35, 0.9, -8] },
  { id: "gumleaf-memorial", position: [8, 0.9, 37] },
  { id: "gumleaf-south", position: [0, 0.9, -13] },
  { id: "gumleaf-science", position: [-15, 0.9, -17] },
  { id: "gumleaf-woods", position: [-24, 0.9, 18] },
  { id: "gumleaf-avenue", position: [-12, 0.9, 23] },
  { id: "gumleaf-tower", position: [17, 0.9, 24] },
  { id: "gumleaf-bay", position: [28, 0.9, 2] },
  { id: "gumleaf-runway", position: [36, 0.9, -16] },
];

// A short, repeatable loop across the two bridges. The clock starts on movement.
export const raceRoute: [number, number][] = [
  [0, 0], [0, -13], [11, -16], [23, -13], [28, -6], [28, 6], [22, 12], [11, 11], [0, 8],
];
