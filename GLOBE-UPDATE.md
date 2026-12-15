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

60,420 samples checked against Natural Earth 1:50m country polygons, with no open-ocean land intersections. The generalized land polygons do not resolve the Houston Ship Channel, Panama Canal locks/lake, or the immediate Maputo/Cairns harbour interiors. These named, narrowly bounded exceptions are reported separately by the audit. This check does not certify navigational suitability, reef clearance, vessel draft or an actual voyage.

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
