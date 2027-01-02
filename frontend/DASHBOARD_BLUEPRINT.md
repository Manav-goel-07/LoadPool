# LoadPool dashboard blueprint

For the revised multi-vehicle pickup-and-delivery vision, see [the routing architecture proposal](POOLING_ARCHITECTURE_PROPOSAL.md). It supersedes the earlier pooling assumptions and delivery plan below.

## 1. Scope and evidence

This is a product and workflow audit of the checked-in frontend, FastAPI business endpoints, pooling engine and routing adapter. It covers the current implementation and a proposed dashboard. It does not establish that a deployed database, map provider or signed-in session is working.

Evidence comes from source inspection and the existing frontend tests and production build. No live shipment, bid, award or tracking changes were made. The browser design preview is a separate, read-only development page with sample data.

## 2. Product model

LoadPool coordinates freight on the Manesar–Jaipur demo corridor. A shipper submits a shipment. The engine looks for a feasible group of shipments and estimates how a shared trip could be allocated. A transporter with a registered vehicle can bid on an individual shipment or the current whole pool. A shipper awards the lowest bid through the corresponding action. An awarded transporter can mark cargo loaded and explicitly start or stop browser location sharing.

A planning estimate, a transporter bid and a realized saving are different things. The current application records estimates and offers. It does not record verified savings, payments or completed-delivery history.

### Actors

| Actor | Available work |
| --- | --- |
| Shipper | Create and list own active shipments, compare estimates, inspect current pool and bids, award lowest offer, cancel eligible individual shipments, view tracking |
| Transporter | Browse compatible active shipments and the current compatible pool, submit or revise bids, maintain carrier rate card, mark awarded cargo loaded and share location |
| Both | View available account details, change the browser's automatic refresh preference |

## 3. Current functionality inventory

| Capability | Existing source / API | What is actually available |
| --- | --- | --- |
| Account and role | LoginBox, App, GET /me | Email, role and optional vehicle profile. Registration collects vehicle tier and registration for drivers. No display-name field. |
| Shipment creation | CreateShipment, POST /shipments | ID, pickup and dropoff coordinates/labels, cargo, weight, volume, largest item dimensions and times. Backend limits each shipper to six active shipments. |
| Location selection | PlaceSearch, MapView | Google Places autocomplete when configured. Otherwise map pin selection; the fallback text fields are read-only. Map uses Google Maps when configured and Leaflet/OpenStreetMap otherwise. |
| Shipper list | GET /shipments/mine | Active owned shipments, quote, individual bids, individual award and tracking. Returned in ascending database order. |
| Pool | GET /pools/mine, GET /driver/pools | At most one globally selected current pool. Shipper response is present when an owned shipment belongs to it. Driver response is present when the registered truck fits the group. |
| Individual offers | GET /driver/shipments, POST /bids, POST /shipments/{id}/award | Compatible active shipments, own bid amount, lowest bid, award indicators and tracking. Award selects the lowest bid. |
| Whole-pool offers | POST /pools/{id}/bids, POST /pools/{id}/award | One price for the full pool. Existing offer can be revised before award. Lowest bid is awarded. |
| Cancellation | DELETE /shipments/{id} | Marks an eligible shipment inactive. The current cancellation check covers individual awards; pooled awards need separate treatment. |
| Delivery | POST /shipments/{id}/loaded and /location; POST /pools/{id}/loaded and /location | Assigned → loaded → in transit. Location updates produce a simulated ETA. Browser permission and a secure context are needed for sharing. |
| Pricing | GET /driver/rate-card, PUT /driver/rate-card | Base fare, per-km rate, minimum fare, included weight, excess weight rate, fuel surcharge and stop fee. Shipper estimates use median active carrier rates where available. |
| Activity | GET /events exists; current UI derives activity from returned bids and tracking | Bid and tracking timestamps can drive a partial timeline. The event endpoint returns a global recent list and is not a role-specific activity feed. |
| Profile and preferences | GET /me, browser local storage | Read-only account/vehicle details and a local automatic-refresh toggle. No profile-edit endpoint is used or available in the reviewed business API. |
| Earnings and completion | No corresponding history/payment/completion endpoints found | Show an unavailable state or omit from navigation. Do not derive earnings from bids or imply delivery completion. |

## 4. Pooling and estimate semantics

