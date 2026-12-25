# Outdoor food court

Open the campus map with **M** and choose **Food Court** for the vendor row, or **Food Court · Garden tables** for the tables toward the open-air theatre. Choose **Food Court · Steps** to reach the foot of the exterior staircase. Type a vendor or dish in the search field to go to a counter. Face the counter on foot and press **E** for a sample menu. Face an empty bench and press **E** to sit. The indoor dining hall remains accessible through **Cafeteria Building**.

[Roof plan](food-roof.jpg) · [Vendor row](food-court.jpg) · [Night view](food-night.jpg) · [Amul](food-amul.jpg) · [Exterior stairs](food-steps.jpg) · [Koffee Plus](food-kiosks.jpg) · [Juice](food-juice.jpg) · [Nescafé](food-nescafe.jpg) · [Garden tables](food-garden.jpg) · [Bench seating](food-seating.jpg)

## What changed and how to read the model

These views are simulator captures. The outdoor layout is a reconstruction with gaps. No current dimensioned plan or unobstructed street-level panorama was available. Use the simulation for exploration. A specific counter, menu or seat cannot be relied on for directions inside the real food court.

| View | Evidence and model decision | What remains unmeasured |
| --- | --- | --- |
| [North-up roof](food-roof.jpg) | [Satellite view and Koffee Plus pin](https://www.google.com/maps/place/Koffee+Plus/@23.188665,72.62698,123m/data=!3m1!1e3!4m6!3m5!1s0x395c2a3cb451dadd:0x642c8a89016c3d7f!8m2!3d23.188602!4d72.6269262!16s%2Fg%2F1tgf1m28) and [Esri imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/227411/367914) show angled reddish roofs. Replaced the flat parapet with joined sloping wings. The model uses the 19-edge mapped outline, including the recessed middle. | Roof pitch, actual cladding, small changes in roof levels and the pale section at the southwest edge. Tree cover obscures the ground plan. |
| [Counter approach](food-court.jpg) | [University photographs, page 2](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=2) show cream panels, narrow yellow stripes and a dark continuous shutter line. Removed the repeated large menus and generic windows over the serving area. | Opening widths, sign art, shutter height, equipment, doors, internal partitions and kitchen layout. The small labels are navigation aids. |
| [Under the canopy](food-seating.jpg) | The lower university photograph shows timber tables across the line of the narrow shed. The longitudinal roof grid runs along the counter. The model aligns the canopy, tables, diners, fans, seats and collisions in the same frame. | The two-table grouping follows this view. The exact extents of the cloth, count of trusses and positions of the other tables remain uncertain. |
| [Garden tables](food-garden.jpg) and [stairs](food-steps.jpg) | The student clip and university photos support green shade cloth and rectangular picnic benches. Removed the separate beige hexagonal shelters from the modeled garden area. Older gallery photos show peaked shelters, but their current placement and continued presence are unverified. Kept the open lane between the eastern shed and the exposed stair. | Roof centres, edge elevations, fountain dimensions, hedge lengths, bins and planting remain unsurveyed. |

The full 58-second [student cafeteria clip](https://www.youtube.com/watch?v=oUl_lz_rqGs) was reviewed across its playback. At [0:40](https://www.youtube.com/watch?v=oUl_lz_rqGs&t=40s) and [0:44](https://www.youtube.com/watch?v=oUl_lz_rqGs&t=44s), trees, bins and a green cover frame the seating. At [0:55](https://www.youtube.com/watch?v=oUl_lz_rqGs&t=55s) through the end, rectangular wood tables and benches sit beneath green translucent covering. The clip has cuts and overlaid text. It does not establish dimensions or exact positions. The older [July 2025 student tour](https://www.youtube.com/watch?v=paDiUUNCpKU&t=376s) has a cafeteria chapter, but its full playback could not be verified. The 2022 geotags locate camera viewpoints with unknown GPS error. They cannot fix the position of a table or a door.

The [map export](../src/map.json) and [metre conversion](../scripts/map.py) give a 26.07 m diagonal facade, a 10.37 m centre segment and a 10.26 m edge at the separate NesCafe building. These are distances between mapped vertices. They are not surveyed dimensions. The Koffee Plus listing at 23.188602, 72.6269262 projects to about (−280.58, −3.38) in the simulator. The model projects it onto the adjacent serving face, keeping the counter clear of the existing pedestrian lane. The resulting window centre is an inference. The intermediate nodes on the facade carry no confirmed stall or doorway labels.

## What the sources establish

The [2026 student handbook, page 36](https://daiict.ac.in/sites/default/files/other-files/Student_Handbook_2026.pdf#page=36) marks the canteen M and the food court N separately. N is between M and the open-air theatre. The model uses this relationship, the [mapped footprints](footprints.md) and the existing paths. The handbook is schematic. The geotags in individual photographs describe the photographer’s location and cannot establish the outlines of the counters.

The [university directory](https://www.daiict.ac.in/directory) lists five numbered food courts plus entries for the main canteen and a coffee shop. The [university food court page](https://daiict.ac.in/food-court) describes seven concessions, Amul products, several cuisines and annual contracts. A counter, a brand and a separate building can refer to different parts of the same operation. The nine playable service points below are a reconstruction using several dates. The current tenant count remains unverified.

The [2023–24 annual report, PDF page 132](https://www.daiict.ac.in/sites/default/files/other-files/DA-IICT_Annual-Report_2023-24_Final_2025.pdf#page=132) records new fibre-reinforced plastic weather protection along all five food counters and the addition of a juice counter. The [2024–25 annual report, PDF page 108](https://daiict.ac.in/sites/default/files/other-files/annual-report-2024-25-25326.pdf#page=108) describes an Amul service counter, hot water provision for the five food courts and ceiling fans across the dining shelters and mess passages. The reported fan count covers both areas. Only the exterior dining shelters have been updated here.

| Model | Evidence and limits |
| --- | --- |
| 1 · Honey Harvest | Directory name. A [student account from 2018](https://daiictstudent.blogspot.com/2018/10/how-is-food-at-daiict.html) describes breakfast snacks and thalis. |
| 2 · Tea | Directory name. The same account describes older, overlapping arrangements at the second and third shops. The model follows the directory for numbering. |
| 3 · Padma Kamal | Directory name. The breakfast and dosa examples draw on the historical account of the two adjoining shops. |
| Food Court 4 | No operator named in the directory. Egg dishes come from the student account. |
| Food Court 5 | The directory gives a number only. Tea and biscuits come from the 2018 account. The current operator is unconfirmed. |
| Amul | The 2018 account placed dairy products at counter 5. The model gives Amul its own counter based on the newer annual report and the campus description supplied for this project. A [student review](https://zollege.in/reviews/155830-dhruvilsinh-karansinh-mahida-review-on-dhirubhai-ambani-institute-of-information-and-communication-technology-da-iict-gandhi-nagar) also mentions both Amul and Nescafé. |
| KK Café | [Google Maps](https://www.google.com/maps/search/?api=1&query=Koffee+Plus+Food+Court+6+DAU+Gandhinagar) lists Koffee Plus at Food Court 6. A [second listing](https://wanderlog.com/es/place/details/2852665) also gives that address. The simulator accepts “KK Café”, “Food Court 6” and “Koffee Plus” for this stop. The current trading name and link between the nickname and the operator remain unconfirmed. |
| Juice | The 2018 account mentions a juice shop and sugarcane juice. The university also lists fruit juice. The model represents these at one window. |
| Nescafé | The outline comes from the separate NesCafe building in the [local map](../src/map.json). The outdoor serving window faces the court. Its side and equipment are estimates. |

## Furniture and layout

[University photographs, page 2](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=2) show gravel, green shade cloth on steel trusses, wood benches attached to rectangular tables, water bottles, steel meal trays and a queue at tiled serving windows. Pages 3 and 4 cover different dining spaces. The [customer photo gallery](https://restaurant-guru.in/Cafe-DA-IICT-Gandhinagar) also shows [peaked fabric shelters](https://img05.restaurantguru.com/r329-DA-IICT-Cafeteria-photo-2021-09-590571.jpg), [six-sided tables and attached benches](https://img02.restaurantguru.com/c1c9-DA-IICT-Cafeteria-Gandhinagar-interior.jpg), and [yellow tile stripes, bins, low hedges and a fountain](https://img02.restaurantguru.com/cf02-DA-IICT-Cafeteria-Gandhinagar-facade.jpg).

The model uses rectangular picnic tables and two curved green shade structures. Garden table positions and the extent of each cover remain estimates. The simulator reserves one seat at each garden table for a diner and leaves the opposite seat open. Other table positions and seating counts remain illustrative. The existing south terrace and indoor dining hall are outside those counts.

No surveyed stall plan or current furniture inventory was available. Exact bays, shelter count, table dimensions, planting, equipment, signs and menus are inferred. Two [side views](https://img02.restaurantguru.com/c700-DA-IICT-Cafeteria-facade.jpg) show a straight exterior flight with dark treads and a handrail. The flight runs along the short eastern return wall in the simulation. Its placement, 22 treads and landing height are estimates. Its connection to the upper floor is unverified, so the walkable route ends on the landing. Staff, students and conversations are fictional.

The [layout](../src/food.js) supplies the renderer, seats, simulated people, collision tests and map destinations. [Regression tests](../scripts/court.test.js) check the counters, garden seats, ground finish and connected walking space. These tests check simulator behavior. Campus measurements still need field verification.

## Reproducible performance check

Run `CAMPUS_LIGHT=day npm run test:frames`, then repeat with `CAMPUS_LIGHT=night`. Chrome uses a 390 × 844 touch viewport, 2× display density, a 4× CPU slowdown, a 2 GB device memory hint and four reported logical cores. Automatic graphics remains enabled. At each stop the test waits 1.5 seconds and holds the turn key for 4.6 seconds. It counts clears of the default framebuffer, excluding reflection and shadow passes.

| Location | Day average FPS | Night average FPS | Day / night 95th percentile interval (ms) | Day / night longest interval (ms) |
| --- | ---: | ---: | ---: | ---: |
| Main Gate | 60 | 60 | 18 / 18 | 19 / 25 |
| Food Court | 59 | 59 | 21 / 21 | 31 / 33 |
| Resource Centre | 60 | 60 | 18 / 18 | 19 / 20 |
| Lotus Pond | 60 | 60 | 20 / 20 | 27 / 26 |

These are rounded local results on a desktop GPU. The run measures render submissions during turns. It does not measure physical display refresh, arrival stutter, sustained thermal throttling or real mobile GPUs. Some frames exceeded the 16.67 ms budget.
