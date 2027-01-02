import { useCallback, useState } from "react";
import { call } from "../../services/api";
import { useRefresh } from "../../hooks/useRefresh";
import { useWorkspacePreferences } from "../../hooks/useWorkspacePreferences";
import CreateShipment from "../../components/shipper/CreateShipment";
import { PoolOverview, ShipperCard } from "../../components/shipper/ShipmentCards";
import { ShipperOverview } from "../../components/dashboard/OverviewVisuals";
import { DashboardSection, EmptyState, ErrorState, LoadingState, PageHeading, ProfilePage, WorkspaceLink } from "../../components/dashboard/DashboardUI";
import SiteLink from "../../components/common/SiteLink";
import PreferencesPage from "../../components/dashboard/PreferencesPage";
import { placeName, rupees } from "../../utils/shipments";

export default function ShipperDashboard({ identity, section }) {
  const { autoRefresh } = useWorkspacePreferences();
  const loader = useCallback(() => call("/shipments/mine"), []);
  const poolLoader = useCallback(() => call("/pools/mine"), []);
  const shipmentsState = useRefresh(loader, 10000, autoRefresh);
  const poolState = useRefresh(poolLoader, 10000, autoRefresh);
  const shipments = shipmentsState.value;
  const pool = poolState.value?.pool_id ? poolState.value : null;
  const refresh = async () => { await Promise.all([shipmentsState.refresh(), poolState.refresh()]); };
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const selectedId = new URLSearchParams(window.location.search).get("shipment");
  const filtered = shipments.filter(s => {
    if (selectedId && s.id !== selectedId) return false;
    const text = [s.id, s.origin_label, s.destination_label, s.cargo].join(" ").toLowerCase();
    const assigned = Boolean(s.award || s.tracking);
    return text.includes(search.toLowerCase()) && (status === "all" || (status === "assigned" ? assigned : !assigned));
  });
  const savings = shipments.filter(s => s.quote?.solo_estimate != null && s.quote?.pooled_estimate != null)
    .reduce((sum, s) => sum + Math.max(0, Number(s.quote.solo_estimate) - Number(s.quote.pooled_estimate)), 0);
  const hasSavings = shipments.some(s => s.quote?.solo_estimate != null && s.quote?.pooled_estimate != null);
  const offerCount = shipments.reduce((n, s) => n + (s.bids?.length || 0), 0) + (pool?.bids?.length || 0);
  const activity = shipments.flatMap(s => [
    ...(s.bids || []).map(b => ({ at: b.updated_at, title: `Offer updated · ${s.id}` })),
    ...(s.tracking?.updated_at ? [{ at: s.tracking.updated_at, title: `Tracking updated · ${s.id}` }] : [])
  ]).concat((pool?.bids || []).map(b => ({ at: b.updated_at, title: `Pool offer updated · ${pool.pool_id}` })));
  const loading = shipmentsState.loading;
  const createAction = <WorkspaceLink to="create-shipment" primary>+ Create shipment</WorkspaceLink>;
  const poolContent = pool ? <PoolOverview pool={pool} onRefresh={refresh} /> :
    <EmptyState title="No current pool">A compatible shared route will appear when one is available.</EmptyState>;

  const needsShipments = ["overview", "shipments", "opportunities", "offers"].includes(section);
  const needsPool = ["overview", "opportunities", "pools", "offers"].includes(section);
  const failed = (needsShipments && shipmentsState.error && !shipmentsState.loaded) ||
    (needsPool && poolState.error && !poolState.loaded);
  if (failed) return <main className="workspace-main"><PageHeading title="Workspace data unavailable" />
    {needsShipments && <ErrorState error={shipmentsState.error} retry={shipmentsState.refresh} />}
    {needsPool && <ErrorState error={poolState.error} retry={poolState.refresh} />}
  </main>;
  return <main className="workspace-main">
    {section === "overview" && <>
      {shipmentsState.loading || poolState.loading ? <LoadingState /> : <ShipperOverview identity={identity} shipments={shipments} pool={pool} activity={activity} stats={[
        { label: "Listed shipments", value: shipments.length, detail: "Current records", icon: "box" },
        { label: "Selected pool", value: pool ? 1 : 0, icon: "layers" },
        { label: "Transporter offers", value: offerCount, icon: "bid" },
        { label: "Potential savings", value: hasSavings ? rupees(savings) : "—", detail: "Estimated", icon: "wallet" }
      ]} />}
    </>}
    {section === "create-shipment" && <>
      <PageHeading title="Create shipment" description="Enter cargo, timing and route details." />
      <CreateShipment shipments={shipments} onCreated={refresh} />
    </>}
    {section === "shipments" && <>
      <PageHeading title="My shipments" description="Review your listed shipments and transport estimates." action={createAction} />
      {selectedId && <p className="workspace-note">Showing {selectedId}. <SiteLink to="/workspace/shipments">View all shipments</SiteLink></p>}
      <div className="workspace-filters"><label>Search shipments<input value={search} onChange={e => setSearch(e.target.value)} placeholder="ID, route or cargo" /></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">All statuses</option><option value="open">Open</option><option value="assigned">Assigned</option></select></label></div>
      {loading ? <LoadingState /> : filtered.length ? <div className="workspace-stack">{filtered.map(s =>
        <ShipperCard key={s.id} shipment={s} onAward={refresh} onCancel={refresh} />)}</div> :
        <EmptyState title={search || status !== "all" ? "No matching shipments" : "No shipments yet"} />}
    </>}
    {section === "opportunities" && <>
      <PageHeading title="Pooling opportunities" description="Inspect compatible routes and estimated costs." />
      {poolState.loading ? <LoadingState /> : poolContent}
      <DashboardSection title="Shipment estimates">
        {shipments.some(s => s.quote?.pooled_estimate != null) ? <div className="workspace-stack">
          {shipments.filter(s => s.quote?.pooled_estimate != null).map(s => <div className="workspace-inline-summary" key={s.id}>
            <div><strong>{s.id}</strong><p>{s.origin_label || placeName(s.origin)} → {s.destination_label || placeName(s.destination)}</p></div>
            <div><strong>{rupees(Number(s.quote.solo_estimate) - Number(s.quote.pooled_estimate))}</strong><p>Estimated saving</p></div>
          </div>)}</div> : <EmptyState title="No pooled estimates available">Estimates require compatible shipments and carrier rate cards.</EmptyState>}
      </DashboardSection>
    </>}
    {section === "pools" && <><PageHeading title="My pools" description="Review the current shared route and whole-pool bids." />{poolState.loading ? <LoadingState /> : poolContent}</>}
    {section === "offers" && <>
      <PageHeading title="Transporter offers" description="Review and award received offers." />
      {pool?.bids?.length > 0 && poolContent}
      {shipments.filter(s => s.bids?.length).map(s => <ShipperCard key={s.id} shipment={s} onAward={refresh} onCancel={refresh} />)}
      {!loading && !pool?.bids?.length && !shipments.some(s => s.bids?.length) && <EmptyState title="No offers received" />}
    </>}
    {section === "profile" && <ProfilePage identity={identity} />}
    {section === "settings" && <PreferencesPage />}
    {!["profile", "settings", "create-shipment"].includes(section) && <>
      <ErrorState error={shipmentsState.error} retry={shipmentsState.refresh} />
      <ErrorState error={poolState.error} retry={poolState.refresh} />
    </>}
  </main>;
}
