# LoadPool: revised product and routing architecture proposal

## 1. Decision summary

LoadPool should plan **multiple vehicle pickup-and-delivery routes with time windows**. Each shipment has its own pickup and delivery location. Neither endpoint needs to match another shipment's endpoint. Compatibility depends on the full stop sequence, timing, vehicle capacity, cargo rules and economics.

The current backend is a useful demonstration of multi-stop pooling. It already permits distinct coordinates, searches pickup/drop-off sequences, enforces pickup-before-delivery, and checks onboard weight and volume. It does not provide a durable multi-vehicle planning system or an operationally complete time-window and pricing model.

The recommended next step is to define the planning contracts and lifecycle before changing the engine or dashboard. This document is a proposal only. No implementation changes are included.

## 2. What the existing backend actually does

Evidence is the checked-in `backend/engine.py`, `backend/main.py` and `backend/routing.py`, plus the current dashboard components. This is a source-based assessment. Live database and external routing behavior were not tested.

| Area | Current behavior | Assessment |
| --- | --- | --- |
| Locations | Each shipment has independent origin and destination coordinates and optional labels. | Supports different endpoints. No equality requirement in the engine. |
| Sequence | `best_route` walks available pickups and onboard deliveries, recording ordered stops. | Enforces pickup before delivery for each shipment. Searches feasible sequences for one vehicle tier. |
| Capacity | Each pickup adds weight and volume, each delivery removes them. Individual dimensions are compared with vehicle interior dimensions. | Onboard weight/volume are checked during the route. A shipment must also fit individually. No full 3D packing or axle-load model. |
| Time | Pickup has a ready time, delivery has a deadline, and each stop has a fixed service duration. Travel uses a fixed speed. | Partial time-window support. There is no independent latest pickup time, configurable service duration or vehicle shift. |
| Time basis | Frontend derives `ready_h` and `deadline_h` from the pickup day's midnight for each shipment. Engine compares these hours as if they share one day. | Different pickup dates can be compared incorrectly. Normalize all times to a shared absolute timeline before planning. |
| Distance | Engine uses a great-circle calculation multiplied by a road factor. The first stop starts at the selected pickup without a vehicle approach leg. | Approximate distance only. No current vehicle position, depot, return leg, traffic or truck road restrictions in optimization. |
| Detour | Each onboard shipment's travelled distance is compared with its direct modeled distance plus a 35% allowance and a small absolute tolerance. | Per-shipment ride detour exists. This is distinct from incremental route distance and does not measure extra vehicle repositioning or elapsed time. |
| Selection | `best_pool` enumerates groups of two or more, evaluates vehicle tiers and returns one group with the highest total modeled savings. | One winning pool, not a fleet-wide allocation. Other feasible groups and remaining solo assignments are not returned as a coordinated plan. |
| Economics | Engine compares modeled pooled allocation with modeled solo costs. It allocates by 40% weight, 40% volume and 20% direct distance, rejecting groups if any member has non-positive savings. | Useful baseline, but fixed weights and simulated rates need product validation. No configurable minimum savings or commercial commitments. |
| Carrier prices | Quote generation separately uses median active carrier rate cards and optional Google Routes distances. | The chosen pool and its optimization costs can differ from carrier-priced quotes. The frontend must not treat the engine's estimate as a binding bid. |
| Incremental changes | Current pool is recomputed from active shipments. Its ID is derived from member IDs. | A new shipment can change the winning group and ID. No explicit insertion plan, version comparison or preservation of committed stops. |
| Awards and tracking | Individual and whole-pool awards are separate. Tracking supports assigned, loaded and in-transit states. | No durable route execution history, delivered transition or settlement. Pooled assignments can disappear from current-pool views after recomputation. |
| Fleet | Three vehicle tiers with capacity and interior dimensions; a driver has a registered vehicle tier. | Tiers are not a fleet of available vehicles with shifts, positions, bookings or operating costs. |

### Important correction to the earlier audit

The engine does more than match nearby points. It already checks stop precedence, time and onboard capacity. The principal gap is the **single-pool planning and lifecycle architecture**, together with incomplete time, fleet and routing inputs. Replacing the algorithm with proximity clustering would lose existing constraints.

## 3. Required scenario evaluation

