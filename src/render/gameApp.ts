import * as THREE from "three";
import { animals, type AnimalId } from "../assets/manifest";
import { InputController } from "../input/input";
import { GameState } from "../simulation/gameState";
import { Flight } from "../simulation/flight";
import { createAnimalRig } from "./animals";
import { createCockpit } from "./cockpit";
import { createLevel, releaseLevel } from "./level";
import { townById, type Town } from "./towns";
import { GameSound } from "./sound";
import type { TreeObstacle } from "./world";

export interface GameAppEvents {
  onSnapshot: () => void;
  onReward: (title: string, detail: string) => void;
}

const { damp, clamp } = THREE.MathUtils;

export class GameApp {
  readonly state = new GameState();
  readonly input: InputController;
  private level!: ReturnType<typeof createLevel>;
  private get world() { return this.level.world; }
  private get scene() { return this.level.scene; }
  private get effects() { return this.level.effects; }
  get airport() { return this.level.airport; }
  mode: "choose" | "play" | "spotter" | "pilot" | "ride" = this.state.player ? "play" : "choose";
  get ride() { return this.world.ride; }
  firstPerson = false;
  flight: Flight | null = null;
  private cockpit?: ReturnType<typeof createCockpit>;
  paused = false;
  yaw = 0;
  private camera = new THREE.PerspectiveCamera(55, 1, 0.035, 360);
  private renderer: THREE.WebGLRenderer;
  private rigs = { koala: createAnimalRig(animals[0]), jaguar: createAnimalRig(animals[1]) };
  private sound = new GameSound();
  private focus = new THREE.Vector3();
  private tracking = new THREE.Vector3();
  private elapsed = 0;
  private previousFrame = 0;
  private slowFrames = 0;
  private pixelBudget = 1_950_000;
  private lastUI = -1;
  private lastLanding = -Infinity;
  private trailTime = 0;
  private respawnTimers = new Map<string, number>();
  private drag: { id: number; steer: boolean; x: number; y: number } | null = null;
  private snapCamera = true;
  private cameraDistance = 6.6;
  private climb: { tree: TreeObstacle; phase: "approach" | "up" | "rest" | "down"; yaw: number } | null = null;
  private harvested = new Map<TreeObstacle, number>();
  private nextTurn: number | null = null;
  private airportBadge = false;
  private immersion = 0;

  get climbing() { return this.climb?.phase; }
  get swimming() {
    const p = this.state.player;
    return !!p && p.grounded && this.world.isWater(p.position.x, p.position.z);
  }

  get nearbyTree() {
    const player = this.state.player;
    if (player?.animal !== "koala" || !player.grounded || this.state.race) return;
    let distance = 2.25;
    let nearest: TreeObstacle | undefined;
    const limit = this.state.town.walkRadius - 1;
    for (const tree of this.world.treeObstacles) {
      if (tree.climbHeight < 1.55 || Math.hypot(tree.x, tree.z) > limit) continue;
      const d = Math.hypot(tree.x - player.position.x, tree.z - player.position.z);
      if (d < distance) { distance = d; nearest = tree; }
    }
    return nearest;
  }

