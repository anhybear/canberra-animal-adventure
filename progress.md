Original prompt: Build an installable iPad-friendly Three.js adventure game where kids choose a koala or jaguar and roam a stylized Canberra.

## 2026-05-04

- Added this progress log while iterating on character-touch movement.
- Goal: let kids touch the animal and drag to move it, while preserving the bottom-left joystick, keyboard, jump, dash, collection, restart, and GitHub Pages deployment.
- Testing plan: build, run the Playwright smoke suite locally, visually inspect gameplay, then push and run against the public GitHub Pages URL.
- Implemented canvas pointer capture when a touch starts near the projected animal. Dragging away from the animal now feeds the same movement vector pipeline as keyboard and the joystick.
- Added `window.render_game_to_text` for concise game-state inspection and extended smoke tests to verify character-drag movement.
- Verified locally with `npm run build`, `npx playwright test`, and an iPad-sized gameplay screenshot after dragging the koala.
- Investigated a reported post-deploy blank load. Root cause: the service worker used a fixed `canberra-animal-adventure-v1` cache and cache-first HTML, so iPads could keep an old `index.html` pointing at deleted Vite hashed JS assets. Patched `public/sw.js` to v2, network-first navigations, avoid caching failed responses, purge old caches, and claim clients. Added an app-side `controllerchange` reload so normal future updates refresh once without interrupting service worker activation.

## 2026-12-19

- Refresh the 3D landscape, animal movement and gameplay, including a working airport with landing planes. Preserve existing saves, touch support, installation and Pages deployment.
- Baseline 860b215 builds. The first leaf was auto-collected on spawn, joystick movement could turn in endless circles, gameplay continued underneath menus and first install could unexpectedly reload mid-game. Captured picker and playground on Chromium before changes.
- Rebuilt the koala and jaguar with articulated legs, planted paws, individual coats, and separate climbing, paddling, landing and pouncing poses. Replaced the old airborne double-jump and glide. Added a nine-ring bridge race with per-animal times.
- Reworked the landscape, lake reflections, cloud light, landmarks, gum trees, bridges, road traffic, balloons and swans. Added a sky-ring course over town and a camera-local passenger cabin and cockpit with a moving yoke and live instruments.
- The airport supports a continuous landing, taxi and departure circuit, photos, boarding, manual flight, optional steering guidance and an assisted return. Checked 120 return paths and 360 manual deviations followed by guided recovery.
- Checked both animals at 20 and 60 fps for planted paws and three vehicles against road and bridge geometry. Inspected desktop, tablet and phone views. Verified that the service worker loads the saved explorer and a complete flight offline while preserving unrelated caches.
- Tested the cabin walk, take-off, six rings, camera change and landing in real time in WebKit. Checked touch controls in six emulated phone and tablet layouts. Fixed bright foliage artefacts and a landscape hint that covered the animal.
- A failed save now warns the player. A broken bundle download leaves the previous game playable offline. The browser suite exercises both failure paths along with upgrades from the original five-badge save.

## 2026-12-19 · Regional flights

- Expand the existing game with Sydney, the Snowy Mountains and the Outback. Keep every town accessible, preserve old Canberra saves and active flights over the local area, and load one town's scenery at a time.
- Baseline: 20 flights on the published game reached a stable count of 377 geometries and 54 textures. An isolated WebKit experiment loaded and released Canberra scenery 12 times, returning to the same resource counts each time.
- Added the departures board, cabin-to-cockpit trips, six-ring guided landings and free flight. A cloud crossing swaps the active scene and releases the previous town’s GPU resources. The offline cache now includes all four postcards.
- Each region has a map, six discoveries and a race with separate animal records. The Sydney ferry, Snowy Mountains chairlift and Outback road train each have a front seat, a sound control and a stop for exploring on foot.
- Verified all 400 simulated flight scenarios across five frame rates. WebKit completed 20 successive inter-town flights without resource growth across repeated visits. Both animals reached all 24 landmarks and 56 leaves in a collision-grid check and completed every race.
- All 16 production browser tests passed across desktop and emulated tablet, including the offline round trip, the older Canberra save and separate race times. WebKit touch layout checks passed at ten viewport sizes.

## 2026-12-19 · Regional landmark review

- Compare the shapes and materials in all four playable towns from the same camera positions before and after the changes. Prioritise Sydney Opera House from the airport, forecourt, ferry and overhead. Preserve gameplay, saved progress, tablet support and offline use.
- Baseline views showed triangular ramps and open gaps under the Opera House, a nearly flat bridge truss at each end, boxy Canberra landmarks, indistinct snow ridges and repetitive red outcrops.
- Built overlapping spherical roof shells, tiled surfaces, recessed glass, a stepped sandstone podium and smaller restaurant sails. Reworked the Harbour Bridge arch and ramps, ferry wharves, city skyline and North Sydney street. The navigation boundary and save validation now allow a full crossing in both directions.
- Rebuilt Canberra’s main landmarks and the National Carillon island. Added granite ridges, snow gums and alpine lodges in the mountains, plus layered sandstone, dry creeks, vegetation and a detailed road train and fuel stop in the Outback. Refreshed the four travel pictures and offline cache.
- Scaled the koala to 50% and the jaguar to 60%. Matched their strides, camera, shadows, swimming, jumps, collisions and tree climbing to the new sizes. Kept the larger touch area and timed race speeds. A straight walk from the Canberra start to the first badge took 11.3 seconds for the koala and 5.2 seconds for the jaguar in WebKit.
- After six badges, the compass guides the player to missing gumleaves. A gold ring marks each new spot. Regrown leaves still score but cannot complete a hunt twice. Older saves retain their totals and get credit for leaves still recorded as collected. The old format did not record spots after regrowth.
- Both animals reached all 80 targets, crossed the harbour both ways and finished all four races. Checked persistence for 56 unique leaves across four towns and reloads. Estimated geometry and texture memory stayed steady for each town through 20 WebKit flights. All 400 simulated routes passed. Physical iPad frame rate remains unmeasured.
- All 18 production browser checks passed on desktop and emulated iPad, including the offline round trip, the north landing after a reload, older saves and the last gumleaf. Checked the touch controls at ten phone and tablet viewport sizes in WebKit.