- The engine compares groups of two or more shipments, checks cargo compatibility, truck payload, volume and individual item dimensions, pickup/delivery timing and detour limits, then selects the feasible group with the greatest estimated total saving.
- Truck tiers in the engine are Pickup, 14 ft truck and 19 ft truck. The engine's dimensions are interior dimensions. It models individual item fit and aggregate capacity, without full 3D packing.
- The optimizer uses simulated distance, speed, service time, detour and cost assumptions. Its allocation weights are 40% weight, 40% volume and 20% direct distance. Each pooled share must beat its solo estimate for the group to be accepted.
- The engine's selection and receipt costs use its own vehicle rates. Quote generation separately uses carrier rate cards and, where configured, Google Routes distances for pricing estimates. The current pool's selection is not recomputed using those carrier prices.
- Google Routes uses a general driving profile. A fallback uses the engine's approximate distance calculation, including its road factor. Neither source guarantees truck-restricted routing. Tracking ETA uses a straight-line distance calculation with that factor and configured speed.
- Without active carrier rates, monetary quote fields can be absent even if an engine-selected pool exists. Show the source and estimate availability explicitly.

## 5. Findings and priorities

| Priority | Finding | Dashboard consequence |
| --- | --- | --- |
| P0 | Current pool is recalculated from all active shipments. A changed group can produce a new pool ID. The list endpoints expose only the current pool. | A prior bid, award or pooled delivery can disappear from the pool workspace. A durable assignment/history view needs a product/API decision before it can be promised. |
| P0 | Individual award fields and pooled tracking are separate. A pooled shipment can have tracking without an individual award. Some shipment controls check only the individual award. | A shipment may appear eligible for individual award or cancellation after pool assignment. Align the business lifecycle and action eligibility before presenting these as safe next actions. |
| P0 | Pool award is for the entire group, potentially containing multiple shippers. The current action is available to an owner of any member shipment. | Make group scope explicit and settle the multi-shipper approval model before production use. |
| P1 | Individual shipment list and current pool can describe the same cargo. | Counts and actions need distinct shipment, pool, offer and assignment definitions. Avoid counting both as independent deliveries. |
| P1 | Overview uses active API rows and a partial timestamp-derived activity feed. | Label counts as current records. Do not claim lifetime totals, completed deliveries, verified savings or a complete audit trail. |
| P1 | RateCardEditor initializes from the identity snapshot. GET /driver/rate-card exists but is not used by the editor. | After saving and navigating away, the editor can reopen with old values until identity is refreshed. Load the rate card when entering the page. |
| P1 | A shipment quote may be missing. The displayed current pool and carrier-priced quote are separate calculations. | Show unavailable prices and estimate sources. Never substitute zero or the optimizer's internal charge for a carrier offer. |
| P1 | /driver/shipments does not expose a pooled assignment as an individual award. | Do not treat all tracking rows as the current driver's assignments. Durable pooled assignments require a dedicated data source. |
| P2 | Browser preview uses hardcoded sample values. | Keep the preview visibly labelled and separate from real workspace data. It is not evidence of live workflows. |
| P2 | Polling runs every 10 seconds for both endpoints, including on profile/settings pages. | Consider polling only relevant views, pausing while hidden, and deduplicating refreshes. The current endpoint computation can be expensive. |
| P2 | The overview pool route uses the first shipment's origin and destination. | This is not the actual ordered multi-stop route. Label it as a shipment route or show the engine's stop sequence. |
| P2 | UI includes an Earnings page and read-only Profile, but no earnings or editing APIs. | Hide unavailable navigation in a minimal launch or present an explicit unavailable state. Do not invent records. |

## 6. Proposed information architecture

Keep the shared responsive shell, role-specific sidebar, account menu and consistent page headings. Use one canonical route per view.

### Shipper

