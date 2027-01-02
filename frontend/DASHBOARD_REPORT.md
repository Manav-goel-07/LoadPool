# Dashboard redesign

## Structure

```text
src/
  components/
    dashboard/     Header, sidebar, icons, shared UI, profile, settings, summaries
    shipper/        Shipment form, place search, shipment and pool details
    transporter/    Shipment and pool offers, tracking, rate card
  hooks/            Polling and workspace preferences
  layouts/          Shared dashboard and separate role layouts
  pages/
    shipper/        Shipper workspace pages
    transporter/    Transporter workspace pages
  routes/           Browser navigation and role-specific page definitions
  services/         Existing API and map configuration
  workspace.css     Dashboard design and responsive layouts
tests/
  workspace.test.mjs
```

## Changes

The shared workspace uses a graphite sidebar, warm background, white surfaces and restrained lime actions. Page headings, labels, spacing, controls and status badges use consistent styles. The mobile drawer supports keyboard navigation and Escape. The profile menu links to account details and browser preferences.

The shipper workspace separates overview, shipment creation, shipment listing, pooling opportunities, the current pool and transporter offers. The existing map, shipment form, estimates, bids, awards and cancellation remain available.

The transporter workspace separates overview, available shipments, bids, active deliveries, rate card and earnings. It uses the existing individual-shipment and pool endpoints, with bid and tracking controls on the relevant records.

Shared components include DashboardHeader, DashboardSidebar, DashboardLayout, StatCard, DashboardSection, RecentActivity and loading, empty and error states. Role layouts use independent navigation definitions.

## Data limitations

- The shipment API returns active records. Counts are labelled as listed shipments or assignments, and do not represent lifetime totals.
- Potential savings are calculated from available solo and pooled estimates. Verified savings are unavailable.
- The current pool API returns one current pool. Historical pools and completed-delivery earnings are unavailable.
- Profile details are read-only. Settings control local automatic refresh only.
- Recent activity uses timestamps from returned bids and tracking updates. It is not a complete event history.

## Verification

- `npm test` passed three navigation and shared UI tests.
- `npm run build` passed.
- `git diff --check` passed.
- Browser inspection confirmed that a signed-out workspace visit redirects to login.
- Live signed-in navigation, shipment creation, pooling, bidding and tracking were not exercised without authorized test accounts. Responsive dashboard appearance still needs inspection in an authenticated session.

No backend or optimization files were modified. No commits or pushes were made.
