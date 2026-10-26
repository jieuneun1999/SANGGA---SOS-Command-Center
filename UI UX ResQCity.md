> **Historical exploratory UX research — not the current screen or feature contract (2026-10-26 notice).** Several suggestions below (one-tap submission without category/review, hardware/voice triggers, media upload, map pin editing, weather/ETA, speculative shortcuts) were ideas, **not approved or verified current features**. The governing docs are [design index](docs/design/README.md), [frozen screen structure](docs/design/ResQCity_Frozen_Screen_Structure_v1.md), and [Blackened Navy direction](docs/design/ResQCity_Blackened_Navy_Visual_Direction_v1.md). Preserve this report for provenance only.

---

# Mobile SOS App and Command-Center UI/UX Report (Milestones 3–5)

**Executive Summary:** Emergency-response UIs must be **fast, clear, and resilient**. For the citizen app, the SOS flow should be a *one-tap, minimal interface* (large SOS button, location accuracy, offline queue). The app must work fully offline (queue data, retry, show status), use clear microcopy (“SOS sent, retrying…”), and support accessible gestures (large targets, voice triggers if possible). For the command center, the map is the focal canvas: use **full-screen basemaps** with pulsing colored markers for new alerts, an “alert feed” sidebar of incoming incidents, and a fly-to transition on selection. Incident details appear in a collapsible panel/drawer. Add layers for responders (ambulances, teams), shelters, and hospitals – toggleable via a layers control. Include a time-slider or log panel for history and an audit trail (who assigned what). Visually, use **high-contrast palettes** (reds/oranges for emergencies, yellows for warnings, greens for safe/status, neutral grays), custom iconography, large clear typography, and both Light/Dark modes. Support WCAG contrast and alt-text on icons. Animations (pulsing, smooth `flyTo`) draw attention to new events but allow “reduce motion” for accessibility. Key interactions include confirmations (“Send SOS?” only for particularly destructive actions), undo (cancel dispatch), and ample feedback (toasts/snackbars). Use standard symbols (map pins, medical cross, water drop for flood, person-in-trouble, etc.) from icon libraries (FontAwesome, Material Icons) combined with text. Keyboard shortcuts (e.g. Space = acknowledge alert, Enter = dispatch) can speed trained operators. We include annotated UI wireframes and six AI-assisted mockups (see below) as visual guidelines.

**Mobile SOS App UX:**

- **One-Tap Emergency:** The home screen shows one large, high-contrast SOS button (“SOS – Send Alert”) prominently, with minimal distractions. The tap target should be ≥44px and easy to hit under stress. Upon tap, it immediately creates an SOS (no multi-step form), captures the device’s GPS, timestamp, and optional short message. Show immediate feedback: e.g. toast “SOS sent” or a spinner if offline (per [36]). Optionally include quick-access to preset *emergency contacts* or a *toggle* to add message/camera (if needed). A discrete “Silent” mode switch may allow sending without sirens.  

- **GPS & Context:** Display GPS accuracy on-screen (e.g. “Location: 8m accuracy”). If location is poor, allow manual adjust/pin drop on a mini-map. Indicate connectivity state (Wi-Fi/cell/GPS icons), and whether the SOS is sent or queued. If offline, show “SOS queued” and retry countdown.

- **Offline Queue:** Maintain a local SQLite queue for unsent SOS. Provide a “Pending Alerts” screen listing queued alerts with timestamps and retry counts. The user can review or delete unsent entries. Use progressive enhancement: Core “Send SOS” always works (just queues offline). Indicate queued status with a badge or color (e.g. orange for pending, green for sent).

- **Activation Options:** Aside from tapping, support alternative triggers if hardware permits: **power-button triple-press**, shake gesture, or a voice command (“Help me”). These should initiate the SOS automatically, with immediate haptic/visual feedback. 

- **Media & Evidence:** Optionally allow capturing photo/audio automatically during SOS (back/front camera, ambient mic). Provide an unobtrusive permission flow for camera/mic beforehand. Evidence can upload later or store for n8n to send via MMS if connected.  

- **Onboarding/Permissions:** Simple onboarding: request location and notifications at start. Explain usage briefly (“This app works offline and sends your SOS with location to authorities”). Follow platform HIG—use large, accessible fonts and buttons.

