import { expect, test, type Page } from "@playwright/test";

const saveKey = "canberra-animal-adventure-save";
const press = (page: Page, name: string) => page.locator("[data-" + name + "]:visible").click();
const frame = (page: Page, ms: number) => page.evaluate((ms) => {
  window.advanceTime(ms);
  return JSON.parse(window.render_game_to_text!());
}, ms);

async function load(page: Page) {
  await page.goto("./");
  await page.waitForFunction(() => !!window.__canberraGame);
  // Deterministic frames use the same fixed physics steps on GPU and software WebGL.
  await page.evaluate(() => {
    Reflect.get(window.__canberraGame!, "renderer").setAnimationLoop(null);
    return document.fonts.ready;
  });
  await frame(page, 100);
}

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await load(page);
});

test.afterEach(() => { expect(errors).toEqual([]); });

test("renders the animal, follows a drag, collects a leaf, pauses and protects saved progress", async ({ page }) => {
  await press(page, "animal=koala");
  const start = await frame(page, 200);
  expect(start.progress.gumleaves).toBe(0);
  await expect(page.locator("[data-target]")).toHaveText("Parliament");
  const pixels = await page.locator("canvas").evaluate((canvas) => {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 24;
    const ctx = probe.getContext("2d")!;
    window.advanceTime(1);
    ctx.drawImage(canvas as HTMLCanvasElement, 0, 0, 24, 24);
    return new Set(new Uint32Array(ctx.getImageData(0, 0, 24, 24).data.buffer)).size;
  });
  expect(pixels).toBeGreaterThan(90);
  const point = await page.evaluate(() => window.__canberraGame!.getPlayerScreenPosition());
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x, point.y - 135, { steps: 4 });
  const walking = await frame(page, 1000);
  expect(start.player.z - walking.player.z).toBeGreaterThan(2.4);
  expect(start.player.z - walking.player.z).toBeLessThan(3);
  expect(walking.progress.gumleaves).toBe(0);
  const dragged = await frame(page, 1180);
  await page.mouse.up();
  expect(dragged.player.z).toBeLessThan(start.player.z - 4);
  expect(dragged.progress).toMatchObject({ gumleaves: 1, uniqueLeaves: 1 });
  await press(page, "menu");
  const paused = await frame(page, 2500);
  expect(paused.mode).toBe("map");
  expect(paused.player.z).toBe(dragged.player.z);
  await press(page, "restart");
  await press(page, "keep");
  await load(page);
  expect((await frame(page, 100)).progress.gumleaves).toBe(1);
  await press(page, "menu");
  await press(page, "restart");
  await press(page, "reset");
  await load(page);
  await expect(page.locator("[data-picker]")).toBeVisible();
  expect((await frame(page, 100)).progress.gumleaves).toBe(0);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Storage full", "QuotaExceededError"); };
  });
  await press(page, "animal=jaguar");
  expect((await frame(page, 100)).selectedAnimal).toBe("jaguar");
  await expect(page.locator("[data-save-warning]")).toBeVisible();
});

test("touch and keyboard steer a koala to a tree, then the jaguar pounces into the lake", async ({ page }, info) => {
  await press(page, "animal=koala");
  await frame(page, 150);
  if (info.project.use.hasTouch) {
    const cdp = await page.context().newCDPSession(page);
    const box = (await page.locator("[data-joystick]").boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + 46, y }] });
    await frame(page, 2140);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.keyboard.down("d");
    await frame(page, 2140);
    await page.keyboard.up("d");
  }
  const tree = await frame(page, 250);
  expect(tree.player.x).toBeGreaterThan(4.7);
  expect(tree.player.canClimb).toBe(true);
  await press(page, "jump");
  const perched = await frame(page, 2800);
  expect(perched.player.climbing).toBe("rest");
  expect(perched.player.y).toBeGreaterThan(0.75);
  expect(perched.progress.gumleaves).toBe(3);
  await page.keyboard.press("Space");
  expect((await frame(page, 2000)).player.grounded).toBe(true);
  await press(page, "menu");
  await press(page, "change-animal");
  await press(page, "animal=jaguar");
  await frame(page, 200);
  await page.keyboard.press("Space");
  expect((await frame(page, 90)).player.crouching).toBe(true);
  const pounce = await frame(page, 330);
  expect(pounce.player.y).toBeGreaterThan(0.75);
  expect(pounce.player.y).toBeLessThan(1);
  const swim = await frame(page, 1050);
  expect(swim.player.swimming).toBe(true);
  expect(swim.progress.gumleaves).toBe(3);
  await page.keyboard.press("ShiftLeft");
  expect((await frame(page, 360)).player.z).toBeLessThan(swim.player.z - 1.5);
});

