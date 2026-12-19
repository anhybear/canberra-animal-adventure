import { animals } from "../assets/manifest";
import { towns, townById } from "../render/towns";
import { mapX, mapZ, townMap } from "./atlas";
import { ringCount } from "../simulation/flight";
import type { GameApp } from "../render/gameApp";
import { icon, titleArt } from "./art";

export function createUI(root: HTMLElement, game: GameApp) {
  root.innerHTML = `
    <main class="game-shell">
      <div class="canvas-host" data-canvas-host></div>
      <section class="animal-picker" data-picker hidden>
        <h1>${titleArt()}</h1>
        <p class="choose-line">Choose your explorer</p>
        <button class="sound circle" data-mute aria-label="Sound"></button>
        <div class="choices">
          ${animals.map(({ id, name }) => `
            <button class="choose" data-animal="${id}"><span>${name} ${icon("play")}</span></button>`).join("")}
        </div>
      </section>
      <section data-hud hidden>
        <div class="hud-top">
          <button data-progress class="score dark" aria-label="My badges and gumleaves">
            ${icon("star")}<b data-count></b><i></i>${icon("leaf")}<b data-leaves></b>
          </button>
          <button data-objective class="direction dark" title="Turn towards this destination">
            <span data-arrow>${icon("arrow")}</span><strong data-target></strong><small data-distance></small>
          </button>
          <div class="shortcuts">
            <button data-travel class="pill gold" aria-label="Fly to another town">${icon("plane")} Fly to…</button>
            <button data-airport class="pill blue" aria-label="Airport">${icon("camera")}<span>Airport</span></button>
            <button data-menu class="circle" aria-label="Open field guide and map">${icon("map")}</button>
          </div>
        </div>
        <div class="actions">
          <button class="action gold" data-dash>${icon("dash")}<span>Dash</span></button>
          <button class="action green" data-jump>${icon("jump")}<span data-jump-title>Jump</span></button>
        </div>
        <div class="race-info dark" data-race-info hidden><strong data-time></strong><button data-stop aria-label="End race">${icon("close")}</button></div>
        <div class="hint dark" data-hint hidden></div>
        <button class="pill green local-ride" data-ride data-quick-ride hidden>${icon("play")}<span data-ride-label></span></button>
      </section>
      <section class="spotter" data-spotter hidden>
        <div class="hud-top">
          <button data-explore class="pill cream">${icon("back")} Explore</button>
          <div class="flight dark"><strong data-phase></strong><span data-countdown></span></div>
          <button data-again class="pill cream" aria-label="Watch again">${icon("replay")} <span>Again</span></button>
        </div>
        <div class="viewfinder"></div>
        <div class="print" data-photo hidden><img alt="Your photo of the plane"/><div data-stars></div><strong data-caption></strong></div>
        <div class="shutter"><span class="dark" data-photo-hint>Snap the landing!</span>
          <button class="circle" data-shoot aria-label="Take a photo of the plane">${icon("camera")}</button>
        </div>
        <div class="spot-options">
          <button class="pill cream" data-travel>${icon("globe")} Fly to…</button>
          <button class="pill gold board" data-board>${icon("plane")} Fly the plane</button>
        </div>
      </section>
      <section class="pilot" data-pilot hidden>
        <div class="hud-top">
          <button class="pill cream" data-explore>${icon("back")} Explore</button>
          <div class="flight dark"><span data-bearing>${icon("arrow")}</span><span data-pilot-badge hidden>${icon("wings")}</span><strong data-flight-status></strong><span data-flight-score></span></div>
          <button class="pill cream" data-view>${icon("camera")} <b data-view-name>Outside</b></button>
        </div>
        <div data-flying-tip class="hint dark"></div>
        <div class="pilot-actions">
          <button class="pill cream" data-travel data-switch-town>${icon("globe")} Change town</button>
          <button class="pill cream" data-cabin>Cabin</button>
          <button class="pill cream" data-assist></button>
          <button class="pill gold" data-fly-action>${icon("plane")} <b data-fly-label>Take off</b></button>
        </div>
      </section>
      <section class="pilot" data-scenic hidden>
        <div class="hud-top">
          <button class="pill cream" data-hop-off>${icon("back")} Hop off</button>
          <div class="flight dark"><strong data-ride-title></strong></div>
          <button class="pill cream" data-ride-cam>${icon("camera")}<b data-ride-view></b></button>
        </div>
        <div class="hint dark">Drag to look around</div>
        <div class="actions">
          <button class="action gold" data-ride-sound>${icon("sound")}<span data-ride-call></span></button>
        </div>
      </section>
      <div class="joystick" data-joystick hidden><span data-knob></span></div>
      <div class="save-warning dark" data-save-warning role="status" hidden>Can’t save. Keep this tab open.</div>
      <div data-toast class="toast dark" role="status" hidden>${icon("star")}<div><strong data-toast-title></strong><span data-toast-detail></span></div></div>
      <dialog class="guide departures" data-departures aria-labelledby="departure-title">
        <div class="guide-header">
          <div><p class="from" data-from></p><h2 id="departure-title">Where to, Captain?</h2></div>
          <button class="circle" data-close-travel aria-label="Close departures">${icon("close")}</button>
        </div>
        <div class="tickets">
          ${towns.map(t => `<button class="ticket" data-town="${t.id}" aria-label="Fly to ${t.name}">
            <img src="${import.meta.env.BASE_URL}postcards/${t.id}.webp" alt="" draggable="false"/>
            <span class="route-code">${t.code}</span><span class="postmark" data-stamp hidden>${icon("tick")} Visited</span>
            <strong>${t.name}</strong><span class="ticket-meta"><span data-ticket-label></span><span data-earned></span></span>
          </button>`).join("")}
        </div>
        <div class="passport">${icon("globe")} <span data-passport></span></div>
      </dialog>
      <dialog class="guide" data-guide aria-labelledby="guide-title">
        <div class="guide-header">
          <h2 id="guide-title">Adventure map</h2>
          <div class="options">
            <button class="circle" data-full aria-label="Toggle fullscreen">${icon("fullscreen")}</button>
            <button class="circle" data-mute aria-label="Sound"></button>
            <button class="circle" data-close-guide aria-label="Close guide">${icon("close")}</button>
          </div>
        </div>
        <div class="guide-grid">
          <section>
            <div class="atlas" data-atlas></div>
            <p data-map-help></p>
          </section>
          <section class="activities">
            <button class="pill blue" data-travel>${icon("globe")}<span>Departures<small data-visits></small></span>${icon("play")}</button>
            <button class="pill gold" data-ride data-guide-ride hidden>${icon("camera")}<span><span data-local-name></span><small>See the sights</small></span>${icon("play")}</button>
            <button class="pill gold" data-board><i data-pilot-icon>${icon("plane")}</i><span>Fly the plane<small data-wings></small></span>${icon("play")}</button>
            <button class="pill blue" data-airport>${icon("camera")}<span>Plane Spotter<small data-best-photo></small></span>${icon("play")}</button>
            <button class="pill gold" data-race>${icon("race")}<span><span data-race-label></span><small data-best-time></small></span>${icon("play")}</button>
            <button class="pill green" data-change-animal>${icon("paw")} Change animal</button>
          </section>
        </div>
        <p class="controls" data-controls></p>
        <button class="restart" data-restart>Restart adventure</button>
        <div class="confirm" data-confirm hidden><strong>Clear all your adventure progress?</strong>
          <button data-keep class="pill green">Keep playing</button><button data-reset class="pill cream">Yes, restart</button>
        </div>
      </dialog>
    </main>`;

  const get = <T extends HTMLElement = HTMLElement>(key: string) => root.querySelector<T>("[data-" + key + "]")!;
  const guide = get<HTMLDialogElement>("guide");
  const departures = get<HTMLDialogElement>("departures");
  const host = get("canvas-host");
  const photo = get("photo");
  game.mount(host);
  game.input.bindTouch(get("joystick"), get("knob"), get("jump"), get("dash"));
  const { state } = game;
  let touchControls = navigator.maxTouchPoints > 0;
  let toastTimer = 0;
  let hintTimer = 0;
  let lastMode = "";
  let lastSound: boolean | undefined;
  let lastScore = -1;
  let lastBadges = -1;

  function hint(message: string) {
    const el = get("hint");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => { el.hidden = true; }, 4900);
  }

  function reward(title: string, detail: string) {
    get("toast-title").textContent = title;
    get("toast-detail").textContent = detail;
    get("toast").hidden = false;
    get("hint").hidden = true;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { get("toast").hidden = true; }, 2700);
  }

  function openGuide() {
    if (game.mode !== "play" || !state.player) return;
    game.setPaused(true);
    get("toast").hidden = get("hint").hidden = true;
    get("confirm").hidden = true;
    get("restart").hidden = false;
    const { photoStars, unlockedLandmarks } = state.save;
    const best = state.bestTimes[state.player.animal];
    const { town } = state;
    document.getElementById("guide-title")!.textContent = town.name;
    get("atlas").innerHTML = townMap(town);
    get("race-label").textContent = town.raceName;
    get("visits").textContent = passport();
    guide.querySelector<HTMLButtonElement>("[data-board]")!.hidden = !!game.ride;
    get("guide-ride").hidden = !game.ride;
    get("local-name").textContent = game.ride?.name ?? "";
    const pos = state.player.position;
    get("you").style.left = mapX(Math.max(-55, Math.min(55, pos.x)));
    get("you").style.top = mapZ(Math.max(-46, Math.min(50, pos.z)));
    root.querySelectorAll<HTMLElement>("[data-place]").forEach((button) => {
      const unlocked = unlockedLandmarks.includes(button.dataset.place!);
      button.classList.toggle("found", unlocked);
      button.querySelector("span")!.innerHTML = icon(unlocked ? "tick" : button.dataset.place === town.airport.id ? "plane" : "star");
    });
    const found = state.leafCount();
    get("map-help").textContent = state.badgeCount() === town.landmarks.length ?
      (found === town.items.length ? "All six badges and every gumleaf found!" : "Leaf hunt · " + found + "/" + town.items.length + " found. Follow the arrows!") :
      state.save.cosmetics.includes("golden-scarf") ? "Pick a place to follow the arrows." : "Pick a place. Six local badges earn a golden scarf!";
    get("best-time").textContent = best ? state.animalDefinition.name + " best · " + best.toFixed(1) + " s" : "Race through " + town.raceRoute.length + " rings";
    get("best-photo").textContent = photoStars ? "Best photo · " + photoStars + " / 3 stars" : "Take a photo as a plane lands";
    get("wings").textContent = state.save.flights ? "Pilot wings · " + state.save.skyRings + " / " + ringCount + " rings" : "Sit in the cockpit";
    get("pilot-icon").innerHTML = icon(state.save.flights ? "wings" : "plane");
    get("controls").textContent = (touchControls ? "Drag your animal to move. Swipe the sky to look around." :
      "WASD or arrows to move. Drag to look around. Shift to dash. Space for your animal’s skill.") +
      (state.player.animal === "koala" ? " Walk to a gum tree and tap Climb!" : " Dash and pounce for a longer leap.");
    get("full").hidden = !document.fullscreenEnabled;
    guide.showModal();
  }

  function closeGuide() {
    guide.close();
    game.setPaused(false);
    (document.activeElement as HTMLElement)?.blur();
  }

  function passport() {
    return towns.filter(t => t.id === "canberra" || state.save.unlockedLandmarks.includes(t.airport.id)).length +
      " of " + towns.length + " towns visited";
  }

  function openTrips() {
    if (!state.player || game.mode === "ride" || (game.flight && !["ready", "parked"].includes(game.flight.phase))) return;
    if (guide.open) closeGuide();
    game.setPaused(true);
    get("toast").hidden = get("hint").hidden = true;
    get("from").textContent = "Departures from " + state.town.name;
    get("passport").textContent = passport();
    towns.forEach(t => {
      const button = departures.querySelector<HTMLButtonElement>(`[data-town="${t.id}"]`)!;
      const local = t === state.town;
      button.querySelector<HTMLElement>("[data-stamp]")!.hidden = t.id !== "canberra" && !state.save.unlockedLandmarks.includes(t.airport.id);
      button.querySelector("[data-ticket-label]")!.textContent = local ? "Local flight" : "Fly here";
      button.querySelector("[data-earned]")!.innerHTML = icon("star") + state.badgeCount(t) + "/" + t.landmarks.length;
      button.setAttribute("aria-label", local ? "Local flight over " + t.name : "Fly to " + t.name);
    });
    departures.showModal();
  }
  function closeTrips() {
    departures.close();
    game.setPaused(false);
    (document.activeElement as HTMLElement)?.blur();
  }

  const on = (name: string, action: (el: HTMLButtonElement) => void) => {
    root.querySelectorAll<HTMLButtonElement>("[data-" + name + "]").forEach((el) => {
      el.addEventListener("click", () => {
        el.blur();
        game.enableAudio();
        action(el);
      });
    });
  };
  on("animal", (button) => {
    game.chooseAnimal(button.dataset.animal === "jaguar" ? "jaguar" : "koala");
    hint(touchControls ? "Drag your animal or use the stick" : "Move with WASD or the arrow keys");
  });
  on("menu", openGuide);
  on("progress", openGuide);
  on("objective", () => game.destination ? game.faceObjective() : openGuide());
  on("close-guide", closeGuide);
  guide.addEventListener("cancel", (e) => { e.preventDefault(); closeGuide(); });
  get("atlas").addEventListener("click", event => {
    const id = (event.target as Element).closest<HTMLButtonElement>("[data-place]")?.dataset.place;
    if (id) { closeGuide(); game.pointTo(id); }
  });
  on("travel", openTrips);
  on("close-travel", closeTrips);
  departures.addEventListener("cancel", e => { e.preventDefault(); closeTrips(); });
  on("town", button => {
    const town = towns.find(t => t.id === button.dataset.town);
    if (!town) return;
    closeTrips();
    game.boardPlane(town);
  });
  on("mute", () => game.setMuted(!state.save.muted));
  on("change-animal", () => { closeGuide(); game.showChooser(); });
  on("restart", () => { get("restart").hidden = true; get("confirm").hidden = false; get("keep").focus(); });
  on("keep", closeGuide);
  on("reset", () => { closeGuide(); game.restartAdventure(); });
  on("race", () => { closeGuide(); game.startRace(); hint("Hold forward and dash through the rings!"); });
  on("stop", () => { state.race = null; get("hint").hidden = true; update(); });
  function watch() {
    if (guide.open) closeGuide();
    photo.hidden = true;
    game.watchPlanes();
  }
  on("airport", watch);
  on("again", watch);
  on("explore", () => game.explore());
  on("ride", () => {
    if (guide.open) closeGuide();
    game.startRide();
  });
  on("hop-off", () => game.explore());
  on("ride-cam", toggleView);
  on("ride-sound", () => game.soundRide());
  on("board", () => {
    if (guide.open) closeGuide();
    game.boardPlane();
  });
  on("fly-action", () => game.flightAction());
  function toggleView() {
    if (game.mode === "ride") {
      game.firstPerson = !game.firstPerson;
      game.yaw = 0;
      update();
      return;
    }
    if (!game.flight) return;
    game.flight.cockpit = !game.flight.cockpit;
    update();
  }
  on("view", toggleView);
  on("cabin", () => {
    game.flight?.changeSeat();
    update();
  });
  on("assist", () => {
    if (game.flight) game.flight.assist = !game.flight.assist;
    update();
  });
  function shoot() {
    const { stars, src } = game.takePhoto();
    photo.querySelector("img")!.src = src;
    get("stars").innerHTML = icon("star").repeat(stars);
    get("caption").textContent = stars === 3 ? "Touchdown!" : stars === 2 ? "Great shot!" : "Plane spotted!";
    photo.hidden = false;
    photo.getAnimations().forEach((anim) => { anim.currentTime = 0; });
  }
  on("shoot", shoot);

  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (document.fullscreenEnabled) void document.documentElement.requestFullscreen().catch(() => {});
  }
  on("full", fullscreen);
  window.addEventListener("keydown", (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "KeyF") fullscreen();
    if (guide.open || departures.open || game.mode === "choose") return;
    if (e.code === "KeyT") openTrips();
    if (e.code === "KeyM") openGuide();
    if (game.mode === "pilot" || game.mode === "ride") {
      if (e.code === "Escape") game.explore();
      if (e.code === "KeyV") toggleView();
      if (e.code === "KeyH") game.soundRide();
      if (e.code === "Space" && game.flight?.phase === "parked") game.flightAction();
    } else if (game.mode === "spotter") {
      if (e.code === "Escape") game.explore();
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); shoot(); }
    } else if (e.code === "KeyP") watch();
    else if (e.code === "Escape" && !document.fullscreenElement) openGuide();
  });
  window.addEventListener("pointerdown", (event) => {
    touchControls ||= event.pointerType === "touch";
    game.enableAudio();
  }, { once: true });
  window.addEventListener("keydown", () => game.enableAudio(), { once: true });

  const arrow = get("arrow");
  const distance = get("distance");
  const target = get("target");
  const count = get("count");
  const leaves = get("leaves");
  const dash = get("dash");
  const jump = get("jump-title");
  const timer = get("time");
  const phase = get("phase");
  const countdown = get("countdown");
  const photoHint = get("photo-hint");
  const stick = get("joystick");
  const bearing = get("bearing");
  const guideButton = get("assist");
  const flightTip = get("flying-tip");
  const command = get("fly-action");
  const warning = get("save-warning");
  const setText = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text; };

  function update() {
    const { player, save, race } = state;
    if (warning.hidden !== state.storageAvailable) warning.hidden = state.storageAvailable;
    if (lastSound !== save.muted) {
      root.querySelectorAll<HTMLButtonElement>("[data-mute]").forEach((btn) => {
        btn.innerHTML = icon(save.muted ? "quiet" : "sound");
        btn.setAttribute("aria-label", save.muted ? "Turn sound on" : "Mute sound");
      });
      lastSound = save.muted;
    }
    if (lastMode !== game.mode) {
      get("picker").hidden = game.mode !== "choose";
      get("hud").hidden = game.mode !== "play";
      get("spotter").hidden = game.mode !== "spotter";
      get("pilot").hidden = game.mode !== "pilot";
      get("scenic").hidden = game.mode !== "ride";
      stick.hidden = game.mode !== "play";
      get("toast").hidden = get("hint").hidden = true;
      lastMode = game.mode;
    }
    if (game.mode === "ride" && game.ride) {
      setText(get("ride-title"), state.town.name);
      setText(get("ride-view"), game.firstPerson ? "Outside" : "Front seat");
      get("ride-sound").hidden = state.save.muted;
      setText(get("ride-call"), state.town.id === "snowy" ? "Bell" : "Horn");
      return;
    }
    if (game.flight) {
      const f = game.flight;
      const flying = f.phase === "flying";
      const ready = f.phase === "ready";
      const parked = f.phase === "parked";
      const inCabin = f.cockpit && f.aisle > 0;
      const arrival = townById(f.to);
      get("switch-town").hidden = !ready && !parked;
      get("cabin").hidden = !f.cockpit || !(ready || parked);
      setText(get("cabin"), inCabin ? "Pilot seat" : "Cabin");
      get("pilot-badge").hidden = !parked;
      stick.hidden = !flying;
      guideButton.hidden = !flying;
      command.hidden = !ready && !flying && !parked;
      setText(get("fly-label"), parked ? "Fly again" : ready ? "Take off" : "Land");
      setText(get("view-name"), f.cockpit ? "Outside" : "Cockpit");
      const message = {
        ready: f.travelling ? "To " + arrival.name : inCabin ? "Welcome aboard!" : "Ready, pilot?",
        takeoff: "Taking off!", cruise: townById(f.from).code + " → " + arrival.code,
        flying: f.returning ? "Turning back" : f.target ? (f.travelling ? arrival.name : "Sky rings") : "Free flight",
        return: "Heading to " + arrival.code, approach: "Coming in to land", rollout: "Touchdown!", parked: "Pilot wings!",
      }[f.phase];
      setText(get("flight-status"), message);
      setText(get("flight-score"), ready ? "" : flying || parked ? f.rings + "/" + ringCount : Math.round(f.altitude) + " m");
      bearing.hidden = !f.target;
      if (f.target) bearing.style.transform = "rotate(" + f.bearing + "rad)";
      setText(guideButton, f.assist ? "Guide on" : "Guide off");
      guideButton.setAttribute("aria-pressed", String(f.assist));
      const controls = touchControls ? "Drag to fly or use the stick" : "Drag to fly or use the arrow keys";
      flightTip.hidden = inCabin || (!ready && f.phase !== "takeoff" && !(flying && f.rings < 2) && !parked);
      setText(flightTip, ready ? (f.travelling ? "Take off for " + arrival.name : "Fly through the gold rings!") :
        parked ? "Explore " + arrival.name + "!" : f.travelling && flying ? "Fly the rings or tap Land" : controls);
      return;
    }
    if (game.mode === "spotter") {
      const flight = game.airport.state;
      setText(phase, { approach: "Coming in to land", landing: "Touchdown!", taxi: "Taxiing", takeoff: "Taking off", climb: "Up and away!" }[flight.phase]);
      setText(countdown, flight.phase === "approach" ? Math.ceil(flight.nextTouchdownIn) + " s" : state.town.code + " Airport");
      const ready = game.photoStars === 3;
      setText(photoHint, ready ? "Snap now!" : "Snap the landing!");
      get("shoot").classList.toggle("ready", ready);
      return;
    }
    if (!player || game.mode !== "play") return;
    get("quick-ride").hidden = !game.ride || !!race;
    if (game.ride) setText(get("ride-label"), game.ride.name);
    const goal = game.destination;
    arrow.hidden = !goal;
    if (goal) arrow.style.transform = "rotate(" + goal.direction + "rad)";
    setText(target, goal?.name ?? "All found!");
    setText(distance, goal ? goal.distance + " m" : "");
    setText(count, state.badgeCount() + "/" + state.town.landmarks.length);
    if (lastScore !== save.gumleafScore || lastBadges !== save.unlockedLandmarks.length) {
      setText(leaves, String(save.gumleafScore));
      get("progress").setAttribute("aria-label", save.unlockedLandmarks.length + " badges, " + save.gumleafScore + " gumleaves");
      if (lastScore >= 0 && save.gumleafScore > lastScore) leaves.animate([{ transform: "scale(1.65)" }, { transform: "scale(1)" }], 350);
      lastScore = save.gumleafScore;
      lastBadges = save.unlockedLandmarks.length;
    }
    get("race-info").hidden = !race;
    if (race) setText(timer, race.seconds.toFixed(1) + " s");
    dash.classList.toggle("charging", player.dashCooldown > 0);
    const tree = game.nearbyTree;
    setText(jump, game.climbing ? "Down" : game.swimming ? "Swim" : tree ? "Climb" : state.animalDefinition.skill);
    get("jump").classList.toggle("ready", !!tree || !!game.climbing);
  }

  update();
  return { update, reward };
}