- **Accessibility:** High contrast (≥4.5:1 for text), large text by default, voiceover/ TalkBack labels on all elements, and color-blind safe palettes (don’t rely on red alone; combine icon shapes). Provide haptic feedback on SOS send. Support Android’s Emergency Affordance integration (lock-screen SOS) if possible. Ensure UI works on older Android versions (min SDK 26, see [11]).

**Command-Center Map UI:**

- **Map-First Layout:** Fullscreen MapLibre GL JS map of QC as the backdrop. Use an open-style tile (e.g. OpenFreeMap) with custom iconography. Center and zoom defaults to whole city, or fit to first incident.

- **Alert Feed:** On the side (or bottom) display a live-updating list of new SOS reports/incidents. Each list item shows type icon, brief text (“TRAPPED – 3 people”), time, and a pulsing dot if unacknowledged. Clicking an item highlights the corresponding marker on map and “flies” to it.

- **Pulsing Markers:** New incidents appear as red/orange pulsing circles (animated, expanding/fading) to grab attention. Steady state markers (acknowledged incidents) can be solid color or smaller. Use CSS or Canvas pulses (e.g. `@keyframes pulse`) for effect.

- **Fly-to Camera:** On selecting an alert or marker, animate map camera with `map.flyTo({center: [lon, lat], zoom: 16, speed:0.7, curve:1})` (MapLibre API) for context. The movement should be smooth but quick (sub-2s).

- **Incident Inspector Panel:** Once centered, open a side/bottom panel showing incident details: ID, type, reported count, location/address (via reverse geocode or barangay), confirmation status (verified?), and list of reporter(s). Also show “Verification Evidence” icons (rain cloud, sensor data, etc.) if available. Provide buttons: [Acknowledge], [Verify], [Dispatch].

- **Responder/Shelter Layers:** Allow toggling overlays: 
  - **Responders**: markers for police/ambulance/fire trucks (e.g. vehicle icons in blue/green). Also show responder teams as icons.
  - **Evacuation Centers**: icons with capacity (e.g. `🏠` house icon, color-coded if nearly full).
  - **Hospitals**: hospital cross icons (red/white).
  - **Resources**: perhaps cluster/resource caches.  
  Use a layer control menu to toggle on/off each (like checkboxes). This aids situational awareness.

- **Timeline & History:** Provide a timeline slider or dropdown to review past 24h events. Or a “History” tab listing resolved incidents and their response metrics. Possibly integrated into the same side panel.

- **Audit Trail:** Every operator action (acknowledge, dispatch, resolve) appends an entry to an audit log. Display it as a scrollable list in incident panel (e.g. “14:05 ACK by operatorA”, “14:06 Dispatcher John assigned Team4”). This enforces accountability.

- **Interaction Patterns:** 
  - **Acknowledgement:** Clicking an unacknowledged SOS changes its state to “acknowledged” (stop pulsing), updates status in DB, and logs it. 
  - **Assignment/Dispatch:** A [Dispatch] button opens a modal with dropdowns for available teams/vehicles/resources (populated via Spatial queries). On approve, update status, assign, and log transaction atomically.
  - **In-Line Editing:** Operators can edit incident type or add notes. Use undo guardrails (e.g. “Are you sure?” modals for cancel/resolve).
  - **Keyboard Shortcuts:** As productivity aid, e.g.:
    - `N`: New SOS/refresh.
    - `A`: Acknowledge alert (when an alert is selected).
    - `D`: Dispatch modal.
    - `E`: Expand/close details panel.
    - `Ctrl+Z`: Undo last action (if allowed).
  Label shortcuts in a help overlay.

- **Visual Design:** Adopt a **dark or neutral command-center palette** (dark gray backgrounds, bright accent colors). Key status colors: **red/orange** for active alerts, **yellow** for medium urgency, **green** for safe/handled. Use bright colors for pulsing (e.g. `rgba(255,0,0,0.8)` with fade). Tailwind classes like `bg-red-600`, `text-white`, `bg-yellow-500`, etc., with higher contrast settings. Typography: use a clear sans-serif (e.g. Inter, Roboto) in at least 16px for text, bold for headers. Ensure UI elements (buttons, toggles) meet 4.5:1 contrast and have ARIA labels.

- **Animation & Motion:** Pulsing markers and panel slide-outs should be smooth. Keep animations subtle (prefer ease-in-out). Honor “reduced motion” settings if possible (turn off pulses/flyTo if user preference). Use micro-animations: e.g. a quick highlight or border flash when an alert is acknowledged. 

