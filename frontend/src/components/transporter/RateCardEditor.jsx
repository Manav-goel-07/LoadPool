import { useState } from "react";
import { Field } from "../common/WorkflowUI";
import { call } from "../../services/api";

export default function RateCardEditor({ vehicle }) {
  const [form, setForm] = useState(() => ({ base_fare: vehicle?.base_fare || 0, per_km: vehicle?.per_km || 0,
    minimum_fare: vehicle?.minimum_fare || 0, included_weight_kg: vehicle?.included_weight_kg || 0,
    extra_per_kg: vehicle?.extra_per_kg || 0, fuel_surcharge_pct: vehicle?.fuel_surcharge_pct || 0,
    stop_fee: vehicle?.stop_fee || 0 }));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(Boolean(vehicle?.rate_card_updated_at));
  async function save(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try { await call("/driver/rate-card", "PUT", Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Number(v)])));
      setSaved(true); setMessage("Rate card saved. Shipper estimates will use the updated rates."); }
    catch (err) { setMessage(err.message); } finally { setBusy(false); }
  }
  const fields = [["base_fare", "Base charge (₹)"], ["per_km", "Per km (₹)"], ["minimum_fare", "Minimum trip fare (₹)"],
    ["included_weight_kg", "Weight included (kg)"], ["extra_per_kg", "₹ per extra kg"], ["fuel_surcharge_pct", "Fuel surcharge (%)"], ["stop_fee", "Fee per extra stop (₹)"]];
  return <section className="panel rate-card-panel" id="rate-card"><div className="panel-heading"><div><span className="eyebrow">YOUR PRICING INPUTS</span><h2>Carrier rate card</h2></div>
    <span className={saved ? "soft-tag" : "open-tag"}>{saved ? "Active in estimates" : "Needed for estimates"}</span></div>
    <p className="muted">Enter your real operating rates. Shipper estimates use the median of active rate cards for each truck size.</p>
    <form className="rate-card-form" onSubmit={save}>{fields.map(([key, label]) => <Field key={key} label={label}><input required type="number" min="0" step="any" value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></Field>)}
      <button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save rate card"}</button></form>
    {message && <p className={message.startsWith("Rate card") ? "success-note" : "error"}>{message}</p>}
    <p className="fine-print">Formula: max(minimum, base + distance × per-km + weight over slab × extra/kg + extra-stop fees), then fuel surcharge. Tolls are not included.</p>
  </section>;
}
