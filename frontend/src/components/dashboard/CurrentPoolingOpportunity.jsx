import { EmptyState, StatusBadge, WorkspaceLink } from "./DashboardUI";
import { locationText, ShipmentRoute } from "./ShipmentSummary";
import { rupees } from "../../utils/shipments";

export function poolStage(pool) {
  if (pool.award) return "Awarded";
  return pool.bids?.length ? "Bidding" : "Proposed";
}

export default function CurrentPoolingOpportunity({ pool }) {
  if (!pool) return <EmptyState title="No current pooling opportunity">
    No selected pool is currently available for your shipments.
  </EmptyState>;

  const members = pool.shipments || [];
  const byId = new Map(members.map(s => [s.id, s]));
  const stops = (pool.pool?.stops || []).filter(stop => byId.has(stop.shipment) && ["pickup", "drop"].includes(stop.type));
  const receipts = new Map((pool.pool?.receipts || []).map(r => [r.shipment, r]));
  const stage = poolStage(pool);

  return <article className="overview-pool opportunity-summary">
    <div className="opportunity-heading">
      <strong>{pool.pool_id}</strong><span className="opportunity-stage">{stage}</span>
    </div>
    <dl className="opportunity-facts">
      <div><dt>Shipments</dt><dd>{members.length}</dd></div>
      {pool.pool?.vehicle && <div><dt>Recommended vehicle</dt><dd>{pool.pool.vehicle}</dd></div>}
      {Array.isArray(pool.bids) && <div><dt>Transporter bids</dt><dd>{pool.bids.length}</dd></div>}
      {pool.award?.amount != null && <div><dt>Awarded bid</dt><dd>{rupees(pool.award.amount)}</dd></div>}
      {pool.pool?.cost != null && <div><dt>Estimated route cost</dt><dd>{rupees(pool.pool.cost)}</dd></div>}
    </dl>
    <WorkspaceLink to="pools">Inspect pool</WorkspaceLink>
    {stops.length > 0 ? <div className="opportunity-stops">
      <h3>Route stops</h3>
      <ol>{stops.map((stop, index) => {
        const s = byId.get(stop.shipment);
        const pickup = stop.type === "pickup";
        return <li key={`${index}-${stop.shipment}`}>
          <div><small>{pickup ? "Pickup" : "Delivery"} · {s.id}</small>
            <strong>{locationText(pickup ? s.origin_label : s.destination_label, pickup ? s.origin : s.destination)}</strong></div>
        </li>;
      })}</ol>
    </div> : members.length > 0 && <div className="opportunity-stops">
      <h3>Member routes</h3>
      {members.map(s => <div className="opportunity-member" key={s.id}><strong>{s.id}</strong><ShipmentRoute shipment={s} /></div>)}
    </div>}
    {members.length > 0 && (receipts.size > 0 || (pool.award && members.some(s => s.tracking))) &&
      <details className="opportunity-members" open={Boolean(pool.award)}>
        <summary>Member estimates and tracking</summary>
        {receipts.size > 0 && <p>Route model estimates</p>}
        {members.map(s => {
          const receipt = receipts.get(s.id);
          return <div className="opportunity-member" key={s.id}><strong>{s.id}</strong>
            {receipt?.charge != null && <span>Estimated share · {rupees(receipt.charge)}</span>}
            {receipt?.savings != null && <span>Estimated saving · {rupees(receipt.savings)}</span>}
            {pool.award && s.tracking?.status && <span>Member tracking · <StatusBadge status={s.tracking.status} /></span>}
          </div>;
        })}
      </details>}
  </article>;
}
