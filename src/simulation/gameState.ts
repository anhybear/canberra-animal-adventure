import { animals, type AnimalId, type LandmarkDefinition } from "../assets/manifest";
import { townById, type Town } from "../render/towns";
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

  get town() { return townById(this.save.town); }
  get bestTimes() { return this.save.records[this.save.town] ??= { koala: 0, jaguar: 0 }; }
  badgeCount(town = this.town) {
    return town.landmarks.filter(l => this.save.unlockedLandmarks.includes(l.id)).length;
  }

  leafCount() {
    return this.town.items.filter(item => this.save.foundLeaves.includes(item.id)).length;
  }

  // Keep the departure save intact until the player touches down or exits to explore.
  arrive(town: Town) {
    this.save.town = town.id;
    this.save.collectedItems = [];
    this.visit(town.airport, -Math.PI / 2);
  }

  visit(landmark: LandmarkDefinition, heading: number) {
    if (!this.player) return;
    this.target = null;
    this.race = null;
    this.player = createPlayer(this.player.animal, landmark.position);
    this.player.heading = heading;
  }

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
    for (const landmark of this.town.landmarks) {
      if (Math.hypot(landmark.position[0] - x, landmark.position[2] - z) > landmark.radius * 0.8) continue;
      if (this.target === landmark) this.target = null;
      if (this.save.unlockedLandmarks.includes(landmark.id)) continue;
      this.save.unlockedLandmarks.push(landmark.id);
      this.save.collectedBadges.push(landmark.id + "-badge");
      if (!this.save.cosmetics.includes("golden-scarf") && this.badgeCount() === this.town.landmarks.length) {
        this.save.cosmetics.push("golden-scarf");
      }
      this.persist();
      return landmark;
    }
  }

  collectNearbyItem() {
    if (!this.player) return;
    const { x, z } = this.player.position;
    for (const item of this.town.items) {
      if (this.save.collectedItems.includes(item.id)) continue;
      if (Math.hypot(item.position[0] - x, item.position[2] - z) > 1.2) continue;
      this.save.collectedItems.push(item.id);
      const firstVisit = !this.save.foundLeaves.includes(item.id);
      if (firstVisit) this.save.foundLeaves.push(item.id);
      this.save.gumleafScore++;
      this.persist();
      return { ...item, completedHunt: firstVisit && this.leafCount() === this.town.items.length };
    }
  }

  respawnItem(id: string) {
    this.save.collectedItems = this.save.collectedItems.filter((itemId) => itemId !== id);
    this.persist();
  }

  getObjective() {
    const place = this.target ?? this.town.landmarks.find(landmark => !this.save.unlockedLandmarks.includes(landmark.id));
    if (place) return place;
    const leaf = this.town.items.find(item => !this.save.foundLeaves.includes(item.id));
    if (leaf) return { position: leaf.position, shortName: "Leaf " + (this.leafCount() + 1) + "/" + this.town.items.length };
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
    const { raceRoute } = this.town;
    const [x, z] = raceRoute[race.next];
    if (Math.hypot(player.position.x - x, player.position.z - z) > 2.65) return;
    if (++race.next < raceRoute.length) return "gate";
    const last = this.bestTimes[player.animal];
    const best = !last || race.seconds < last;
    if (best) this.bestTimes[player.animal] = race.seconds;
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
