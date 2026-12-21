# DA-IICT campus building review

This inventory describes the playable model. A footprint is a mapped outline in [the project data](src/map.json). The public [OpenStreetMap data](https://www.openstreetmap.org/copyright) and university photos do not establish a complete list of current buildings, room measurements, chair manufacturers, vendor names or the placement of each item on site.

See the [reference audit](CAMPUS-AUDIT.md) and [coordinate inventory](docs/footprints.md) for the map comparison and entrance sources.

## What was checked

The 51 footprints include 39 enclosed buildings, 11 roofed structures and the open-air theatre. The walkthrough used all 45 exterior entrances, including alternate entrances, and followed corridors, stairs and exits. Repeated entrances lead into the same model. The 106 room groups include hostel corridors that branch into 588 individual bedrooms.

The [browser audit](scripts/audit.js) generated every furnished room and checked 3,055 modeled chairs and stools. It checked finite coordinates, unique seat centres within a room, wall clearance, floor height within 12 cm and registered collision boxes crossing the inner 28 cm square of a seat. It sampled the path from the hostel corridor through each bedroom door. This run found zero failures. This does not test every part of the mesh, every possible walking path or the ability to sit in every seat. Occupied seats are reserved for characters.

The 231 gallery benches are counted separately. The outdoor dining area has eight joined tables with two benches each. Each bench has a diner and a visitor spot. The bench approach tests sample one point per visitor spot. The totals exclude sofas, sports benches, outdoor seats, the OAT tiers and loose decorative props.

Run `npm test` for routes, terrace approaches, room separation, residence counts and seat assignment. With `npm run dev` running, open [the development audit](http://127.0.0.1:5173/scripts/audit.html) for the full geometry checks. Each room entry there contains its title, seat count and assigned occupants.

## Reference details and limits

- **Dining.** The [university food court description](https://daiict.ac.in/index.php/food-court) gives seven outlets and describes cuisines and changing catering contracts. [Facilities photos, pages 2–4](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=2) informed the shade structure, wooden benches, indoor trusses, metal tables, round stools, faculty chairs, curtains and ducts. The modeled counter order, labels, food, terrace size and upstairs faculty location are estimates. The [outdoor food court](docs/food-court.md) has its own reference list, seating counts and map destinations.
- **Teaching.** [University infrastructure information](https://www.daiict.ac.in/index.php/node/67) describes three lecture theatres seating over 300 and about 400 lab workstations. [Teaching and research photos](https://www.daiict.ac.in/sites/default/files/other-files/3.1.5_Geotagged_Photos.pdf#page=9) informed the chairs, writing surfaces and monitors. Each modeled theatre has 13 rows of 24. The Lab Building samples computer and electronics labs, with fewer workstations than the university total. The two net houses and CEP studio draw on [pages 2–4](https://www.daiict.ac.in/sites/default/files/other-files/3.1.5_Geotagged_Photos.pdf#page=2).
- **RC.** [Library photos](https://www.daiict.ac.in/sites/default/files/other-files/4.2.1.1_Integrated-Library-Management-Software.pdf#page=2) and [facilities, page 29](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=29) informed the stacks, circulation desk, reading tables and red padded wooden chairs. The [Resource Centre](https://www.daiict.ac.in/resource-centre) spans two buildings. The tour uses a shared interior with two entrances and a smaller set of reading stations.
- **Housing.** The [residence guide](https://www.daiict.ac.in/index.php/halls-residence) and [residence photos](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=10) informed twin rooms, double and triple rooms in L & M, a bed, chair, desk and cupboard per resident, and TV lounges. A–H each have 60 modeled bedrooms. The women's hall and L & M are representative layouts. The available map does not identify P and R or separate J and K outlines in this model.
- **Other facilities.** The [university facilities collection](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf) guided clinic screens, medicine storage, corridor water coolers, gym surfaces and badminton court colors. Their exact room arrangements remain estimates. Faculty offices, homes, service rooms, annexes and unnamed shelters rely mainly on the mapped footprints.
- **Common assumptions.** The tour loads local floor plans when entering enclosed buildings. Those plans are scaled for walking and do not trace the exterior polygons. Upper floors, directions of stairs, indoor door positions, building heights, finishes, views and most furniture quantities remain approximate. Characters, attendance, timing and conversations are fictional. Photos are visual references. The interactive geometry is generated in code.

## Inventory by footprint

IDs are zero-based indices in the project building array. “Photo” indicates that a campus photo guided details of that room type. “Inferred” indicates a representative interior or exterior based on the map and building use. Neither indicates a survey of that specific footprint.

| ID | Model location | Room groups | Chairs and stools | Gallery benches | Evidence and scope |
| ---: | --- | ---: | ---: | ---: | --- |
| 0 | A Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 1 | G Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 2 | C Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 3 | D Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 4 | Annex 1 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 5 | E Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 6 | F Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 7 | Resource Centre | 3 | 84 | 12 | Photo · stacks, circulation, study stations and digital resources |
| 8 | Lab Building | 5 | 152 | 15 | Photo · computer benches, instrument desks and classroom |
| 9 | H Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 10 | Student Activity Center 1 | 2 | 4 | 12 | [Sports photos](https://www.daiict.ac.in/sites/default/files/other-files/4.1.2.2_Facility-for-Sports-2023_0.pdf#page=5) · three mats, gallery, table tennis, carrom and chess |
| 11 | OAT | 0 | 0 | 0 | Inferred · open stage, 12 curved tiers and radial aisles |
| 12 | Faculty Residence 1 | 2 | 2 | 0 | Inferred · partitioned living quarters and lounge |
| 13 | Faculty Residence 2 | 2 | 2 | 0 | Inferred · partitioned living quarters and lounge |
| 14 | Faculty Residence 3 | 2 | 2 | 0 | Inferred · partitioned living quarters and lounge |
| 15 | Faculty Residence 4 | 2 | 2 | 0 | Inferred · partitioned living quarters and lounge |
| 16 | School of Law & Placement Cell | 2 | 38 | 4 | [Handbook map](https://daiict.ac.in/sites/default/files/other-files/Student_Handbook_2026.pdf#page=36) · use confirmed, floor arrangement inferred |
| 17 | CEP Block | 4 | 188 | 8 | Photo · studio easels and displays, smaller seminar hall |
| 18 | Cafeteria Building | 3 | 120 | 8 | Photo · 84 student stools, 24 faculty seats and 12 café chairs |
| 19 | Lecture Theatre 2 | 2 | 336 | 8 | Photo · 312 tiered seats and 24 classroom chairs |
| 20 | Lecture Theatre 1 | 2 | 336 | 8 | Photo · 312 tiered seats and 24 classroom chairs |
| 21 | Block L & M | 4 | 121 | 12 | Guide · combined wing with 48 twin or triple bedrooms and lounge |
| 22 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 23 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 24 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 25 | Faculty Block 1 | 2 | 36 | 4 | Inferred · offices, waiting area and seminar tables |
| 26 | Faculty Block 3 | 2 | 36 | 4 | Inferred · offices, waiting area and seminar tables |
| 27 | Faculty Block 4 | 2 | 36 | 4 | Inferred · offices, waiting area and seminar tables |
| 28 | House of Residence Women | 4 | 121 | 12 | Photo · wooden beds, storage, curtains and study stations |
| 29 | Net House | 0 | 0 | 0 | Photo · green mesh and potted plants, open entrance |
| 30 | Net House | 0 | 0 | 0 | Photo · green mesh and potted plants, open entrance |
| 31 | DG Room | 2 | 1 | 0 | Inferred · equipment cabinets and staff workroom |
| 32 | Substation | 2 | 1 | 0 | Inferred · equipment cabinets and staff workroom |
| 33 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 34 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 35 | Faculty Block 2 | 2 | 36 | 4 | Inferred · offices, waiting area and seminar tables |
| 36 | Annex 2 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 37 | Annex 3 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 38 | Annex 4 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 39 | Lecture Theatre 3 | 2 | 336 | 8 | Photo · 312 tiered seats and 24 classroom chairs |
| 40 | Annex 5 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 41 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 42 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 43 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 44 | Admin | 3 | 50 | 8 | Inferred · reception, office and classroom areas |
| 45 | Open shelter | 0 | 0 | 0 | Inferred · canopy, supporting posts and beams |
| 46 | Annex 6 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 47 | Annex 7 | 2 | 2 | 0 | Inferred · unidentified use, generic workroom and office |
| 48 | B Wing | 4 | 121 | 12 | Guide and photo · 60 twin bedrooms and TV lounge |
| 49 | NesCafe | 2 | 13 | 0 | Inferred · display case, tables and upstairs lounge |
| 50 | DAU General Clinic | 2 | 20 | 4 | Photo · screened beds, cabinets, reception and waiting chairs |

## Walkthrough screenshots

![A conversation spot at the outdoor food court](docs/withfriends.jpg)

![A lecturer and audience in LT 1](docs/professor.jpg)

![Inside the CEP design studio](docs/studio.jpg)

![Twin bedroom in A Wing](docs/newhostel.jpg)
