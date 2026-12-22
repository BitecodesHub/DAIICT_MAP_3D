# DAIICT Map public deployment · 22 December 2026

[Public site](https://daiict-map-3d.vercel.app/) · [Source](https://github.com/BitecodesHub/DAIICT_MAP_3D) · [Entrance audit](docs/entrances.md)

The public build uses Vercel’s CDN, Vite, a Mumbai Node function and the same room protocol as the standalone server. Run `npm run test:public -- https://daiict-map-3d.vercel.app` for the deployed browser journeys. This creates two temporary test visitors. Public checks exercise HTTP caching, WebSockets, entry, walking, orientation, routing, a room visit, the café and returning home.

### Multiplayer limits

The [Vercel WebSocket runtime](https://vercel.com/docs/functions/websockets) can distribute visitors between instances. Rooms live in memory. The function has a 300-second maximum duration. The client retries a missing initial invitation twice and an interrupted connection up to three times without restarting the microphone. A room can expire or be unreachable after a deployment, a timeout or a change of instance. A shared store is needed to guarantee membership across instances. No external datastore or paid relay was provisioned.

## Start the packaged server

Extract the archive in a new directory. Keep dist, server, src/seats.js and both package files together. The archive includes built client files and the server. Run source builds and development tests from the project checkout.

```sh
npm ci --omit=dev --ignore-scripts
npm start
```

Visit http://127.0.0.1:3000/ and check that /healthz returns 200. Set HOST and PORT if required. Serve the site at the domain root behind HTTPS. Forward upgrades for /live and preserve Host and Origin. Keep the full dist tree including licenses and compressed siblings. The server binds to loopback by default.

Rooms hold six visitors each and live in memory. The server limits open room sockets to 256. Restarting it disconnects visitors. Keep the prior package for rollback and drain rooms before replacing an instance. Do not distribute rooms across independent processes without shared routing. Voice uses WebRTC and starts only by request. This build uses direct peer connections. Private credentials must stay out of client builds.

## Local verification

From the source checkout, install dependencies with npm ci, install Chrome and run npx playwright-core install firefox webkit. Run npm run test:release and npm audit. Browser tests start disposable loopback servers.

| Check | Result and scope |
|---|---|
| Regression suite | 51 passed. Includes terrain, gates, stairs, movement, seat conflicts, directions, orders and room validation. |
| Generated scene | 51 footprints, 106 furnished room groups, 3,055 seats and 588 bedroom approaches. Checked stair returns, 45 door round trips, 132 room visits including repeats, and 65 planned routes with 2,866 trunk and 786 prop collision points. |
| Browser journeys | Chrome 159, WebKit 27.2 and Firefox 162 passed profile setup, walking, camera, multiplayer room, navigation, Resource Centre and KK Café checks. Chrome also covered two clients, synthetic voice, pickup, zoom, touch input, failed downloads and WebGL recovery. |
| Layout and accessibility | Five states checked at 12 viewport sizes from 320 × 568 to 1920 × 1080. Automated axe scans found no violations in eight desktop and five touch states. These scans cannot establish assistive technology usability. |
| Room server | Ten local rooms of six clients each received all 18,000 expected peer pose deliveries over 60 updates per sender. Health probes succeeded. This is a short loopback test. |
| Packaging | Verified motion decoding, model headers, required textures, HTTP headers, cache revalidation, compression and a clean dependency audit. The versioned animation bank transfers about 220 KiB with Brotli, down from 471 KiB. Every decoded sample is compared with its source at build time. |

### Mobile loading and rendering checks

Run `npm run test:startup` after building. Desktop Chrome emulates a 390 × 844 touch viewport, 10 Mbps down, 5 Mbps up, 85 ms latency and reduced motion against the local server. The previous release enabled entry at 3.67 s and displayed the gate HUD at 4.41 s. An optimized run took 2.05 s and 2.65 s respectively. A repeat visit with a populated HTTP cache took 0.43 s and 1.33 s. No campus media crossed the network on the repeat visit. The first visit still transferred about 17.5 MiB through network idle, most of it in the background. Cache eviction, bandwidth and device speed affect these numbers.

In a separate Chrome test, a 390 × 844 viewport at device scale 2 and 3× CPU throttling used High quality and daylight. During 100 frames of camera turns at each location, median renderer draw calls fell from 289 to 186 at the gate, 332 to 235 at the food court and 180 to 126 by the pond. Reported median triangles fell by 32–39%. These are workload measurements. Frame intervals varied and did not consistently improve on the test computer. Physical phone GPU, battery and thermal performance remain unverified.

The texture pack decreased from 17,242 to 7,571 KiB at the original dimensions. Separately, the gate texture now delivers only the 240 rows around the sampled surfaces. All 288,000 pixels in that strip matched the original PNG when decoded in Chrome. A separate instrumented Chrome run at 1280 × 720 on High sampled about 60 frame callbacks per second over short 30-frame windows. After three Resource Centre round trips, the last two gate samples both showed 278 geometries, 580 textures and 70 programs. This measures local renderer counters. Sustained frame pacing, GPU memory use and thermal limits on phones remain unverified.

## Accuracy and remaining release decisions

- The [OpenStreetMap extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=72.6258,23.18545,72.6304,23.19135) reproduced all 51 footprint, 70 path and 23 area records before point annotations. Eleven of 45 entrances have tagged map vertices. Six further doors coincide with path endpoints. The other 28, connecting paths and architectural details are fitted. The directory references the [university handbook, page 36](https://daiict.ac.in/sites/default/files/other-files/Student_Handbook_2026.pdf#page=36). Two wells and K Wing have point references only.
- Solar direction uses [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) and Indian Standard Time. The sunset preset uses a six-degree elevation. Terrain, vegetation, room plans, furniture and vendor details need dated ground surveys, floor plans and inventories. The homepage is generated artwork. People and conversations are fictional. Fourteen base rigs share features across simulated visitors. Individual poses and clothing can still intersect.
- Confirm redistribution permission for the supplied gate photograph and branding. Review CAMPUS-AUDIT.md, BUILDING-REVIEW.md and docs/food-court.md in the source checkout. Keep dist/credits.txt accessible.
- Local Caddy HTTPS and WebSocket upgrades and public Vercel WSS were exercised. Verify real microphone permission and voice across separate networks. Test relay coverage, traffic limits, long sessions, physical iOS and Android devices, Safari and screen readers on the intended setup. Browser engines on a desktop and synthetic audio cover only part of this. Native Safari automation is disabled on the test Mac. No production load or independent security review has been performed.