test("photographs touchdown, follows taxi and departure, then replays the approach", async ({ page }) => {
  await press(page, "animal=jaguar");
  await press(page, "airport");
  const initial = await frame(page, 200);
  expect(initial.airport.phase).toBe("approach");
  expect(initial.progress.badges).toContain("airport");
  await press(page, "shoot");
  expect((await frame(page, 100)).airport.photoStars).toBe(1);
  const landed = await frame(page, 7900);
  expect(landed.airport.landingCount).toBe(initial.airport.landingCount + 1);
  await press(page, "shoot");
  await expect(page.locator("[data-stars] svg")).toHaveCount(3);
  expect(await page.locator("[data-photo] img").evaluate((img) => img.getAttribute("src")!.length)).toBeGreaterThan(5000);
  expect((await frame(page, 13000)).airport.phase).toBe("taxi");
  expect((await frame(page, 20100)).airport.phase).toBe("takeoff");
  await press(page, "again");
  expect((await frame(page, 100)).airport.nextTouchdownIn).toBeCloseTo(7.9);
  await press(page, "explore");
  await load(page);
  expect((await frame(page, 100)).airport.photoStars).toBe(3);
});

test("takes the pilot seat, steers, changes view, lands and earns wings", async ({ page }, info) => {
  await press(page, "animal=jaguar");
  await press(page, "airport");
  await press(page, "board");
  const seat = await frame(page, 100);
  expect(seat.flight).toMatchObject({ phase: "ready", cockpit: true, gear: 1, aisle: 1 });
  expect((await frame(page, 3100)).flight.aisle).toBe(0);
  await press(page, "cabin");
  expect((await frame(page, 120)).flight.aisle).toBe(1);
  await press(page, "fly-action");
  const flight = (await frame(page, 9100)).flight;
  expect(flight.phase).toBe("flying");
  expect(flight.aisle).toBe(0);
  expect(flight.gear).toBe(0);
  await press(page, "assist");
  const touch = info.project.use.hasTouch && await page.context().newCDPSession(page);
  if (touch) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 512, y: 390 }] });
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 622, y: 280 }] });
  } else {
    await page.keyboard.down("ArrowRight");
    await page.keyboard.down("ArrowUp");
  }
  const manual = (await frame(page, 1000)).flight;
  if (touch) await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  else {
    await page.keyboard.up("ArrowRight");
    await page.keyboard.up("ArrowUp");
  }
  expect(manual.yaw).toBeLessThan(flight.yaw - 0.35);
  expect(manual.position.y).toBeGreaterThan(flight.position.y + 2);
  await press(page, "view");
  expect((await frame(page, 150)).flight.cockpit).toBe(false);
  await press(page, "assist");
  expect((await frame(page, 45000)).flight.rings).toBe(6);
  await press(page, "fly-action");
  const landed = await frame(page, 46000);
  expect(landed.flight).toMatchObject({ phase: "parked", gear: 1, speed: 0 });
  expect(landed.flight.position.x).toBeCloseTo(53);
  expect(landed.progress.flights).toBe(1);
  expect(landed.progress.skyRings).toBe(6);
  await press(page, "fly-action");
  expect((await frame(page, 150)).flight.phase).toBe("ready");
  await press(page, "explore");
  expect((await frame(page, 150)).mode).toBe("play");
  await load(page);
  expect((await frame(page, 150)).progress.flights).toBe(1);
  await press(page, "menu");
  await expect(page.locator("[data-wings]")).toContainText("Pilot wings");
});

