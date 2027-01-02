export const shipperNavigation = [
  ["overview", "Overview", "home"],
  ["create-shipment", "Create Shipment", "plus"],
  ["shipments", "My Shipments", "box"],
  ["opportunities", "Pooling Opportunities", "layers"],
  ["pools", "My Pools", "route"],
  ["offers", "Transporter Offers", "bid"],
  ["profile", "Profile", "user"],
  ["settings", "Settings", "settings"]
];

export const transporterNavigation = [
  ["overview", "Overview", "home"],
  ["shipments", "Available Shipments", "box"],
  ["bids", "My Bids", "bid"],
  ["deliveries", "Active Deliveries", "truck"],
  ["rate-card", "Rate Card", "receipt"],
  ["earnings", "Earnings", "wallet"],
  ["profile", "Profile", "user"],
  ["settings", "Settings", "settings"]
];

export function workspacePath(section = "overview") {
  return "/workspace/" + section;
}

export function resolveWorkspaceSection(path, navigation) {
  const requested = path.split("/")[2] || "overview";
  return navigation.some(([slug]) => slug === requested) ? requested : "overview";
}