  constructor(private canvasHost: HTMLElement, private events: GameAppEvents) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.mountTown(this.state.town);
    const canvas = this.renderer.domElement;
    canvasHost.appendChild(canvas);
    this.input = new InputController(canvas);
    this.resize();
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.visibility);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("lostpointercapture", this.endPointer);
    canvas.addEventListener("pointercancel", this.endPointer);
    canvas.addEventListener("pointerup", this.endPointer);
    this.renderer.setAnimationLoop(this.tick);
  }

  get canvasElement() { return this.renderer.domElement; }

  private mountTown(town: Town) {
    const travellers = [this.camera, this.rigs.koala.root, this.rigs.jaguar.root];
    if (this.level) {
      this.scene.remove(...travellers);
      releaseLevel(this.scene);
      this.renderer.renderLists.dispose();
      this.respawnTimers.clear();
      this.harvested.clear();
      this.airportBadge = false;
      this.lastLanding = -Infinity;
    }
    this.level = createLevel(town, this.renderer, this.level?.airport.livery);
    this.scene.add(...travellers);
    this.state.save.collectedItems.forEach((id, i) => this.respawnTimers.set(id, this.elapsed + 3 + i * 0.75));
    this.previousFrame = 0;
  }

  mount(host: HTMLElement) {
    this.canvasHost = host;
    host.appendChild(this.canvasElement);
    this.resize();
  }

  private resize = () => {
    const width = this.canvasHost.clientWidth || window.innerWidth;
    const height = this.canvasHost.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // Bound the fragment workload on high-density iPad screens.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(this.pixelBudget / (width * height))));
    this.renderer.setSize(width, height, false);
    this.snapCamera = true;
    if (this.paused) {
      this.updateCamera(0);
      this.renderer.render(this.scene, this.camera);
    }
  };

  private visibility = () => {
    if (document.hidden) {
      this.input.resetMovement();
      this.sound.flyby(0, 400);
      if (this.mode === "play") this.state.persist();
    }
    this.previousFrame = 0;
  };

  private switchMode(mode: GameApp["mode"]) {
    if (this.flight && mode !== "pilot") {
      this.flight = null;
      this.cockpit!.root.visible = false;
      this.airport.aircraft.visible = true;
      this.airport.requestArrival(this.elapsed);
    }
    this.mode = mode;
    this.effects.clear();
    this.snapCamera = true;
    this.nextTurn = null;
    this.climb = null;
    this.immersion = 0;
    this.input.resetMovement();
    this.drag = null;
    this.setPaused(false);
    this.events.onSnapshot();
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    this.input.resetMovement();
    this.drag = null;
    this.previousFrame = 0;
    if (paused) this.sound.flyby(0, 400);
  }

  enableAudio() { this.sound.start(this.state.save.muted); }

  chooseAnimal(id: AnimalId) {
    this.enableAudio();
    this.state.chooseAnimal(id);
    this.sound.chime(392, 523, 659);
    this.yaw = 0;
    this.switchMode("play");
  }

  showChooser() {
    this.state.persist();
    this.state.race = null;
    this.switchMode("choose");
  }

  restartAdventure() {
    const away = this.state.save.town !== "canberra";
    this.state.restartAdventure();
    if (away) this.mountTown(this.state.town);
    this.respawnTimers.clear();
    this.harvested.clear();
    this.switchMode("choose");
  }

  setMuted(muted: boolean) {
    this.state.setMuted(muted);
    this.sound.mute(muted);
    this.sound.chime(523, 659);
    this.events.onSnapshot();
  }

  startRace() {
    if (!this.state.player) return;
    this.state.startRace();
    this.yaw = 0;
    this.switchMode("play");
    this.sound.chime(440, 440, 880);
  }

  pointTo(id: string) {
    const player = this.state.player;
    const target = this.state.town.landmarks.find((landmark) => landmark.id === id);
    if (!target || !player) return;
    this.state.target = target;
    this.state.race = null;
    this.faceObjective();
    this.events.onSnapshot();
  }

  faceObjective() {
    if (this.climb) this.climb.phase = "down";
    const goal = this.destination;
    if (goal) this.nextTurn = this.yaw + goal.direction;
  }

  startRide() {
    if (this.mode !== "play" || !this.ride) return;
    this.state.race = null;
    this.firstPerson = false;
    this.yaw = 0;
    this.switchMode("ride");
    this.sound.chime(440, 660);
  }

  soundRide() {
    if (this.mode !== "ride" || this.paused) return;
    if (this.state.town.id === "snowy") this.sound.chime(988, 1319);
    else this.sound.horn(this.state.town.id === "sydney");
  }

  watchPlanes() {
    if (!this.state.player) return;
    this.state.visit(this.state.town.airport, -Math.PI / 2);
    if (this.state.updateDiscovery()) this.airportBadge = true;
    this.state.persist();
    this.airport.requestArrival(this.elapsed);
    this.lastLanding = -Infinity;
    this.switchMode("spotter");
    this.sound.chime(659, 880);
  }

  explore() {
    const ride = this.ride;
    if (this.mode === "ride" && ride) {
      const town = this.state.town;
      const stop = town.landmarks.find(l => l.id === ride.stop) ?? town.airport;
      this.state.visit(stop, Math.PI);
      this.yaw = 0;
      this.switchMode("play");
      if (this.state.updateDiscovery()) this.celebrateBadge(stop.shortName);
      else this.state.persist();
      return;
    }
    if (this.flight?.travelling && this.state.save.town === this.flight.to) {
      if (this.state.updateDiscovery()) this.airportBadge = true;
      this.state.persist();
    }
    this.yaw = -Math.PI / 2;
    this.switchMode("play");
    if (this.airportBadge) {
      this.celebrateBadge(this.state.town.airport.shortName);
      this.airportBadge = false;
    }
  }

  boardPlane(to: Town = this.state.town) {
    if (this.mode === "play") this.watchPlanes();
    if (this.mode !== "spotter" && this.mode !== "pilot") return;
    if (!this.cockpit) {
      this.cockpit = createCockpit();
      this.camera.add(this.cockpit.root);
    }
    const walkIn = this.mode === "spotter" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.flight = new Flight(walkIn, this.state.town.id, to.id);
    this.switchMode("pilot");
    this.sound.chime(784, 523);
  }

  flightAction() {
    if (this.flight?.phase === "parked") this.boardPlane();
    else this.flight?.command();
    this.events.onSnapshot();
  }

  private pilot(dt: number) {
    const f = this.flight!;
    const { moveX, moveY, jumpPressed } = this.input.poll(dt);
    this.input.consumeButtons();
    if ((jumpPressed || moveY > 0.3) && f.phase === "ready") f.command();
    else if (jumpPressed && f.phase === "flying") f.command();
    const before = f.phase, rings = f.rings;
    f.step(dt, moveX, moveY);
    if (f.crossing && f.to !== this.state.save.town) {
      const next = townById(f.to);
      this.state.arrive(next);
      this.mountTown(next);
      this.sound.chime(523, 784);
    }
    if (rings !== f.rings) {
      this.effects.passSkyRing();
      this.sound.chime(523 + 55 * rings, 784 + 60 * rings);
      if (!f.target) this.events.onReward("All sky rings!", f.phase === "return" ? "Heading for the runway" : "Ready to land");
    }
    if (before === "approach" && f.phase === "rollout") {
      this.lastLanding = this.elapsed;
      this.state.save.flights++;
      this.state.save.skyRings = Math.max(this.state.save.skyRings, f.rings);
      this.state.updateDiscovery();
      this.state.persist();
      this.sound.footfall(false, true);
      this.sound.chime(523, 659, 784, 1047);
      this.events.onReward("Pilot wings!", "Welcome to " + this.state.town.name);
    }
  }

  get photoStars() {
    const { phase, nextTouchdownIn } = this.airport.state;
    if (this.elapsed - this.lastLanding < 1.65 || nextTouchdownIn <= 0.85) return 3;
    return phase === "landing" || nextTouchdownIn < 3.5 ? 2 : 1;
  }

  takePhoto() {
    const stars = this.photoStars;
    this.state.save.photoStars = Math.max(this.state.save.photoStars, stars);
    this.state.persist();
    this.sound.chime(...(stars === 3 ? [523, 659, 784, 1047] : [659, 880]));
    // Read only our WebGL frame, never a device camera or a page screenshot.
    this.renderer.render(this.scene, this.camera);
    const photo = document.createElement("canvas");
    photo.width = 480;
    photo.height = Math.round(photo.width / this.camera.aspect);
    photo.getContext("2d")!.drawImage(this.canvasElement, 0, 0, photo.width, photo.height);
    return { stars, src: photo.toDataURL("image/jpeg", 0.88) };
  }

  get destination() {
    const { race, player } = this.state;
    const { raceRoute } = this.state.town;
    const objective = race ? undefined : this.state.getObjective();
    if (!player || (!objective && !race)) return null;
    const [x, z] = race ? raceRoute[race.next] : [objective!.position[0], objective!.position[2]];
    const dx = x - player.position.x, dz = z - player.position.z;
    return {
      dx, dz, distance: Math.ceil(Math.hypot(dx, dz)), direction: Math.atan2(dx, -dz) - this.yaw,
      name: race ? "Ring " + (race.next + 1) + "/" + raceRoute.length : objective!.shortName,
    };
  }

  private tick = (now: number) => {
    if (document.hidden || this.paused) return;
    const dt = this.previousFrame ? Math.min(0.2, (now - this.previousFrame) / 1000) : 0;
    this.previousFrame = now;
    // Ignore brief stalls while shaders compile. On a sustained slowdown, trim
    // the 3D buffer first, then the extra lake pass. The touch UI stays sharp.
    if (this.pixelBudget > 850_000) {
      this.slowFrames = dt > 1 / 26 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
      if (this.slowFrames >= 40) {
        this.slowFrames = 0;
        this.pixelBudget = this.pixelBudget > 1_250_000 ? 1_250_000 : 850_000;
        this.resize();
      }
    }
    this.advance(dt);
  };

  advance(seconds: number) {
    if (this.paused || !Number.isFinite(seconds) || seconds < 0) return;
    const steps = Math.max(1, Math.ceil(seconds * 60));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.elapsed += dt;
      if (this.flight) {
        if (dt) this.pilot(dt);
        continue;
      }
      if (this.mode === "play" && dt) this.updatePlayer(dt);
      const landings = this.airport.state.landingCount;
      this.airport.update(this.elapsed);
      if (landings !== this.airport.state.landingCount) this.lastLanding = this.elapsed;
    }
    const f = this.flight;
    if (f) {
      this.airport.aircraft.visible = !f.cockpit;
      const rollout = f.phase === "rollout" ? this.elapsed - this.lastLanding : -1;
      this.airport.fly(f.position, f.yaw, f.pitch, -f.bank, f.gear, f.speed, this.elapsed, rollout);
    }
    this.updateScene(seconds);
    this.updateCamera(seconds);
    for (const { id } of animals) {
      const root = this.rigs[id].root;
      this.effects.contact(id, root, this.world.groundHeight(root.position.x, root.position.z));
    }
    const position = this.state.player?.position;
    this.level.updateLake(this.elapsed, this.camera, this.mode === "play" && this.swimming, position?.x, position?.z, this.pixelBudget > 850_000);
    this.level.updateSky(this.elapsed, this.camera, f?.clouds, f?.cockpit);
    this.renderer.render(this.scene, this.camera);
    if (this.elapsed - this.lastUI >= 0.08) {
      this.lastUI = this.elapsed;
      this.events.onSnapshot();
    }
  }

  private celebrateBadge(name: string) {
    const pos = this.state.player!.position;
    this.effects.burst(pos.x, this.world.groundHeight(pos.x, pos.z) + 0.87, pos.z, "#ffcb39", 24, 0.075);
    this.sound.chime(523, 659, 784, 1047);
    const complete = this.state.badgeCount() === this.state.town.landmarks.length;
    this.events.onReward(complete ? "Golden scarf!" : name, complete ? "All six badges collected" : "New badge!");
  }

  private turnTowards(angle: number, dt: number) {
    const delta = angle - this.yaw;
    this.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 5.2));
  }

  private climbTree(dt: number, release: boolean) {
    const climb = this.climb!;
    const { tree, yaw } = climb;
    const scale = this.state.animalDefinition.scale;
    const p = this.state.player!;
    const pos = p.position, v = p.velocity;
    const dirX = Math.sin(yaw), dirZ = -Math.cos(yaw);
    if (release) climb.phase = "down";
    p.heading = Math.PI - yaw;
    p.dashTimer = 0;
    if (climb.phase === "approach") {
      const distance = Math.hypot(tree.x - pos.x, tree.z - pos.z) - tree.trunkRadius - 0.55 * scale;
      const speed = Math.min(4.5, distance / dt);
      v.x = dirX * speed;
      v.z = dirZ * speed;
      pos.x += v.x * dt;
      pos.z += v.z * dt;
      if (distance > 0.07) return;
      climb.phase = "up";
    }
    p.grounded = false;
    v.x = v.z = 0;
    v.y = climb.phase === "up" ? 1.85 : climb.phase === "down" ? -2.4 : 0;
    const perch = Math.max(0.85, tree.climbHeight - 0.64 * scale);
    pos.y = clamp(pos.y + v.y * dt, 0, perch);
    if (climb.phase === "up" && pos.y === perch) {
      climb.phase = "rest";
      if ((this.harvested.get(tree) ?? 0) <= this.elapsed) {
        this.harvested.set(tree, this.elapsed + 25);
        this.state.save.gumleafScore += 3;
        this.state.persist();
        this.effects.burst(pos.x, this.world.groundHeight(pos.x, pos.z) + pos.y + 1.3 * scale, pos.z, "#a8de55", 14);
        this.sound.chime(659, 784, 988);
        this.events.onReward("Treetop snack!", "+3 gumleaves");
      }
    }
    if (climb.phase === "down" && pos.y === 0) {
      p.grounded = true;
      v.y = 0;
      this.climb = null;
    }
  }

  private updatePlayer(dt: number) {
    const player = this.state.player!;
    const pos = player.position, v = player.velocity, animal = this.state.animalDefinition;
    const input = this.input.poll(dt);
    const { jumpPressed, dashPressed } = input;
    this.input.consumeButtons();
    const forward = input.moveY > 0.42 && Math.abs(input.moveX) < 0.15;
    if (this.state.race && forward && (!this.drag || this.drag.steer) && !this.input.orbit) {
      // Account for momentum as the faster jaguar rounds each bend.
      this.faceObjective();
    }
    if (this.input.orbit) this.nextTurn = null;
    if (this.nextTurn !== null) {
      this.turnTowards(this.nextTurn, dt);
      if (Math.abs(Math.sin((this.nextTurn - this.yaw) / 2)) < 0.002) this.nextTurn = null;
    }
    this.yaw += this.input.orbit * dt * 1.9;
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const x = input.moveX * cos + input.moveY * sin;
    const z = input.moveX * sin - input.moveY * cos;
    const moving = Math.hypot(x, z) > 0.045;
    const inWater = this.world.isWater(pos.x, pos.z);
    const feline = player.animal === "jaguar";
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);

    if (this.climb) {
      this.climbTree(dt, jumpPressed || dashPressed || (moving && this.climb.phase === "rest"));
      return;
    }
    const tree = jumpPressed && !inWater && this.nearbyTree;
    if (tree) {
      const yaw = Math.atan2(tree.x - pos.x, pos.z - tree.z);
      this.climb = { tree, phase: "approach", yaw };
      this.nextTurn = yaw + 1.22;
      this.climbTree(dt, false);
      return;
    }
    if ((dashPressed || (jumpPressed && inWater)) && player.dashCooldown <= 0 && player.grounded) {
      if (moving) player.heading = Math.atan2(x, z);
      player.dashCooldown = 1.65;
      player.dashTimer = 0.62;
    }
    if (moving && player.grounded) {
      const diff = Math.atan2(x, z) - player.heading;
      player.heading += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * (inWater ? 7 : 13)));
    }
    const sprint = player.dashTimer > 0;
    // Walk in body lengths. Timed races retain their original speeds so old bests stay beatable.
    const stride = this.state.race ? 1 : animal.scale;
    const speed = (sprint ? animal.dash * Math.sqrt(stride) : animal.speed * stride)
      * (inWater && player.grounded ? (feline ? 0.65 : 0.57) : 1);
    if (player.grounded) {
      const power = player.crouch > 0 ? 0.13 : sprint ? 1 : Math.hypot(x, z);
      const strength = inWater ? 6 : 14;
      v.x = damp(v.x, Math.sin(player.heading) * speed * power, strength, dt);
      v.z = damp(v.z, Math.cos(player.heading) * speed * power, strength, dt);
      if (jumpPressed && !inWater && player.crouch <= 0) player.crouch = feline ? 0.13 : 0.065;
      if (player.crouch > 0) {
        player.crouch = Math.max(0, player.crouch - dt);
        if (player.crouch === 0) {
          const launch = (feline ? (sprint ? 15 : 10.2) : moving ? 6 : 2.6) * Math.sqrt(stride);
          v.x = Math.sin(player.heading) * launch;
          v.z = Math.cos(player.heading) * launch;
          v.y = (feline ? 7.6 : 5.25) * Math.sqrt(stride);
          player.grounded = false;
        }
      }
    } else if (moving) {
      // Carry takeoff momentum through the arc, allowing just a little steering.
      v.x = damp(v.x, x * speed, 1.6, dt);
      v.z = damp(v.z, z * speed, 1.6, dt);
    }
    v.y -= 19.4 * dt;
    pos.x += v.x * dt;
    pos.y += v.y * dt;
    pos.z += v.z * dt;
    this.resolveWorldCollisions();
    const radius = Math.hypot(pos.x, pos.z), limit = this.state.town.walkRadius;
    if (radius > limit) {
      pos.x *= limit / radius;
      pos.z *= limit / radius;
    }
    // Stay on the public side of the airport rail, away from jet traffic.
    if (pos.x > 44 && pos.z > -43 && pos.z < 32) pos.x = 44;
    const waterNow = this.world.isWater(pos.x, pos.z);
    const ground = this.world.groundHeight(pos.x, pos.z);
    const dust = this.state.save.town === "snowy" ? "#f0fbff" : this.state.save.town === "outback" ? "#e9a675" : "#d5be8c";
    if (pos.y <= 0) {
      if (!player.grounded || (!inWater && waterNow)) {
        this.effects.burst(pos.x, ground + 0.18, pos.z, waterNow ? "#b7f3ff" : dust, waterNow ? 18 : 6, 0.075);
        this.sound.footfall(waterNow, true);
      }
      pos.y = v.y = 0;
      player.grounded = true;
    }
    const pace = Math.hypot(v.x, v.z);
    if (pace > 1 && player.grounded && this.elapsed > this.trailTime) {
      this.trailTime = this.elapsed + (waterNow ? 0.29 : clamp(1.35 * animal.scale / pace, 0.13, 0.37));
      this.sound.footfall(waterNow, false);
      if (waterNow || sprint) this.effects.burst(pos.x, ground + 0.18, pos.z, waterNow ? "#b8faff" : dust, waterNow ? 5 : 2, 0.053);
    }
    const landmark = this.state.updateDiscovery();
    if (landmark) this.celebrateBadge(landmark.shortName);
    const collected = this.state.collectNearbyItem();
    if (collected) {
      this.respawnTimers.set(collected.id, this.elapsed + 12);
      this.effects.burst(pos.x, ground + 0.72, pos.z, "#a2ed50", 12, 0.08);
      if (collected.completedHunt) {
        this.sound.chime(659, 784, 988, 1319);
        this.events.onReward("Leaf hunt complete!", this.state.town.name + " · All " + this.state.town.items.length + " found");
      } else this.sound.chime(784, 988);
    }
    const race = this.state.race;
    if (race) {
      const result = this.state.updateRace(dt);
      if (result) {
        this.effects.burst(pos.x, ground + 1.3, pos.z, "#ffbd48", result === "gate" ? 15 : 60);
        if (result === "gate") {
          this.sound.chime(440 + race.next * 55);
          this.faceObjective();
        }
        else {
          this.sound.chime(523, 659, 784, 1047, 1319);
          this.events.onReward(result === "best" ? "New best time!" : "Finish!", this.state.town.raceName + " · " + race.seconds.toFixed(1) + " s");
        }
      }
    }
  }

  private updateCamera(dt: number) {
    const cam = this.camera;
    let fov = 55;
    if (this.mode === "choose") {
      fov = 42;
      const distance = 6.6 * Math.max(1, 0.9 / cam.aspect);
      const spread = 2 * distance * Math.tan(Math.PI * fov / 360) * Math.min(cam.aspect * 0.213, 0.366);
      const left = this.world.groundHeight(-spread, 9.6), right = this.world.groundHeight(spread, 9.22);
      const base = (left + right) / 2;
      cam.position.set(0, 1.68 + base, 9.6 + distance);
      cam.lookAt(0, 1.76 + base, 9.6);
      this.rigs.koala.root.position.set(-spread, left, 9.6);
      this.rigs.koala.root.rotation.y = 0.45;
      this.rigs.jaguar.root.position.set(spread, right, 9.22);
      this.rigs.jaguar.root.rotation.y = -0.65;
    } else if (this.flight) {
      const f = this.flight, pos = f.position;
      const airborne = THREE.MathUtils.smoothstep(f.altitude, 1, 16);
      this.cockpit!.root.visible = f.cockpit;
      if (f.cockpit) {
        fov = cam.aspect < 0.9 ? 80 : cam.aspect < 1.5 ? 73 : 70;
        this.cockpit!.update({
          speed: f.speed, altitude: f.altitude, pitch: f.pitch, bank: f.bank, yaw: Math.PI - f.yaw,
          gear: f.gear, elapsed: this.elapsed, aspect: cam.aspect, aisle: f.aisle,
          route: f.travelling ? townById(f.from).code + " › " + townById(f.to).code : this.state.town.name.toUpperCase(),
        });
        const forward = 4.1;
        cam.position.set(pos.x + Math.sin(f.yaw) * forward, pos.y + 0.52 + Math.sin(f.pitch) * forward, pos.z + Math.cos(f.yaw) * forward);
        cam.rotation.set(f.pitch * 0.8 - 0.115 - airborne * 0.19, f.yaw + Math.PI, -f.bank * 0.85, "YXZ");
      } else {
        fov = 59;
        const back = Math.max(19, 17 / cam.aspect);
        cam.position.set(pos.x - Math.sin(f.yaw) * back, pos.y + 5.6 + airborne * 4.5, pos.z - Math.cos(f.yaw) * back);
        cam.lookAt(pos.x, pos.y + 1.1, pos.z);
      }
    } else if (this.mode === "ride" && this.ride) {
      const { vehicle, eye, chase, aim } = this.ride;
      fov = this.firstPerson ? 75 : 57;
      if (cam.aspect < 1) fov += 14;
      cam.position.fromArray(this.firstPerson ? eye : chase);
      if (!this.firstPerson) cam.position.applyAxisAngle(cam.up, this.yaw);
      vehicle.localToWorld(cam.position);
      if (!this.firstPerson) {
        cam.position.y = Math.max(cam.position.y, this.world.groundHeight(cam.position.x, cam.position.z) + 1.5);
      }
      cam.lookAt(vehicle.localToWorld(this.tracking.fromArray(aim)));
      if (this.firstPerson) cam.rotateY(this.yaw);
    } else if (this.mode === "spotter") {
      this.airport.trackingTarget.getWorldPosition(this.tracking);
      const rail = 42 - Math.max(0, 9.6 / cam.aspect - 12);
      const distance = Math.hypot(this.tracking.x - rail, this.tracking.z + 7);
      cam.position.set(rail, 2.55 + (42 - rail) * 0.1 + Math.max(0, distance - 19) * 0.052, -7);
      fov = clamp(2 * Math.atan(9.7 / (Math.min(1.8, cam.aspect) * distance)) * 180 / Math.PI, 11, 89);
      cam.lookAt(this.tracking);
    } else {
      const pos = this.state.player!.position;
      const mix = this.snapCamera ? 1 : 1 - Math.exp(-dt * 14);
      this.focus.x += (pos.x - this.focus.x) * mix;
      const height = this.world.groundHeight(pos.x, pos.z) + (this.climb ? pos.y - 0.75 : pos.y * 0.65 - this.immersion * 0.55);
      this.focus.y += (height - this.focus.y) * mix;
      this.focus.z += (pos.z - this.focus.z) * mix;
      const dx = -Math.sin(this.yaw), dz = Math.cos(this.yaw);
      let distance = this.climb ? 3.8 : 6.6;
      // Pull in when a building would hide the player.
      for (const obstacle of this.world.colliders) {
        const x = obstacle.center[0] - this.focus.x, z = obstacle.center[1] - this.focus.z;
        const depth = dx * x + dz * z;
        const width = obstacle.kind === "circle" ? obstacle.radius : Math.abs(dz) * obstacle.halfSize[0] + Math.abs(dx) * obstacle.halfSize[1];
        if (depth > 0 && Math.abs(dz * x - dx * z) < width + 0.4) {
          const near = obstacle.kind === "circle" ? obstacle.radius : Math.abs(dx) * obstacle.halfSize[0] + Math.abs(dz) * obstacle.halfSize[1];
          distance = Math.min(distance, Math.max(1.25, depth - near - 0.4));
        }
      }
      // Keep the sightline below branches on a jump. Pulling the camera
      // towards a nearby trunk alone can put it inside the crown.
      const eye = this.focus.y + 0.65;
      let maxSlope = Infinity;
      for (const tree of this.world.treeObstacles) {
        const x = tree.x - this.focus.x, z = tree.z - this.focus.z;
        const depth = dx * x + dz * z;
        if (depth < 0.1 || depth > distance + tree.radius || tree === this.climb?.tree) continue;
        const side = Math.abs(dz * x - dx * z);
        if (side >= tree.radius) continue;
        const clearance = this.world.groundHeight(tree.x, tree.z) + tree.minY - 0.28 - eye;
        const width = clearance > 0.4 ? tree.trunkRadius + 0.24 : tree.radius;
        if (side < width) distance = Math.min(distance, Math.max(1.25, depth - Math.sqrt(width * width - side * side)));
        if (clearance > 0.4) {
          const far = depth + Math.sqrt(tree.radius * tree.radius - side * side);
          maxSlope = Math.min(maxSlope, clearance / Math.min(distance, far));
        }
      }
      this.cameraDistance = this.snapCamera ? distance : damp(this.cameraDistance, distance, this.cameraDistance > distance ? 16 : 5, dt);
      distance = this.cameraDistance;
      const rise = this.climb ? 2.21 : 2.86 + (6.6 - distance) * 0.32;
      const cameraY = Math.min(this.focus.y + rise, eye + distance * maxSlope);
      cam.position.set(this.focus.x + dx * distance, this.snapCamera ? cameraY : damp(cam.position.y, cameraY, 16, dt), this.focus.z + dz * distance);
      cam.position.y = Math.max(cam.position.y, this.world.groundHeight(cam.position.x, cam.position.z) + 1.25);
      cam.lookAt(this.focus.x, this.focus.y + (this.climb ? 1.29 : 0.65 + distance * 0.132), this.focus.z);
    }
    if (cam.fov !== fov) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    this.snapCamera = false;
  }

  private updateScene(dt: number) {
    const player = this.state.player;
    const time = this.elapsed;
    this.world.update?.(time, !!this.flight, this.mode === "play" ? player?.position : undefined);
    for (const { id, scale } of animals) {
      const rig = this.rigs[id];
      rig.root.visible = this.mode === "choose" || (this.mode === "play" && player?.animal === id);
      if (!rig.root.visible) continue;
      rig.root.scale.setScalar(this.mode === "choose" ? 1 : scale);
      rig.setGoldenScarf(this.state.save.cosmetics.includes("golden-scarf"));
      if (this.mode === "choose") {
        rig.update(time + (id === "koala" ? 0 : 2.4), 0, false);
      } else if (player) {
        const { x, y, z } = player.position;
        const swimming = this.swimming;
        const climbing = !!this.climb && this.climb.phase !== "approach";
        this.immersion = damp(this.immersion, swimming ? 1.05 * scale : 0, 10, dt);
        rig.root.position.set(x, y + this.world.groundHeight(x, z) - this.immersion, z);
        rig.root.rotation.y = player.heading;
        const v = player.velocity;
        rig.update(time, (climbing ? Math.abs(v.y) : Math.hypot(v.x, v.z)) / scale, !player.grounded && !climbing, {
          climbing, swimming, crouching: player.crouch > 0, verticalVelocity: v.y,
        });
      }
    }
    const destination = this.mode === "play" && !this.climb ? this.destination : null;
    if (this.flight) this.effects.skyRing(this.flight.position, this.flight.target);
    else if (destination && player) {
      this.effects.guide(player.position.x, player.position.z, destination.dx, destination.dz, time, this.state.race?.next);
    } else this.effects.guide(0, 0, 0, 0, time);
    this.effects.update(dt);
    this.world.landmarkBeacons.forEach((beacon, id) => {
      beacon.visible = this.mode === "play" && !this.state.save.unlockedLandmarks.includes(id);
      beacon.scale.setScalar(1 + Math.sin(time * 2.6) * 0.08);
      beacon.rotation.y = time;
    });
    this.world.collectiblePivots.forEach(({ id, pivot, ring }, index) => {
      const respawn = this.respawnTimers.get(id);
      if (respawn && time >= respawn && player && Math.hypot(player.position.x - pivot.position.x, player.position.z - pivot.position.z) > 3) {
        this.respawnTimers.delete(id);
        this.state.respawnItem(id);
      }
      pivot.visible = this.mode === "play" && !this.respawnTimers.has(id);
      if (!pivot.visible) return;
      ring.visible = !this.state.save.foundLeaves.includes(id);
      pivot.rotation.y = time * 1.65 + index;
      pivot.position.y = pivot.userData.ground + 0.72 + Math.sin(time * 2.4 + index) * 0.1;
    });
    const aircraft = this.airport.aircraft.position;
    const distance = aircraft.distanceTo(this.camera.position);
    const level = this.mode === "spotter" ? 1 : this.mode === "play" ? 0.4 : 0;
    if (this.mode === "ride") {
      const engine = this.state.save.town === "outback" ? 230 : this.state.save.town === "snowy" ? 860 : 420;
      this.sound.flyby(0.23, engine + Math.sin(this.elapsed * 2) * 40);
    } else {
      this.sound.flyby(this.flight ? 0.09 + this.flight.speed * 0.017 : level * Math.min(1, 180 / (distance * distance)), 310 + this.airport.state.speed * 36);
    }
  }

  private onPointerDown = (event: PointerEvent) => {
    const flying = this.flight?.phase === "flying";
    if (this.drag || (this.mode !== "play" && this.mode !== "ride" && !flying) || this.paused) return;
    const point = flying ? { x: event.clientX, y: event.clientY } : this.getPlayerScreenPosition();
    const steer = this.mode !== "ride" && Math.hypot(event.clientX - point.x, event.clientY - point.y) < this.touchRadius;
    this.drag = { id: event.pointerId, steer, x: steer ? point.x : event.clientX, y: steer ? point.y : event.clientY };
    this.canvasElement.setPointerCapture(event.pointerId);
    this.onPointerMove(event);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.drag || event.pointerId !== this.drag.id) return;
    if (this.drag.steer) {
      this.input.setDragVector((event.clientX - this.drag.x) / this.touchRadius, (this.drag.y - event.clientY) / this.touchRadius);
    } else {
      this.nextTurn = null;
      this.yaw -= (event.clientX - this.drag.x) * 4.2 / this.canvasElement.clientWidth;
      this.drag.x = event.clientX;
    }
  };

  private endPointer = (event: PointerEvent) => {
    if (this.drag?.id !== event.pointerId) return;
    this.drag = null;
    this.input.clearDrag();
  };

  getPlayerScreenPosition() {
    const rect = this.canvasElement.getBoundingClientRect();
    const pos = this.state.player?.position;
    const projected = pos ? new THREE.Vector3(pos.x, pos.y + this.world.groundHeight(pos.x, pos.z) + 1.05 * this.state.animalDefinition.scale - this.immersion, pos.z).project(this.camera) : new THREE.Vector3();
    return { x: rect.left + (projected.x + 1) * 0.5 * rect.width, y: rect.top + (1 - projected.y) * 0.5 * rect.height };
  }

  private get touchRadius() {
    return clamp(Math.min(this.canvasElement.clientWidth, this.canvasElement.clientHeight) * 0.14, 76, 124);
  }

  private resolveWorldCollisions() {
    const player = this.state.player;
    if (!player) return;
    const scale = this.state.animalDefinition.scale;
    const playerRadius = (player.animal === "jaguar" ? 0.92 : 0.78) * scale;

    for (const tree of this.world.treeObstacles) {
      const dx = player.position.x - tree.x, dz = player.position.z - tree.z;
      const radius = tree.trunkRadius + (player.animal === "koala" ? 0.55 : 0.68) * scale;
      if (Math.abs(dx) > radius || Math.abs(dz) > radius) continue;
      const length = Math.hypot(dx, dz);
      if (length >= radius) continue;
      const nx = length ? dx / length : 0, nz = length ? dz / length : 1;
      player.position.x = tree.x + nx * radius;
      player.position.z = tree.z + nz * radius;
      this.removeVelocityIntoNormal(nx, nz);
    }
    for (const collider of this.world.colliders) {
      if (collider.kind === "circle") {
        const dx = player.position.x - collider.center[0];
        const dz = player.position.z - collider.center[1];
        const distance = Math.hypot(dx, dz);
        const minimum = collider.radius + playerRadius;
        if (distance > 0 && distance < minimum) {
          const nx = dx / distance;
          const nz = dz / distance;
          player.position.x = collider.center[0] + nx * minimum;
          player.position.z = collider.center[1] + nz * minimum;
          this.removeVelocityIntoNormal(nx, nz);
        } else if (distance === 0) {
          player.position.z = collider.center[1] + minimum;
          this.removeVelocityIntoNormal(0, 1);
        }
      } else {
        const nearestX = THREE.MathUtils.clamp(player.position.x, collider.center[0] - collider.halfSize[0], collider.center[0] + collider.halfSize[0]);
        const nearestZ = THREE.MathUtils.clamp(player.position.z, collider.center[1] - collider.halfSize[1], collider.center[1] + collider.halfSize[1]);
        const dx = player.position.x - nearestX;
        const dz = player.position.z - nearestZ;
        const distance = Math.hypot(dx, dz);
        if (distance > 0 && distance < playerRadius) {
          const nx = dx / distance;
          const nz = dz / distance;
          player.position.x = nearestX + nx * playerRadius;
          player.position.z = nearestZ + nz * playerRadius;
          this.removeVelocityIntoNormal(nx, nz);
        } else if (distance === 0 && pointInsideBox(player.position.x, player.position.z, collider.center, collider.halfSize)) {
          const left = Math.abs(player.position.x - (collider.center[0] - collider.halfSize[0]));
          const right = Math.abs(collider.center[0] + collider.halfSize[0] - player.position.x);
          const top = Math.abs(player.position.z - (collider.center[1] - collider.halfSize[1]));
          const bottom = Math.abs(collider.center[1] + collider.halfSize[1] - player.position.z);
          const edge = Math.min(left, right, top, bottom);
          if (edge === left) {
            player.position.x = collider.center[0] - collider.halfSize[0] - playerRadius;
            this.removeVelocityIntoNormal(-1, 0);
          } else if (edge === right) {
            player.position.x = collider.center[0] + collider.halfSize[0] + playerRadius;
            this.removeVelocityIntoNormal(1, 0);
          } else if (edge === top) {
            player.position.z = collider.center[1] - collider.halfSize[1] - playerRadius;
            this.removeVelocityIntoNormal(0, -1);
          } else {
            player.position.z = collider.center[1] + collider.halfSize[1] + playerRadius;
            this.removeVelocityIntoNormal(0, 1);
          }
        }
      }
    }
  }

  private removeVelocityIntoNormal(nx: number, nz: number) {
    const player = this.state.player;
    if (!player) return;
    const dot = player.velocity.x * nx + player.velocity.z * nz;
    if (dot >= 0) return;
    player.velocity.x -= dot * nx;
    player.velocity.z -= dot * nz;
  }

}

function pointInsideBox(x: number, z: number, center: [number, number], halfSize: [number, number]) {
  return Math.abs(x - center[0]) <= halfSize[0] && Math.abs(z - center[1]) <= halfSize[1];
}
