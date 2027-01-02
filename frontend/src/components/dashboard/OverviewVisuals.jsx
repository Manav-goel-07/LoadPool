import DashboardIcon from "./DashboardIcon";
import { DashboardSection, EmptyState, RecentActivity, WorkspaceLink } from "./DashboardUI";
import { ShipmentSummary } from "./ShipmentSummary";
import CurrentPoolingOpportunity from "./CurrentPoolingOpportunity";

export function WorkspaceHero({ role, identity, title, description, action }) {
  return <section className="overview-hero">
    <div className="overview-hero-copy">
      <div className="overview-kicker"><span />{role} workspace</div>
      <h1>{title}</h1><p>{description}</p>{action && <div className="overview-hero-action">{action}</div>}
    </div>
    <svg className="overview-route-art" viewBox="0 0 420 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><pattern id="route-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#66715d" strokeWidth=".7" opacity=".5" /></pattern></defs>
      <rect width="420" height="210" fill="url(#route-grid)" />
      <g fill="none" stroke="#68745f" strokeWidth="1.3" opacity=".65">
        <path d="M0 40h70l36 36h54l65-65h195 M0 157h54l44-44h73l70 70h179 M103 0v43l54 54h56l49 49h158 M0 187h94l54-54h51l59-59h162" />
      </g>
      <path d="M57 151h70l46-46h63l48-48h75" fill="none" stroke="#c8f36b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="#242924" stroke="#c8f36b" strokeWidth="3"><circle cx="57" cy="151" r="7" /><circle cx="236" cy="105" r="5" /><circle cx="359" cy="57" r="8" /></g>
      <circle cx="359" cy="57" r="15" fill="none" stroke="#c8f36b" opacity=".35" />
    </svg>
  </section>;
}

export function OverviewStats({ stats }) {
  return <div className="overview-stats">{stats.map(({ label, value, detail, icon }) =>
    <div className="overview-stat" key={label}>
      <div className="overview-stat-top"><span>{label}</span><span className="overview-stat-icon"><DashboardIcon name={icon} /></span></div>
      <strong>{value}</strong>{detail && <small>{detail}</small>}
    </div>)}</div>;
}

export function ShipperOverview({ identity, shipments, pool, stats, activity }) {
  return <>
    <WorkspaceHero role="Shipper" identity={identity} title={`Welcome, ${identity.email?.split("@")[0] || "shipper"}`}
      description="Your freight, shared routes and transporter offers at a glance."
      action={<WorkspaceLink to="create-shipment" primary>+ Create shipment</WorkspaceLink>} />
    <OverviewStats stats={stats} />
    <div className="overview-columns">
      <div className="overview-primary">
        <DashboardSection title="Recent shipments" description="Latest shipments in your workspace." action={<WorkspaceLink to="shipments">View all</WorkspaceLink>}>
          {shipments.length ? <ShipmentSummary shipments={[...shipments].reverse().slice(0, 5)} /> : <EmptyState title="No shipments yet">Create a shipment to get started.</EmptyState>}
        </DashboardSection>
        <RecentActivity items={activity} />
      </div>
      <div className="overview-secondary">
        <DashboardSection title={pool?.award ? "Current Pool Assignment" : "Current Pooling Opportunity"}
          description="The currently selected pool for your shipments.">
          <CurrentPoolingOpportunity pool={pool} />
        </DashboardSection>
      </div>
    </div>
  </>;
}

export function TransporterOverview({ identity, stats, opportunities, assignments, activity }) {
  return <>
    <WorkspaceHero role="Transporter" identity={identity} title={`Welcome, ${identity.email?.split("@")[0] || "transporter"}`}
      description="Review compatible loads, your bids and assigned deliveries."
      action={<WorkspaceLink to="shipments" primary>Browse shipments →</WorkspaceLink>} />
    <OverviewStats stats={stats} />
    <div className="overview-columns">
      <div className="overview-primary">
        <DashboardSection title="Available opportunities" description="Loads compatible with your registered vehicle." action={<WorkspaceLink to="shipments">View all</WorkspaceLink>}>
          {opportunities.length ? <div className="workspace-summary-list">{opportunities.slice(0, 5).map(item =>
            <div className="workspace-inline-summary" key={item.id}><div><strong>{item.id}</strong><p>{item.route}</p></div><WorkspaceLink to="shipments">Inspect</WorkspaceLink></div>
          )}</div> : <EmptyState title="No compatible opportunities" />}
        </DashboardSection>
        <RecentActivity items={activity} />
      </div>
      <div className="overview-secondary">
        <DashboardSection title="Active deliveries" action={<WorkspaceLink to="deliveries">View</WorkspaceLink>}>
          <div className="overview-pool"><span className="overview-pool-icon"><DashboardIcon name="truck" /></span>
            <strong>{assignments} assignments</strong><p>Review assigned cargo and tracking updates.</p>
            <WorkspaceLink to="deliveries">Open deliveries</WorkspaceLink>
          </div>
        </DashboardSection>
      </div>
    </div>
  </>;
}