| Route | Purpose | Main content and actions |
| --- | --- | --- |
| /workspace/overview | Operational summary | Current shipment count, assigned count where directly supported, current pool, available offer count; recent shipments; current pool and timestamped updates. Create shipment is the primary action. |
| /workspace/create-shipment | Post a request | Route and map, cargo and dimensions, pickup and deadline, review and submit. Preserve entered values on failure. Link to the created shipment on success. |
| /workspace/shipments | Manage active requests | Search by ID, route or cargo; status filter; compact rows with route, status, estimate and detail action. Detail shows timing, cargo, quote source, offers and tracking. |
| /workspace/opportunities | Explore matching | Show the current compatible pool, its member shipments, ordered stops, estimated vehicle and available price comparison. Explain when no estimate is available. |
| /workspace/pools | Review shared assignments | Current pool details and whole-pool bids. Historical pool list is deferred until a durable API exists. |
| /workspace/offers | Review offers | Separate individual and whole-pool offers, amounts, timestamps, vehicle and award state. Award the lowest offer through the matching action. |
| /workspace/profile | Account details | Read-only email and role. Editing requires an additional product/API capability. |
| /workspace/settings | Local preferences | Automatic refresh toggle with clear browser-local scope. |

### Transporter

| Route | Purpose | Main content and actions |
| --- | --- | --- |
| /workspace/overview | Work queue summary | Compatible shipments, current open pool, own current bids and visible assignments. Distinguish individual and pool counts. |
| /workspace/shipments | Find loads | Filter compatible individual shipments and current pool. Display route, cargo, weight, volume, timing, compatible vehicle and estimate. Submit or revise a bid. |
| /workspace/bids | Review bids | Show own bids on returned active records, amount and whether bidding is still open. History is limited to records returned by the APIs. |
| /workspace/deliveries | Manage assignments | Assigned records, loading state, location sharing and ETA. Explicitly indicate when sharing stops. Current pooled coverage is incomplete. |
| /workspace/rate-card | Maintain pricing | Load GET /driver/rate-card on entry, edit the seven pricing inputs, validate and save through PUT. Explain how estimates use rates. |
| /workspace/earnings | Future payment history | Currently unavailable. Do not show amounts as earnings. Hide until a payment/settlement data source exists. |
| /workspace/profile | Account and vehicle | Read-only email, role, vehicle tier, registration, payload and volume. |
| /workspace/settings | Local preferences | Same browser-local refresh control as shipper. |

## 7. Overview wireframes

### Desktop shipper

```text
Graphite sidebar | Workspace / Overview                  Account menu
                 | Welcome, [email name]                 Create shipment
                 | Current shipments | Assigned | Current pools | Offers
                 |
                 | Recent shipments                  | Current pool
                 | ID · Route · Status · Estimate     | Members · Vehicle
                 | Select shipment for details       | Inspect pool
                 |
                 | Recent updates, with timestamps
```

Use the actual count definitions available in the response. Show potential savings only when both comparable estimates exist. An assigned count must include the relevant tracking state and must not silently imply a completed delivery.

### Desktop transporter

```text
Graphite sidebar | Workspace / Overview                  Account menu
                 | Welcome, [email name]                 Browse shipments
                 | Compatible loads | Open pools | My bids | Assignments
                 |
                 | Available opportunities           | Active deliveries
                 | Route · Cargo · Vehicle           | Status · ETA
                 | Inspect / submit bid              | Open delivery
                 |
                 | Recent bid and tracking updates
```

On mobile, collapse the sidebar into a keyboard-accessible drawer. Stack sections and use two-column metrics when space permits. Shipment rows become labelled blocks. Keep primary actions visible and avoid horizontal scrolling.

## 8. Detail and interaction specifications

### Create shipment

1. Select pickup and dropoff using the configured place picker or map.
2. Enter cargo type, total weight, volume and largest item dimensions.
3. Enter pickup and delivery times. Show the time zone and validate ordering and the supported deadline window.
4. Submit once, display server validation errors without clearing the form, and link to the new record after success.

The current form starts with corridor coordinates and example cargo values. Consider making defaults visibly editable and requiring explicit route confirmation. The API represents timing both as timestamps and hours from pickup-day midnight. Preserve that contract.

### Shipment detail and offers

Show ID, route, cargo, dimensions, timing, current state, price source and last update. Separate the solo estimate, pooled estimate and binding offer amounts. Show the bid list sorted as returned. The award action chooses the lowest bid; it does not choose an arbitrary row. Confirm scope before awarding. Only offer cancellation when the current lifecycle permits it.

### Pool detail

Show pool ID, member shipments, recommended vehicle, route distance, ordered pickup/drop stops and estimated allocation when available. Distinguish an engine recommendation from a carrier bid. A whole-pool award affects every member. If the current pool changes, explain that the old view may no longer be available and avoid implying an award was reversed.

