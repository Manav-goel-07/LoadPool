"""Google Routes distance adapter with a clearly labeled local fallback."""
import json
import os
import time
from threading import Lock
from urllib.request import Request, urlopen

import engine

_cache = {}
_lock = Lock()
_TTL = 600


def route(points):
    """Return ordered road distance and traffic-aware duration for [lat, lng] points."""
    key = os.getenv("GOOGLE_ROUTES_API_KEY", "").strip()
    if not key:
        distance = sum(engine.km(a, b) for a, b in zip(points, points[1:]))
        return {"distance_km": round(distance, 1), "duration_seconds": None,
                "source": "straight-line fallback (Google Routes key not configured)"}

    cache_key = tuple(tuple(round(c, 6) for c in p) for p in points)
    now = time.monotonic()
    with _lock:
        cached = _cache.get(cache_key)
        if cached and now - cached[0] < _TTL:
            return cached[1]

    def waypoint(point):
        return {"location": {"latLng": {"latitude": point[0], "longitude": point[1]}}}

    body = {"origin": waypoint(points[0]), "destination": waypoint(points[-1]),
            "intermediates": [waypoint(p) for p in points[1:-1]], "travelMode": "DRIVE",
            "routingPreference": "TRAFFIC_AWARE_OPTIMAL", "departureTime": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
    req = Request("https://routes.googleapis.com/directions/v2:computeRoutes",
        data=json.dumps(body).encode(), method="POST", headers={
            "Content-Type": "application/json", "X-Goog-Api-Key": key,
            "X-Goog-FieldMask": "routes.distanceMeters,routes.duration"})
    try:
        with urlopen(req, timeout=12) as response:
            data = json.loads(response.read())
        r = data["routes"][0]
        result = {"distance_km": round(r["distanceMeters"] / 1000, 1),
                  "duration_seconds": int(float(r["duration"].removesuffix("s"))),
                  "source": "Google Routes road distance + traffic ETA"}
    except Exception as exc:
        raise RuntimeError(f"Google Routes request failed: {exc}") from exc

    with _lock:
        _cache[cache_key] = (now, result)
    return result
