"""LoadPool engine: constraints, routing and cost allocation (no framework code).
Times are hours from midnight of the dispatch day. Rates and roads are SIMULATED."""
from itertools import combinations
from math import asin, cos, radians, sin, sqrt

ROAD_FACTOR, SPEED_KMPH, SERVICE_H, STOP_FEE, MAX_DETOUR = 1.3, 40, 0.5, 150, 0.35
WEIGHTS = (0.4, 0.4, 0.2)  # weight, volume, route: calibrate with real quotes

VEHICLES = [  # payload kg, volume m3, inside L/W/H m, base fare, rate per km
    dict(name="Pickup", kg=1500, m3=6, dims=(2.7, 1.7, 1.6), base=800, per_km=16),
    dict(name="14 ft truck", kg=4000, m3=18, dims=(4.2, 2.0, 2.0), base=1500, per_km=24),
    dict(name="19 ft truck", kg=8000, m3=32, dims=(5.7, 2.2, 2.2), base=2500, per_km=32),
]
INCOMPATIBLE = [{"food", "chemicals"}, {"textiles", "chemicals"}, {"fragile", "chemicals"}]


def km(a, b):
    la1, lo1, la2, lo2 = map(radians, (*a, *b))
    h = sin((la2 - la1) / 2) ** 2 + cos(la1) * cos(la2) * sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(h)) * ROAD_FACTOR


def fits(s, v):
    # largest side against largest side; boxes may be turned but not packed in 3D
    size = zip(sorted(s["dims_m"]), sorted(v["dims"]))
    return s["weight_kg"] <= v["kg"] and s["volume_m3"] <= v["m3"] and all(a <= b for a, b in size)


def best_route(loads, v, reasons):
    """Exhaustive search with pruning for the shortest feasible stop order."""
    best = None

    def walk(pos, t, dist, kg, m3, waiting, onboard, stops):
        nonlocal best
        if best and dist >= best["km"]:
            return
        if not waiting and not onboard:
            best = dict(km=dist, stops=stops, end=t)
            return
        for i in list(waiting) + list(onboard):
            s, pick = loads[i], i in waiting
            point = s["origin"] if pick else s["destination"]
            leg = km(pos, point) if pos else 0
            arrive = t + leg / SPEED_KMPH if pos else s["ready_h"]
            start = max(arrive, s["ready_h"]) if pick else arrive
            done = start + SERVICE_H
            nkg = kg + (s["weight_kg"] if pick else -s["weight_kg"])
            nm3 = m3 + (s["volume_m3"] if pick else -s["volume_m3"])
            if nkg > v["kg"]:
                reasons.add(f"{v['name']}: payload exceeded")
                continue
            if nm3 > v["m3"] + 1e-9:
                reasons.add(f"{v['name']}: volume exceeded")
                continue
            if not pick:
                if done > s["deadline_h"]:
                    reasons.add(f"{s['id']}: delivery deadline missed")
                    continue
                ridden = dist + leg - onboard[i]
                if ridden > km(s["origin"], s["destination"]) * (1 + MAX_DETOUR) + 1:
                    reasons.add(f"{s['id']}: detour limit exceeded")
                    continue
            nwait = waiting - {i} if pick else waiting
            nboard = dict(onboard)
            if pick:
                nboard[i] = dist + leg
            else:
                del nboard[i]
            stop = dict(type="pickup" if pick else "drop", shipment=s["id"],
                        arrive_h=round(arrive, 2), leave_h=round(done, 2))
            walk(point, done, dist + leg, nkg, nm3, nwait, nboard, stops + [stop])

    walk(None, 0, 0, 0, 0, frozenset(range(len(loads))), {}, [])
    return best


def cheapest(loads):
    """Cheapest feasible vehicle and route, plus reasons for anything rejected."""
    reasons, options = set(), []
    for v in VEHICLES:
        if not all(fits(s, v) for s in loads):
            reasons.add(f"{v['name']}: a shipment does not fit")
            continue
        route = best_route(loads, v, reasons)
        if route:
            cost = v["base"] + route["km"] * v["per_km"] + 2 * len(loads) * STOP_FEE
            options.append(dict(vehicle=v["name"], cost=round(cost, 2), **route))
    return min(options, key=lambda o: o["cost"], default=None), sorted(reasons)


def reject(*reasons):
    return dict(accepted=False, reasons=list(reasons))


def evaluate(loads):
    for a, b in combinations(loads, 2):
        if {a["cargo"], b["cargo"]} in INCOMPATIBLE:
            return reject(f"{a['id']} + {b['id']}: {a['cargo']} cannot travel with {b['cargo']}")
    solos = []
    for s in loads:
        solo, why = cheapest([s])
        if not solo:
            return reject(f"{s['id']}: not feasible even alone", *why)
        solos.append(solo["cost"])
    pool, why = cheapest(loads)
    if not pool:
        return reject(*why)

    kg = sum(s["weight_kg"] for s in loads)
    m3 = sum(s["volume_m3"] for s in loads)
    direct = [km(s["origin"], s["destination"]) for s in loads]
    a, b, c = WEIGHTS
    shares = [a * s["weight_kg"] / kg + b * s["volume_m3"] / m3 + c * d / sum(direct)
              for s, d in zip(loads, direct)]
    charges = [round(pool["cost"] * w, 2) for w in shares]
    charges[-1] = round(pool["cost"] - sum(charges[:-1]), 2)  # sums exactly to trip cost

    receipts = [dict(shipment=s["id"], charge=ch, solo_estimate=so,
                     savings=round(so - ch, 2), allocation_weight=round(w, 4))
                for s, ch, so, w in zip(loads, charges, solos, shares)]
    over = [r["shipment"] for r in receipts if r["savings"] <= 0]
    if over:
        return reject(*(f"{i}: pooled share is not below the solo estimate" for i in over))

    pool["km"], pool["end"] = round(pool["km"], 1), round(pool["end"], 2)
    return dict(accepted=True, **pool, receipts=receipts,
                total_savings=round(sum(r["savings"] for r in receipts), 2))


def best_pool(loads):
    """Try every group of 2+ shipments; return the one that saves the most."""
    best, rejected = None, []
    for n in range(2, len(loads) + 1):
        for group in combinations(loads, n):
            result = evaluate(list(group))
            ids = [s["id"] for s in group]
            if not result["accepted"]:
                rejected.append(dict(shipments=ids, reasons=result["reasons"]))
            elif not best or result["total_savings"] > best["total_savings"]:
                best = dict(shipments=ids, **result)
    pooled = best["shipments"] if best else []
    return dict(pool=best, unpooled=[s["id"] for s in loads if s["id"] not in pooled],
                rejected=rejected)
