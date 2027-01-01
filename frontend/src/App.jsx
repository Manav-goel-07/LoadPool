import { useCallback, useEffect, useRef, useState } from "react";
import MapView, { loadGoogleMaps } from "./MapView";

const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const PLACES = {
  Manesar: [28.354, 76.938], "Udyog Vihar, Gurugram": [28.503, 77.087], Bawal: [28.07, 76.58],
  "VKI Area, Jaipur": [26.99, 75.77], "Sitapura, Jaipur": [26.78, 75.84],
};
const VEHICLES = ["Pickup", "14 ft truck", "19 ft truck"];
const rupees = n => n == null ? "—" : "₹" + Math.round(Number(n)).toLocaleString("en-IN");
const localDateTime = (hoursAhead = 1) => { const d = new Date(Date.now() + hoursAhead * 3600000); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const blankShipment = () => ({ id: `LP-${Date.now().toString(36).toUpperCase()}`,
  origin_label: "Manesar", destination_label: "VKI Area, Jaipur", origin: [...PLACES.Manesar], destination: [...PLACES["VKI Area, Jaipur"]],
  cargo: "general", weight_kg: 300, volume_m3: 1.5, pickup_at: localDateTime(1), delivery_by: localDateTime(12), l: 1, w: 1, h: 1 });

async function call(path, method = "GET", body) {
  let res;
  try { res = await fetch(API + path, { method, headers: { "Content-Type": "application/json",
    Authorization: `Bearer ${sessionStorage.getItem("token")}` }, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error(`Can't reach the API at ${API}. Check that the backend is running and that ${API}/health opens.`); }
  let data = null;
  if (res.status !== 204) {
    const raw = await res.text();
    try { data = raw ? JSON.parse(raw) : null; }
    catch { data = { detail: raw.slice(0, 500) || `API returned HTTP ${res.status}` }; }
  }
  if (res.status === 401) { sessionStorage.clear(); window.location.reload(); }
  if (!res.ok) throw new Error(Array.isArray(data?.detail)
    ? data.detail.map(d => d.msg).join(", ") : data?.detail || "Something went wrong");
  return data;
}

export default function App() {
  const [identity, setIdentity] = useState(null);
  const [starting, setStarting] = useState(!!sessionStorage.getItem("token"));
  useEffect(() => {
    if (!sessionStorage.getItem("token")) return;
    call("/me").then(setIdentity).catch(() => sessionStorage.clear()).finally(() => setStarting(false));
  }, []);
  if (starting) return <div className="boot">Loading LoadPool…</div>;
  if (!identity) return <Auth onSignedIn={setIdentity} />;
  return <>
    <header className="topbar"><a className="brand" href="#home"><span className="brand-mark">L</span>LoadPool</a>
      <div className="top-actions"><span className="account-pill">{identity.role === "driver" ? "Transport partner" : "Shipper"}</span>
        <span className="account-email">{identity.email}</span>
        <button className="button button-quiet" onClick={() => { sessionStorage.clear(); setIdentity(null); }}>Sign out</button></div>
    </header>
    {identity.role === "driver" ? <DriverDashboard identity={identity} />
      : <ShipperDashboard />}
  </>;
}

function Auth({ onSignedIn }) {
  const [role, setRole] = useState("shipper");
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", vehicle_type: "Pickup", registration: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const result = await call(mode === "login" ? "/login" : "/register", "POST",
        mode === "login" ? form : { ...form, role });
      sessionStorage.setItem("token", result.token);
      onSignedIn(await call("/me"));
    } catch (err) { setError(err.message); sessionStorage.removeItem("token"); }
    finally { setBusy(false); }
  }
  return <main className="auth-page"><section className="auth-card">
    <div className="auth-intro"><span className="eyebrow">CORRIDOR FREIGHT, COORDINATED</span>
      <h1>Move more together.</h1><p>Find a better way to move your freight between Manesar and Jaipur.</p>
      <div className="auth-art"><div className="route-line"><i /><i /><i /></div><span className="truck-emoji">▰</span>
        <div><b>One shared route</b><small>Clear prices. Better loaded trucks.</small></div></div>
    </div>
    <form className="auth-form" onSubmit={submit}>
      <div className="mode-tabs"><button type="button" className={mode === "login" ? "selected" : ""} onClick={() => setMode("login")}>Sign in</button>
        <button type="button" className={mode === "register" ? "selected" : ""} onClick={() => setMode("register")}>Create account</button></div>
      <h2>{mode === "login" ? "Welcome back" : "Join LoadPool"}</h2>
      <p className="muted">{mode === "login" ? "Sign in to continue to your dashboard." : "Choose how you’ll use LoadPool."}</p>
      {mode === "register" && <><div className="role-options">
        <button type="button" className={role === "shipper" ? "role-option active" : "role-option"} onClick={() => setRole("shipper")}>
          <b>◫</b><strong>Ship cargo</strong><small>Compare solo and pooled prices</small></button>
        <button type="button" className={role === "driver" ? "role-option active" : "role-option"} onClick={() => setRole("driver")}>
          <b>▰</b><strong>Drive a truck</strong><small>Browse loads and place bids</small></button>
      </div>{role === "driver" && <div className="field-row">
        <label>Truck size<select value={form.vehicle_type} onChange={e => setForm({ ...form, vehicle_type: e.target.value })}>{VEHICLES.map(v => <option key={v}>{v}</option>)}</select></label>
        <label>Vehicle registration<input required placeholder="e.g. HR 55 AB 1234" value={form.registration} onChange={e => setForm({ ...form, registration: e.target.value })} /></label>
      </div>}</>}
      <label>Email<input type="email" autoComplete="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
      <label>Password <span className="label-hint">8 characters minimum</span><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength="8" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="button button-primary button-wide" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      <p className="fine-print">Estimates are illustrative. Final transport terms are agreed with the transporter.</p>
    </form>
  </section></main>;
}

