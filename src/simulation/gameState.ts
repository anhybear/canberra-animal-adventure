import { animals, collectibles, landmarks, raceRoute, type AnimalId, type LandmarkDefinition } from "../assets/manifest";
import { createDefaultSave, loadSave, saveGame } from "./save";

function createPlayer(animal: AnimalId, [x, , z]: [number, number, number]) {
  return {
    animal,
    position: { x, y: 0, z },
    velocity: { x: 0, y: 0, z: 0 },
    heading: Math.PI,
    grounded: true,
    crouch: 0,
    dashCooldown: 0,
    dashTimer: 0,
  };
}

export class GameState {
  save = loadSave();
  storageAvailable = true;
  player = this.save.animal ? createPlayer(this.save.animal, this.save.lastSpawn) : null;
  target: LandmarkDefinition | null = null;
  race: { next: number; seconds: number } | null = null;

  get animalDefinition() {
    return animals.find((animal) => animal.id === this.player?.animal) ?? animals[0];
  }

  chooseAnimal(animal: AnimalId) {
    this.save.animal = animal;
    this.player = createPlayer(animal, this.save.lastSpawn);
    this.persist();
  }

  setMuted(muted: boolean) {
    this.save.muted = muted;
    this.persist();
  }

  restartAdventure() {
    this.save = { ...createDefaultSave(), muted: this.save.muted };
    this.player = null;
    this.target = null;
    this.race = null;
    this.persist();
  }

  updateDiscovery() {
    if (!this.player) return;
    const { x, z } = this.player.position;
    for (const landmark of landmarks) {
      if (Math.hypot(landmark.position[0] - x, landmark.position[2] - z) > landmark.radius) continue;
      if (this.target === landmark) this.target = null;
      if (this.save.unlockedLandmarks.includes(landmark.id)) continue;
      this.save.unlockedLandmarks.push(landmark.id);
      this.save.collectedBadges.push(landmark.id + "-badge");
      if (this.save.unlockedLandmarks.length === landmarks.length && !this.save.cosmetics.includes("golden-scarf")) {
        this.save.cosmetics.push("golden-scarf");
      }
      this.persist();
      return landmark;
    }
  }

  collectNearbyItem() {
    if (!this.player) return;
    const { x, z } = this.player.position;
    for (const item of collectibles) {
      if (this.save.collectedItems.includes(item.id)) continue;
      if (Math.hypot(item.position[0] - x, item.position[2] - z) > 1.85) continue;
      this.save.collectedItems.push(item.id);
      this.save.gumleafScore++;
      this.persist();
      return item;
    }
  }

  respawnItem(id: string) {
    this.save.collectedItems = this.save.collectedItems.filter((itemId) => itemId !== id);
    this.persist();
  }

  getObjective() {
    return this.target ?? landmarks.find((landmark) => !this.save.unlockedLandmarks.includes(landmark.id));
  }

  startRace() {
    if (!this.player) return;
    this.player = createPlayer(this.player.animal, [0, 0, 8]);
    this.race = { next: 0, seconds: 0 };
    this.target = null;
  }

  updateRace(dt: number) {
    const race = this.race;
    const player = this.player;
    if (!race || !player) return;
    if (race.seconds === 0 && Math.hypot(player.velocity.x, player.velocity.z) < 0.1) return;
    race.seconds += dt;
    const [x, z] = raceRoute[race.next];
    if (Math.hypot(player.position.x - x, player.position.z - z) > 2.65) return;
    if (++race.next < raceRoute.length) return "gate";
    const last = this.save.bestTimes[player.animal];
    const best = !last || race.seconds < last;
    if (best) this.save.bestTimes[player.animal] = race.seconds;
    this.race = null;
    this.persist();
    return best ? "best" : "finish";
  }

  persist() {
    if (this.player) {
      this.save.lastSpawn = [this.player.position.x, 0, this.player.position.z];
    }
    this.storageAvailable = saveGame(this.save);
  }
}
