import type { AnimalId } from "../assets/manifest";
import type { TownId } from "../render/regions";
import { towns, townById } from "../render/towns";

const SAVE_KEY = "canberra-animal-adventure-save";

export interface SaveData {
  animal: AnimalId | null;
  unlockedLandmarks: string[];
  collectedBadges: string[];
  collectedItems: string[];
  foundLeaves: string[];
  gumleafScore: number;
  cosmetics: string[];
  lastSpawn: [number, number, number];
  muted: boolean;
  town: TownId;
  records: Partial<Record<TownId, Record<AnimalId, number>>>;
  photoStars: number;
  flights: number;
  skyRings: number;
}

export function createDefaultSave(): SaveData {
  return {
    animal: null, unlockedLandmarks: [], collectedBadges: [], collectedItems: [], foundLeaves: [],
    gumleafScore: 0, cosmetics: [], lastSpawn: [0, 0, 8], muted: false,
    town: "canberra", records: {}, photoStars: 0, flights: 0, skyRings: 0,
  };
}

export function loadSave(): SaveData {
  const save = createDefaultSave();
  try {
    const parsed = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") as Partial<SaveData> & { bestTimes?: Record<AnimalId, number> };
    if (parsed.animal === "koala" || parsed.animal === "jaguar") save.animal = parsed.animal;
    const current = townById(parsed.town ?? "canberra");
    save.town = current.id;
    const includes = (values: unknown, id: string) => Array.isArray(values) && values.includes(id);
    save.unlockedLandmarks = towns.flatMap(t => t.landmarks).filter(({ id }) => includes(parsed.unlockedLandmarks, id)).map(({ id }) => id);
    save.collectedBadges = save.unlockedLandmarks.map((id) => id + "-badge");
    save.collectedItems = current.items.filter(({ id }) => includes(parsed.collectedItems, id)).map(({ id }) => id);
    // Older saves only remember which leaves are waiting to grow back.
    save.foundLeaves = towns.flatMap(t => t.items).filter(({ id }) => includes(parsed.foundLeaves, id) || save.collectedItems.includes(id)).map(({ id }) => id);
    if (includes(parsed.cosmetics, "golden-scarf")) save.cosmetics.push("golden-scarf");
    const pos = parsed.lastSpawn;
    if (current.id === (parsed.town ?? "canberra") && Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite) && Math.hypot(pos[0], pos[2]) <= current.walkRadius + 0.01) {
      save.lastSpawn = [pos[0], 0, pos[2]];
    }
    const positive = (v?: number) => v && Number.isFinite(v) && v > 0 ? v : 0;
    save.gumleafScore = Math.floor(positive(parsed.gumleafScore));
    save.photoStars = Math.min(3, Math.floor(positive(parsed.photoStars)));
    save.flights = Math.floor(positive(parsed.flights));
    save.skyRings = Math.min(6, Math.floor(positive(parsed.skyRings)));
    for (const { id } of towns) {
      const best = parsed.records?.[id] ?? (id === "canberra" ? parsed.bestTimes : undefined);
      if (best) save.records[id] = { koala: positive(best.koala), jaguar: positive(best.jaguar) };
    }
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
