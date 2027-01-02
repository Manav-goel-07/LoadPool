import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { shipperNavigation, transporterNavigation, resolveWorkspaceSection } from "../src/routes/workspace.js";

const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom" });
after(() => server.close());

test("role navigation has unique sections and resolves only its own pages", () => {
  for (const nav of [shipperNavigation, transporterNavigation]) {
    assert.equal(new Set(nav.map(([slug]) => slug)).size, nav.length);
    for (const [slug] of nav) assert.equal(resolveWorkspaceSection("/workspace/" + slug, nav), slug);
    assert.equal(resolveWorkspaceSection("/workspace/unknown", nav), "overview");
  }
  assert.equal(resolveWorkspaceSection("/workspace/earnings", shipperNavigation), "overview");
  assert.equal(resolveWorkspaceSection("/workspace/create-shipment", transporterNavigation), "overview");
});

test("sidebar identifies the current page", async () => {
  const { DashboardSidebar } = await server.ssrLoadModule("/src/components/dashboard/DashboardSidebar.jsx");
  const html = renderToStaticMarkup(React.createElement(DashboardSidebar, { role: "shipper", section: "shipments", open: false }));
  assert.match(html, /href="\/workspace\/shipments"[^>]*aria-current="page"/);
  assert.match(html, /Create Shipment/);
  assert.doesNotMatch(html, /Rate Card/);
});

test("activity requires actual timestamps", async () => {
  const { RecentActivity } = await server.ssrLoadModule("/src/components/dashboard/DashboardUI.jsx");
  const html = renderToStaticMarkup(React.createElement(RecentActivity, { items: [{ title: "Undated" }] }));
  assert.match(html, /No recent updates available/);
  assert.doesNotMatch(html, /Undated/);
});

test("shared shell includes navigation, content and footer for both roles", async () => {
  const { default: Layout } = await server.ssrLoadModule("/src/layouts/DashboardLayout.jsx");
  globalThis.localStorage = { getItem: () => null };
  try {
  for (const [role, navigation] of [["shipper", shipperNavigation], ["driver", transporterNavigation]]) {
    const html = renderToStaticMarkup(React.createElement(Layout, {
      identity: { role, email: "test@example.com" }, navigation, section: "overview",
      children: React.createElement("main", null, "Page content")
    }));
    assert.match(html, /Workspace navigation/);
    assert.match(html, /workspace-content/);
    assert.match(html, /Page content/);
    assert.match(html, /Workspace footer navigation/);
    assert.doesNotMatch(html, /href="\/workspace\/earnings"/);
  }
  assert.equal(resolveWorkspaceSection("/workspace/earnings", transporterNavigation), "earnings");
  } finally {
    delete globalThis.localStorage;
  }
});

test("overview shipment rows retain route, metadata and detail links", async () => {
  const { ShipmentSummary } = await server.ssrLoadModule("/src/components/dashboard/ShipmentSummary.jsx");
  const html = renderToStaticMarkup(React.createElement(ShipmentSummary, { shipments: [{
    id: "SHIP-1", origin_label: "Pickup warehouse", destination_label: "Delivery depot",
    cargo: "textiles", weight_kg: 500, volume_m3: 3, dims_m: [1, 2, 3],
    quote: { solo_estimate: 1200, pooled_estimate: 900 }, tracking: { status: "loaded" }
  }] }));
  for (const value of ["SHIP-1", "Pickup warehouse", "Delivery depot", "textiles", "500 kg", "3 m³", "Loaded", "Solo estimate", "Pooled estimate", "/workspace/shipments?shipment=SHIP-1"]) {
    assert.ok(html.includes(value), value);
  }
});

test("pool overview uses pool award and bids without inferring status from members", async () => {
  const { default: Pool, poolStage } = await server.ssrLoadModule("/src/components/dashboard/CurrentPoolingOpportunity.jsx");
  const pool = { pool_id: "POOL-1", shipments: [{ id: "S1", tracking: { status: "in_transit" }, origin_label: "A", destination_label: "B" }],
    pool: { vehicle: "Truck", cost: 1000, stops: [{ type: "pickup", shipment: "S1" }, { type: "drop", shipment: "S1" }],
      receipts: [{ shipment: "S1", charge: 700, savings: 100 }] }, bids: [] };
  assert.equal(poolStage(pool), "Proposed");
  assert.equal(poolStage({ ...pool, bids: [{ amount: 800 }] }), "Bidding");
  assert.equal(poolStage({ ...pool, award: { amount: 800 } }), "Awarded");
  const html = renderToStaticMarkup(React.createElement(Pool, { pool }));
  assert.match(html, /Proposed/);
  assert.match(html, /Estimated route cost/);
  assert.match(html, /Estimated saving/);
  assert.doesNotMatch(html, /In transit/);
  assert.match(renderToStaticMarkup(React.createElement(Pool, { pool: null })), /No current pooling opportunity/);
});
