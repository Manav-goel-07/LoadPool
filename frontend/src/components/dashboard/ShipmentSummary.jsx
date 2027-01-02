import SiteLink from "../common/SiteLink";
import { workspacePath } from "../../routes/workspace";
import { StatusBadge } from "./DashboardUI";
import { fmtDate, placeName, rupees } from "../../utils/shipments";

export function shipmentStatus(s) { return s.tracking?.status || (s.award || s.awarded ? "awarded" : "open"); }

export function locationText(label, point) {
  if (label?.trim()) return label;
  if (typeof point === "string") return point;
  const name = placeName(point);
  if (name !== "Corridor stop") return name;
  return Array.isArray(point) && point.length === 2 ? point.join(", ") : "Location unavailable";
}

export function ShipmentRoute({ shipment }) {
  return <div className="shipment-route-lines">
    <div><span className="shipment-route-dot pickup" aria-hidden="true" /><span className="shipment-route-label">Pickup</span>
      <strong>{locationText(shipment.origin_label, shipment.origin)}</strong></div>
    <div><span className="shipment-route-dot delivery" aria-hidden="true" /><span className="shipment-route-label">Delivery</span>
      <strong>{locationText(shipment.destination_label, shipment.destination)}</strong></div>
  </div>;
}

export function ShipmentSummary({ shipments, destination = "shipments" }) {
  return <div className="overview-shipment-list">
    {shipments.map(s => <article className="overview-shipment-row" key={s.id}>
      <div className="overview-shipment-heading">
        <strong className="overview-shipment-id">{s.id}</strong>
        <StatusBadge status={shipmentStatus(s)} />
        <SiteLink className="workspace-action overview-shipment-link"
          aria-label={`View shipment ${s.id}`} to={workspacePath(destination) + "?shipment=" + encodeURIComponent(s.id)}>
          View details <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8h9m-4-4 4 4-4 4" /></svg>
        </SiteLink>
      </div>
      <ShipmentRoute shipment={s} />
      <div className="overview-shipment-meta">
        {s.cargo != null && <span><small>Cargo</small><b>{s.cargo}</b></span>}
        {s.weight_kg != null && <span><small>Weight</small><b>{s.weight_kg} kg</b></span>}
        {s.volume_m3 != null && <span><small>Volume</small><b>{s.volume_m3} m³</b></span>}
        {s.dims_m?.length === 3 && <span><small>Dimensions</small><b>{s.dims_m.join(" × ")} m</b></span>}
        {s.pickup_at && <span><small>Pickup time</small><b>{fmtDate(s.pickup_at)}</b></span>}
        {s.delivery_by && <span><small>Deliver by</small><b>{fmtDate(s.delivery_by)}</b></span>}
      </div>
      <div className="overview-shipment-estimates">
        {s.quote?.solo_estimate != null && <span><small>Solo estimate</small><b>{rupees(s.quote.solo_estimate)}</b></span>}
        {s.quote?.pooled_estimate != null && <span><small>Pooled estimate</small><b>{rupees(s.quote.pooled_estimate)}</b></span>}
        {s.quote?.solo_estimate == null && s.quote?.pooled_estimate == null && <span><small>Estimate</small><b>Unavailable</b></span>}
      </div>
    </article>)}
  </div>;
}
