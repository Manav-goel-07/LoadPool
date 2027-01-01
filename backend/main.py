"""LoadPool API (Phase 3: PostGIS, logins, event log)."""
import hashlib
import hmac
import math
import os
import secrets
from statistics import median
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from psycopg.errors import UniqueViolation
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field, model_validator

import db
import engine
import routing

@asynccontextmanager
async def lifespan(_):
    with db.connect() as con:
        con.execute(db.SCHEMA)
        if not con.execute("SELECT 1 FROM shipments LIMIT 1").fetchone():
            for s in SAMPLES:
                insert(con, s, None)
    yield


app = FastAPI(title="LoadPool API", lifespan=lifespan)
configured_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173").strip()
local_origins = list({configured_origin, "http://localhost:5173", "http://127.0.0.1:5173"})


class Shipment(BaseModel):
    id: str = Field(min_length=1, max_length=20)
    origin: tuple[float, float]  # lat, lng
    destination: tuple[float, float]
    ready_h: float = Field(ge=0)
    deadline_h: float = Field(gt=0, le=72)
    cargo: Literal["general", "food", "chemicals", "fragile", "textiles"]
    weight_kg: float = Field(gt=0)
    volume_m3: float = Field(gt=0)
    dims_m: tuple[float, float, float]  # largest item L, W, H
    pickup_at: datetime | None = None
    delivery_by: datetime | None = None
    origin_label: str | None = Field(default=None, max_length=120)
    destination_label: str | None = Field(default=None, max_length=120)

    @model_validator(mode="after")
    def check(self):
        if self.deadline_h <= self.ready_h:
            raise ValueError("deadline_h must be after ready_h")
        for lat, lng in (self.origin, self.destination):
            if not (-90 <= lat <= 90 and -180 <= lng <= 180):
                raise ValueError("coordinates must be (lat, lng)")
        if min(self.dims_m) <= 0:
            raise ValueError("dims_m must be positive")
        if not all(math.isfinite(v) for v in self.dims_m):
            raise ValueError("dimensions must be finite numbers")
        if self.pickup_at and self.delivery_by:
            if self.delivery_by <= self.pickup_at:
                raise ValueError("delivery_by must be after pickup_at")
            if (self.delivery_by - self.pickup_at).total_seconds() > 72 * 3600:
                raise ValueError("delivery_by must be within 72 hours of pickup day")
        return self


def make(id, origin, dest, kg, m3, cargo="general"):
    return Shipment(id=id, origin=origin, destination=dest, ready_h=8, deadline_h=21,
                    cargo=cargo, weight_kg=kg, volume_m3=m3, dims_m=(1.2, 1.0, 1.0))


SAMPLES = [  # illustrative Manesar -> Jaipur loads
    make("A", (28.354, 76.938), (26.990, 75.770), 900, 4),
    make("B", (28.360, 76.930), (26.985, 75.775), 600, 3, "textiles"),
    make("C", (28.345, 76.945), (26.980, 75.780), 1200, 5.5),
    make("D", (28.350, 76.940), (26.988, 75.772), 500, 2, "chemicals"),
]
CORRIDOR = dict(olat=28.354, olng=76.938, dlat=26.99, dlng=75.77, m=60000)


def insert(con, s, owner):
    (olat, olng), (dlat, dlng) = s.origin, s.destination
    con.execute("INSERT INTO shipments(id, owner, data, origin, destination) VALUES "
                "(%s, %s, %s, ST_MakePoint(%s, %s), ST_MakePoint(%s, %s))",
                (s.id, owner, Jsonb(s.model_dump(mode="json")), olng, olat, dlng, dlat))
    db.log(con, s.id, "submitted")


class Login(BaseModel):
    email: str = Field(pattern=r"^[^@ ]+@[^@ ]+$", max_length=100)
    password: str = Field(min_length=8, max_length=100)


