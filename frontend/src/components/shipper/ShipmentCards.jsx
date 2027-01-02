import { useState } from "react";
import { Quote } from "../common/WorkflowUI";
import { call } from "../../services/api";
import { placeName, fmtDate, formatDuration, trackingLabel, rupees } from "../../utils/shipments";

export function PoolOverview({ pool, onRefresh }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function award() {
    setBusy(true); setMessage("");
    try { await call(`/pools/${encodeURIComponent(pool.pool_id)}/award`, "POST"); setMessage("Lowest whole-pool bid awarded."); await onRefresh(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  return <section className="panel pool-overview"><div className="panel-heading"><div><span className="eyebrow">SHARED ROUTE BID</span><h2>{pool.pool_id}</h2></div>
    <span className={pool.award ? "soft-tag" : "open-tag"}>{pool.award ? "Pool assigned" : "Open for whole-pool bids"}</span></div>
    <p className="muted">Drivers bid one price to carry every shipment on this feasible shared route. The lowest offer assigns the truck to the pool.</p>
    <div className="pool-facts"><span><b>{pool.shipments.length}</b> shipments</span><span><b>{pool.pool?.vehicle}</b> recommended truck</span><span><b>{Number(pool.pool?.km || 0).toFixed(0)} km</b> shared route</span><span><b>{pool.bids.length}</b> bids</span></div>
    <div className="pool-shipment-list">{pool.shipments.map(s => <div key={s.id}><strong>{s.id}</strong><span>{s.origin_label || placeName(s.origin)} → {s.destination_label || placeName(s.destination)}</span><b>{s.weight_kg} kg</b></div>)}</div>
    {pool.bids.length > 0 && <div className="bid-section"><div className="bid-head"><strong>Whole-pool bids</strong>{!pool.award && <button className="button button-primary" disabled={busy} onClick={award}>{busy ? "Awarding…" : "Award lowest pool bid →"}</button>}</div>
      {pool.bids.map((b, i) => <div className="bid-row" key={b.pk}><span><b>{b.vehicle_type}</b><small>{b.registration}</small></span><strong>{rupees(b.amount)}</strong><span className="bid-status">{pool.award?.pk === b.pk ? "Awarded" : i === 0 && !pool.award ? "Lowest" : "Bid received"}</span></div>)}</div>}
    {message && <p className={message.startsWith("Lowest") ? "success-note" : "error"}>{message}</p>}
    {!pool.bids.length && <p className="fine-print">No truck has bid on this pool yet. Drivers only see it when their registered vehicle can carry the full group.</p>}
  </section>;
}

export function ShipperCard({ shipment: s, onAward, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const route = `${s.origin_label || placeName(s.origin)} → ${s.destination_label || placeName(s.destination)}`;
  async function award() {
    setBusy(true); setMessage("");
    try { await call(`/shipments/${encodeURIComponent(s.id)}/award`, "POST"); setMessage("Lowest bid awarded."); await onAward(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  async function cancel() {
    if (!window.confirm(`Cancel shipment ${s.id}?`)) return;
    setBusy(true); setMessage("");
    try { await call(`/shipments/${encodeURIComponent(s.id)}`, "DELETE"); setMessage("Shipment cancelled."); await onCancel(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  return <article className="shipment-card"><div className="shipment-summary"><div className="shipment-code"><span className="route-icon">↗</span><div><strong>{s.id}</strong><span>{route}</span></div></div>
    <div className="shipment-meta"><span>{s.weight_kg} kg</span><span>{s.volume_m3} m³</span><span className="cargo-tag">{s.cargo}</span><span>Pickup {fmtDate(s.pickup_at)}</span>{!s.award && <button className="button button-small button-cancel" disabled={busy} onClick={cancel}>Cancel shipment</button>}</div></div>
    <div className="quote-grid"><Quote label="Estimated solo" value={s.quote?.solo_estimate} detail="Dedicated trip" />
      <Quote label="Estimated pooled" value={s.quote?.pooled_estimate} detail={s.quote?.pool_size ? `${s.quote.pool_size} shipments in feasible pool` : "No feasible pool yet"} highlight={s.quote?.pooled_estimate != null} />
      <Quote label="Lowest driver bid" value={s.bids[0]?.amount} detail={s.award ? `Awarded · ${s.award.vehicle_type}` : `${s.bids.length} transporter bid${s.bids.length === 1 ? "" : "s"}`} /></div>
    {s.quote?.solo_breakdown && <div className="rate-breakdown"><strong>Rate estimate detail</strong><span>{s.quote.rate_source}</span><span>{s.quote.solo_distance_km} road km × carrier rate, plus base, weight slab and fuel surcharge</span>{s.quote.solo_duration_seconds != null && <span>Route ETA {formatDuration(s.quote.solo_duration_seconds)}</span>}{s.quote.pooled_distance_km != null && <span>Shared route {s.quote.pooled_distance_km} km</span>}<small>{s.quote.route_source}. Truck-restriction routing, tolls, and loading terms need transporter confirmation.</small></div>}
    {s.bids.length > 0 && <div className="bid-section"><div className="bid-head"><strong>Transporter bids</strong>{!s.award && <button className="button button-small" disabled={busy} onClick={award}>Award lowest bid →</button>}</div>
      {s.bids.map(b => <div className="bid-row" key={b.pk}><span><b>{b.vehicle_type}</b><small>{b.registration}</small></span><strong>{rupees(b.amount)}</strong><span className="bid-status">{s.award?.pk === b.pk ? "Awarded" : "Bid received"}</span></div>)}
      {message && <p className={message.includes("awarded") || message.includes("cancelled") ? "success-note" : "error"}>{message}</p>}
      <p className="fine-print">Closing bidding awards this shipment to the lowest current offer.</p>
    </div>}
    {!s.bids.length && message && <p className={message.includes("cancelled") ? "success-note" : "error"}>{message}</p>}
    {s.tracking && <div className="tracking-status"><b>{trackingLabel(s.tracking.status)}</b>{s.tracking.eta && <span>Estimated arrival {fmtDate(s.tracking.eta)}</span>}{s.tracking.updated_at && <small>Location updated {fmtDate(s.tracking.updated_at)}</small>}</div>}
  </article>;
}
