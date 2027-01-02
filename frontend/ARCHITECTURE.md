# LoadPool frontend

## Structure

```text
src/
  assets/images/               Local freight photographs
  components/
    common/                    Brand, links, map and workflow UI
    dashboard/                 Role-specific workspace navigation
    public/                    Header, footer and slideshow
    shipper/                   Place search and shipment cards
    transporter/               Rate card and tracking controls
  hooks/useRefresh.js          Existing polling behavior
  layouts/                     Public, shared dashboard and role layouts
  pages/
    About/                     About page and introduction
    Auth/                      Login and registration form
    Home/                      Homepage and sections
    shipper/                   Shipper dashboard
    transporter/               Transporter dashboard
  routes/navigation.js         Browser history and section navigation
  services/                    API and map configuration
  utils/shipments.js           Shipment defaults and display helpers
  App.jsx                      Session and page selection
  main.jsx                     Application entry
  index.css                    Existing dashboard styles
  public.css                   Public site and workspace navigation styles
```

## File changes

- Modified `index.html`, `src/App.jsx` and `src/main.jsx`.
- Relocated `src/MapView.jsx` to `src/components/common/MapView.jsx` and updated its import.
- Extracted the former App components, API calls, helpers and polling into the files shown above. Added the public pages, navigation, layouts and styles.
- Added four photographs and this document. The old map path was removed after relocation. No backend files were changed.

## Behavior

The public site includes Home and About, login and registration entry points, a four-photo slideshow with playback controls and reduced-motion support, role information and a three-step guide. Registration retains the shipper and driver account types and vehicle fields. Login and registration use the existing API endpoints and payloads. Failed login responses can now be displayed in the form.

The existing dashboard workflows retain their shipment, pooling, bidding, rate-card, map and tracking integrations. The workspace menu provides role-specific links to sections. The frontend uses browser history for public pages and keeps the existing session-based dashboard selection.

## Verification

- `npm run build` in `frontend` passed.
- `git diff --check` passed.
- Browser inspection covered the mobile homepage, slideshow controls, navigation, About and registration, including the transporter vehicle fields.
- Signed-in workflows and successful account creation were not exercised because no test accounts were supplied. Live API behavior still needs verification with authorized test accounts.

## Photography

Photographs are stored locally and resized for web use. Credits appear in the interface.

- `freight-1.jpg` — [Soulful sunshine](https://commons.wikimedia.org/wiki/File:Freight_truck_as_seen_on_highway.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- `freight-2.jpg` — [Indy beetle](https://commons.wikimedia.org/wiki/File:Southeastern_Freight_Lines_truck.jpg), [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
- `freight-3.jpg` — [Mark LS](https://commons.wikimedia.org/wiki/File:Modern_loading_dock.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- `freight-4.jpg` — [Eric Fischer](https://commons.wikimedia.org/wiki/File:Truck_backs_up_to_loading_dock_(42111562102).jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/).

The resized CC BY-SA photographs remain available under CC BY-SA 4.0.

## Created files

- `frontend/ARCHITECTURE.md`
- `frontend/src/assets/images/freight-1.jpg`
- `frontend/src/assets/images/freight-2.jpg`
- `frontend/src/assets/images/freight-3.jpg`
- `frontend/src/assets/images/freight-4.jpg`
- `frontend/src/components/common/Brand.jsx`
- `frontend/src/components/common/MapView.jsx`
- `frontend/src/components/common/SiteLink.jsx`
- `frontend/src/components/common/WorkflowUI.jsx`
- `frontend/src/components/dashboard/DashboardSidebar.jsx`
- `frontend/src/components/public/FreightSlideshow.jsx`
- `frontend/src/components/public/PublicFooter.jsx`
- `frontend/src/components/public/PublicHeader.jsx`
- `frontend/src/components/shipper/PlaceSearch.jsx`
- `frontend/src/components/shipper/ShipmentCards.jsx`
- `frontend/src/components/transporter/RateCardEditor.jsx`
- `frontend/src/components/transporter/TrackingControls.jsx`
- `frontend/src/hooks/useRefresh.js`
- `frontend/src/layouts/DashboardLayout.jsx`
- `frontend/src/layouts/PublicLayout.jsx`
- `frontend/src/layouts/ShipperLayout.jsx`
- `frontend/src/layouts/TransporterLayout.jsx`
- `frontend/src/pages/About/AboutIntro.jsx`
- `frontend/src/pages/About/AboutPage.jsx`
- `frontend/src/pages/Auth/LoginBox.jsx`
- `frontend/src/pages/Home/HomePage.jsx`
- `frontend/src/pages/Home/HowItWorks.jsx`
- `frontend/src/pages/Home/RoleSection.jsx`
- `frontend/src/pages/shipper/ShipperDashboard.jsx`
- `frontend/src/pages/transporter/TransporterDashboard.jsx`
- `frontend/src/public.css`
- `frontend/src/routes/navigation.js`
- `frontend/src/services/api.js`
- `frontend/src/services/maps.js`
- `frontend/src/utils/shipments.js`
