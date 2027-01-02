import { useCallback, useState } from "react";
import { call } from "../../services/api";
import { useRefresh } from "../../hooks/useRefresh";
import { useWorkspacePreferences } from "../../hooks/useWorkspacePreferences";
import { DashboardSection, EmptyState, ErrorState, LoadingState, PageHeading, ProfilePage, WorkspaceLink } from "../../components/dashboard/DashboardUI";
import { TransporterOverview } from "../../components/dashboard/OverviewVisuals";
import PreferencesPage from "../../components/dashboard/PreferencesPage";
import RateCardEditor from "../../components/transporter/RateCardEditor";
import PoolOpportunity from "../../components/transporter/PoolOpportunity";
import ShipmentOpportunity from "../../components/transporter/ShipmentOpportunity";

export default function TransporterDashboard({ identity, section }) {
  const { autoRefresh } = useWorkspacePreferences();
  const poolLoader = useCallback(() => call("/driver/pools"), []);
  const shipmentLoader = useCallback(() => call("/driver/shipments"), []);
  const poolState = useRefresh(poolLoader, 10000, autoRefresh);
  const shipmentState = useRefresh(shipmentLoader, 10000, autoRefresh);
  const pools = poolState.value, shipments = shipmentState.value;
  const refresh = async () => { await Promise.all([poolState.refresh(), shipmentState.refresh()]); };
  const available = shipments.filter(s => !s.awarded);
  const openPools = pools.filter(p => !p.award);
  const myBids = shipments.filter(s => s.my_bid != null);
  const myPoolBids = pools.filter(p => p.my_bid != null);
  const deliveries = shipments.filter(s => s.awarded_to_me);
  const poolDeliveries = pools.filter(p => p.awarded_to_me);
  const [search, setSearch] = useState("");
  const matches = s => [s.id, s.origin_label, s.destination_label, s.cargo].join(" ").toLowerCase().includes(search.toLowerCase());
  const loading = poolState.loading || shipmentState.loading;
  const activity = [
    ...deliveries.map(s => ({ at: s.tracking?.updated_at, title: `Delivery updated · ${s.id}` })),
    ...poolDeliveries.flatMap(p => p.shipments.map(s => ({ at: s.tracking?.updated_at, title: `Delivery updated · ${s.id}` }))),
    ...pools.flatMap(p => (p.bids || []).map(b => ({ at: b.updated_at, title: `Pool offer updated · ${p.pool_id}` })))
  ];
  const records = (list, Component, key) => list.map(item => <Component key={item[key]} {...(key === "pool_id" ? { pool: item } : { shipment: item })} onUpdate={refresh} vehicle={identity.vehicle} />);
  const recordList = (single, shared, empty) => loading ? <LoadingState /> : single.length || shared.length ?
    <div className="workspace-stack">{records(shared, PoolOpportunity, "pool_id")}{records(single, ShipmentOpportunity, "id")}</div> : <EmptyState title={empty} />;

  const needsData = ["overview", "shipments", "bids", "deliveries"].includes(section);
  if (needsData && ((poolState.error && !poolState.loaded) || (shipmentState.error && !shipmentState.loaded))) {
    return <main className="workspace-main"><PageHeading title="Workspace data unavailable" />
      <ErrorState error={poolState.error} retry={poolState.refresh} />
      <ErrorState error={shipmentState.error} retry={shipmentState.refresh} />
    </main>;
  }
  return <main className="workspace-main">
    {section === "overview" && <>
      {loading ? <LoadingState /> : <TransporterOverview identity={identity}
        stats={[
          { label: "Available shipments", value: available.length, icon: "box" },
          { label: "Open pools", value: openPools.length, icon: "layers" },
          { label: "My bids", value: myBids.length + myPoolBids.length, icon: "bid" },
          { label: "Assignments", value: deliveries.length + poolDeliveries.length, icon: "truck" }
        ]}
        opportunities={[
          ...openPools.map(p => ({ id: p.pool_id, route: `${p.shipments.length} shipments · ${p.pool?.vehicle || "Shared route"}` })),
          ...available.map(s => ({ id: s.id, route: `${s.origin_label || "Pickup"} → ${s.destination_label || "Dropoff"}` }))
        ]} assignments={deliveries.length + poolDeliveries.length} activity={activity} />}
    </>}
    {section === "shipments" && <>
      <PageHeading title="Available shipments" description="Review individual shipments and compatible shared pools." />
      <div className="workspace-filters"><label>Search shipments<input value={search} onChange={e => setSearch(e.target.value)} placeholder="ID, route or cargo" /></label></div>
      {recordList(available.filter(matches), openPools.filter(p => [p.pool_id, ...p.shipments.map(s => s.id)].join(" ").toLowerCase().includes(search.toLowerCase())), "No matching opportunities")}
    </>}
    {section === "bids" && <><PageHeading title="My bids" description="Review or update your submitted offers." />{recordList(myBids, myPoolBids, "No bids submitted")}</>}
    {section === "deliveries" && <><PageHeading title="Active deliveries" description="Manage assigned cargo and location updates." />{recordList(deliveries, poolDeliveries, "No active deliveries")}</>}
    {section === "rate-card" && <><PageHeading title="Rate card" description="Manage the rates used for shipment estimates." /><RateCardEditor vehicle={identity.vehicle} /></>}
    {section === "earnings" && <><PageHeading title="Earnings" /><DashboardSection title="Earnings history"><EmptyState title="Earnings data unavailable">The current API does not provide completed-delivery payments or earnings history.</EmptyState></DashboardSection></>}
    {section === "profile" && <ProfilePage identity={identity} />}
    {section === "settings" && <PreferencesPage />}
    {["overview", "shipments", "bids", "deliveries"].includes(section) && <>
      <ErrorState error={poolState.error} retry={poolState.refresh} /><ErrorState error={shipmentState.error} retry={shipmentState.refresh} />
    </>}
  </main>;
}
