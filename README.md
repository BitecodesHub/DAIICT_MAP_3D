# DAIICT Map (by Bitecodes)

[Explore the campus](https://daiict-map-3d.vercel.app/) · [Entrance evidence](docs/entrances.md) · [Release checks](RELEASE.md)

An independent Three.js tour of the DA-IICT campus in Gandhinagar. The welcome screen and navigation are inspired by [DA-IICT Verse by Jash Shah](https://daiict-verse.vercel.app/). Buildings, trees, vehicles and the gate are generated in the browser. Characters use local 3D models and motion capture. The project focuses on free exploration and does not implement the reference game's quests, festivals or minigames.

See the [reference audit](CAMPUS-AUDIT.md), [building review](BUILDING-REVIEW.md) and [footprint inventory](docs/footprints.md) for evidence and known gaps.

## Run locally

Use a current Node.js installation with npm and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Run `npm run build` for the static site in `dist/` and `npm run preview` to serve that build locally.

## Walk, meet and eat

- Press **M**, search for a destination and choose **Walk** to follow the blue trail. Your next turn and distance appear at the top. Straying from the route triggers a new search. From inside a building, follow the exit instructions before joining the outdoor route. The name button still travels instantly. Zoom with the map buttons, wheel or pinch. Drag or use the arrow keys with the map focused to pan.
- Walk up to the front of a pink path bench, face it and use **E** to sit or stand.
- Approach any of the nine outdoor food stalls, face the counter and press **E**. Select an item, wait for the pickup message, then press **E** again to collect it. Select **Find a seat** to walk to the garden tables. Face a free outdoor seat, sit with **E** and select **Eat** or **Drink**. Orders are simulated, free and private to each visit.
- Press **P** to create a room or join one with its ten-character code. Green initials on the campus map mark other visitors outside. Both people must enable voice to speak to each other. Moving away, changing buildings or leaving ends nearby audio. Switching tabs turns off your microphone.
- **Settings → Graphics** defaults to Adaptive. High detail and Balanced use additional surface relief. Battery saver limits pixels, nearby foliage and shadows. The camera retracts and shifts to a forward view in tight spaces.
- Eight recurring characters follow fictional class, food, study and residential routes based on the selected lighting period. Other walkers, classroom occupants and diners are locally simulated. Individual menu items, schedules and positions are illustrative.
- The campus uses modeled geometry and photo-based surface maps. A measured multi-angle photogrammetry survey is still needed to verify exact shapes and dimensions.

## Vercel

The GitHub source is [BitecodesHub/DAIICT_MAP_3D](https://github.com/BitecodesHub/DAIICT_MAP_3D). The Vite build puts browser files in `dist`. Vercel serves hashed assets through its CDN and routes `/live` to a Node WebSocket function in Mumbai. See [deployment status and limits](RELEASE.md). Use the standalone server below for a single persistent room process.

## Production and verification

See [release checks and deployment](RELEASE.md) for test coverage and remaining validation. With Chrome installed, run the following from a clean source checkout.

```sh
npm ci
npx playwright-core install firefox webkit
npm run test:release
npm audit
```

To measure cold and repeat mobile startup on a simulated 10 Mbps connection after a build, run `npm run test:startup`. For extended checks, run `npm run test:soak` and `npm run test:tls` (the latter requires Caddy and OpenSSL). Use `npm run test:walkthrough` to check the generated campus and `node scripts/rooms-load.mjs` after a build to check multiplayer delivery on loopback.

Run `npm test` for geometry, walking, motion, queue, order, quality and room protocol checks. Run `npm run test:browser` with Chrome installed to build and exercise the production server in two isolated browser contexts using synthetic microphone inputs. The browser script uses a temporary loopback port.

Run `npm run build`, then `npm start` for a single Node process serving the build and the room relay. The default is `127.0.0.1:3000`. Override `HOST` and `PORT` for the target environment. `/healthz` returns a liveness check. Vite development and preview use the same room protocol.

For external hosting, serve over HTTPS and forward WebSocket upgrades at `/live` to the same server, preserving the public Host and Origin. Static hosting supports solo exploration only. Rooms are invite-only, in memory, capped at six visitors and disappear when empty. A server restart drops rooms. Multiple replicas would need shared room state and routing. Player poses are client-reported. Profiles and food orders are not stored on the server.

WebRTC voice connects directly by default. Network firewalls or NAT can prevent connection. The optional build variable `VITE_ICE_SERVERS` accepts a JSON array of browser ICE server configurations. Values embedded at build time are public. Use short-lived credentials from a trusted backend for authenticated TURN relays. Test HTTPS, relay coverage and concurrent sessions on the deployment network before rollout.

## Explore

- Select **Enter campus** or choose **Customize** for a name, outfit, graduation year and hostel wing. The browser remembers your profile and places visited.
- W/S move forward and back. A/D turn the camera and body together. The arrow keys and joystick work the same way. Hold Shift to run, use Z/X to sidestep and I/J/K to look up, level or down. Drag to look around and scroll or pinch to zoom outdoors.
- Toggle cycling with C and the scooter with V. Press R for a synthesized radio loop.
- Open the map with M or tap the minimap. Select a destination to travel to its approach or choose **Enter** to go straight inside. Search accepts LP, RC, LT, SAC and FB.
- Walk into a doorway on foot or press E nearby. Walk through the sliding doors to reach rooms. From the entrance, turn right and follow the corridor to the stairwell. Use the left flight to climb, cross the landing, then turn back up the other flight. Follow the down signs to descend. Walk through the marked ground-floor exit or press E at the exit to return outside.
- Face a nearby student or professor and press T or tap **Talk**. Choose replies with 1–4 or tap an option. T or Escape closes the conversation. Ask for directions to filter the campus map. Try the signal question in a lecture theatre, compare notes in RC or join someone at the food court. The characters and conversations are fictional.
- Search **Food Court** on the map for the [outdoor counters and garden tables](docs/food-court.md). Walk up to a stall on foot and press E or tap **View menu**. You can also search by outlet or sample dish.
- Face a free chair, stool or bench and press E or tap **Sit down**. The outdoor food court also has open spots across from diners. Move or use E to stand again. The minimap follows your current floor. Blue strips indicate doors, blue steps indicate stairs and the green strip marks the exit.
- Open settings to return to the entrance or change lighting, shadows and labels. Automatic lighting follows India Standard Time.

## Media delivery

Use `npm run build` for deployment. The Vite build and release packer derive the same directory name from the content of all models, textures and motion files. The packer verifies every animation sample against the source. Serve the HTML with revalidation and keep the immutable cache headers for `/assets/`. For a source texture change, run `node scripts/previews.mjs` with cwebp installed to regenerate the small embedded first-frame textures. Full-resolution maps stream into the existing materials.

## People and motion

The 14 base character rigs in [public/people](public/people) use [Avatar Studio](https://github.com/memoriesrohit/avatar-studio/tree/2fd9ec82fbe1613d40ae38aadcca3f410725f740) versions of the [Microsoft Rocketbox rigs and motion capture](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9). Both have [MIT licenses](public/people/LICENSE.txt). Each identity has eight facial shape weights plus styling, skin, iris, hair, eyewear and clothing choices. Shared base rigs are distributed across nearby seats. Students and professors represent fictional people.

The GLBs retain the skeleton, body, hair where present, two outfit options, six expression controls, eight portrait morphs, face-local coordinates, WebP textures and Meshopt geometry. The shared motion bank stores local rotations and pelvis movement. The idle, walk and conversation clips come from Avatar Studio. The chair, table and running clips were retargeted from Rocketbox Biped animations with Blender. The gait cycles have their forward travel removed. [Motion code](src/motion.js) advances the gait by distance, blends gestures, controls expressions and adapts the captured poses to the furniture and vehicles. [Character loading](src/humans.js) shares assets, culls offscreen people and reduces pose updates at distance. The first four characters load before the entry screen opens. The others stream locally in the background.

The [optional rig packer](scripts/pack-people.mjs) reads the original Avatar Studio GLBs. For a rebuild, install @gltf-transform/core, @gltf-transform/extensions and @gltf-transform/functions 4.5.1, meshoptimizer 1.3.0 and sharp 0.35.6 next to the scripts. Run `node scripts/pack-people.mjs /path/to/originals/*.glb` with the 14 source files named by character and outfit, such as `priya_casual.glb`. The checked-in models are ready to use. The packer calls [sculpt.mjs](scripts/sculpt.mjs) before quantization. The motion bank is separate.

## Map data

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived geographic data in `src/map.json` is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Building heights and architectural details are approximate.

The checked-in data works offline. To refresh it, save the [campus bounding box export](https://api.openstreetmap.org/api/0.6/map.json?bbox=72.6258,23.18545,72.6304,23.19135) as `osm.json` outside the project. From the project root, run `python3 scripts/map.py /path/to/osm.json`. The converter projects coordinates relative to the Main Gate and retains building footprints, courtyards, paths and outdoor areas.

The DM Sans, Outfit and Caveat fonts are bundled locally through Fontsource. The illustrated home screen is an artistic interpretation of Lotus Pond.

## Realism and controls

Press **F** or use the perspective button to walk at eye level. Settings include golden hour, shadows, place labels and synthesized campus sound. Sound starts after entering campus and can be muted independently of the radio. Walk through the small gate beside the guard cabin. The wide gate opens for bicycles and scooters. Both operate automatically in either direction. Passages through the Resource Centre, Admin, CEP and Lab buildings keep the paths open. The added path from the northwest side of the Lotus Pond roundabout meets the northbound RC walkway.

## Interiors and routes

See the [building review](BUILDING-REVIEW.md) for the complete model inventory, reference links, screenshots and limits of the reconstruction. To check the seats and hostel bedroom approaches again, open [the furniture audit](http://127.0.0.1:5173/scripts/audit.html) while the development server is running.

All 39 enclosed footprints have entrances. The open-air theatre and roofed shelters are accessible outdoors. Seven unmapped building names use numbered annex labels. The interiors are representative, with shared layouts for similar buildings. Room arrangements, sizes, door positions, window views, furnishings and new connectors are approximate. The model connects two or three levels per building with corridors and switchback stairs. Some upper levels, including those in small buildings, are illustrative additions. The campus map still handles travel between buildings.

The [lecture theatre and lab photos](https://www.daiict.ac.in/sites/default/files/other-files/3.1.5_Geotagged_Photos.pdf#page=9) guided tiered seating and computer benches. [Resource Centre photos](https://www.daiict.ac.in/sites/default/files/other-files/4.2.1.1_Integrated-Library-Management-Software.pdf#page=2) guided circulation, shelving and study areas. [General facilities photos](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=3) guided the cafeteria, clinic, hostel furnishings and sports facilities.

After updating the campus map, run `uv run --with shapely scripts/routes.py` to rebuild the door and connector data in `src/routes.json` and the ground surfaces in `src/paving.json`. For just the ground surfaces, run `uv run --with shapely scripts/paving.py`. The script prefers tagged exterior entrances, matches other facades to nearby paths and keeps the passage entrances at fixed coordinates. Use `npm test` to check the entrances, sample the pedestrian paths for obstructions and traverse all indoor routes in both directions.

## Canopy and field references

The 2,889 entries in `src/canopy.json` use [Meta and WRI's CHMv2](https://registry.opendata.aws/dataforgood-fb-forestsv2/) and the same coordinate origin as the campus map. Each row holds east, south, height and estimated crown diameter in metres. The extraction filters a campus window of the height raster, prioritizes local peaks and uses height-dependent spacing to separate adjacent crowns. It excludes roads, building footprints, playing fields, ponds and modeled walkways. These are estimates from imagery, not survey-grade trunk locations. If multiple trees share a crown, the estimate can merge them. Features present today can also differ from the imagery.

Regenerate the canopy after refreshing the OSM geometry with the following command. The raster is fetched only during regeneration.

```sh
uv run --with rasterio --with scipy --with shapely scripts/canopy.py
```

The [DA-IICT survey](https://www.daiict.ac.in/sites/default/files/other-files/Report-Tree-Survey_at_DA-IICT.pdf) informed the tree forms, distribution of botanical types and flowering months. The survey's 5,364 plants include shrubs and other vegetation. The assignment of species to individual trees is illustrative. The geometric models use shared branch and leaf meshes, plus additional foliage near the viewer.

The [general facilities photos](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf), [walkway photos](https://www.daiict.ac.in/sites/default/files/other-files/7.1.5-Pedestrian-Friendly-pathways_v1.pdf) and [wayfinding photos](https://www.daiict.ac.in/sites/default/files/other-files/7.1.7-Signage-including-tactile-path-lights-display-boards-and-signposts_v1.pdf) guided the architectural details and outdoor furnishings. Door positions, canopies, floor heights, furniture and façade treatments are interpretive. See [credits](public/credits.txt) for the data, texture sources, changes and licensing.

## Texture builds

The committed WebP assets work directly with Vite. To regenerate the packed textures from the full-size originals in `artwork/`, install the `cwebp` CLI and run `node scripts/textures.mjs` before building. The sky stores the original shader response at eight bits per channel. The reflection shader converts that response to the window curve. The original input files stay out of the Vercel deployment.
