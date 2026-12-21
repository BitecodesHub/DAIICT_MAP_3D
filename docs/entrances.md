# Doorway evidence · 21 December 2026

The [inventory](footprints.md) gives all 45 modeled doors in east/south metres from the main gate. This review covers all 34 locations that lacked a direct entrance tag. The [fresh OpenStreetMap extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=72.6258,23.18545,72.6304,23.19135) reproduced the source outlines and paths. Eleven existing entrance tags remain matched. No survey was available to establish exact openings, threshold heights, wheelchair access, opening hours or permission to enter. The map is a simulation. Do not use it for emergency or accessibility routing.

## Six improved approaches

Each footway terminates at a node shared with the wall. I moved the simulated entrance to this vertex, reoriented it using the wall normal and regenerated the paving. A footpath ending on a wall is evidence for an approach. The precise door, width and sill remain unverified. The three redundant paths to the old locations have been removed.

| Building | Source node | Interpretation |
| --- | --- | --- |
| G Wing | [13013299655](https://www.openstreetmap.org/node/13013299655) | West approach from the hostel hub. There is a second candidate on the east. |
| H Wing | [13013299713](https://www.openstreetmap.org/node/13013299713) | South approach. Three other path ends touch the building. |
| School of Law & Placement Cell | [13167887279](https://www.openstreetmap.org/node/13167887279) | Southwest-facing wall at the end of the branching footway. Two alternate candidates exist. |
| Cafeteria Building | [13167887281](https://www.openstreetmap.org/node/13167887281) | The south approach meets the upper dining terrace. The outdoor stalls remain separate. |
| Annex 5 | [13013299607](https://www.openstreetmap.org/node/13013299607) | Northern approach from the food court. The [HoR Men point](https://www.openstreetmap.org/node/3476251036) does not specify a use for every room in this building. |
| DAU General Clinic | [13167961708](https://www.openstreetmap.org/node/13167961708) | Southern footway. The [clinic photos, page 5](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=5) show the interior. |

## Twenty-eight positions retained as estimates

| Positions | Count | Evidence and decision |
| --- | ---: | --- |
| Resource Centre, both sides | 2 | [South](https://www.openstreetmap.org/node/13013299954) and [north](https://www.openstreetmap.org/node/13013299955) mark the through-walk. Do not block the LP link. Side doors are estimated. |
| CEP, east and west | 2 | [East](https://www.openstreetmap.org/node/13013300087) and [west](https://www.openstreetmap.org/node/13013299953) identify passage mouths. The [ramp images, page 20](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=20) do not establish the internal door offsets. |
| Admin | 1 | The [north](https://www.openstreetmap.org/node/13013299986) and [south](https://www.openstreetmap.org/node/13013300173) entrance nodes span an open route. Keep the lobby to the side. |
| Lab Building, east and west passage | 2 | [University walkway photographs](https://www.daiict.ac.in/sites/default/files/other-files/7.1.5-Pedestrian-Friendly-pathways_v1.pdf) show a covered connection. The two separately tagged corner doors remain selectable. |
| A, B, C, D, E and F Wings | 6 | [Hostel descriptions](https://www.daiict.ac.in/index.php/halls-residence) and [photos, pages 10–13](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=10) give room and passage context. [One path](https://www.openstreetmap.org/way/1416058006) approaches A and the B/C junction, without identifying individual thresholds. |
| Block L & M | 1 | The [photographed HoR Men threshold, page 11](https://www.daiict.ac.in/sites/default/files/other-files/4.1.3_General-Facilities_0.pdf#page=11) shows stairs and columns. The printed camera coordinates do not identify the photographed threshold or individual wing. |
| Faculty Residences 1–4 | 4 | The campus plan and outlines establish the group. No shared footway endpoints or entrance tags on these four houses. |
| Lecture Theatre 1 | 1 | The [west path](https://www.openstreetmap.org/way/1416058024) runs alongside the building. The shared LT2/LT3 corner cannot locate LT1. |
| DG Room and Substation | 2 | Outlines only. No verified public access to these facilities. |
| Annexes 1, 2, 3, 4, 6 and 7 | 6 | Unnamed footprints. The explicit three-level exterior tags on [Annex 1](https://www.openstreetmap.org/way/339734692), [Annex 6](https://www.openstreetmap.org/way/1416058066) and [Annex 7](https://www.openstreetmap.org/way/1416058067) now survive import. The tour retains the two illustrative interior levels. |
| Nescafé | 1 | [Food court references](food-court.md) corroborate the outlet. Its lounge entrance remains estimated. |

The high-zoom atlas uses white squares for open passage markers, blue circles for tagged doorways and white circles for inferred ones. The list shows the source category and a compass selector where multiple doors are playable. Compass labels describe the location on the footprint. Mapped motorcycle shelters [22](https://www.openstreetmap.org/way/1374643668) and [42](https://www.openstreetmap.org/way/1416058019) now have gabled roofs. Their pitch remains estimated.

Run the map importer and route baker as described in the README. Run the walkthrough after any geometry change. The checks exercise the simulated doors, movement, collision shapes and return paths. They cannot verify the physical campus.
