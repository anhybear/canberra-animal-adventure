import { collectibles, landmarks, type AnimalId } from "../assets/manifest";

const SAVE_KEY = "canberra-animal-adventure-save";

export interface SaveData {
  animal: AnimalId | null;
  unlockedLandmarks: string[];
  collectedBadges: string[];
  collectedItems: string[];
  gumleafScore: number;
  cosmetics: string[];
  lastSpawn: [number, number, number];
  muted: boolean;
  bestTimes: Record<AnimalId, number>;
  photoStars: number;
  flights: number;
  skyRings: number;
}

export function createDefaultSave(): SaveData {
  return {
    animal: null, unlockedLandmarks: [], collectedBadges: [], collectedItems: [],
    gumleafScore: 0, cosmetics: [], lastSpawn: [0, 0, 8], muted: false,
    bestTimes: { koala: 0, jaguar: 0 }, photoStars: 0, flights: 0, skyRings: 0,
  };
}

export function loadSave(): SaveData {
  const save = createDefaultSave();
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") as Partial<SaveData>;
    if (parsed.animal === "koala" || parsed.animal === "jaguar") save.animal = parsed.animal;
    const includes = (values: unknown, id: string) => Array.isArray(values) && values.includes(id);
    save.unlockedLandmarks = landmarks.filter(({ id }) => includes(parsed.unlockedLandmarks, id)).map(({ id }) => id);
    save.collectedBadges = save.unlockedLandmarks.map((id) => id + "-badge");
    save.collectedItems = collectibles.filter(({ id }) => includes(parsed.collectedItems, id)).map(({ id }) => id);
    if (includes(parsed.cosmetics, "golden-scarf")) save.cosmetics.push("golden-scarf");
    const pos = parsed.lastSpawn;
    if (Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite) && Math.hypot(pos[0], pos[2]) <= 57.01) {
      save.lastSpawn = [pos[0], 0, pos[2]];
    }
    const positive = (v?: number) => v && Number.isFinite(v) && v > 0 ? v : 0;
    save.gumleafScore = Math.floor(positive(parsed.gumleafScore));
    save.photoStars = Math.min(3, Math.floor(positive(parsed.photoStars)));
    save.flights = Math.floor(positive(parsed.flights));
    save.skyRings = Math.min(6, Math.floor(positive(parsed.skyRings)));
    save.bestTimes = { koala: positive(parsed.bestTimes?.koala), jaguar: positive(parsed.bestTimes?.jaguar) };
    save.muted = Boolean(parsed.muted);
  } catch {
    // Storage can be unavailable in a private tab. A fresh game still works.
  }
  return save;
}

export function saveGame(data: SaveData) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    // Keep playing with the in-memory save if storage is disabled or full.
    return false;
  }
}