### Transporter bidding

Show individual and whole-pool opportunities separately. Display the price as per shipment or for the entire pool. Preserve a draft when refresh occurs. Display server errors and update the returned bid after success. A bid is not earnings or a confirmed assignment.

### Delivery tracking

Show assigned, loaded and in-transit states with last location update and estimated arrival when available. Make location sharing an explicit user action. Show permission errors and a visible stop control. Stop browser watching when leaving the view. There is no implemented delivered/completed action in the reviewed API.

### Rate card

Load the persisted card on entry. Keep input units explicit and apply existing field limits. Save through the current endpoint, show success/error and refresh the displayed persisted values. Explain the minimum/base, distance, excess weight, stop fee and fuel components. Rates influence estimates and do not automatically constitute an offer.

## 9. Data and state rules

| UI item | Source and definition |
| --- | --- |
| Shipper shipment count | Length of GET /shipments/mine; active records only |
| Current pool count | 0 or 1 from GET /pools/mine |
| Potential savings | Sum of max(0, solo_estimate − pooled_estimate) for returned owned shipments with both values; label estimated |
| Transporter available loads | Compatible rows from GET /driver/shipments with no individual award |
| Current open pools | GET /driver/pools rows without an award |
| My bids | Returned rows with my_bid present, counted separately for individual and pool bids |
| Assignments | Returned individual awarded_to_me rows plus current pool awarded_to_me rows, with explicit scope; not a complete historical count |
| Activity | Returned bid updated_at and tracking updated_at timestamps; do not fabricate timestamps |
| Vehicle | GET /me vehicle fields, including vehicle_type, registration, payload_kg and volume_m3 |

Initial load uses a loading state. An initial error replaces the affected data region with retry. A refresh failure retains last successful data with a visible stale/error indication. Empty means a successful response with no records. Show independent states for each data region where possible. Avoid overwriting forms during polling.

## 10. Visual system

- Graphite sidebar and overview banner, warm off-white canvas, white content surfaces, restrained lime primary actions and active navigation.
- Main headings 26–32 px, sections 18–22 px, body and table text at least 14 px.
- Use a compact overview banner and three or four metrics. Prefer flat rows and tables for repeated data, with cards reserved for meaningful record boundaries.
- Align labels and units. Use meaningful status badges and sufficient contrast. Decorative route artwork must be clearly non-data.
- Use visible focus, labelled inputs, accessible navigation and status announcements. Test keyboard use and narrow screens.

## 11. Delivery plan

1. **Validate lifecycle semantics.** Resolve pooled versus individual award/cancellation behavior, multi-shipper approval and the durability of old pools. Agree on assignment and status definitions.
2. **Polish the existing frontend.** Keep the current API contracts, correct stale rate-card loading and action eligibility, clarify partial counts and route sources, and improve loading/error behavior.
3. **Add durable data when approved.** Define historical pools, assigned deliveries, completion events, role-scoped activity, settlement records and profile editing as separate backend work. Do not present these as already implemented.
4. **Verify with authorized test accounts.** Exercise a full shipper request, individual and pool bids, award, loaded state, optional location sharing and refresh. Include changed pool membership and missing rate cards.
5. **Review responsive screens.** Inspect desktop, tablet and mobile signed-in views for both roles. Confirm keyboard navigation, readable tables, error states and no overflow.

## 12. Acceptance checklist

- Each role sees only its intended workspace navigation and the correct data source.
- Creating a valid shipment returns a record; invalid input remains editable with a useful error.
- Individual and whole-pool bids are visibly distinct. Award scope and lowest-bid behavior are clear.
- Assignment and cancellation controls reflect the actual lifecycle, including pooled assignments once supported.
- Estimates identify their source and never appear as paid amounts or verified savings.
- Missing or changed pools, failed refreshes and unavailable rate cards are handled without invented data.
- Location sharing starts only on user action and stops on request or view exit.
- Rate-card values persist across navigation and reload.
- No page claims completed deliveries, historical earnings or editable profiles without supporting data.
- Build and automated UI tests pass, followed by live end-to-end tests in an authorized test environment.

## 13. Verification record

The existing frontend build and three automated navigation/shared-UI tests passed during this audit. Those tests do not exercise live API workflows. No live database, external routing provider, signed-in browser session or production deployment was verified.
