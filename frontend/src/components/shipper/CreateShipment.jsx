import { useCallback, useState } from "react";
import MapView from "../common/MapView";
import PlaceSearch from "./PlaceSearch";
import SiteLink from "../common/SiteLink";
import { Field } from "../common/WorkflowUI";
import { call } from "../../services/api";
import { blankShipment } from "../../utils/shipments";

export default function CreateShipment({ shipments, onCreated }) {
  const [form, setForm] = useState(blankShipment());
  const [pickTarget, setPickTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function submit(e) {
    e.preventDefault(); setBusy(true); setNotice("");
    const { l, w, h, pickup_at, delivery_by, ...data } = form;
    const dims = [Number(l), Number(w), Number(h)];
    if (!dims.every(v => Number.isFinite(v) && v > 0)) {
      setNotice("Enter a positive length, width, and height in metres."); setBusy(false); return;
    }
    const pickup = new Date(pickup_at), delivery = new Date(delivery_by);
    const midnight = new Date(pickup.getFullYear(), pickup.getMonth(), pickup.getDate());
    const ready_h = (pickup - midnight) / 3600000;
    const deadline_h = (delivery - midnight) / 3600000;
    try { await call("/shipments", "POST", { ...data, pickup_at: pickup.toISOString(), delivery_by: delivery.toISOString(), ready_h, deadline_h, dims_m: dims });
      setForm(blankShipment()); setNotice("Shipment posted. View it in My Shipments."); await onCreated(); }
    catch (err) { setNotice(err.message); } finally { setBusy(false); }
  }
  const handleMapPick = useCallback(point => {
    if (!pickTarget) return;
    const labelKey = pickTarget === "origin" ? "origin_label" : "destination_label";
    setForm(old => ({ ...old, [pickTarget]: point, [labelKey]: `Map pin (${point[0].toFixed(5)}, ${point[1].toFixed(5)})` }));
    setPickTarget(null);
  }, [pickTarget]);
  const setPickupPlace = useCallback(place => setForm(old => ({ ...old, origin_label: place.label, origin: place.point })), []);
  const setDropoffPlace = useCallback(place => setForm(old => ({ ...old, destination_label: place.label, destination: place.point })), []);
  return <>
    <div className="shipment-create-layout"><section className="panel create-panel" id="post-shipment"><div className="panel-heading"><div><span className="eyebrow">NEW REQUEST</span><h2>Post a shipment</h2></div><span className="step-count">01 / REQUEST</span></div>
      <form className="shipment-form" onSubmit={submit}>
        <Field label="Shipment ID"><input readOnly aria-readonly="true" maxLength="20" value={form.id} /></Field>
        <Field label="Cargo type"><select value={form.cargo} onChange={e => setForm({ ...form, cargo: e.target.value })}>{["general", "food", "chemicals", "fragile", "textiles"].map(x => <option key={x}>{x}</option>)}</select></Field>
        <PlaceSearch label="Pickup location" value={form.origin_label} onChange={setPickupPlace} />
        <PlaceSearch label="Dropoff location" value={form.destination_label} onChange={setDropoffPlace} />
        <p className="coordinate-summary form-span">Coordinates are saved automatically when you choose a place or map pin.</p>
        <Field label="Pickup date & time"><input required type="datetime-local" value={form.pickup_at} onChange={e => setForm({ ...form, pickup_at: e.target.value })} /></Field>
        <Field label="Deliver by"><input required type="datetime-local" value={form.delivery_by} onChange={e => setForm({ ...form, delivery_by: e.target.value })} /></Field>
        <Field label="Weight (kg)"><input required min="1" type="number" value={form.weight_kg} onChange={e => setForm({ ...form, weight_kg: +e.target.value })} /></Field>
        <Field label="Volume (m³)"><input required min="0.1" step="0.1" type="number" value={form.volume_m3} onChange={e => setForm({ ...form, volume_m3: +e.target.value })} /></Field>
        <div className="dimensions"><span className="field-title">Largest single item — metres</span><div className="dimension-fields">{[["l", "Length"], ["w", "Width"], ["h", "Height"]].map(([k, label]) => <label key={k} className="dimension-field"><span>{label}</span><input aria-label={`${label} in metres`} required min="0.01" step="0.01" type="number" value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} /></label>)}</div><small className="dimension-help">All three dimensions are checked against the registered truck’s interior size.</small></div>
        {notice && <p role="status" className={notice.startsWith("Shipment posted") ? "success-note form-span" : "error form-span"}>{notice} {notice.startsWith("Shipment posted") && <SiteLink to="/workspace/shipments">View shipments →</SiteLink>}</p>}
        <button className="button button-primary form-span" disabled={busy}>{busy ? "Posting…" : "Post shipment request　→"}</button>
      </form>
    </section>
    <section className="panel map-panel"><div className="panel-heading"><div><span className="eyebrow">CORRIDOR VIEW</span><h2>Active route activity</h2></div><span className="map-badge">Manesar ↔ Jaipur</span></div>
      <div className="map-pick-actions"><button type="button" className={pickTarget === "origin" ? "button button-small selected" : "button button-small"} onClick={() => setPickTarget("origin")}>Choose pickup on map</button><button type="button" className={pickTarget === "destination" ? "button button-small selected" : "button button-small"} onClick={() => setPickTarget("destination")}>Choose dropoff on map</button><span>{pickTarget ? `Click map to set ${pickTarget === "origin" ? "pickup" : "dropoff"}` : "Map click sets selected point"}</span></div>
      <MapView shipments={shipments} pool={null} color={() => "#2f7867"} pickTarget={pickTarget} onPick={handleMapPick} preview={form} />
      <p className="map-caption">Click a pickup/dropoff button, then choose any point on the map. You can also enter coordinates above.</p>
    </section></div>
  </>;
}
