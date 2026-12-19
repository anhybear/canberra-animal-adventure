import "./styles.css";
import { towns } from "./render/towns";
import { GameApp } from "./render/gameApp";
import { createUI } from "./ui/ui";

const appRoot = document.querySelector<HTMLElement>("#app");
if (!appRoot) throw new Error("Missing #app root");

const canvasHost = document.createElement("div");
canvasHost.className = "canvas-host bootstrap";
appRoot.appendChild(canvasHost);

let ui: ReturnType<typeof createUI>;
let game: GameApp;
try {
  game = new GameApp(canvasHost, {
    onSnapshot: () => ui?.update(),
    onReward: (title, detail) => ui?.reward(title, detail),
  });
} catch (error) {
  document.querySelector("#loading p")!.textContent = "The 3D game couldn’t start. Reload the page or try a browser with WebGL 2 enabled.";
  throw error;
}

window.__canberraGame = game;
window.advanceTime = (ms) => game.advance(Math.min(ms / 1000, 120));
window.render_game_to_text = () => {
  const player = game.state.player;
  const remainingGumleaves = game.state.town.items.filter((item) => !game.state.save.collectedItems.includes(item.id)).map((item) => item.id);
  return JSON.stringify({
    coordinateSystem: "world: x east-west, z north-south, y height",
    mode: game.paused ? document.querySelector("[data-departures][open]") ? "departures" : "map" : game.mode,
    town: game.state.town.id,
    ride: game.mode === "ride" && game.ride ? {
      name: game.ride.name, firstPerson: game.firstPerson, position: game.ride.vehicle.position,
    } : null,
    stamps: towns.filter(t => t.id === "canberra" || game.state.save.unlockedLandmarks.includes(t.airport.id)).map(t => t.id),
    selectedAnimal: game.state.save.animal,
    target: game.destination,
    race: game.state.race,
    flight: game.flight && {
      phase: game.flight.phase, cockpit: game.flight.cockpit, aisle: game.flight.aisle, position: game.flight.position,
      from: game.flight.from, to: game.flight.to, clouds: game.flight.clouds,
      yaw: game.flight.yaw, pitch: game.flight.pitch, bank: game.flight.bank,
      speed: game.flight.speed, gear: game.flight.gear, rings: game.flight.rings, assist: game.flight.assist,
    },
    airport: { ...game.airport.state, photoStars: game.state.save.photoStars },
    bestTimes: game.state.bestTimes,
    player: player
      ? {
          animal: player.animal,
          x: Number(player.position.x.toFixed(2)),
          y: Number(player.position.y.toFixed(2)),
          z: Number(player.position.z.toFixed(2)),
          grounded: player.grounded,
          heading: player.heading,
          climbing: game.climbing ?? false,
          swimming: game.swimming,
          crouching: player.crouch > 0,
          canClimb: !!game.nearbyTree,
          cameraYaw: game.yaw,
          dashCooldown: Number(player.dashCooldown.toFixed(2)),
        }
      : null,
    progress: {
      landmarks: game.state.badgeCount(),
      badges: game.state.save.unlockedLandmarks,
      goldenScarf: game.state.save.cosmetics.includes("golden-scarf"),
      gumleaves: game.state.save.gumleafScore,
      uniqueLeaves: game.state.leafCount(),
      flights: game.state.save.flights, skyRings: game.state.save.skyRings,
      remainingGumleaves,
    },
  });
};

ui = createUI(appRoot, game);
canvasHost.remove();

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const wasControlled = Boolean(navigator.serviceWorker.controller);
  let refreshingForServiceWorker = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!wasControlled || refreshingForServiceWorker) return;
    refreshingForServiceWorker = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // The game remains playable without offline caching.
    });
  });
}

declare global {
  interface Window {
    __canberraGame?: GameApp;
    render_game_to_text?: () => string;
    advanceTime: (ms: number) => void;
  }
}