| Scenario | Current support | Required product behavior |
| --- | --- | --- |
| Same pickup, different drop-offs | Representable. Separate destinations are evaluated in candidate stop orders. | Compare drop order, delivery deadlines, ride detour and costs. A shared pickup alone does not guarantee a feasible pool. |
| Different pickups, same drop-off | Representable. Each pickup and delivery has its own coordinates. | Compare pickup order and waiting time, verify capacity after each pickup and delivery deadlines at the shared destination. |
| Different pickups and different drop-offs | Representable in a single candidate route. | Search pickup-before-delivery permutations across all stops. Evaluate multiple vehicles and competing assignments as one plan. |
| New pickup and delivery along or near an existing route | Can be rediscovered when the global pool is recomputed. There is no insertion operation. | Evaluate feasible pickup and delivery insertion positions on the existing route, including added distance, waiting, cost, downstream deadlines and load. Nearness alone is insufficient. |
| Add a shipment to an existing multi-stop proposal | Global recomputation may select a different group or stop order. No stable proposal version or insertion history. | Return a versioned insertion candidate with before/after route, incremental cost and impact on existing members. Reoptimize only the movable portion. Never silently change an accepted route. |

All five cases need the same feasibility and economic checks. Co-located stops may share a location, but each shipment still has its own service, readiness and completion constraints.

## 4. Planning inputs and domain model

### Shipment

- Stable shipment ID, owner and lifecycle state.
- Pickup and delivery coordinates, labels and local time zone.
- Earliest and latest pickup start, earliest and latest delivery start or completion, and explicit service durations. Define the deadline convention consistently.
- Weight, volume, item dimensions, cargo class and handling/compatibility requirements.
- Optional maximum onboard time and maximum distance detour.
- Comparable solo baseline and its source, currency and timestamp.

### Vehicle and availability

- Stable vehicle ID and transporter, tier, payload, usable volume and interior dimensions.
- Availability interval, start position or depot, end/return policy and existing commitments.
- Cost model with fixed charge, distance charge, time charge, stop fees and applicable surcharges.
- Vehicle-specific cargo restrictions and eligibility. Model dimensions and packing separately from aggregate volume.
- Vehicle availability and commitments must be explicit before claiming multi-vehicle dispatch optimization.

### Route proposal

- Stable proposal ID, version, creation time and planning status.
- Assigned candidate vehicle or vehicle class, ordered stop list and shipment membership.
- Per-stop arrival, service start, departure, onboard shipment IDs, weight and volume after service.
- Total distance, duration, waiting, service time, modeled cost and distance source.
- Per-shipment ride distance/time, solo baseline, allocated pooled cost and estimated savings.
- Comparison to the previous version when inserting a shipment.
- Rejection reasons and input assumptions, including matrix timestamp and fallback usage.

### Assignment and execution

- Keep proposals separate from accepted assignments and bids.
- Persist accepted route version, awarded transporter, agreed price and member shipments.
- Define which stops are completed, in progress, locked or movable.
- Store role-scoped activity, assignment changes and completion records when the product supports them.
- Treat cancellation, reassignment and route changes as explicit business transitions with affected-party handling.

## 5. Feasibility rules

For shipment i, create pickup P_i and delivery D_i. Every served shipment belongs to exactly one vehicle route in a plan.

1. **Precedence** — P_i occurs before D_i on the same vehicle. No delivery before pickup and no split shipment unless a future product explicitly supports it.
2. **Time windows** — Compute arrival from the previous departure and travel time. Start service at the later of arrival and the earliest allowed time. Reject if the applicable latest start or completion is exceeded. Include service and waiting at every stop.
3. **Capacity** — After every stop, onboard weight and volume must be nonnegative and within the chosen vehicle's limits. A pickup increases load and its matching delivery decreases it. Individual item dimensions and cargo compatibility must also pass.
4. **Detour** — For each shipment, compare onboard route distance and elapsed time with its direct baseline and allowed limits. Separately calculate route-level incremental distance relative to the existing route. Waiting and service can hurt a shipment even when incremental distance is zero.
5. **Vehicle availability** — Include the vehicle's start position, shift and any locked stops. Include return travel when required. Reject overlapping commitments.
6. **Operational rules** — Respect road access, handling and compatibility constraints supported by the available data. Missing truck restrictions or capacity data must be disclosed as uncertainty, not assumed satisfied.
7. **Economics** — Compare like-for-like baseline and pooled cost using the same rate version, route assumptions, units and currency. Require positive savings for each member and a configurable minimum total or marginal saving where policy requires it. Reject a proposal that breaches a member's allowed cost or detour.

Travel times may be time-dependent. If only a static matrix is available, label the result as an estimate and include an agreed buffer. A route that is feasible under a fallback model is not a guarantee of real-world truck access.

## 6. Proposed algorithm

### A. Normalize and prepare

- Snapshot eligible shipments, available vehicles, committed routes and rate versions.
- Convert timestamps to a common absolute timeline. Retain original time zones for display.
- Exclude completed, cancelled and already committed work from free reassignment.
- Build or retrieve directed travel distance and duration matrices for relevant stops and vehicle classes. Record provider, timestamp and fallback quality.
- Use geography only to prune implausible candidates. Never accept a candidate solely because its endpoints are close.

### B. Generate and evaluate candidates

