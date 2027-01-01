# LoadPool

LoadPool is a shipment pooling demo for the Manesar to Jaipur corridor. A user can
create an account, add or cancel shipments, view shipment locations on a map, and ask the
app to find a feasible shared truck route. The result includes the selected vehicle,
stops, estimated costs, and savings compared with solo trips.

## How it works

- `frontend/` is a React and Vite app. It shows the map, shipment form, pool results, and
  activity log.
- `backend/` is a FastAPI app. It handles sign-in, shipment and event APIs, and runs the
  pooling engine in `engine.py`.
- Supabase Postgres stores accounts, sessions, shipments, and events. The database uses
  PostGIS to check whether shipments are near the supported corridor.
- The browser calls the FastAPI backend. The backend connects to Supabase using
  `DATABASE_URL`; database credentials stay on the backend.

## Dashboard workflows

Choose **Ship cargo** or **Drive a truck** when creating an account.

- **Shippers** post a shipment with route, cargo, weight, volume, dimensions and timing.
  The dashboard compares an estimated solo trip with an estimated pooled share when the
  current optimizer finds a feasible pool. Pickup/dropoff coordinates can be typed or
  selected by clicking the map; pickup and delivery date-times are recorded. It also lists
  transporter bids and, after award, the driver's shared truck position and ETA.
- **Drivers** register a truck tier and registration. Their dashboard filters available
  shipments against the registered truck's supported weight, volume and dimensions.
  Drivers can place or revise a bid and see the current lowest offer. After award they can
  mark cargo loaded and opt into browser GPS sharing. Bidding closes when the shipper
  awards the lowest bid.

Both dashboards refresh their data every ten seconds. Carrier rate cards produce planning
estimates, not binding transporter quotes. The vehicle registration field
does not perform identity or document verification. Map tiles use OpenStreetMap; ETA is a
simulated estimate based on straight-line distance and the configured speed. Browser GPS
sharing requires location permission and a secure browser context (localhost is allowed).

Drivers can enter a carrier rate card with base/minimum charges, per-kilometre pricing,
included weight, excess-weight charges, fuel surcharge, and additional-stop fees. Shipper
estimates use the median estimate among active driver rate cards for each feasible truck
size. Google Routes supplies road distance and traffic ETA when configured; otherwise the
app falls back to straight-line distance. Estimates omit tolls and are not binding carrier
quotes.

This is a demo: road distances, travel times, vehicle rates, and fares are simulated.
Shippers see their own requests. Drivers see active requests that fit their registered
vehicle, including seeded demo shipments. The registration field does not verify identity.

## Prerequisites

- A Supabase project
- Python 3.10 or newer
- Node.js 20 or newer

## Configure Supabase and the environment

1. Create a Supabase project.
2. In the project dashboard, open **Project Settings → Database → Connection string**.
   Copy a Postgres connection URI (not the Supabase project URL or anon key). The
   transaction pooler URI on port `6543` works with this app; psycopg server-side
   prepared statements are disabled for compatibility. The session pooler on port
   `5432` also works.
3. Copy `.env.example` to `.env` in the project root and replace the `DATABASE_URL`
   placeholder with that URI. If the copied URI has `[YOUR-PASSWORD]`, replace it with
   your database password and URL-encode special characters in the password.
4. Leave `VITE_API_URL` and `FRONTEND_ORIGIN` as shown for local development, unless
   you run the apps on different addresses.

The API creates or upgrades its tables and enables PostGIS on startup. If startup reports that the
PostGIS extension is unavailable, enable PostGIS in the Supabase dashboard and restart
the backend.

## Optional route and freight API credentials

The root `.env` has placeholders for `GOOGLE_ROUTES_API_KEY` and
`DELHIVERY_FREIGHT_API_TOKEN`.

- For Google road distance and traffic ETA, create a Google Cloud project, enable billing,
  enable the Routes API, create an API key, and restrict the key to the Routes API and
  your backend's server IP. Keep this key server-side. The current request uses general
  driving mode; truck-restriction routing will need the vehicle's actual outer dimensions.
- To render the map with Google and enable address/place search, enable **Maps JavaScript
  API** and **Places API (New)**, then set `VITE_GOOGLE_MAPS_API_KEY` to a separate key
  restricted to those APIs and your
  website referrers (for local development, `http://localhost:5173/*`). This browser key
  is public by design; do not put the server-side Routes key in this variable. The map
  switches to Google when this value is present. The place search resolves the selected
  result to coordinates automatically; map-pin selection remains available too.
- For Delhivery freight estimates, first get a Delhivery B2B client account and token from
  the Delhivery One panel/API setup or your business contact. Use the production base URL
  only with production credentials. Delhivery notes the estimator is approximate and
  requires package dimensions, weight, source and destination pincodes, payment mode and
  invoice value. A production account also needs an active pricing file.

Google Routes is called by the backend when `GOOGLE_ROUTES_API_KEY` is set. The Delhivery
token is only a placeholder; its API is not currently called. Google can provide road
route distance and travel time, but not transporter prices. The current Google request
uses the general driving profile, not truck-restriction mode; accurate truck restrictions
need actual outer vehicle dimensions.
Delhivery's estimator is an LTL freight estimate, not a quote for every truck size or a
multi-stop pooled route. LoadPool still needs carrier bids/rate cards for comparable
solo and pooled truck offers. The origin/destination pincode and invoice-value inputs
needed for Delhivery are not currently part of the shipment form.

## Run the backend

Open a terminal in the project root:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn main:app --reload
```

The API runs at http://localhost:8000. Keep this terminal running. The API docs are at
http://localhost:8000/docs.

## Run the frontend

Open a second terminal in the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, create an account, and try adding shipments or finding a
pool. The frontend reads `VITE_API_URL` from the root `.env` file.

## Optional local PostGIS database

`docker-compose.yml` can start a local PostGIS database instead of Supabase. Start it
from the project root with `docker compose up -d`, then set this in `.env`:

```dotenv
DATABASE_URL=postgresql://postgres:loadpool_dev@127.0.0.1:5432/loadpool
```

The local database is for development only.
