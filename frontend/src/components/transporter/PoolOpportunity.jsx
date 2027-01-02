import { useState } from "react";
import { call } from "../../services/api";
import { placeName, rupees } from "../../utils/shipments";
import { StatusBadge } from "../dashboard/DashboardUI";
import { PoolTracking } from "./TrackingControls";

export default function PoolOpportunity({ pool, onUpdate }) {
  const [amount, setAmount] = useState(pool.my_bid ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function bid(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      await call(`/pools/${encodeURIComponent(pool.pool_id)}/bids`, "POST", { amount: Number(amount) });
      setMessage("Offer submitted for the entire pool."); await onUpdate();
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  }
  return <article className="workspace-record">
    <div className="record-heading"><div><h3>{pool.pool_id}</h3><p>{pool.shipments.length} shipments · {pool.pool?.vehicle}</p></div>
      <StatusBadge status={pool.awarded_to_me ? "assigned" : pool.award ? "awarded" : "open"} /></div>
    <div className="pool-shipment-list">{pool.shipments.map(s => <div key={s.id}><strong>{s.id}</strong>
      <span>{s.origin_label || placeName(s.origin)} → {s.destination_label || placeName(s.destination)}</span><b>{s.weight_kg} kg</b></div>)}</div>
    <div className="record-facts"><span>Route <b>{pool.pool?.km != null ? Number(pool.pool.km).toFixed(1) + " km" : "—"}</b></span>
      <span>Lowest bid <b>{rupees(pool.bids?.[0]?.amount)}</b></span><span>Your bid <b>{rupees(pool.my_bid)}</b></span></div>
    {pool.awarded_to_me ? <PoolTracking pool={pool} onUpdate={onUpdate} /> :
      pool.award ? <p className="workspace-note">This pool has been awarded to another transporter.</p> :
      <form className="workspace-bid-form" onSubmit={bid}><label>Price for entire pool<input required min="1" step="1" type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount in ₹" /></label>
        <button className="button button-primary" disabled={busy}>{busy ? "Submitting…" : pool.my_bid != null ? "Update bid" : "Submit bid"}</button></form>}
    {message && <p role="status" className="workspace-note">{message}</p>}
  </article>;
}
