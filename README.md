# Australian Animal Adventure

[Play Australian Animal Adventure](https://anhybear.github.io/canberra-animal-adventure/) in a browser with WebGL 2. Start in Canberra and visit three more Australian destinations. Each is a small, freely explorable interpretation of the place.

## Your first flight

1. Pick a koala or a jaguar. Tap **Fly to…** and choose a picture. Every destination is open from the start. Select your current town for a local flight.
2. Walk down the aisle or tap **Pilot seat** to skip ahead. Tap **Take off**. On a trip to another town, fly through the cloud bank to reach the new landscape.
3. Drag on the windscreen or move the stick to turn, climb and descend. Switch between **Outside** and **Cockpit**. With **Guide on**, let go to follow the six gold rings. The guide lands the plane after the last ring on trips between towns.
4. For free flight, switch the guide off. Tap **Land** when you’re ready for an assisted approach. Tap **Explore** to get out, or **Change town** to go somewhere else. Look for the **Visited** stamp on each postcard.

For plane spotting, tap the camera on the ground. Try to snap a photo as the tyres touch down.

## On the ground

Drag your animal or use the stick to move. Swipe the scenery to turn the camera. A koala can climb a nearby gum tree for a snack. The jaguar crouches before pouncing. Both animals can swim.

Tap the map to choose a landmark, switch animals or start a race. Follow the nine rings and beat each animal’s best time in that town. Visit all six landmarks in any one town to unlock a golden scarf.

After six badges, follow the arrows to find all 14 gumleaves in that town. A gold ring marks a leaf you haven’t found yet. Leaves grow back and still score points, but each spot counts once towards the hunt. Your progress travels with you.

| Destination | Things to try | Race |
| --- | --- | --- |
| Canberra | Watch a landing, cross the lake and look for balloons | Bridge Dash |
| Sydney | Ride a ferry past the Opera House and walk across the Harbour Bridge | Harbour Dash |
| Snowy Mountains | Ride the chairlift, spot skiers and explore the alpine village | Snow Run |
| Outback | Ride in the road train, find the windmill and visit the opal works | Red Dirt Dash |

On a ride, choose **Front seat**, drag to look around or try the horn or bell. **Hop off** returns you to a stop on foot.

On a keyboard, use **WASD** or the **arrow keys** to move or fly. **Q / E** turn the camera, **Shift** dashes and **Space** uses your animal’s skill. **M** opens the map, **T** opens departures and **P** opens plane spotting. At the airport, **Space** takes a photo or starts take-off and landing. **V** switches views and **H** sounds the horn or bell on a ride. **Esc** goes back and **F** toggles full screen where supported.

## On iPad

Open the [game](https://anhybear.github.io/canberra-animal-adventure/) in Safari and choose **Share → Add to Home Screen**. Landscape gives the widest view. Open the game online once to let it cache all four destinations for offline play. The original Canberra URL and save key still work. Progress stays in the browser or installed app on this device.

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

The animals, scenery, aircraft and cockpit are built in Three.js. All four town definitions travel with the game. Only the active town has a 3D scene. The game releases the previous scene’s geometry, materials, textures, shadows and reflection targets during the cloud crossing. The departure postcards are renders of the levels. The game bundles [Fredoka](public/fonts/fredoka-OFL.txt) and [Lilita One](public/fonts/lilita-OFL.txt) under the SIL Open Font License.
