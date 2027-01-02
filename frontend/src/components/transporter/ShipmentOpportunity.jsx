import { useState } from "react";
import { call } from "../../services/api";
import { placeName, rupees, fmtDate } from "../../utils/shipments";
import { StatusBadge } from "../dashboard/DashboardUI";
import { DriverTracking } from "./TrackingControls";

export default function ShipmentOpportunity({ shipment: s, onUpdate, vehicle }) {
  const [amount, setAmount] = useState(s.my_bid ?? "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function bid(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      await call("/bids", "POST", { shipment_id: s.id, amount: Number(amount) });
      setMessage("Bid submitted."); await onUpdate();
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  }
  return <article className="workspace-record">
    <div className="record-heading"><div><h3>{s.id}</h3><p>{s.origin_label || placeName(s.origin)} → {s.destination_label || placeName(s.destination)}</p></div>
      <StatusBadge status={s.tracking?.status || (s.awarded ? "awarded" : "open")} /></div>
    <div className="record-facts"><span>Cargo <b>{s.cargo} · {s.weight_kg} kg</b></span><span>Volume <b>{s.volume_m3} m³</b></span>
      <span>Pickup <b>{fmtDate(s.pickup_at)}</b></span><span>Solo estimate <b>{rupees(s.quote?.solo_estimate)}</b></span>
      {vehicle?.vehicle_type && <span>Compatible vehicle <b>{vehicle.vehicle_type}</b></span>}
      <span>Your bid <b>{rupees(s.my_bid)}</b></span></div>
    {s.awarded_to_me ? <DriverTracking shipment={s} onUpdate={onUpdate} /> : s.awarded ?
      <p className="workspace-note">Bidding closed.</p> :
      <form className="workspace-bid-form" onSubmit={bid}><label>Your bid<input required min="1" step="1" type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount in ₹" /></label>
        <button className="button button-primary" disabled={busy}>{busy ? "Submitting…" : s.my_bid != null ? "Update bid" : "Submit bid"}</button></form>}
    {message && <p role="status" className="workspace-note">{message}</p>}
  </article>;
}
