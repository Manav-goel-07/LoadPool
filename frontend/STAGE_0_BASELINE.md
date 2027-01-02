# Dashboard baseline

## Scope and evidence

Source inspection covers the public entry points, workspace routing, shared layouts, role dashboards, workflow components, polling and existing API calls. The baseline Node tests and Vite production build passed. No authorized live test accounts or isolated test environment were supplied, so no live mutations were performed.

## Routes and dependencies

- Public paths include /, /about, /login and /register. Home contains the login or registration form.
- App selects the role layout for signed-in users. Workspace sections use /workspace/:section and browser history through SiteLink and navigate. Shipper sections are overview, create-shipment, shipments, opportunities, pools, offers, profile and settings. Transporter sections are overview, shipments, bids, deliveries, rate-card, earnings, profile and settings. The legacy earnings route remains available and reports unavailable data.
- Login and registration store the returned token in sessionStorage and request /me. App restores identity through /me, selects the layout by role and redirects unauthenticated workspace access to login. Sign-out clears the session. The existing call helper handles requests and expired sessions.
- DashboardLayout supplies the shell and preferences context. ShipperDashboard and TransporterDashboard use useRefresh for polling and call for API requests. Workflow components own their forms and mutations. Maps and place search depend on the existing map configuration. The standalone dashboard-preview.html uses dev-only sample data.

## Existing API usage

| Workflow | Existing calls and data |
| --- | --- |
| Account | POST /login and /register return a token; GET /me returns identity and vehicle information when applicable. |
| Shipper list | GET /shipments/mine returns owned active shipment data, quote, bids, award and tracking. POST /shipments submits shipment details. DELETE /shipments/{id} cancels where permitted. |
| Shipper offers | POST /shipments/{id}/award awards the lowest bid. GET /pools/mine returns a current pool object or null, including shipments, bids and award. POST /pools/{id}/award awards the lowest whole-pool bid. |
| Transporter list | GET /driver/shipments returns compatible active shipments with my_bid, awarded_to_me, awarded and tracking. GET /driver/pools returns a list containing the current compatible pool, if available. |
| Bidding | POST /bids accepts shipment_id and amount. POST /pools/{id}/bids accepts amount. |
| Loading and tracking | POST /shipments/{id}/loaded and /pools/{id}/loaded mark cargo loaded. POST /shipments/{id}/location and /pools/{id}/location accept lat and lng. Tracking responses include status and may include ETA. |
| Rate card | GET and PUT /driver/rate-card expose the existing rate fields. The current editor initializes from identity vehicle data and saves via PUT. |

Quotes are estimates. The current API does not supply earnings history or completed-delivery totals. Pool visibility is limited to the current pool returned by the API. Individual and pooled award records have different representations.

## Verification and gaps

The baseline automated tests cover role navigation, current-page markup and timestamp filtering. They do not exercise real API responses, browser interactions, successful login, shipment creation, pooling, bids, awards, loading, geolocation or rate-card saves. The production build checks compilation and bundling. Live workflow verification requires authorized accounts and a test backend with suitable data. No live workflow success is asserted.