function useRefresh(loader, delay = 10000) {
  const [value, setValue] = useState([]);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try { setValue(await loader()); setError(""); } catch (e) { setError(e.message); }
  }, [loader]);
  useEffect(() => { refresh(); const timer = setInterval(refresh, delay); return () => clearInterval(timer); }, [refresh, delay]);
  return { value, error, refresh, setValue };
}

function ShipperDashboard() {
  const loader = useCallback(() => call("/shipments/mine"), []);
  const { value: shipments, error, refresh } = useRefresh(loader);
  const poolLoader = useCallback(() => call("/pools/mine"), []);
  const { value: pool, refresh: refreshPool } = useRefresh(poolLoader);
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
      setForm(blankShipment()); setNotice("Shipment posted. Matching price estimates are ready below."); await Promise.all([refresh(), refreshPool()]); }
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
  const pooled = shipments.filter(s => s.quote?.pooled_estimate != null).length;
  return <main className="dashboard">
    <div className="page-heading"><div><span className="eyebrow">SHIPPER WORKSPACE</span><h1>Your shipments, at a glance.</h1>
      <p>Compare an estimated solo trip with an eligible shared route.</p></div><span className="live-indicator"><i /> Refreshes automatically</span></div>
    {error && <p className="error">{error}</p>}
    <div className="stats-grid"><Stat label="Active shipments" value={shipments.length} icon="▤" /><Stat label="Pooling options" value={pooled} icon="↗" />
      <Stat label="Pool driver bids" value={pool?.bids?.length || 0} icon="₹" /></div>
    <div className="shipper-grid"><section className="panel create-panel"><div className="panel-heading"><div><span className="eyebrow">NEW REQUEST</span><h2>Post a shipment</h2></div><span className="step-count">01 / REQUEST</span></div>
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
        {notice && <p className={notice.startsWith("Shipment posted") ? "success-note form-span" : "error form-span"}>{notice}</p>}
        <button className="button button-primary form-span" disabled={busy}>{busy ? "Posting…" : "Post shipment request　→"}</button>
      </form>
    </section>
    <section className="panel map-panel"><div className="panel-heading"><div><span className="eyebrow">CORRIDOR VIEW</span><h2>Active route activity</h2></div><span className="map-badge">Manesar ↔ Jaipur</span></div>
      <div className="map-pick-actions"><button type="button" className={pickTarget === "origin" ? "button button-small selected" : "button button-small"} onClick={() => setPickTarget("origin")}>Choose pickup on map</button><button type="button" className={pickTarget === "destination" ? "button button-small selected" : "button button-small"} onClick={() => setPickTarget("destination")}>Choose dropoff on map</button><span>{pickTarget ? `Click map to set ${pickTarget === "origin" ? "pickup" : "dropoff"}` : "Map click sets selected point"}</span></div>
      <MapView shipments={shipments} pool={null} color={() => "#2f7867"} pickTarget={pickTarget} onPick={handleMapPick} preview={form} />
      <p className="map-caption">Click a pickup/dropoff button, then choose any point on the map. You can also enter coordinates above.</p>
    </section></div>
    {pool?.pool_id && <PoolOverview pool={pool} onRefresh={async () => { await Promise.all([refresh(), refreshPool()]); }} />}
    <section className="panel table-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR REQUESTS</span><h2>Shipment options & bids</h2></div><span className="soft-tag">{shipments.length} active</span></div>
      {!shipments.length ? <Empty title="No shipments posted yet" text="Add a shipment above to see the solo estimate, pooling availability and transporter bids here." />
        : <div className="shipment-list">{shipments.map(s => <ShipperCard key={s.id} shipment={s} onAward={refresh} onCancel={refresh} />)}</div>}
    </section>
    <p className="disclaimer">Solo and pooled amounts are simulated planning estimates. A driver’s bid is a separate transporter offer; confirm all terms before dispatch.</p>
  </main>;
}

