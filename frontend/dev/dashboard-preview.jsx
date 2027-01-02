import React from "react";
import { createRoot } from "react-dom/client";
import DashboardLayout from "../src/layouts/DashboardLayout";
import { shipperNavigation, transporterNavigation } from "../src/routes/workspace";
import { ShipperOverview, TransporterOverview } from "../src/components/dashboard/OverviewVisuals";
import "../src/index.css";
import "../src/public.css";
import "../src/workspace.css";

// Standalone, read-only design preview. It never reads a session or calls the API.
const role = new URLSearchParams(window.location.search).get("role") === "driver" ? "driver" : "shipper";
const identity = { role, email: role === "driver" ? "transporter@example.com" : "shipper@example.com" };
const shipments = [
  { id: "LP-1042", origin_label: "Manesar", destination_label: "Jaipur", quote: { solo_estimate: 12400 }, tracking: { status: "in_transit" } },
  { id: "LP-1041", origin_label: "Gurugram", destination_label: "Jaipur", quote: { solo_estimate: 10800 }, tracking: { status: "assigned" } },
  { id: "LP-1040", origin_label: "Bawal", destination_label: "Jaipur", quote: { solo_estimate: 9200 } }
];
const pool = { pool_id: "POOL-104", shipments, pool: { vehicle: "19 ft truck" } };
const stats = role === "shipper" ? [
  { label: "Listed shipments", value: 3, icon: "box" }, { label: "Current pools", value: 1, icon: "layers" },
  { label: "Transporter offers", value: 2, icon: "bid" }, { label: "Potential savings", value: "₹2,400", detail: "Estimated", icon: "wallet" }
] : [
  { label: "Available shipments", value: 3, icon: "box" }, { label: "Open pools", value: 1, icon: "layers" },
  { label: "My bids", value: 2, icon: "bid" }, { label: "Assignments", value: 1, icon: "truck" }
];
const goToLogin = () => { window.location.href = "/login"; };
function Preview() {
  return <DashboardLayout identity={identity} navigation={role === "driver" ? transporterNavigation : shipperNavigation}
    section="overview" onSignOut={goToLogin} preview>
    <div className="preview-toolbar"><strong>Design preview · Sample data</strong>
      <a href="?role=shipper" aria-current={role === "shipper" ? "page" : undefined}>Shipper</a>
      <a href="?role=driver" aria-current={role === "driver" ? "page" : undefined}>Transporter</a>
      <a href="/login">Sign in to use workspace</a>
    </div>
    <main className="workspace-main">
      {role === "shipper" ? <ShipperOverview identity={identity} shipments={shipments} pool={pool} stats={stats} activity={[
        { at: "2027-01-02T10:30:00Z", title: "Tracking updated · LP-1042" },
        { at: "2027-01-02T09:15:00Z", title: "Pool offer updated · POOL-104" }
      ]} /> : <TransporterOverview identity={identity} stats={stats} assignments={1}
        opportunities={shipments.map(s => ({ id: s.id, route: s.origin_label + " → " + s.destination_label }))}
        activity={[{ at: "2027-01-02T10:30:00Z", title: "Delivery updated · LP-1042" }]} />}
    </main>
  </DashboardLayout>;
}
if (import.meta.env.DEV) createRoot(document.getElementById("root")).render(<Preview />);