test("loads a saved explorer and flies offline after the first visit", async ({ page, context }) => {
  test.skip(!!await page.locator('script[src*="/@vite/client"]').count(), "Offline caching requires the production build.");
  await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
  await press(page, "animal=koala");
  // Simulate a new deployment whose bundle disappears mid-update.
  let requested = false;
  await context.route("**/*?broken-update", (route) => route.fulfill({
    contentType: "text/html", body: '<script src="./missing-update.js"></script>',
  }));
  await context.route("**/missing-update.js", (route) => {
    requested = true;
    return route.abort();
  });
  await page.goto("./?broken-update");
  expect(requested).toBe(true);
  await page.waitForFunction(() => !!window.__canberraGame);
  await context.setOffline(true);
  try {
    await load(page);
    expect((await frame(page, 100)).selectedAnimal).toBe("koala");
    await press(page, "menu");
    await press(page, "board");
    await press(page, "fly-action");
    expect((await frame(page, 43000)).flight.rings).toBe(6);
    await press(page, "fly-action");
    expect((await frame(page, 46000)).flight.phase).toBe("parked");
  } finally {
    await context.setOffline(false);
  }
});

test("both animals can finish all nine rings and keep separate best times", async ({ page }) => {
  for (const id of ["koala", "jaguar"]) {
    await press(page, "animal=" + id);
    await press(page, "menu");
    await press(page, "race");
    expect((await frame(page, 3200)).race.seconds).toBe(0);
    await page.keyboard.down("ArrowUp");
    const racing = await frame(page, 1800);
    expect(racing.race.next).toBeGreaterThan(0);
    const result = await frame(page, id === "koala" ? 15000 : 7800);
    await page.keyboard.up("ArrowUp");
    expect(result.race).toBeNull();
    expect(result.bestTimes[id]).toBeGreaterThan(5);
    await press(page, "menu");
    await press(page, "change-animal");
  }
  await load(page);
  const { bestTimes } = await frame(page, 100);
  expect(bestTimes.koala).toBeGreaterThan(bestTimes.jaguar);
  expect(bestTimes.jaguar).toBeGreaterThan(0);
});

test("upgrades an existing five-badge save and awards the last badge at the airport", async ({ page }) => {
  // A chooser tab going into the background must leave a newer save intact.
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({
    animal: "koala", gumleafScore: 41, muted: true, lastSpawn: [0, 0, 8], bestTimes: { koala: 16.7, jaguar: 9.3 },
    unlockedLandmarks: ["parliament", "questacon", "arboretum", "war-memorial", "telstra"],
  })), saveKey);
  await load(page);
  expect((await frame(page, 100)).progress.landmarks).toBe(5);
  await press(page, "airport");
  await press(page, "explore");
  const result = await frame(page, 100);
  expect(result.progress).toMatchObject({ gumleaves: 41, goldenScarf: true, landmarks: 6 });
  expect(result.bestTimes).toEqual({ koala: 16.7, jaguar: 9.3 });
  expect(result.target.name).toBe("Leaf 1/14");
  await expect(page.locator("[data-toast-title]")).toHaveText("Golden scarf!");
});

test("the last unique gumleaf completes a town even after a reload and regrowth", async ({ page }) => {
  await page.evaluate(key => {
    const { town } = window.__canberraGame!.state;
    localStorage.setItem(key, JSON.stringify({
      animal: "koala", lastSpawn: [0, 0, 8], gumleafScore: 30,
      unlockedLandmarks: town.landmarks.map(l => l.id), cosmetics: ["golden-scarf"],
      foundLeaves: town.items.slice(2).map(item => item.id),
      collectedItems: [town.items[1].id],
    }));
  }, saveKey);
  await load(page);
  const ready = await frame(page, 16000);
  expect(ready.target.name).toBe("Leaf 14/14");
  expect(ready.progress.uniqueLeaves).toBe(13);
  await page.keyboard.down("ArrowUp");
  const done = await frame(page, 2180);
  await page.keyboard.up("ArrowUp");
  expect(done.progress).toMatchObject({ gumleaves: 31, uniqueLeaves: 14 });
  expect(done.target).toBeNull();
  await expect(page.locator("[data-toast-title]")).toHaveText("Leaf hunt complete!");
  await load(page);
  expect((await frame(page, 200)).progress.uniqueLeaves).toBe(14);
  await press(page, "menu");
  await expect(page.locator("[data-map-help]")).toContainText("every gumleaf");
});

