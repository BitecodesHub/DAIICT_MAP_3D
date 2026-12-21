# Outdoor food court

Open the campus map with **M** and choose **Food Court** for the vendor row, or **Food Court · Huts** for the tables toward the open-air theatre. Choose **Food Court · Steps** to reach the foot of the exterior staircase. Type a vendor or dish in the search field to go to a counter. Face the counter on foot and press **E** for a sample menu. Face an empty bench and press **E** to sit. The indoor dining hall remains accessible through **Cafeteria Building**.

[Vendor row](food-court.jpg) · [Night view](food-night.jpg) · [Amul](food-amul.jpg) · [Exterior stairs](food-steps.jpg) · [KK Café and juice](food-kiosks.jpg) · [Nescafé](food-nescafe.jpg) · [Huts](food-huts.jpg) · [Bench seating](food-seating.jpg)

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
| KK Café | The requested name is interpreted as Ken’s Koffee ++. A [business listing](https://wanderlog.com/es/place/details/2852665) gives the address as food court 6. The student account mentions Koffee++ sandwiches. The nickname and current branding need confirmation. |
| Juice | The 2018 account mentions a juice shop and sugarcane juice. The university also lists fruit juice. The model represents these at one window. |
| Nescafé | The outline comes from the separate NesCafe building in the [local map](../src/map.json). The outdoor serving window faces the court. Its side and equipment are estimates. |

## Furniture and layout

[University photographs, page 2](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=2) show gravel, green shade cloth on steel trusses, wood benches attached to rectangular tables, water bottles, steel meal trays and a queue at tiled serving windows. Pages 3 and 4 cover different dining spaces. The [customer photo gallery](https://restaurant-guru.in/Cafe-DA-IICT-Gandhinagar) also shows [peaked fabric shelters](https://img05.restaurantguru.com/r329-DA-IICT-Cafeteria-photo-2021-09-590571.jpg), [six-sided tables and attached benches](https://img02.restaurantguru.com/c1c9-DA-IICT-Cafeteria-Gandhinagar-interior.jpg), and [yellow tile stripes, bins, low hedges and a fountain](https://img02.restaurantguru.com/cf02-DA-IICT-Cafeteria-Gandhinagar-facade.jpg).

The new outdoor area has three six-sided tables under peaked roofs and six rectangular tables under two green shade structures. The simulator reserves 18 seats for diners and leaves 24 open to the visitor. The existing south terrace and indoor dining hall are outside those counts.

No surveyed stall plan or current furniture inventory was available. Exact bays, hut count, table dimensions, planting, equipment, signs and menus are inferred. Two [side views](https://img02.restaurantguru.com/c700-DA-IICT-Cafeteria-facade.jpg) show a straight exterior flight with dark treads and a handrail. The flight runs along the short eastern return wall in the simulation. Its placement, 22 treads and landing height are estimates. Its connection to the upper floor is unverified, so the walkable route ends on the landing. Staff, students and conversations are fictional.

The [layout](../src/food.js) supplies the renderer, seats, simulated people, collision tests and map destinations. [Regression tests](../scripts/court.test.js) check the counters, hut seats, ground finish and connected walking space. These tests check simulator behavior. Campus measurements still need field verification.