function PoolOverview({ pool, onRefresh }) {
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

function ShipperCard({ shipment: s, onAward, onCancel }) {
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

function DriverDashboard({ identity }) {
  const loader = useCallback(() => call("/driver/pools"), []);
  const { value: pools, error, refresh } = useRefresh(loader);
  const [bids, setBids] = useState({});
  const [messages, setMessages] = useState({});
  const [busyId, setBusyId] = useState("");
  async function placeBid(e, pool) {
    e.preventDefault(); setBusyId(pool.pool_id);
    try { await call(`/pools/${encodeURIComponent(pool.pool_id)}/bids`, "POST", { amount: Number(bids[pool.pool_id]) });
      setMessages({ ...messages, [pool.pool_id]: "Your offer covers every shipment in this pool." }); await refresh(); }
    catch (err) { setMessages({ ...messages, [pool.pool_id]: err.message }); } finally { setBusyId(""); }
  }
  const pool = pools[0];
  const awarded = pools.filter(p => p.awarded_to_me).length;
  const myBids = pools.filter(p => p.my_bid != null).length;
  return <main className="dashboard">
    <div className="page-heading"><div><span className="eyebrow">TRANSPORT PARTNER WORKSPACE</span><h1>Find the right load.</h1>
      <p>Available requests are filtered to fit your registered truck.</p></div><span className="live-indicator"><i /> New loads refresh automatically</span></div>
    {error && <p className="error">{error}</p>}
    <div className="stats-grid"><Stat label="Pools that fit" value={pools.length} icon="▤" /><Stat label="Pool bids placed" value={myBids} icon="₹" />
      <Stat label="Awarded to you" value={awarded} icon="✓" /></div>
    <section className="panel vehicle-banner"><div className="vehicle-symbol">▰</div><div><span className="eyebrow">YOUR REGISTERED VEHICLE</span><h2>{identity.vehicle?.vehicle_type || "Truck profile"}</h2>
      <p>{identity.vehicle?.registration} <span>·</span> Up to {identity.vehicle?.payload_kg?.toLocaleString()} kg <span>·</span> {identity.vehicle?.volume_m3} m³</p></div><span className="verified-pill"><i /> Profile active</span></section>
    <RateCardEditor vehicle={identity.vehicle} />
    <section className="panel table-panel"><div className="panel-heading"><div><span className="eyebrow">AVAILABLE ON THE CORRIDOR</span><h2>Pool opportunities</h2></div><span className="soft-tag">{pools.length} compatible pool</span></div>
      {!pool ? <Empty title="No matching pool right now" text="You’ll see a shared route here when your registered truck can carry the complete group of shipments." />
        : <article className="driver-load pool-driver-card"><div className="driver-load-top"><div className="shipment-code"><span className="route-icon">↗</span><div><strong>{pool.pool_id}</strong><span>{pool.pool?.vehicle} · {pool.pool?.km?.toFixed?.(0) || Math.round(pool.pool?.km || 0)} shared route km</span><small>{pool.shipments.length} shipments · one bid for the full pool</small></div></div>
            <span className={pool.award ? "soft-tag" : "open-tag"}>{pool.awarded_to_me ? "Awarded to you" : pool.award ? "Bidding closed" : "Open for bids"}</span></div>
          <div className="pool-shipment-list">{pool.shipments.map(s => <div key={s.id}><strong>{s.id}</strong><span>{s.origin_label || placeName(s.origin)} → {s.destination_label || placeName(s.destination)}</span><b>{s.weight_kg} kg · {s.volume_m3} m³</b></div>)}</div>
          <div className="load-facts"><span><b>{pool.pool?.vehicle}</b> recommended truck</span><span><b>{pool.pool?.km?.toFixed?.(1) || pool.pool?.km} km</b> shared route</span><span><b>{pool.pool?.detour_pct ?? "—"}%</b> route detour</span><span><b>{pool.bids.length}</b> bids received</span></div>
          <div className="driver-bid-footer"><div className="current-low">{pool.bids[0] ? <><span>Current lowest pool bid</span><strong>{rupees(pool.bids[0].amount)}</strong><small>{pool.bids[0].vehicle_type}</small></> : <><span>No bids yet</span><strong>Set the first offer</strong></>}</div>
            {pool.awarded_to_me ? <PoolTracking pool={pool} onUpdate={refresh} />
              : pool.award ? <span className="muted">The shipper awarded this pool to another driver.</span>
              : <form className="bid-form" onSubmit={e => placeBid(e, pool)}><label>Your price for the entire pool<input required min="1" step="1" type="number" placeholder="Enter ₹ amount" value={bids[pool.pool_id] ?? pool.my_bid ?? ""} onChange={e => setBids({ ...bids, [pool.pool_id]: e.target.value })} /></label>
                <button className="button button-primary" disabled={busyId === pool.pool_id}>{busyId === pool.pool_id ? "Sending…" : pool.my_bid ? "Update pool bid →" : "Bid for pool →"}</button></form>}
          </div>{messages[pool.pool_id] && <p className={messages[pool.pool_id].startsWith("Your offer") ? "success-note" : "error"}>{messages[pool.pool_id]}</p>}
        </article>}
    </section>
    <p className="disclaimer">A pool bid is one transporter offer for every shipment shown in the shared route. Final acceptance and transport terms must be confirmed before dispatch.</p>
  </main>;
}

function RateCardEditor({ vehicle }) {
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
  return <section className="panel rate-card-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR PRICING INPUTS</span><h2>Carrier rate card</h2></div>
    <span className={saved ? "soft-tag" : "open-tag"}>{saved ? "Active in estimates" : "Needed for estimates"}</span></div>
    <p className="muted">Enter your real operating rates. Shipper estimates use the median of active rate cards for each truck size.</p>
    <form className="rate-card-form" onSubmit={save}>{fields.map(([key, label]) => <Field key={key} label={label}><input required type="number" min="0" step="any" value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></Field>)}
      <button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save rate card"}</button></form>
    {message && <p className={message.startsWith("Rate card") ? "success-note" : "error"}>{message}</p>}
    <p className="fine-print">Formula: max(minimum, base + distance × per-km + weight over slab × extra/kg + extra-stop fees), then fuel surcharge. Tolls are not included.</p>
  </section>;
}

function DriverTracking({ shipment, onUpdate }) {
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState("");
  const watch = useRef(null);
  const lastSent = useRef(0);
  useEffect(() => () => { if (watch.current != null) navigator.geolocation?.clearWatch(watch.current); }, [watch]);
  async function loaded() {
    setBusy(true); setMessage("");
    try { await call(`/shipments/${encodeURIComponent(shipment.id)}/loaded`, "POST"); await onUpdate(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  function toggleSharing() {
    if (sharing) { navigator.geolocation?.clearWatch(watch.current); watch.current = null; setSharing(false); return; }
    if (!navigator.geolocation) { setMessage("This browser does not support location sharing."); return; }
    setMessage("");
    watch.current = navigator.geolocation.watchPosition(async pos => {
      if (Date.now() - lastSent.current < 12000) return;
      lastSent.current = Date.now();
      try { await call(`/shipments/${encodeURIComponent(shipment.id)}/location`, "POST", { lat: pos.coords.latitude, lng: pos.coords.longitude }); await onUpdate(); }
      catch (e) { setMessage(e.message); }
    }, err => setMessage(err.message), { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
    setSharing(true);
  }
  return <div className="tracking-controls">
    {shipment.tracking?.status === "assigned" && <button className="button button-small" disabled={busy} onClick={loaded}>{busy ? "Saving…" : "Mark cargo loaded"}</button>}
    {shipment.tracking?.status === "loaded" || shipment.tracking?.status === "in_transit" ? <button className="button button-small" onClick={toggleSharing}>{sharing ? "Stop sharing location" : "Share live location"}</button> : null}
    <span className="tracking-copy">{trackingLabel(shipment.tracking?.status)}{shipment.tracking?.eta ? ` · ETA ${fmtDate(shipment.tracking.eta)}` : ""}</span>
    {message && <small className="tracking-message">{message}</small>}
  </div>;
}

function PoolTracking({ pool, onUpdate }) {
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState("");
  const watch = useRef(null), lastSent = useRef(0);
  useEffect(() => () => { if (watch.current != null) navigator.geolocation?.clearWatch(watch.current); }, []);
  const status = pool.shipments.some(s => s.tracking?.status === "in_transit") ? "in_transit" : pool.shipments[0]?.tracking?.status;
  async function loaded() {
    setBusy(true); setMessage("");
    try { await call(`/pools/${encodeURIComponent(pool.pool_id)}/loaded`, "POST"); await onUpdate(); }
    catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  function toggleSharing() {
    if (sharing) { navigator.geolocation?.clearWatch(watch.current); watch.current = null; setSharing(false); return; }
    if (!navigator.geolocation) { setMessage("This browser does not support location sharing."); return; }
    watch.current = navigator.geolocation.watchPosition(async pos => {
      if (Date.now() - lastSent.current < 12000) return;
      lastSent.current = Date.now();
      try { await call(`/pools/${encodeURIComponent(pool.pool_id)}/location`, "POST", { lat: pos.coords.latitude, lng: pos.coords.longitude }); await onUpdate(); }
      catch (e) { setMessage(e.message); }
    }, e => setMessage(e.message), { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
    setSharing(true);
  }
  return <div className="tracking-controls">
    {status === "assigned" && <button className="button button-small" disabled={busy} onClick={loaded}>{busy ? "Saving…" : "Mark pool cargo loaded"}</button>}
    {(status === "loaded" || status === "in_transit") && <button className="button button-small" onClick={toggleSharing}>{sharing ? "Stop sharing location" : "Share live location"}</button>}
    <span className="tracking-copy">{trackingLabel(status)}{pool.shipments[0]?.tracking?.eta ? ` · ETA ${fmtDate(pool.shipments[0].tracking.eta)}` : ""}</span>
    {message && <small className="tracking-message">{message}</small>}
  </div>;
}

function PlaceSearch({ label, value, onChange }) {
  const host = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!GOOGLE_MAPS_KEY || !host.current) return;
    let active = true, widget;
    loadGoogleMaps(GOOGLE_MAPS_KEY).then(async maps => {
      if (!active || !host.current) return;
      const { PlaceAutocompleteElement } = await maps.importLibrary("places");
      if (!active || !host.current) return;
      widget = new PlaceAutocompleteElement();
      widget.placeholder = label === "Pickup location" ? "Search warehouse, address, or place" : "Search delivery address or place";
      widget.includedRegionCodes = ["in"];
      widget.style.width = "100%";
      widget.style.minHeight = "42px";
      widget.value = value || "";
      widget.addEventListener("gmp-select", async event => {
        try {
          const place = event.placePrediction.toPlace();
          await place.fetchFields({ fields: ["displayName", "formattedAddress", "location"] });
          if (place.location) onChange({ label: place.formattedAddress || place.displayName || label,
            point: [place.location.lat(), place.location.lng()] });
        } catch (err) { setError(err.message); }
      });
      host.current.replaceChildren(widget);
    }).catch(err => setError(err.message));
    return () => { active = false; if (host.current) host.current.replaceChildren(); };
  }, [label, onChange, value]);
  return <div className="form-field place-field"><span>{label}</span>
    {GOOGLE_MAPS_KEY ? <div ref={host} className="place-autocomplete-host" /> : <input readOnly value={value} aria-label={label} />}
    <small>{error || (GOOGLE_MAPS_KEY ? "Choose a suggestion to pin the exact place." : "Choose this point from the map below; enable Places API for text search.")}</small>
  </div>;
}
function Field({ label, children }) { return <label className="form-field">{label}{children}</label>; }
function Stat({ label, value, icon }) { return <div className="stat-card"><span className="stat-icon">{icon}</span><div><span>{label}</span><strong>{value}</strong></div></div>; }
function Quote({ label, value, detail, highlight }) { return <div className={highlight ? "quote-cell quote-highlight" : "quote-cell"}><span>{label}</span><strong>{rupees(value)}</strong><small>{detail}</small></div>; }
function Empty({ title, text }) { return <div className="empty-state"><span>↗</span><strong>{title}</strong><p>{text}</p></div>; }
function fmtDate(value) { return value ? new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"; }
function formatDuration(seconds) { const mins = Math.round(seconds / 60); return `${Math.floor(mins / 60)}h ${mins % 60}m`; }
function trackingLabel(status) { return ({ assigned: "Assigned · awaiting loading", loaded: "Cargo loaded · awaiting location", in_transit: "In transit · location sharing" })[status] || "Awaiting driver update"; }
function placeName(point) {
  if (typeof point === "string") return point;
  const found = Object.entries(PLACES).find(([, value]) => value[0] === point?.[0] && value[1] === point?.[1]);
  return found?.[0] || "Corridor stop";
}