test("flies a round trip through the three regions and keeps the passport offline", async ({ page, context }) => {
  test.setTimeout(240_000);
  const production = !await page.locator('script[src*="/@vite/client"]').count();
  if (production) {
    await page.waitForFunction(() => !!navigator.serviceWorker?.controller);
    await context.setOffline(true);
  }
  try {
    await press(page, "animal=jaguar");
    let from = "canberra";
    for (const town of ["sydney", "snowy", "outback", "canberra"]) {
      await press(page, "travel");
      await press(page, "town=" + town);
      await press(page, "fly-action");
      const departure = await frame(page, 10800);
      expect(departure.town).toBe(from);
      expect(departure.flight).toMatchObject({ phase: "cruise", from, to: town, clouds: 1 });
      const arrival = await frame(page, 500);
      expect(arrival.town).toBe(town);
      expect(arrival.flight.clouds).toBe(1);
      const landed = await frame(page, 76000);
      expect(landed.flight).toMatchObject({ phase: "parked", rings: 6 });
      expect(landed.stamps).toContain(town);
      await press(page, "explore");
      if (town === "sydney") {
        const { bridge, stairs, wet } = await page.evaluate(() => {
          const world = Reflect.get(window.__canberraGame!, "world");
          return {
            bridge: [1, -4.5, -10, -28, -46, -50.5, -55].map(z => world.groundHeight(-25, z)),
            stairs: [-10.85, -12.75, -14.65].map(z => world.groundHeight(16, z)),
            wet: [-25, -20].map(x => world.isWater(x, -28)),
          };
        });
        const [near, up, start, deck, end, down, far] = bridge;
        expect(deck).toBeGreaterThan(3);
        expect([start, end]).toEqual([deck, deck]);
        expect(up).toBeCloseTo((near + deck) / 2);
        expect(down).toBeCloseTo((far + deck) / 2);
        expect(wet).toEqual([false, true]);
        expect(stairs[0]).toBeLessThan(stairs[1]);
        expect(stairs[1]).toBeLessThan(stairs[2]);
        // The old circular boundary turned the jaguar sideways halfway down the far ramp.
        await page.evaluate(() => {
          const game = window.__canberraGame!;
          Object.assign(game.state.player!.position, { x: -25, z: 1.5 });
          game.state.player!.heading = Math.PI;
          Reflect.set(game, "yaw", 0);
          Reflect.set(game, "nextTurn", null);
        });
        await page.keyboard.down("ArrowUp");
        const north = await frame(page, 9400);
        await page.keyboard.up("ArrowUp");
        expect(north.player.x).toBeCloseTo(-25);
        expect(north.player.z).toBeLessThan(-55);
        expect(north.player.swimming).toBe(false);
        await load(page);
        expect((await frame(page, 100)).player.z).toBeLessThan(-54);
      }
      if (town === "canberra") {
        const wet = await page.evaluate(() => {
          const world = Reflect.get(window.__canberraGame!, "world");
          return [[18.8, 4], [18.8, 1.9], [17, 4]].map(([x, z]) => world.isWater(x, z));
        });
        expect(wet).toEqual([false, false, true]);
      }
      if (town !== "canberra") {
        await press(page, "quick-ride");
        const ride = await frame(page, 200);
        await press(page, "ride-cam");
        const seat = await frame(page, 2600);
        expect(seat.ride.firstPerson).toBe(true);
        expect(seat.ride.position).not.toEqual(ride.ride.position);
        await expect(page.locator("[data-ride-sound]")).toHaveAccessibleName(town === "snowy" ? "Bell" : "Horn");
        await press(page, "ride-sound");
        await press(page, "hop-off");
        expect((await frame(page, 100)).mode).toBe("play");
      }
      from = town;
    }
    await load(page);
    const saved = await frame(page, 100);
    expect(saved.stamps).toEqual(["canberra", "sydney", "snowy", "outback"]);
    expect(saved.progress.flights).toBe(4);
    expect(saved.selectedAnimal).toBe("jaguar");
    await press(page, "travel");
    expect(await page.locator(".ticket img").evaluateAll(images => images.every(img => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  } finally {
    await context.setOffline(false);
  }
});
