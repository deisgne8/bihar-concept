# Globe feedback update — 14 December 2026

Applied section 02 of the supplied Feedback.docx to the existing dotted-globe concept. The homepage video and footer feedback are outside this globe update.

## Implemented

- Six individually selectable voyages, automatically cycling after a complete traversal.
- Teal courses, consistently forward-facing arrows and a moving light pulse, without ship icons.
- Smoothed ocean curves with continuous longitude handling across the International Date Line.
- Exact intermediate port calls and brief pauses at Maputo and Toamasina on the four-port Brazil–Bangladesh voyage.
- Offshore passages south of Africa, around southern Madagascar, south of Sri Lanka and east of the Philippine/Solomon island groups.
- Separate gold maritime passage markers, port-name tooltips and readable port labels.
- Keyboard pause/resume and reset, accessible progress scrubbing, and drag/keyboard exploration. The visible legend, drag hint, Pause/Reset buttons and voyage status captions were removed at the user’s request.
- Reduced-motion rendering and suspended animation when the globe is offscreen or the document is hidden.
- Preserved all 59 original Jeddah connections under Global connections, positioned first and selected by default.

The Torres Strait transit and Houston–Santos voyage remain pending confirmation in the route data. Their visible status captions were removed at the user’s request. All courses remain illustrative, rather than verified AIS tracks.

## Validation

`node scripts/check-globe-routes.cjs`

Checks six voyages, the preserved network count, all port endpoints, intermediate-port dwells, monotonically forward progress, continuous date-line geometry, bounded point spacing and duplicate-edge removal.

Independent geography audit:

`node scripts/check-globe-routes.cjs --countries /tmp/bihar-countries-50m.json`

1,438,272 samples across the visible route traces and animated-dot paths were checked against Natural Earth 1:50m country polygons, covering all six voyages and all 59 global connections, with no open-ocean land intersections. The generalized land polygons do not fully resolve the Houston Ship Channel, Panama and Suez canals, Bosphorus, Western Scheldt/Antwerp docks, Lower Elbe/Hamburg harbour, or the immediate Maputo/Cairns harbour interiors. These named, narrowly bounded exceptions are reported separately by the audit. This check does not certify navigational suitability, reef clearance, vessel draft or an actual voyage.

Sources consulted for narrow passage context:

- Panama Canal Authority maps: https://pancanal.com/plan-de-uso-de-suelo/
- USACE Houston Ship Channel project: https://www.swg.usace.army.mil/Projects/Houston-Ship-Channel-Improvement-Project/
- AMSA Torres Strait guidance: https://www.amsa.gov.au/safety-navigation/navigating-coastal-waters/under-keel-clearance-management-coastal-pilots
- Natural Earth data distribution: https://github.com/topojson/world-atlas

## Browser review

Reviewed actual browser renders at desktop, 768px tablet and 390px mobile widths. Checked all six voyage views, the four-port call list, route selection while paused, keyboard progress controls, pause stability, automatic progression to the next voyage, keyboard globe exploration, reset, the Jeddah tooltip, the retained global network, and reduced-motion mode. No browser console errors were observed. Screenshots are stored locally under `.playwright-mcp/globe-voyages-*.jpg`.

The section keeps the existing dark blue background. Its iframe has room for the controls at each breakpoint; no horizontal overflow was observed at the tested widths. Animation visual review was completed; a formal device FPS benchmark was not performed.

## Local preview

Run `python3 -m http.server 8765 --bind 127.0.0.1` from the project directory if the existing server has stopped.

- Homepage: http://127.0.0.1:8765/
- Globe: http://127.0.0.1:8765/assets/route-globe.html
- Static reduced-motion preview: http://127.0.0.1:8765/assets/route-globe.html?motion=reduce


## Drag and release refinement — 15 December 2026

- Direct pointer tracking follows yaw and tilt immediately, including direction reversals, without spring lag while held.
- Release uses a bounded projected landing pose and an underdamped spring. The globe overshoots, reverses, and settles instead of only slowing down.
- Input timestamps and coalesced samples preserve release velocity. A final pointer-up position is synchronized before starting the spring.
- New gestures, pointer cancellation, mode changes and hidden/offscreen states clear old movement. A stopped gesture does not fling. Reduced-motion dragging remains direct without release animation.
- Automatic rotation resumes gently from the current view. Projection trigonometry is calculated once per frame instead of per route vertex.
- The globe owns touch drags; the rest of the page remains scrollable.

