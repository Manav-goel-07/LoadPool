import os
from pathlib import Path

from dotenv import load_dotenv
import psycopg
from psycopg.rows import dict_row

# Load the project-level .env when started from any working directory.
load_dotenv(Path(__file__).resolve().parents[1] / ".env")
URL = os.getenv("DATABASE_URL")
if not URL:
    raise RuntimeError("DATABASE_URL is required. Set it in the project .env file.")
SCHEMA = """
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS users(id serial PRIMARY KEY, email text UNIQUE NOT NULL,
  salt bytea NOT NULL, pw bytea NOT NULL, role text NOT NULL DEFAULT 'shipper');
ALTER TABLE users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'shipper';
CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY, user_id int REFERENCES users,
  expires timestamptz DEFAULT now() + interval '1 day');
CREATE TABLE IF NOT EXISTS drivers(user_id int PRIMARY KEY REFERENCES users,
  vehicle_type text NOT NULL, registration text NOT NULL, payload_kg int NOT NULL,
  volume_m3 numeric NOT NULL, base_fare numeric NOT NULL DEFAULT 0,
  per_km numeric NOT NULL DEFAULT 0, minimum_fare numeric NOT NULL DEFAULT 0,
  included_weight_kg int NOT NULL DEFAULT 0, extra_per_kg numeric NOT NULL DEFAULT 0,
  fuel_surcharge_pct numeric NOT NULL DEFAULT 0, stop_fee numeric NOT NULL DEFAULT 0,
  rate_card_updated_at timestamptz);
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS base_fare numeric NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS per_km numeric NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS minimum_fare numeric NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS included_weight_kg int NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS extra_per_kg numeric NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS fuel_surcharge_pct numeric NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS stop_fee numeric NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN IF NOT EXISTS rate_card_updated_at timestamptz;
CREATE TABLE IF NOT EXISTS shipments(pk serial PRIMARY KEY, id text NOT NULL, owner int REFERENCES users,
  data jsonb NOT NULL, origin geography(Point) NOT NULL, destination geography(Point) NOT NULL,
  active boolean DEFAULT true);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_id ON shipments(id) WHERE active;
CREATE TABLE IF NOT EXISTS events(pk serial PRIMARY KEY, shipment text, kind text,
  at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS bids(pk serial PRIMARY KEY, shipment_pk int NOT NULL REFERENCES shipments,
  driver_id int NOT NULL REFERENCES drivers(user_id), amount numeric NOT NULL CHECK (amount > 0),
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(shipment_pk, driver_id));
CREATE TABLE IF NOT EXISTS awards(shipment_pk int PRIMARY KEY REFERENCES shipments,
  driver_id int NOT NULL REFERENCES drivers(user_id), bid_pk int NOT NULL REFERENCES bids,
  awarded_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS tracking(shipment_pk int PRIMARY KEY REFERENCES shipments,
  driver_id int NOT NULL REFERENCES drivers(user_id), status text NOT NULL DEFAULT 'assigned',
  loaded_at timestamptz, lat double precision, lng double precision, eta timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pool_offers(pool_id text PRIMARY KEY, shipment_ids jsonb NOT NULL,
  vehicle_type text NOT NULL, pool_data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS pool_bids(pk serial PRIMARY KEY, pool_id text NOT NULL REFERENCES pool_offers,
  driver_id int NOT NULL REFERENCES drivers(user_id), amount numeric NOT NULL CHECK(amount > 0),
  updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(pool_id, driver_id));
CREATE TABLE IF NOT EXISTS pool_awards(pool_id text PRIMARY KEY REFERENCES pool_offers,
  driver_id int NOT NULL REFERENCES drivers(user_id), bid_pk int NOT NULL REFERENCES pool_bids,
  awarded_at timestamptz NOT NULL DEFAULT now());
"""


def connect():
    # Supabase transaction pooler does not preserve prepared statements across
    # connections, so disable psycopg's automatic server-side preparation.
    return psycopg.connect(URL, row_factory=dict_row, prepare_threshold=None)


def log(con, shipment, kind):
    con.execute("INSERT INTO events(shipment, kind) VALUES (%s, %s)", (shipment, kind))
