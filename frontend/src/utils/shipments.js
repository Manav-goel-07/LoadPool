export const PLACES = {
  Manesar: [28.354, 76.938], "Udyog Vihar, Gurugram": [28.503, 77.087], Bawal: [28.07, 76.58],
  "VKI Area, Jaipur": [26.99, 75.77], "Sitapura, Jaipur": [26.78, 75.84],
};
export const VEHICLES = ["Pickup", "14 ft truck", "19 ft truck"];
export const rupees = n => n == null ? "—" : "₹" + Math.round(Number(n)).toLocaleString("en-IN");
const localDateTime = (hoursAhead = 1) => { const d = new Date(Date.now() + hoursAhead * 3600000); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
export const blankShipment = () => ({ id: `LP-${Date.now().toString(36).toUpperCase()}`,
  origin_label: "Manesar", destination_label: "VKI Area, Jaipur", origin: [...PLACES.Manesar], destination: [...PLACES["VKI Area, Jaipur"]],
  cargo: "general", weight_kg: 300, volume_m3: 1.5, pickup_at: localDateTime(1), delivery_by: localDateTime(12), l: 1, w: 1, h: 1 });

export function fmtDate(value) { return value ? new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"; }
export function formatDuration(seconds) { const mins = Math.round(seconds / 60); return `${Math.floor(mins / 60)}h ${mins % 60}m`; }
export function trackingLabel(status) { return ({ assigned: "Assigned · awaiting loading", loaded: "Cargo loaded · awaiting location", in_transit: "In transit · location sharing" })[status] || "Awaiting driver update"; }
export function placeName(point) {
  if (typeof point === "string") return point;
  const found = Object.entries(PLACES).find(([, value]) => value[0] === point?.[0] && value[1] === point?.[1]);
  return found?.[0] || "Corridor stop";
}
