import SiteLink from "../common/SiteLink";
import { workspacePath } from "../../routes/workspace";
import { fmtDate } from "../../utils/shipments";

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="workspace-heading"><div>{eyebrow && <div className="workspace-eyebrow">{eyebrow}</div>}
    <h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
export function WorkspaceLink({ to, children, primary = false }) {
  return <SiteLink to={workspacePath(to)} className={primary ? "workspace-action primary" : "workspace-action"}>{children}</SiteLink>;
}
export function StatCard({ label, value, detail }) {
  return <div className="workspace-stat"><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div>;
}
export function DashboardSection({ title, description, action, children }) {
  return <section className="workspace-section"><div className="workspace-section-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}</section>;
}
export function LoadingState() { return <div className="workspace-state" role="status">Loading workspace data…</div>; }
export function EmptyState({ title, children }) { return <div className="workspace-state"><strong>{title}</strong>{children && <p>{children}</p>}</div>; }
export function ErrorState({ error, retry }) {
  return error ? <div className="workspace-error" role="alert"><span>{error}</span>{retry && <button onClick={retry}>Retry</button>}</div> : null;
}
export function StatusBadge({ status }) {
  const labels = { assigned: "Assigned", loaded: "Loaded", in_transit: "In transit", open: "Open", awarded: "Awarded" };
  return <span className={`workspace-status status-${status || "open"}`}>{labels[status] || status || "Open"}</span>;
}
export function RecentActivity({ items }) {
  const sorted = items.filter(item => item.at && !Number.isNaN(Date.parse(item.at)))
    .sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5);
  return <DashboardSection title="Recent activity">
    {sorted.length ? <ol className="workspace-timeline">{sorted.map((item, i) => <li key={`${item.at}-${i}`}><span className="timeline-dot" />
      <div><strong>{item.title}</strong><small>{fmtDate(item.at)}</small></div></li>)}</ol>
      : <EmptyState title="No recent updates available">Updates with timestamps will appear here as activity is recorded.</EmptyState>}
  </DashboardSection>;
}
export function ProfilePage({ identity }) {
  return <><PageHeading title="Profile" description="Account details available in your LoadPool workspace." />
    <DashboardSection title="Account details"><dl className="workspace-details"><div><dt>Email</dt><dd>{identity.email}</dd></div>
      <div><dt>Role</dt><dd>{identity.role === "driver" ? "Transporter" : "Shipper"}</dd></div>
      {identity.vehicle && <><div><dt>Vehicle</dt><dd>{identity.vehicle.vehicle_type}</dd></div>
        <div><dt>Registration</dt><dd>{identity.vehicle.registration}</dd></div>
        <div><dt>Payload</dt><dd>{identity.vehicle.payload_kg} kg</dd></div>
        <div><dt>Volume</dt><dd>{identity.vehicle.volume_m3} m³</dd></div></>}
    </dl><p className="workspace-note">Profile editing is not available in the current application.</p></DashboardSection></>;
}