- Build feasible solo routes for each eligible vehicle class as the comparison baseline.
- For a new shipment, enumerate pickup and delivery insertion positions on each eligible existing route, with pickup before delivery.
- Simulate the entire resulting stop sequence. Recalculate arrival, waiting, service, departure, onboard load and per-shipment ride distance/time.
- Reject hard-constraint violations immediately. Record concrete reasons such as missed pickup window, capacity exceeded at stop 4 or excess ride detour.
- Calculate total route distance and cost, incremental distance versus the prior route, and marginal cost versus serving the new shipment separately.
- Reallocate the candidate route cost and check each existing and new member's savings and agreed constraints. Reject economically poor insertions.

### C. Optimize the fleet

- Construct an initial feasible assignment using insertion heuristics, prioritizing tight windows and difficult-to-place shipments.
- Improve the assignment with bounded relocate, swap, route reversal where precedence permits, and vehicle reassignment moves. Recheck constraints after each move.
- For small instances, use exact search or a constraint solver to validate results. For larger instances, use a time-bounded solver or adaptive large-neighborhood search. Compare objective values and report the time limit and solution quality.
- Optimize total operating cost and service quality subject to hard constraints. Use explicit penalties for unserved shipments, detour, lateness where permitted, and plan instability. Do not reward group size by itself.
- Allow a shipment to remain unassigned or use a solo route when pooling is worse. Keep multiple non-overlapping routes in the selected plan.
- Return alternatives and reasons when no acceptable plan exists. Distinguish infeasible, no solution within time limit and missing data.

### D. Preserve commitments

- Optimize draft routes freely within policy. Freeze completed and in-progress stops on accepted routes.
- Insert new work into an accepted route only when the transporter and affected shippers can approve the change under the agreed policy.
- Return a new proposal version and a before/after comparison. Apply acceptance atomically against the expected version; reject stale versions for replanning.
- Preserve previous proposals, bids and assignments for history even if a new plan is generated.

## 7. Distance and cost definitions

For a route R and candidate insertion R':