`node scripts/check-globe-inertia.cjs` verifies immediate tracking, direction reversal, release continuity, visible overshoot and return, bounded motion, eventual rest, stationary/delayed release, cancellation, interrupted gestures, date-line continuity, reduced motion, and frame-rate parity at 30/60/120 Hz.

Browser review covered desktop releases with automatic rotation paused in the standalone renderer, mobile layout dragging, elastic tilt, reduced motion, and the refreshed homepage loading `spring-release-5`. No console errors were observed. These are physics and interaction checks, not a device FPS benchmark; physical touch-device testing was not performed.

## Offshore route corrections — 17 December 2026

- Routed the shared Panama-bound and Cartagena connections through Mona Passage between Hispaniola and Puerto Rico; refined the canal waypoints and the Balboa approach.
- Replaced the Port of Spain shortcut across Venezuela’s Paria coast with a northwest approach to Trinidad.
- Routed Manila through the bay entrance south of the Bataan headland, moved the Papua New Guinea corridor clear of Palau and Yap, and adjusted the Cai Mep river entrance.
- Detoured around Elba, used the eastern Solent approach to Southampton, kept the Dardanelles course inside the strait, refined the Maputo entrance, and corrected the Shuwaikh, Antwerp and Hamburg approaches.
- Placed affected harbour markers on waterside approaches to avoid terminating inside generalized land polygons. Jeddah remains the origin and all 59 global connections remain.
- Expanded the optional geography audit from the six selected voyages to the complete global network, checking both line geometry and moving-dot interpolation. A spatial polygon index keeps the full audit practical. Real narrow waterways are explicit, bounded exceptions reported separately from open-ocean clearance.
- Browser reviewed the Caribbean/Panama and Asian island routing, confirmed the homepage loads the updated data, and observed no console errors. Route geometry and existing drag/release checks pass. The courses remain illustrative.

Additional waterway context consulted: [Hamburg Port Authority waterside access](https://www.hamburg-port-authority.de/en/waterway/waterside-access), [ABP Southampton master plan](https://www.abports.co.uk/media/d30dzahj/abp-southampton-masterplan-2026-vfinal.pdf), and [Panama Canal Authority](https://pancanal.com/en/).

### Wider island clearance — 17 December 2026

Moved the Panama-bound and Cartagena transit farther into the open Caribbean after the island passage, and widened the Pacific-side Los Angeles–Panama arc off Baja and Central America. Port endpoints and all 59 connections remain. Browser reviewed the wider gap and refreshed the homepage to `offshore-clearance-8`. The complete geography audit passes for both line traces and moving-dot interpolation.

### Caribbean entry through the requested gap — 17 December 2026

Changed the Panama-bound and Cartagena network courses to approach from the north Atlantic, enter Mona Passage east of Mona Island, then curve southwest through the Caribbean. The Port of Spain approach and the six selected voyages retain their existing courses. All 59 connections remain. The complete line-and-animation geography audit passes; browser review confirmed the curve and the homepage loading `mona-passage-9`, without console errors.

Passage location checked against [NOAA Coast Pilot 5, chapter 13](https://www.nauticalcharts.noaa.gov/publications/coast-pilot/files/cp5/CPB5_C13_WEB.pdf).

### Northern Atlantic clarity — 17 December 2026

Moved the New York connection farther offshore through the central Atlantic and refined its final waterside approach. Removed faint coastlines and land dots from the hidden hemisphere: these were visible through the globe beneath Atlantic routes, incorrectly suggesting overland crossings. Front-facing coastlines, dot styling, route markers, interaction and all 59 connections remain.

The complete geography audit passes for both route traces and animation paths, with named narrow-waterway exceptions reported separately. Existing drag/release checks pass. Browser reviewed the Atlantic-facing view, confirmed the phantom land shapes are gone and the route is clear, and loaded `atlantic-clearance-10` / `opaque-globe-10` on the homepage without console errors.
