# Final fluidity decisions

The intro uses one persistent ResQCity mark. Its actual shield-and-word bounds are centered at x=960 before the same element moves into the header. A drawn route leads into the phone reveal; the intro does not reset into a separate title card.

Dashboard screenshots now enter behind fully closed opaque masks. The outgoing image stays until the incoming window covers it. The actual Command Center inspector and the next window share their right edge within 0.001 px. This replaces the earlier partial-image entrance that made a screenshot appear suddenly before its reveal was underway.

The native SQL Developer SOS screenshot is the same image during the full-window view, camera reframe and reading hold. The extra query-strip replacement is no longer shown. An inner framing mask removes the eight-pixel desktop margin from the captures without modifying the source images, SQL, rows or package source.

Five phone crops keep their measured source rectangles. The SOS pulse remains a child of its phone and is centered on the source button, so the pulse follows the phone through its transforms. The architecture and evidence captions describe the project directly; implementation milestones that remain planned are still marked as planned.

The timeline follows [GSAP's sequencing and position model](https://gsap.com/docs/v3/GSAP/Timeline/). Motion is interpolated through the handoffs; abrupt image replacement is reserved for the point where an opaque surface already covers the old one. [Adobe's interpolation guidance](https://helpx.adobe.com/after-effects/desktop/animate-in-after-effects/animation-keyframes/keyframe-interpolation.html) distinguishes smooth interpolation from hold behavior that causes sudden appearances. These principles informed the custom masks and camera reframes; they were not used to replace the owner's screenshots.

Validation includes targeted motion previews, 73 forward/reverse source poses, all 2,940 authored frames for text and continuity state, renderer runtime/layout/motion/contrast checks, all encoded frames for isolated flashes, every second plus dense boundary review, full decode and full audio-enabled playback. The two lint warnings concern deliberate reuse of the same still source for masked phone regions; final encoded review checks the resulting imagery.

The new delivery is a local demonstration with clearly labelled synthetic data. This pass does not change the application, database, frozen plan or any previous movie.
