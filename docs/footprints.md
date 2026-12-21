# Campus footprint and portal inventory

Run `node scripts/footprints.mjs > docs/footprints.md` to regenerate. Based on [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, in the [local extraction](../src/map.json). Values are computed from the model. They have no survey accuracy guarantee.

Coordinates are metres east and south of the main gate. Centres use axis-aligned bounds. Spans are the east–west and north–south extents of those bounds. Plan areas exclude courtyard holes. A mapped entrance coincides with an entrance tag in the converted data. A path endpoint is a shared wall and footway node. Both path endpoints and estimates remain inferred. Interior levels are playable levels only.

| # | Place | Centre (m) | Span (m) | Area (m²) | Levels | Portals (east, south) and source |
| ---: | --- | --- | --- | ---: | ---: | --- |
| 0 | A Wing | -304.1, 167.2 | 37.2 × 35.4 | 517 | 3 | -290.1, 179.7 Estimated entrance |
| 1 | G Wing | -245.8, 89 | 14.7 × 53.6 | 734 | 3 | -252.8, 81.2 [Path endpoint 13013299655](https://www.openstreetmap.org/node/13013299655) |
| 2 | C Wing | -266.5, 126.6 | 36.3 × 35.1 | 506 | 3 | -282.6, 116.9 Estimated entrance |
| 3 | D Wing | -262.8, 165.6 | 35.6 × 37 | 517 | 3 | -257.7, 170.3 Estimated entrance |
| 4 | Annex 1 | -321, 148.4 | 15 × 22.6 | 175 | 2 | -325.6, 157.1 Estimated entrance |
| 5 | E Wing | -310.6, 57.4 | 42 × 35.7 | 532 | 3 | -294, 70.5 Estimated entrance |
| 6 | F Wing | -265.1, 55 | 39.1 × 37.5 | 531 | 3 | -279.7, 69.4 Estimated entrance |
| 7 | Resource Centre | -111.3, -39.5 | 52.5 × 23.2 | 944 | 2 | -115.3, -39.2 Estimated entrance<br>-104.2, -39.2 Estimated entrance |
| 8 | Lab Building | -171.9, 172.2 | 56.1 × 65.7 | 2153 | 3 | -150, 169.8 Estimated entrance<br>-193, 174.2 Estimated entrance<br>-158.3, 158 [Mapped entrance 3818918499](https://www.openstreetmap.org/node/3818918499)<br>-157.3, 185.7 [Mapped entrance 3818918493](https://www.openstreetmap.org/node/3818918493) |
| 9 | H Wing | -327.4, 94.1 | 14.7 × 53.6 | 734 | 3 | -329.6, 120.8 [Path endpoint 13013299713](https://www.openstreetmap.org/node/13013299713) |
| 10 | Student Activity Center 1 | -299.4, -81.4 | 56.9 × 30.5 | 1187 | 2 | -304.2, -73.3 [Mapped entrance 13013286364](https://www.openstreetmap.org/node/13013286364) |
| 11 | OAT | -290.4, -44 | 52 × 37.5 | 1267 | — | — |
| 12 | Faculty Residence 1 | -54.3, -172.9 | 16.3 × 15.6 | 121 | 2 | -50.6, -168.7 Estimated entrance |
| 13 | Faculty Residence 2 | -53.3, -188.9 | 16.3 × 15.6 | 121 | 2 | -46.1, -189.6 Estimated entrance |
| 14 | Faculty Residence 3 | -51.3, -205.4 | 16.3 × 15.6 | 121 | 2 | -47.5, -201.3 Estimated entrance |
| 15 | Faculty Residence 4 | -49.3, -221.3 | 16.3 × 15.6 | 121 | 2 | -45.5, -217.2 Estimated entrance |
| 16 | School of Law & Placement Cell | -188.5, -200 | 35.3 × 54.3 | 649 | 2 | -192.6, -208.7 [Path endpoint 13167887279](https://www.openstreetmap.org/node/13167887279) |
| 17 | CEP Block | -186.2, 19.7 | 60.3 × 68 | 2395 | 2 | -170, 17.4 Estimated entrance<br>-211, 13 Estimated entrance<br>-182.9, -14.2 [Mapped entrance 13013299951](https://www.openstreetmap.org/node/13013299951) |
| 18 | Cafeteria Building | -290.1, 6.7 | 57 × 28.3 | 819 | 2 | -290.8, 8.6 [Path endpoint 13167887281](https://www.openstreetmap.org/node/13167887281) |
| 19 | Lecture Theatre 2 | -90, 233.7 | 35 × 36.6 | 730 | 2 | -102.4, 240.2 [Mapped entrance 13013299884](https://www.openstreetmap.org/node/13013299884) |
| 20 | Lecture Theatre 1 | -120.5, 242.8 | 27.3 × 32.3 | 590 | 2 | -122.3, 226.8 Estimated entrance |
| 21 | Block L & M | -162.2, 280.9 | 99.9 × 66.8 | 2116 | 3 | -194.6, 253.6 Estimated entrance |
| 22 | Open shelter | -62.4, 192.9 | 14.4 × 7.7 | 106 | — | — |
| 23 | Open shelter | -222.8, 86.7 | 8.7 × 2.3 | 18 | — | — |
| 24 | Open shelter | -231.6, 81.8 | 2.4 × 7.7 | 17 | — | — |
| 25 | Faculty Block 1 | -91.9, -74.3 | 15.4 × 26.5 | 345 | 2 | -99.3, -75.4 [Mapped entrance 13013299956](https://www.openstreetmap.org/node/13013299956) |
| 26 | Faculty Block 3 | -158.6, -108.4 | 26.5 × 15.4 | 351 | 2 | -158.3, -101 [Mapped entrance 13013299962](https://www.openstreetmap.org/node/13013299962) |
| 27 | Faculty Block 4 | -189.4, -87.1 | 15.3 × 26.2 | 345 | 2 | -181.8, -88 [Mapped entrance 13013299959](https://www.openstreetmap.org/node/13013299959) |
| 28 | House of Residence Women | -155.8, -200.9 | 76.2 × 95.6 | 2536 | 3 | -118.1, -207.3 [Mapped entrance 13013298559](https://www.openstreetmap.org/node/13013298559) |
| 29 | Net House | -12.2, -92.6 | 12.9 × 15.5 | 123 | — | — |
| 30 | Net House | -10.6, -78.5 | 15.5 × 14.4 | 141 | — | — |
| 31 | DG Room | -71.8, 301.2 | 5.5 × 7.9 | 42 | 2 | -71.9, 297.3 Estimated entrance |
| 32 | Substation | -53.1, 303.2 | 8.8 × 21.5 | 181 | 2 | -53.2, 292.6 Estimated entrance |
| 33 | Open shelter | -84.2, 294.6 | 5.4 × 49.2 | 245 | — | — |
| 34 | Open shelter | -94.2, 295 | 5.4 × 49.2 | 245 | — | — |
| 35 | Faculty Block 2 | -121.2, -89.2 | 26.5 × 15.4 | 351 | 2 | -120.5, -81.7 [Mapped entrance 13013299960](https://www.openstreetmap.org/node/13013299960) |
| 36 | Annex 2 | -277.4, 317.3 | 8.5 × 6.2 | 50 | 2 | -277.5, 314.3 Estimated entrance |
| 37 | Annex 3 | -285.3, 317.4 | 4.5 × 5.8 | 25 | 2 | -285.4, 314.5 Estimated entrance |
| 38 | Annex 4 | -295.5, 316 | 7.9 × 6.2 | 47 | 2 | -295.5, 313 Estimated entrance |
| 39 | Lecture Theatre 3 | -81.7, 220.3 | 34.4 × 30.4 | 604 | 2 | -74.4, 208.8 [Mapped entrance 13013299885](https://www.openstreetmap.org/node/13013299885) |
| 40 | Annex 5 | -288.1, 93.2 | 32 × 31.7 | 662 | 2 | -288.1, 77.5 [Path endpoint 13013299607](https://www.openstreetmap.org/node/13013299607) |
| 41 | Open shelter | -282.6, 183.2 | 24.2 × 17.2 | 227 | — | — |
| 42 | Open shelter | -88.1, -213.7 | 18 × 8.1 | 135 | — | — |
| 43 | Open shelter | -183, -16.5 | 11.2 × 4.7 | 52 | — | — |
| 44 | Admin | -186.9, -56.4 | 39.5 × 24.8 | 440 | 2 | -180.2, -47.9 Estimated entrance |
| 45 | Open shelter | -100, 209.3 | 16.1 × 22.9 | 197 | — | — |
| 46 | Annex 6 | -279.9, 110 | 9.2 × 9.3 | 42 | 2 | -282.5, 112.8 Estimated entrance |
| 47 | Annex 7 | -247.4, 145.3 | 15.4 × 22.4 | 174 | 2 | -242.3, 153.6 Estimated entrance |
| 48 | B Wing | -304, 128 | 34.8 × 36.6 | 506 | 3 | -298.9, 132.6 Estimated entrance |
| 49 | NesCafe | -244.2, 0.6 | 10.6 × 11 | 98 | 2 | -243.9, 5.4 Estimated entrance |
| 50 | DAU General Clinic | -278.8, 22.9 | 11.8 × 11.6 | 91 | 2 | -277.8, 28.4 [Path endpoint 13167961708](https://www.openstreetmap.org/node/13167961708) |

11 of 45 portals coincide with mapped entrance points. Another 6 coincide with path endpoints. See [the reference audit](../CAMPUS-AUDIT.md) for passage and shared-node exceptions.
