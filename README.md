# Canberra Animal Adventure

[Play Canberra Animal Adventure](https://anhybear.github.io/canberra-animal-adventure/) in a browser with WebGL 2.

## Your first flight

1. Pick a koala or a jaguar. Tap **Airport** to watch a jet land. Try to snap a photo as the tyres touch down.
2. Tap **Fly the plane**. Walk down the aisle automatically, or tap **Pilot seat** to skip ahead. **Cabin** lets you go back while the plane is on the ground.
3. Tap **Take off**. After the initial climb, drag on the windscreen or move the stick to bank, climb and descend. Let go with **Guide on** to line up with the next gold ring. Switch it off to fly your own route.
4. Switch between **Outside** and **Cockpit**. Tap **Land** whenever you like for an assisted approach and touchdown. Earn pilot wings, then fly again or tap **Explore**.

## On the ground

Drag your animal or use the stick to move. Swipe the scenery to turn the camera. A koala can climb a nearby gum tree for a snack. The jaguar crouches before pouncing. Both animals can swim.

Tap the map to choose a destination, switch animals, or start **Bridge Dash**. Follow the nine rings and beat each animal’s best time. Visit all six landmarks to unlock a golden scarf.

On a keyboard, use **WASD** or the **arrow keys** to move or fly. **Q / E** turn the camera, **Shift** dashes and **Space** uses your animal’s skill. **P** opens the airport. There, **Space** takes a photo or starts take-off and landing, and **V** switches views in flight. **Esc** goes back and **F** toggles full screen where supported.

## On iPad

Open the [game](https://anhybear.github.io/canberra-animal-adventure/) in Safari and choose **Share → Add to Home Screen**. Landscape gives the widest view. Open the game online once to let it cache the files for offline play. Progress is saved on this device in the browser or installed app.

## Development

```bash
npm ci
npm run dev
```

The production browser tests cover desktop Chromium and an emulated touch iPad. To use an existing build, set `BASE_URL` to its URL including the trailing slash.

```bash
npx playwright install chromium
npm test
```

Pushing to `main` runs the GitHub Pages workflow. To reproduce its build locally, run `VITE_BASE_PATH=/canberra-animal-adventure/ npm run build`.

The animals, landscape, aircraft and cockpit are built in Three.js. The game bundles [Fredoka](public/fonts/fredoka-OFL.txt) and [Lilita One](public/fonts/lilita-OFL.txt) under the SIL Open Font License.