- **Total route distance** is the sum of directed leg distances, including required start and return legs.
- **Incremental vehicle distance** is distance(R') − distance(R), using the same start/end policy and matrix.
- **Incremental vehicle time** is duration(R') − duration(R), including waiting and service.
- **Shipment ride detour** is the distance travelled between its pickup and delivery minus its direct baseline, reported in km and percent. Handle zero-distance baselines explicitly.
- **Marginal cost** is cost(R') − cost(R). Compare it with the cost of a separate feasible route for the new shipment.
- **Total savings** is the sum of comparable solo baseline costs minus the pooled plan cost.
- **Individual savings** is each shipment's solo baseline minus its allocated pooled cost. Allocation must sum to the route cost after rounding.

Use a documented allocation policy. Weight, volume, distance, stops and marginal cost are possible inputs. The current 40/40/20 policy is a starting point for evaluation, not a validated commercial rule. Decide how to handle a new member increasing an existing member's allocated price. Keep estimates, offers, accepted prices and realized savings separate.

## 8. Illustrative insertion

This example uses synthetic distances and prices for explanation only. It is not a LoadPool quote.

An existing shipment S1 travels A → D over 60 km. A proposed S2 travels B → C, with B and C on that route. Each adjacent leg A–B, B–C and C–D is 20 km. The vehicle has 1,200 kg capacity. S1 weighs 600 kg and S2 weighs 500 kg.

Assume 40 km/h, 30 minutes of service at each stop, and an 08:00 start.

| Stop | Arrival / service | Departure | Onboard after stop |
| --- | --- | --- | --- |
| Pick up S1 at A | 08:00–08:30 | 08:30 | 600 kg |
| Pick up S2 at B | 09:00–09:30 | 09:30 | 1,100 kg |
| Deliver S2 at C | 10:00–10:30 | 10:30 | 600 kg |
| Deliver S1 at D | 11:00–11:30 | 11:30 | 0 kg |

The route remains 60 km, so incremental vehicle distance is 0 km. S1 still travels 60 km but finishes one hour later than its solo route. If S1 must finish by 11:00, reject this sequence. If the vehicle capacity is 1,000 kg, reject it at B even though both shipments fit individually.

For illustration, solo costs of ₹1,000 and ₹500 versus a pooled cost of ₹1,250 give ₹250 total savings. An allocation of ₹900 and ₹350 yields savings of ₹100 and ₹150. These numbers are acceptable only if the real pricing and allocation policy supports them. A route with zero extra kilometres can still be uneconomic because of service time, fees or committed prices.

## 9. Proposed API and persistence boundaries

These are proposed capabilities. Existing endpoints remain available until a migration is agreed. Endpoint names and schemas require design approval.

| Capability | Proposed response / behavior |
| --- | --- |
| Create or refresh a planning run | Snapshot inputs and return plan ID, status, version and processing metadata. Support bounded execution and cancellation of stale runs. |
| List candidate routes | Return multiple feasible routes, member shipments, vehicle, stop sequence, cost breakdown, savings and assumptions. |
| Evaluate insertion | Accept proposal ID/version and a shipment ID. Return feasible alternatives, incremental metrics, changed ETAs and rejection reasons. |
| Inspect proposal | Return stable versioned route details and data provenance. |
| Submit or revise bid | Bind bid to a specific proposal version and scope. Preserve the original bid history. |
| Accept assignment | Record selected offer, accepted version, approvals and committed vehicle atomically. |
| List assignments and history | Return durable role-specific records independent of the latest optimizer run. |
| Update execution | Record loaded, in transit, delivered and exception events with timestamps and stop progress. |
| Financial settlement | Separate agreed price from settled payment, adjustments and verified savings. |
| Activity feed | Return role-scoped events with stable IDs, timestamps and links to the relevant record. |

Persist planning inputs, route versions, membership, stop order, vehicle assignment, bids and lifecycle events. Use explicit state transitions and conflict handling. Define who can approve changes to a multi-shipper route and what happens when one member cancels. Never silently rewrite accepted commitments.

## 10. Dashboard architecture

### Shipper

- **Overview** — current shipments, visible assignments, open offers and estimated savings. Show scope and timestamps.
- **Create shipment** — independent pickup and delivery, date/time windows, cargo and dimensions. Show validation and draft recovery.
- **My shipments** — searchable list with state, route, time window and detail link.
- **Pooling opportunities** — compare feasible route alternatives, stop order, incremental distance, individual savings and constraints.
- **My pools** — proposal versions and accepted assignments, with explicit shared-route scope.
- **Offers** — distinguish individual offers from whole-route offers and show acceptance status.
- **Profile and settings** — current read-only account data and local preferences until editing is supported.

### Transporter

- **Overview** — compatible opportunities, own bids, assignments and recent updates.
- **Available routes** — vehicle-specific feasible proposals with total km, added km, stop order, times, cargo and proposed price.
- **My bids** — version-bound offers, scope, status and revisions.
- **Active deliveries** — accepted route, next stop, stop progress, location sharing and ETA.
- **Rate card** — persisted pricing inputs and quote explanation.
- **Earnings** — show only when settlement data exists. Otherwise omit or explain availability.
- **Profile and settings** — current vehicle details and local preferences.

### Route inspection

Use a map with numbered stops and an ordered timeline alongside it. Show load after each stop, arrival/departure, waiting, pickup/delivery pairing and detour. Provide a before/after comparison for insertions. A schematic must be labelled as such; do not present a straight line as a verified road route.

## 11. Validation and test plan

Create deterministic fixtures for all five required scenarios. Include the following cases.

- Different pickup and delivery coordinates with at least one feasible sequence.
- Same-location stops with independent timing and service constraints.
- Pickup-before-delivery enforcement and no delivery on a different vehicle.
- Peak onboard capacity violation despite each shipment fitting individually.
- Non-overlapping pickups and deliveries where total shipment weight exceeds capacity but peak onboard load fits.
- A nearby insertion rejected for a missed deadline, excess detour or incompatible cargo.
- A zero-distance detour that increases elapsed time and cost.
- A feasible insertion into a multi-stop route with an already locked prefix.
- Two competing pools sharing a shipment, with exactly one assignment selected.
- Different dates, time zones, midnight crossings, missing matrix values and routing fallback.
- Individual savings below threshold despite positive total savings.
- A cheaper separate vehicle assignment and an unserved shipment when no feasible route exists.
- A stale proposal version, cancellation, bid revision and accepted-route change.
- Reproducible small-case comparisons against an exact solution and performance tests on larger batches.

For each test, assert stop sequence, precedence, per-stop loads, time windows, total and incremental distance, cost allocation, individual savings and rejection reasons. Test the UI against the same persisted proposal and assignment states.

## 12. Delivery sequence

1. **Agree on semantics** — time windows, baseline pricing, acceptable detour, vehicle availability, allocation and multi-shipper approval.
2. **Define schemas and fixtures** — versioned routes, stops, bids, assignments and scenario tests.
3. **Build a planner prototype** — bounded insertion and fleet assignment with deterministic feasibility checks. Compare with the current engine on small cases.
4. **Validate economics and routing** — calibrate rates, travel data and uncertainty. Measure runtime and compare against solo and current-engine baselines.
5. **Integrate durable lifecycle** — persist proposals and assignments, define approval and change handling, then expose role-specific views.
6. **Roll out dashboards** — route inspection, alternatives, insertion comparisons and actionable states using actual data.
7. **Verify end to end** — exercise both roles, competing proposals, accepted routes, changed inputs, errors and responsive views.

No engine, API, database or frontend implementation changes are proposed as completed here.