def hashed(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def session(con, user_id):
    token = secrets.token_urlsafe(32)
    con.execute("INSERT INTO sessions(token, user_id) VALUES (%s, %s)", (digest(token), user_id))
    role = con.execute("SELECT role FROM users WHERE id = %s", (user_id,)).fetchone()["role"]
    return {"token": token, "role": role}


class Register(Login):
    role: Literal["shipper", "driver"] = "shipper"
    vehicle_type: Literal["Pickup", "14 ft truck", "19 ft truck"] | None = None
    registration: str | None = Field(default=None, max_length=24)


VEHICLE_CAPACITY = {
    "Pickup": (1500, 6), "14 ft truck": (4000, 18), "19 ft truck": (8000, 32),
}


@app.post("/register", status_code=201)
def register(x: Register):
    if x.role == "driver" and (not x.vehicle_type or not x.registration or not x.registration.strip()):
        raise HTTPException(422, "Drivers must provide a vehicle size and registration")
    salt = secrets.token_bytes(16)
    try:
        with db.connect() as con:
            row = con.execute("INSERT INTO users(email, salt, pw, role) VALUES (%s, %s, %s, %s) RETURNING id",
                              (x.email.lower(), salt, hashed(x.password, salt), x.role)).fetchone()
            if x.role == "driver":
                payload, volume = VEHICLE_CAPACITY[x.vehicle_type]
                con.execute("INSERT INTO drivers(user_id, vehicle_type, registration, payload_kg, volume_m3) "
                            "VALUES (%s, %s, %s, %s, %s)",
                            (row["id"], x.vehicle_type, x.registration.strip().upper(), payload, volume))
            return session(con, row["id"])
    except UniqueViolation:
        raise HTTPException(409, "That email is already registered")


@app.post("/login")
def login(x: Login):
    with db.connect() as con:
        u = con.execute("SELECT * FROM users WHERE email = %s", (x.email.lower(),)).fetchone()
        if not u or not hmac.compare_digest(u["pw"], hashed(x.password, u["salt"])):
            raise HTTPException(401, "Wrong email or password")
        return session(con, u["id"])


def user(authorization: str = Header("")):
    with db.connect() as con:
        row = con.execute("SELECT user_id FROM sessions WHERE token = %s AND expires > now()",
                          (digest(authorization.removeprefix("Bearer ")),)).fetchone()
    if not row:
        raise HTTPException(401, "Please sign in")
    return row["user_id"]


def require_role(uid, role):
    with db.connect() as con:
        row = con.execute("SELECT role FROM users WHERE id = %s", (uid,)).fetchone()
    if not row or row["role"] != role:
        raise HTTPException(403, f"This action requires a {role} account")


@app.get("/me")
def me(uid: int = Depends(user)):
    with db.connect() as con:
        row = con.execute("SELECT id, email, role FROM users WHERE id = %s", (uid,)).fetchone()
        vehicle = con.execute("SELECT vehicle_type, registration, payload_kg, volume_m3, base_fare, per_km, "
                              "minimum_fare, included_weight_kg, extra_per_kg, fuel_surcharge_pct, stop_fee, "
                              "rate_card_updated_at "
                              "FROM drivers WHERE user_id = %s", (uid,)).fetchone()
    return dict(row) | {"vehicle": vehicle}


@app.get("/health")
def health():
    return {"status": "ok"}


class RateCard(BaseModel):
    base_fare: float = Field(ge=0, le=1_000_000)
    per_km: float = Field(ge=0, le=100_000)
    minimum_fare: float = Field(ge=0, le=1_000_000)
    included_weight_kg: int = Field(ge=0, le=100_000)
    extra_per_kg: float = Field(ge=0, le=100_000)
    fuel_surcharge_pct: float = Field(ge=0, le=300)
    stop_fee: float = Field(ge=0, le=100_000)

    @model_validator(mode="after")
    def has_a_rate(self):
        if max(self.base_fare, self.per_km, self.minimum_fare) <= 0:
            raise ValueError("Set a base charge, per-km charge, or minimum fare above zero")
        return self


@app.get("/driver/rate-card")
def get_rate_card(uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        return con.execute("SELECT vehicle_type, base_fare, per_km, minimum_fare, included_weight_kg, "
                           "extra_per_kg, fuel_surcharge_pct, stop_fee, rate_card_updated_at "
                           "FROM drivers WHERE user_id = %s", (uid,)).fetchone()


@app.put("/driver/rate-card")
def save_rate_card(x: RateCard, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        con.execute("UPDATE drivers SET base_fare=%s, per_km=%s, minimum_fare=%s, included_weight_kg=%s, "
                    "extra_per_kg=%s, fuel_surcharge_pct=%s, stop_fee=%s, rate_card_updated_at=now() "
                    "WHERE user_id=%s", (x.base_fare, x.per_km, x.minimum_fare, x.included_weight_kg,
                    x.extra_per_kg, x.fuel_surcharge_pct, x.stop_fee, uid))
    return {"saved": True}


def cost_from_card(card, distance_km, weight_kg, stop_count=2):
    weight_over = max(0, weight_kg - card["included_weight_kg"])
    distance_cost = float(card["per_km"]) * distance_km
    weight_cost = float(card["extra_per_kg"]) * weight_over
    before_fuel = max(float(card["minimum_fare"]), float(card["base_fare"]) + distance_cost + weight_cost
                      + max(0, stop_count - 2) * float(card["stop_fee"]))
    fuel = before_fuel * float(card["fuel_surcharge_pct"]) / 100
    total = round(before_fuel + fuel, 2)
    return {"total": total, "base": float(card["base_fare"]), "distance_km": round(distance_km, 1),
            "distance_charge": round(distance_cost, 2), "weight_over_kg": round(weight_over, 1),
            "weight_charge": round(weight_cost, 2), "stops": stop_count,
            "stop_charge": round(max(0, stop_count - 2) * float(card["stop_fee"]), 2),
            "fuel_surcharge": round(fuel, 2), "minimum_fare": float(card["minimum_fare"])}


def estimate_for_vehicle(cards, vehicle, shipment, distance_km, stop_count=2):
    spec = next(v for v in engine.VEHICLES if v["name"] == vehicle)
    if not engine.fits(shipment, spec):
        return None
    matches = [c for c in cards if c["vehicle_type"] == vehicle and c["rate_card_updated_at"]]
    if not matches:
        return None
    estimates = [cost_from_card(c, distance_km, shipment["weight_kg"], stop_count) for c in matches]
    chosen = {key: round(median(e[key] for e in estimates), 2) if isinstance(estimates[0][key], float)
              else estimates[0][key] for key in estimates[0]}
    chosen["carrier_rate_cards"] = len(matches)
    return chosen


def quote_data(rows, cards):
    shipments = [r["data"] for r in rows]
    pooled = engine.best_pool(shipments)["pool"] if len(shipments) > 1 else None
    receipts = {r["shipment"]: r for r in pooled["receipts"]} if pooled else {}
    try:
        pool_route = None
        if pooled:
            by_id = {s["id"]: s for s in shipments}
            points = [by_id[stop["shipment"]]["origin" if stop["type"] == "pickup" else "destination"]
                      for stop in pooled["stops"]]
            pool_route = routing.route(points)
    except RuntimeError:
        pool_route = {"distance_km": pooled["km"], "duration_seconds": None,
                      "source": "Google Routes unavailable; straight-line fallback"}
    quotes = {}
    for shipment in shipments:
        try:
            solo_route = routing.route([shipment["origin"], shipment["destination"]])
        except RuntimeError:
            solo_route = {"distance_km": engine.km(shipment["origin"], shipment["destination"]),
                          "duration_seconds": None, "source": "Google Routes unavailable; straight-line fallback"}
        solo_distance = solo_route["distance_km"]
        options = [estimate_for_vehicle(cards, v["name"], shipment, solo_distance) for v in engine.VEHICLES]
        options = [o for o in options if o]
        solo = min(options, key=lambda o: o["total"]) if options else None
        receipt = receipts.get(shipment["id"])
        pooled_quote = None
        if receipt and pooled:
            pool_rows = [r for r in shipments if r["id"] in pooled["shipments"]]
            pool_weight = sum(r["weight_kg"] for r in pool_rows)
            pool_volume = sum(r["volume_m3"] for r in pool_rows)
            pool_distance = float(pool_route["distance_km"])
            pool_cards = [c for c in cards if c["vehicle_type"] == pooled["vehicle"] and c["rate_card_updated_at"]]
            if pool_cards:
                pool_card = {k: median(float(c[k]) for c in pool_cards) for k in
                             ("base_fare", "per_km", "minimum_fare", "included_weight_kg", "extra_per_kg", "fuel_surcharge_pct", "stop_fee")}
                whole = cost_from_card(pool_card, pool_distance, pool_weight, 2 * len(pool_rows))
                pooled_quote = round(whole["total"] * float(receipt["allocation_weight"]), 2)
                if solo and pooled_quote >= solo["total"]:
                    pooled_quote = None
        quotes[shipment["id"]] = {
            "solo_estimate": solo["total"] if solo else None,
            "solo_breakdown": solo,
            "pooled_estimate": pooled_quote,
            "pool_size": len(pooled["shipments"]) if pooled_quote is not None else 0,
            "route_source": solo_route["source"],
            "solo_distance_km": solo_route["distance_km"],
            "solo_duration_seconds": solo_route["duration_seconds"],
            "pooled_distance_km": pool_route["distance_km"] if pooled_quote is not None else None,
            "pooled_duration_seconds": pool_route["duration_seconds"] if pooled_quote is not None else None,
            "rate_source": f"median of {solo['carrier_rate_cards']} carrier rate cards" if solo else "No driver rate cards yet",
        }
    return quotes


def current_pool(con):
    rows = con.execute("SELECT pk, id, owner, data FROM shipments WHERE active ORDER BY pk").fetchall()
    if len(rows) < 2:
        return None
    result = engine.best_pool([r["data"] for r in rows])["pool"]
    if not result:
        return None
    ids = sorted(result["shipments"])
    pool_id = "POOL-" + hashlib.sha256("|".join(ids).encode()).hexdigest()[:12].upper()
    con.execute("INSERT INTO pool_offers(pool_id, shipment_ids, vehicle_type, pool_data) VALUES (%s, %s, %s, %s) "
                "ON CONFLICT(pool_id) DO UPDATE SET pool_data=EXCLUDED.pool_data, updated_at=now()",
                (pool_id, Jsonb(ids), result["vehicle"], Jsonb(result)))
    pool_rows = [r for r in rows if r["id"] in ids]
    return {"pool_id": pool_id, "pool": result,
            "shipments": [r["data"] for r in pool_rows], "rows": pool_rows}


def format_pool_offer(con, uid, role):
    offer = current_pool(con)
    if not offer:
        return None
    if role == "shipper" and not any(r["owner"] == uid for r in offer["rows"]):
        return None
    pool_id = offer["pool_id"]
    bids = con.execute("SELECT b.pk, b.amount, b.updated_at, d.vehicle_type, d.registration "
                       "FROM pool_bids b JOIN drivers d ON d.user_id=b.driver_id "
                       "WHERE b.pool_id=%s ORDER BY b.amount, b.updated_at", (pool_id,)).fetchall()
    award = con.execute("SELECT a.driver_id, b.pk, b.amount, d.vehicle_type, d.registration "
                        "FROM pool_awards a JOIN pool_bids b ON b.pk=a.bid_pk "
                        "JOIN drivers d ON d.user_id=a.driver_id WHERE a.pool_id=%s", (pool_id,)).fetchone()
    mine = con.execute("SELECT amount FROM pool_bids WHERE pool_id=%s AND driver_id=%s", (pool_id, uid)).fetchone() if role == "driver" else None
    shipments = []
    for row in offer["rows"]:
        tracking = con.execute("SELECT status, loaded_at, lat, lng, eta, updated_at FROM tracking WHERE shipment_pk=%s",
                               (row["pk"],)).fetchone()
        shipments.append(row["data"] | {"tracking": tracking})
    return {"pool_id": pool_id, "pool": offer["pool"], "shipments": shipments,
            "bids": bids, "award": award, "my_bid": mine["amount"] if mine else None,
            "awarded_to_me": bool(award and award["driver_id"] == uid)}


@app.get("/pools/mine")
def my_pool(uid: int = Depends(user)):
    require_role(uid, "shipper")
    with db.connect() as con:
        return format_pool_offer(con, uid, "shipper")


@app.get("/driver/pools")
def driver_pools(uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        offer = format_pool_offer(con, uid, "driver")
        if not offer:
            return []
        profile = con.execute("SELECT vehicle_type FROM drivers WHERE user_id=%s", (uid,)).fetchone()
        truck = next(v for v in engine.VEHICLES if v["name"] == profile["vehicle_type"])
        if not all(engine.fits(s, truck) for s in offer["shipments"]):
            return []
        return [offer]


class PoolBid(BaseModel):
    amount: float = Field(gt=0, le=10_000_000)


class Location(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


@app.post("/pools/{pool_id}/bids", status_code=201)
def bid_on_pool(pool_id: str, x: PoolBid, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        offer = current_pool(con)
        if not offer or offer["pool_id"] != pool_id:
            raise HTTPException(404, "Pool offer is no longer available")
        profile = con.execute("SELECT vehicle_type FROM drivers WHERE user_id=%s", (uid,)).fetchone()
        truck = next(v for v in engine.VEHICLES if v["name"] == profile["vehicle_type"])
        if not all(engine.fits(s, truck) for s in offer["shipments"]):
            raise HTTPException(400, "Your registered truck does not fit every shipment in this pool")
        if con.execute("SELECT 1 FROM pool_awards WHERE pool_id=%s", (pool_id,)).fetchone():
            raise HTTPException(409, "This pool has already been awarded")
        row = con.execute("INSERT INTO pool_bids(pool_id,driver_id,amount) VALUES (%s,%s,%s) "
                          "ON CONFLICT(pool_id,driver_id) DO UPDATE SET amount=EXCLUDED.amount,updated_at=now() "
                          "RETURNING pk", (pool_id,uid,x.amount)).fetchone()
    return {"bid_id": row["pk"], "amount": x.amount}


@app.post("/pools/{pool_id}/award")
def award_pool(pool_id: str, uid: int = Depends(user)):
    require_role(uid, "shipper")
    with db.connect() as con:
        offer = current_pool(con)
        if not offer or offer["pool_id"] != pool_id or not any(r["owner"] == uid for r in offer["rows"]):
            raise HTTPException(404, "Your active pool was not found")
        if con.execute("SELECT 1 FROM pool_awards WHERE pool_id=%s", (pool_id,)).fetchone():
            raise HTTPException(409, "This pool has already been awarded")
        bid = con.execute("SELECT pk,driver_id FROM pool_bids WHERE pool_id=%s ORDER BY amount,updated_at LIMIT 1",
                          (pool_id,)).fetchone()
        if not bid:
            raise HTTPException(400, "No driver bids have been received")
        con.execute("INSERT INTO pool_awards(pool_id,driver_id,bid_pk) VALUES (%s,%s,%s)",
                    (pool_id,bid["driver_id"],bid["pk"]))
        for row in offer["rows"]:
            con.execute("INSERT INTO tracking(shipment_pk,driver_id) VALUES (%s,%s) "
                        "ON CONFLICT(shipment_pk) DO UPDATE SET driver_id=EXCLUDED.driver_id,status='assigned', "
                        "loaded_at=NULL,lat=NULL,lng=NULL,eta=NULL,updated_at=now()",
                        (row["pk"], bid["driver_id"]))
            db.log(con, row["id"], "pool driver bid awarded")
    return {"pool_id": pool_id, "driver_id": bid["driver_id"]}


@app.post("/pools/{pool_id}/loaded")
def mark_pool_loaded(pool_id: str, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        award = con.execute("SELECT 1 FROM pool_awards WHERE pool_id=%s AND driver_id=%s", (pool_id,uid)).fetchone()
        if not award:
            raise HTTPException(404, "This pool has not been awarded to you")
        rows = con.execute("SELECT s.id FROM shipments s JOIN tracking t ON t.shipment_pk=s.pk "
                           "JOIN pool_offers p ON s.id IN (SELECT jsonb_array_elements_text(p.shipment_ids)) "
                           "WHERE p.pool_id=%s AND t.driver_id=%s", (pool_id,uid)).fetchall()
        con.execute("UPDATE tracking SET status='loaded',loaded_at=now(),updated_at=now() WHERE driver_id=%s "
                    "AND shipment_pk IN (SELECT s.pk FROM shipments s JOIN pool_offers p "
                    "ON s.id IN (SELECT jsonb_array_elements_text(p.shipment_ids)) WHERE p.pool_id=%s)", (uid,pool_id))
        for row in rows:
            db.log(con,row["id"],"pool cargo loaded")
    return {"pool_id": pool_id, "status": "loaded"}


@app.post("/pools/{pool_id}/location")
def update_pool_location(pool_id: str, point: Location, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        rows = con.execute("SELECT s.pk,s.id,s.data FROM shipments s JOIN pool_offers p "
                           "ON s.id IN (SELECT jsonb_array_elements_text(p.shipment_ids)) "
                           "JOIN tracking t ON t.shipment_pk=s.pk WHERE p.pool_id=%s AND t.driver_id=%s "
                           "AND t.status IN ('loaded','in_transit')", (pool_id,uid)).fetchall()
        if not rows:
            raise HTTPException(409,"Award this pool and mark cargo loaded before sharing location")
        result=[]
        for row in rows:
            dlat,dlng=row["data"]["destination"]
            distance=engine.km((point.lat,point.lng),(dlat,dlng))
            eta=datetime.now().astimezone()+timedelta(hours=distance/engine.SPEED_KMPH)
            con.execute("UPDATE tracking SET lat=%s,lng=%s,eta=%s,status='in_transit',updated_at=now() "
                        "WHERE shipment_pk=%s",(point.lat,point.lng,eta,row["pk"]))
            result.append({"shipment_id":row["id"],"eta":eta})
    return {"pool_id":pool_id,"status":"in_transit","shipments":result}


@app.get("/shipments/mine")
def my_shipments(uid: int = Depends(user)):
    require_role(uid, "shipper")
    with db.connect() as con:
        all_rows = con.execute("SELECT pk, id, owner, data FROM shipments WHERE active ORDER BY pk").fetchall()
        rows = [r for r in all_rows if r["owner"] == uid]
        cards = con.execute("SELECT * FROM drivers WHERE rate_card_updated_at IS NOT NULL").fetchall()
        quotes = quote_data(all_rows, cards)
        result = []
        for row in rows:
            bids = con.execute(
                "SELECT b.pk, b.amount, b.updated_at, d.vehicle_type, d.registration "
                "FROM bids b JOIN drivers d ON d.user_id = b.driver_id "
                "WHERE b.shipment_pk = %s ORDER BY b.amount, b.updated_at", (row["pk"],)).fetchall()
            award = con.execute("SELECT b.pk, b.amount, d.vehicle_type, d.registration FROM awards a "
                                "JOIN bids b ON b.pk = a.bid_pk JOIN drivers d ON d.user_id = a.driver_id "
                                "WHERE a.shipment_pk = %s", (row["pk"],)).fetchone()
            tracking = con.execute("SELECT status, loaded_at, lat, lng, eta, updated_at FROM tracking "
                                   "WHERE shipment_pk = %s", (row["pk"],)).fetchone()
            result.append(row["data"] | {"pk": row["pk"], "quote": quotes[row["id"]],
                                         "bids": bids, "award": award, "tracking": tracking})
    return result


@app.get("/driver/shipments")
def driver_shipments(uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        profile = con.execute("SELECT * FROM drivers WHERE user_id = %s", (uid,)).fetchone()
        rows = con.execute("SELECT pk, id, owner, data FROM shipments WHERE active "
                           "AND owner IS DISTINCT FROM %s ORDER BY pk", (uid,)).fetchall()
        cards = con.execute("SELECT * FROM drivers WHERE rate_card_updated_at IS NOT NULL").fetchall()
        quotes = quote_data(rows, cards)
        result = []
        vehicle = next(v for v in engine.VEHICLES if v["name"] == profile["vehicle_type"])
        for row in rows:
            if not engine.fits(row["data"], vehicle):
                continue
            bid = con.execute("SELECT amount FROM bids WHERE shipment_pk = %s AND driver_id = %s",
                              (row["pk"], uid)).fetchone()
            lowest = con.execute("SELECT b.amount, d.vehicle_type, d.registration FROM bids b "
                                 "JOIN drivers d ON d.user_id = b.driver_id WHERE b.shipment_pk = %s "
                                 "ORDER BY b.amount, b.updated_at LIMIT 1", (row["pk"],)).fetchone()
            award = con.execute("SELECT a.driver_id, b.amount FROM awards a JOIN bids b ON b.pk = a.bid_pk "
                                "WHERE a.shipment_pk = %s", (row["pk"],)).fetchone()
            tracking = con.execute("SELECT status, loaded_at, lat, lng, eta, updated_at FROM tracking "
                                   "WHERE shipment_pk = %s", (row["pk"],)).fetchone()
            result.append(row["data"] | {"pk": row["pk"], "quote": quotes[row["id"]],
                                         "my_bid": bid["amount"] if bid else None,
                                         "lowest_bid": lowest, "awarded_to_me": bool(award and award["driver_id"] == uid),
                                         "awarded": bool(award), "tracking": tracking})
    return result


class Bid(BaseModel):
    shipment_id: str = Field(min_length=1, max_length=20)
    amount: float = Field(gt=0, le=10_000_000)


@app.post("/bids", status_code=201)
def place_bid(x: Bid, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        shipment = con.execute("SELECT pk, owner FROM shipments WHERE id = %s AND active FOR UPDATE",
                               (x.shipment_id,)).fetchone()
        if not shipment or shipment["owner"] == uid:
            raise HTTPException(404, "Available shipment not found")
        if con.execute("SELECT 1 FROM awards WHERE shipment_pk = %s", (shipment["pk"],)).fetchone():
            raise HTTPException(409, "Bidding has closed for this shipment")
        row = con.execute("INSERT INTO bids(shipment_pk, driver_id, amount) VALUES (%s, %s, %s) "
                          "ON CONFLICT(shipment_pk, driver_id) DO UPDATE SET amount = EXCLUDED.amount, "
                          "updated_at = now() RETURNING pk",
                          (shipment["pk"], uid, x.amount)).fetchone()
        db.log(con, x.shipment_id, "bid placed or updated")
    return {"bid_id": row["pk"], "amount": x.amount}


@app.post("/shipments/{sid}/award")
def award_lowest_bid(sid: str, uid: int = Depends(user)):
    require_role(uid, "shipper")
    with db.connect() as con:
        shipment = con.execute("SELECT pk FROM shipments WHERE id = %s AND owner = %s AND active FOR UPDATE",
                               (sid, uid)).fetchone()
        if not shipment:
            raise HTTPException(404, "Shipment not found")
        if con.execute("SELECT 1 FROM awards WHERE shipment_pk = %s", (shipment["pk"],)).fetchone():
            raise HTTPException(409, "A driver has already been awarded this shipment")
        bid = con.execute("SELECT pk, driver_id, amount FROM bids WHERE shipment_pk = %s "
                          "ORDER BY amount, updated_at LIMIT 1", (shipment["pk"],)).fetchone()
        if not bid:
            raise HTTPException(400, "No driver bids have been received")
        con.execute("INSERT INTO awards(shipment_pk, driver_id, bid_pk) VALUES (%s, %s, %s)",
                    (shipment["pk"], bid["driver_id"], bid["pk"]))
        con.execute("INSERT INTO tracking(shipment_pk, driver_id) VALUES (%s, %s)",
                    (shipment["pk"], bid["driver_id"]))
        db.log(con, sid, "lowest driver bid awarded")
    return {"shipment_id": sid, "driver_id": bid["driver_id"], "amount": bid["amount"]}


@app.post("/shipments/{sid}/loaded")
def mark_loaded(sid: str, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        row = con.execute("UPDATE tracking SET status = 'loaded', loaded_at = now(), updated_at = now() "
                          "WHERE driver_id = %s AND shipment_pk = (SELECT pk FROM shipments WHERE id = %s) "
                          "RETURNING shipment_pk", (uid, sid)).fetchone()
        if not row:
            raise HTTPException(404, "This shipment has not been awarded to you")
        db.log(con, sid, "cargo loaded")
    return {"shipment_id": sid, "status": "loaded"}


@app.post("/shipments/{sid}/location")
def update_location(sid: str, point: Location, uid: int = Depends(user)):
    require_role(uid, "driver")
    with db.connect() as con:
        row = con.execute("SELECT t.shipment_pk, s.data FROM tracking t JOIN shipments s "
                          "ON s.pk = t.shipment_pk WHERE t.driver_id = %s AND s.id = %s "
                          "AND t.status IN ('loaded', 'in_transit')", (uid, sid)).fetchone()
        if not row:
            raise HTTPException(409, "Mark the awarded cargo as loaded before sharing location")
        (dlat, dlng) = row["data"]["destination"]
        distance = engine.km((point.lat, point.lng), (dlat, dlng))
        eta = datetime.now().astimezone() + timedelta(hours=distance / engine.SPEED_KMPH)
        con.execute("UPDATE tracking SET lat = %s, lng = %s, eta = %s, status = 'in_transit', "
                    "updated_at = now() WHERE shipment_pk = %s",
                    (point.lat, point.lng, eta, row["shipment_pk"]))
    return {"shipment_id": sid, "status": "in_transit", "eta": eta, "distance_km": round(distance, 1)}


@app.get("/shipments")
def list_shipments(uid: int = Depends(user)):
    with db.connect() as con:
        rows = con.execute("SELECT data, owner FROM shipments WHERE active ORDER BY pk").fetchall()
    return [r["data"] | {"mine": r["owner"] in (None, uid)} for r in rows]


@app.post("/shipments", status_code=201)
def add_shipment(s: Shipment, uid: int = Depends(user)):
    require_role(uid, "shipper")
    try:
        with db.connect() as con:
            con.execute("LOCK TABLE shipments IN SHARE ROW EXCLUSIVE MODE")
            n = con.execute("SELECT count(*) AS n FROM shipments WHERE active AND owner = %s", (uid,)).fetchone()["n"]
            if n >= 6:
                raise HTTPException(400, "You have 6 active shipments. Cancel one before adding another.")
            insert(con, s, uid)
    except UniqueViolation:
        raise HTTPException(409, "Shipment id already exists")
    return s


@app.delete("/shipments/{sid}", status_code=204)
def cancel_shipment(sid: str, uid: int = Depends(user)):
    require_role(uid, "shipper")
    with db.connect() as con:
        awarded = con.execute("SELECT 1 FROM shipments s JOIN awards a ON a.shipment_pk = s.pk "
                              "WHERE s.id = %s AND s.owner = %s", (sid, uid)).fetchone()
        if awarded:
            raise HTTPException(409, "This shipment has a driver award and can no longer be cancelled here")
        done = con.execute("UPDATE shipments SET active = false WHERE id = %s AND active "
                           "AND (owner IS NULL OR owner = %s)", (sid, uid))
        if not done.rowcount:
            raise HTTPException(404, "No shipment of yours with that id")
        db.log(con, sid, "cancelled")


@app.post("/pool")
def run_pooling(uid: int = Depends(user)):
    with db.connect() as con:
        rows = con.execute(
            "SELECT data, ST_DWithin(origin, ST_MakePoint(%(olng)s, %(olat)s)::geography, %(m)s) "
            "AND ST_DWithin(destination, ST_MakePoint(%(dlng)s, %(dlat)s)::geography, %(m)s) AS near "
            "FROM shipments WHERE active ORDER BY pk", CORRIDOR).fetchall()
        result = engine.best_pool([r["data"] for r in rows if r["near"]])
        for sid in (result["pool"] or {}).get("shipments", []):
            db.log(con, sid, "matched")
    return result | {"outside": [r["data"]["id"] for r in rows if not r["near"]]}


@app.get("/events")
def events(uid: int = Depends(user)):
    with db.connect() as con:
        return con.execute("SELECT pk, shipment, kind, at FROM events ORDER BY pk DESC LIMIT 12").fetchall()


# Wrap the complete API so CORS headers are also added to error responses.
app = CORSMiddleware(app, allow_origins=local_origins, allow_methods=["*"],
                     allow_headers=["*"], allow_credentials=False)
