import { useEffect, useRef, useState } from "react";
import { call } from "../../services/api";
import { fmtDate, trackingLabel } from "../../utils/shipments";

export function DriverTracking({ shipment, onUpdate }) {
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

export function PoolTracking({ pool, onUpdate }) {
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