- **Componentization:** Use common UI component libraries: 
  - **React Native:** e.g. [React Native Paper](https://reactnativepaper.com/) or [NativeBase](https://nativebase.io/) for cross-platform elements. 
  - **Map/Web:** [MapLibre GL JS](https://maplibre.org/) with [@maplibre/maplibre-gl](https://www.npmjs.com/package/@maplibre/maplibre-gl) or [react-map-gl](https://visgl.github.io/react-map-gl/). For the map-canvas UI, [deck.gl](https://deck.gl) or simple markers.
  - **Icons:** [FontAwesome](https://fontawesome.com/), [Material Icons](https://fonts.google.com/icons) (e.g. “fire-extinguisher”, “medical-bag”, “flood”) and [Feather Icons](https://feathericons.com/) for simplicity.
  - **CSS Framework:** [Tailwind CSS](https://tailwindcss.com/) for quick theming. (Define custom color tokens in tailwind.config.js, e.g. `emerald-500` for success, `red-600` for alert, etc.)
  - **Map Tiles:** Use OSM-based styles or providers: [OpenStreetMap](https://www.openstreetmap.org/), [OpenFreeMap](https://openfreemap.org/) tiles, [Stamen](http://maps.stamen.com/) or [CartoDB Positron] for neutral backgrounds.  
  - **Realtime/Push:** [Socket.IO](https://socket.io/) for WebSockets in NestJS.
  - **Charts:** For historical analytics (Milestone 11), libraries like [Recharts](https://recharts.org/) or [nivo](https://nivo.rocks/) can be used.

- **Color Palette Snippet (Tailwind tokens):** (example)
  ```js
  // tailwind.config.js
  module.exports = {
    theme: {
      extend: {
        colors: {
          emergency: { DEFAULT: '#DC2626', 50: '#FEE2E2', 100:'#FECACA' /* red shades */ },
          warning:  { DEFAULT: '#F59E0B', 50:'#FEF3C7', 100:'#FDE68A' },
          success:  { DEFAULT: '#059669', 50:'#D1FAE5', 100:'#A7F3D0' },
          info:     { DEFAULT: '#2563EB', 50:'#DBEAFE', 100:'#BFDBFE' },
          neutral:  { DEFAULT: '#374151', 50:'#F3F4F6', 100:'#E5E7EB' },
        }
      }
    }
  }
  ```

- **Example CSS Snippets:** 
  - **Pulsing marker (CSS/Map style):**  
    ```css
    @keyframes pulse { 
      0% { transform: scale(0.5); opacity: 1; } 
      100% { transform: scale(2.5); opacity: 0; } 
    }
    .marker-pulse { 
      border: 2px solid #DC2626; border-radius: 50%; 
      animation: pulse 1.5s infinite; 
    }
    ```
  - **Fly-to animation (MapLibre):**  
    ```js
    map.flyTo({
      center: [lng, lat],
      zoom: 16,
      speed: 0.7, // 1 = default
      curve: 1.5 // smoothness
    });
    ```
  - **Tailwind for SOS button:**  
    ```html
    <button class="bg-red-600 text-white text-xl py-4 px-8 rounded-full shadow-lg">SOS</button>
    ```

- **Assets & Libraries:** 
  - **Mobile UI Kits:** React Native Paper, NativeBase (for theming). 
  - **Command UI:** Headless UI or Tailwind+React for dropdowns/modals. 
  - **Map Plugins:** [maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js), [turf.js](https://turfjs.org/) for spatial queries, [deck.gl] for animated layers if needed. 
  - **Tile Providers:** OpenStreetMap, OpenTopoMap, Carto Positron, or other free tile services. 
  - **Icons:** [Heroicons](https://heroicons.dev/), [FontAwesome 6](https://fontawesome.com/icons?d=gallery), or [Flaticon emergency pack](https://www.flaticon.com/search?word=emergency). 
  - **Tailwind:** Use JIT mode and purge CSS for performance.

- **Inspiration and Sources:** We draw from real apps like **SOS Alerter** (open-source) and **PulsePoint** for mobile flows, and from emergency dashboards like ArcGIS/EOC demos and design case studies. The FlowMSP case emphasizes “prioritize essential data under stress” and full light/dark support. Accessibility is emphasized in all designs (WCAG contrast, alt text). Official sources like Android’s Emergency Affordance documentation guided power-button triggers, and best practices for offline mobile UX suggest always queueing actions and indicating status.

- **Assumptions/Constraints:** Branding (exact colors/logos) is undefined, so we use generic “alert red” and “safe green”. We assume Android 8+/iOS 14+, and stable network for command center. We assume Google/Apple design guidelines for permissions and a public, stateless audience (citizens). No SMS fallback is implemented yet (future).



## UX Wireframes / Screen Specs

1. **Mobile SOS Home:**  
   - *Top:* App title/logo or map (if showing location).  
   - *Center:* Big red SOS button (80% width, round/rounded rectangle). Below it, label “Press to send SOS” in bold white.  
   - *Below button:* Status line: e.g. `🛰️ High Accuracy (15m) | 📶 Offline`.  
   - *Bottom:* Row with icons or small buttons: [⚙️ Settings], [📜 History], [👥 Contacts].  
   - *Offline Indicator:* If offline, show a small banner “Offline. SOS will queue and send when possible.” (yellow background).  

2. **SOS Form/Transmission:** (if needed)  
   - After tapping SOS, transition to a “Confirm SOS” quick screen: summary (type *TRAPPED*, count, location pin). Options: [Cancel] [Confirm]. (For speed, “Cancel?” maybe skip if none)  
   - Or simply show a full-screen overlay “Sending SOS…” with a spinner/arrow, then “SOS Sent” checkmark.  

3. **Offline Queue Screen:**  
   - List of pending SOS alerts with small map pin icon, emergency type, time. Each item has a status dot (yellow for pending, green for sent). “Retry” or “Delete” icon per row. “Clear All” button.  

4. **Confirmation/Notification:**  
   - After a successful send, toast or banner “SOS sent. Help is on the way.”  
   - If failure, “Unable to send. Retrying…” with retry count.  

*(3 mobile wireframes, annotated with elements labeled.)*  

5. **Command-Center Fullscreen Map:**  
   - Large map filling screen.  
   - **Left:** Vertical alert queue (semi-transparent panel) listing new SOS/incidents. Each shows type icon, short text, time. Unack’d ones have a red dot.  
   - **Top right corner:** Layer toggle (hamburger menu) to show/hide Responders, Vehicles, Shelters, Weather, etc.  
   - **Bottom right:** Mini legend or quick stats (e.g. # active incidents, # responders available).  
   - **Markers:** Pulsing red/orange for NEW incidents, solid color for acknowledged. Responders (blue pins), shelters (green icons), hospitals (red crosses).  

6. **Incident Detail Drawer:**  
   - When clicking a marker or alert: Panel slides in (bottom or side).  
   - Shows Incident ID, type (with icon), report count, location (barangay/coords), time.  
   - Tabs/sections: “Details” (text, comments), “Resources” (assigned teams/vehicles listed with status), “Evidence” (icons for weather, nearby reports, sensors), “History” (log entries).  
   - Buttons: [Acknowledge]/[Re-verify] (toggle), [Dispatch] (opens sub-dialog), [Resolve].  
   - If dispatching: modal with dropdowns of available responders/vehicles (with distance to site via Spatial query).  

7. **Dispatch Modal:**  
   - Form to allocate resources: Fields for Team, Vehicle, Shelter, Supplies. Shows estimated ETA (via vector search on transport routes if available, otherwise straight-line).  
   - Confirm triggers a transaction (with rollback if fail).

*(3 command-center wireframes, annotated.)* 

## Mermaid Diagrams

**Milestones 3–5 Timeline:**

```mermaid
gantt
    title ResQCity Milestones 3–5 Schedule
    dateFormat  YYYY-MM
    section Milestone 3 (M3): Command-Center Map UI
    Design map UI & alert feed    :done,   des1, 2026-09, 4w
    Implement map and WebSockets   :active, dev1, after des1, 6w
    Incident panel UI & interactions:   dev2, after dev1, 4w
    Usability testing (M3)         :crit, test1, 2026-11, 2w

    section Milestone 4 (M4): Incident/Resource Management
    Design dispatch & resource UI  :des2, after test1, 3w
    Integrate incident linking (report→incident): dev3, after des2, 4w
    Implement dispatch workflow    :dev4, after dev3, 4w
    Testing & fix (M4)             :test2, after dev4, 2w

    section Milestone 5 (M5): Spatial & Analytics
    Design advanced query UI (map filters, timeline): des3, 2026-12-01, 3w
    Implement spatial queries (nearest responders/centers): dev5, after des3, 4w
    Add location-based alerts (weather/hazard layers): dev6, after dev5, 3w
    Testing & polish (M5)         :test3, after dev6, 2w

    todayMarker off
```

**System Component Relationships:**

```mermaid
graph LR
    subgraph Citizen App (Mobile)
        RN[React Native App] -->|REST SOS| NJS[NestJS API]
        RN -->|Store / Sync| SQL[(SQLite Queue)]
        SQL --sync--> NJS
    end

    subgraph Backend (Server)
        NJS -->|SQL/PLSQL| ORC[Oracle 26ai Database]
        NJS -.->|WebSocket| CC[Command-Center UI]
        N8N[n8n Workflow Engine] -.-> ORC
        ORC --Triggers--> N8N
    end

    subgraph Command Center (Web)
        CC[Next.js Map Dashboard]
    end

    RN --- N8N

    NJS -->|Push events| CC
    CC --REST/API--> NJS
    RN --SMS?--> NJS
    CC -->|Gets weather/evidence| N8N
```

This shows that **React Native mobile** (with local SQLite) connects to the **NestJS** backend via REST. NestJS performs all DB actions on **Oracle**, and pushes updates via WebSockets to the **Command Center** (Next.js). The **n8n** engine runs in parallel (triggered by new incidents) to fetch external data and write back to Oracle. 

## Images (AI-Generated Mockups)

Below are conceptual mockups for the SOS app and command-center UIs. *(Prompts used are given for illustration.)*

| **Mobile (React Native)** | **Command Center (Next.js/Map)** |
|---------------------------|---------------------------------|
|**1. SOS Home Screen:** *Prompt:* “mobile app emergency SOS UI, big red SOS button center, minimal dark theme, status line below, high-contrast text.” <br> A clean mobile home screen with a large red SOS button (“SEND SOS”) in the center, status bar showing GPS accuracy, minimal UI elements. |**4. Map Dashboard:** *Prompt:* “full-screen map UI for emergency command center, floating red pulsing markers, left alert list panel, top layer controls.” <br> A desktop map interface showing city streets, a pulsing red dot marker for a new incident, an “Active Alerts” sidebar, and toggle icons for layers (responders, shelters). |
|**2. SOS Confirmation:** *Prompt:* “mobile SOS emergency send confirmation screen, checkmark animation, message ‘SOS Sent’.” <br> A brief mobile screen pop-up: green checkmark and “SOS Sent” text after sending, against dark background. |**5. Incident Detail Panel:** *Prompt:* “dashboard incident details drawer UI, showing incident type, responders list, and dispatch buttons, on right side.” <br> A sidebar open on a map: shows “INCIDENT #001 – FIRE”, list of available teams, and [Acknowledge]/[Dispatch] buttons in red/blue. |
|**3. Offline Queue:** *Prompt:* “mobile app offline queue screen listing pending SOS alerts, title ‘Pending Alerts’, icons and timestamps.” <br> A mobile screen listing queued SOS messages (“House Fire – 4:32 PM, Offline”), each with yellow warning icon and status “Pending”. |**6. Dispatch Modal:** *Prompt:* “dispatch modal UI overlay, select nearest responder and vehicle, map in background blurred.” <br> A pop-up modal: fields to pick Team and Vehicle (with distance and availability), and [Send] button; background map dimmed. |

Each mockup (above) was generated with AI from the given prompts, showing rough layouts. In practice, official designs and final assets should refine these sketches.

## Deliverables and Assets

| Type | Details | Reference |
|---|---|---|
| **Mobile Mockups (3)** | Wireframes & annotated screenshots (Home, SOS sent, Offline queue) | (See Images above) |
| **Dashboard Mockups (3)** | Layout sketches (Map overview, Incident panel, Dispatch modal) | (See Images above) |
| **Icon Set (SVG)** | Suggested icons: fa-phone (SOS), fa-map-marker-alt (location), fa-tint (flood), fa-fire (fire), fa-hospital, fa-car, fa-building, fa-exclamation-triangle (warning). [FontAwesome] | [FontAwesome 6](https://fontawesome.com/icons?d=gallery) |
| **Tailwind Colors** | Configure in `tailwind.config.js`: <br>• `emergency: #DC2626 (red-600)`, `warning: #F59E0B (amber-500)`,<br>• `success: #059669 (emerald-600)`, `info: #2563EB (blue-600)`,<br>• `neutral: #374151 (gray-700)`, `background: #F3F4F6` (gray-100). |—
| **CSS Snippet** | Pulsing marker: see above. Map `flyTo`: `map.flyTo({...})`. Buttons: `.btn-alert { @apply bg-red-600 text-white py-2 px-4 rounded; }`.|—
| **UI Libraries** | **React Native:** [React Native Paper](https://reactnativepaper.com/) or [NativeBase](https://nativebase.io/). <br> **Map:** [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/) + [maplibre-react-native](https://maplibre.org/maplibre-react-native/). <br> **Components:** [Headless UI](https://headlessui.dev/), [Tailwind CSS](https://tailwindcss.com/) for utility styles. <br> **Icons:** [Heroicons](https://heroicons.com/) (outline icons), [FontAwesome 6 Pro/Free]. <br> **Tile Providers:** [OpenStreetMap](https://www.openstreetmap.org/), [OpenFreeMap tiles](https://tiles.openfreemap.org/), [Carto Positron](https://carto.com/location-data-services/).
| **Mermaid Assets** | Charts above embedded via markdown. |—
| **WCAG Tools** | Use [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/) to verify text over background. Follow [WCAG 2.1 guidelines](https://www.w3.org/WAI/standards-guidelines/wcag/) for all text and icon color combos. Ensure all interactive elements are keyboard-focusable with visible outlines.

## References & Inspiration

- **Open-Source Apps:** [SOS Alerter](https://github.com/dhilipmpms/SOS-alerter) (Android, offline-first; see features and triggers) and [PulsePoint](https://pulsepoint.org/) (CPR/incident alerts with map list). Their designs emphasize large buttons, clear alerts, and immediate location-sharing.
- **Case Studies:** [FlowMSP (Fram Creative)](https://framcreative.com/work/ux-design-for-emergency-ressponse-platform-flowmsp) – an EOC platform. Key takeaways: support quick decisions with minimal clutter, use Light/Dark modes, and high-contrast visuals.
- **ArcGIS Dashboards:** Example GIS command-center dashboards for floods, fires, COVID. They use map + charts + lists for situational awareness.
- **Official Docs:** Android’s Emergency Affordance (power-button SOS) for trigger ideas. WCAG guidelines for color contrast. 
- **Design Patterns:** LeanCode on offline UX. Grasp study on pulsing alerts (concept). Emergency UX articles (e.g. Katie Riley on accessible color). 
- **Iconography:** Standard emergency symbols (red cross, SOS flag, siren, hazard icons).

  
**Implementation Checklist (Milestones 3–5 UI):**

- [ ] **Mobile App:** Build React Native screens:
  - [ ] SOS home with one-touch button, GPS/conn status.
  - [ ] Offline queue list (SQLite + UI sync logic).
  - [ ] In-app SOS confirmation/feedback (toasts).
  - [ ] Activation triggers (triple-press, shake) to invoke SOS.
  - [ ] Permissions flows for location, notifications.
  - [ ] UI tests for offline use and animations.
- [ ] **NestJS API:** (M3–5 iteratively)
  - [ ] Endpoints for new SOS, queue syncing.
  - [ ] Send WebSocket events on insert.
  - [ ] Update incident states (ack, dispatch).
  - [ ] Trigger n8n on new incidents (webhook).
- [ ] **Map UI:** 
  - [ ] Integrate MapLibre in Next.js app.
  - [ ] Display QC map, markers for SOS/incidents.
  - [ ] Alert feed component with list + click handlers.
  - [ ] Pulsing marker animation using CSS or Canvas layer.
  - [ ] Acknowledge behavior (stop pulse, update color).
- [ ] **Incident Panel:** 
  - [ ] Design/implement detail drawer (info layout, scrolling).
  - [ ] Fetch and display incident details via API.
  - [ ] Dispatch button triggers modal with resource selection.
- [ ] **Spatial Queries:** (lead into M5)
  - [ ] Compute nearest responders/centers in DB, expose via API.
  - [ ] UI layer: query by clicking “Assign nearest” buttons.
- [ ] **Visual QA:** 
  - [ ] Validate all screens with WCAG contrast checker.
  - [ ] Ensure designs look good in both Dark/Light. 
  - [ ] Test on multiple Android devices, screen sizes.
- [ ] **Documentation:** 
  - [ ] Finalize colors/icons list for developers.
  - [ ] Annotated wireframes included in repo.
  - [ ] Update MD with UI decisions & assets references.

By following these patterns and sources, Milestones 3–5 will yield an intuitive, resilient UI: a **one-tap mobile SOS** and a **rich command-center map** that empowers operators to see, verify, and respond to emergencies efficiently and safely.  

