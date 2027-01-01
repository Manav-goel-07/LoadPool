import { useEffect, useRef } from "react";
import L from "leaflet";

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
let googleMapsPromise;

export function loadGoogleMaps(key) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsPromise) return googleMapsPromise;
  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
    script.async = true;
    script.onload = () => resolve(window.google.maps);
    script.onerror = () => reject(new Error("Google Maps JavaScript API could not load"));
    document.head.appendChild(script);
  });
  return googleMapsPromise;
}

export default function MapView(props) {
  return GOOGLE_MAPS_KEY ? <GoogleMapView {...props} apiKey={GOOGLE_MAPS_KEY} /> : <OpenStreetMapView {...props} />;
}

function GoogleMapView({ shipments, color, onPick, preview, apiKey }) {
  const el = useRef(), map = useRef(), overlays = useRef([]), pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; }, [onPick]);
  useEffect(() => {
    let active = true;
    loadGoogleMaps(apiKey).then(maps => {
      if (!active || map.current) return;
      map.current = new maps.Map(el.current, { center: { lat: 27.7, lng: 76.4 }, zoom: 8,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
      map.current.addListener("click", event => pick.current?.([event.latLng.lat(), event.latLng.lng()]));
      draw(maps);
    }).catch(error => { if (active && el.current) el.current.textContent = error.message; });
    return () => { active = false; };
  }, [apiKey]);
  function draw(maps) {
    if (!map.current) return;
    overlays.current.forEach(item => item.setMap(null)); overlays.current = [];
    const bounds = new maps.LatLngBounds();
    const addMarker = (point, title, label, fillColor) => {
      if (!point || point.length < 2) return;
      const marker = new maps.Marker({ map: map.current, position: { lat: Number(point[0]), lng: Number(point[1]) },
        title, label, icon: fillColor ? { path: maps.SymbolPath.CIRCLE, scale: 9, fillColor, fillOpacity: 1,
          strokeColor: "#fff", strokeWeight: 2 } : undefined });
      overlays.current.push(marker); bounds.extend(marker.getPosition());
    };
    shipments.forEach(s => {
      addMarker(s.origin, `${s.id} · ${s.origin_label || "pickup"}`, "P", color(s.id));
      addMarker(s.destination, `${s.id} · ${s.destination_label || "dropoff"}`, "D", color(s.id));
      if (s.tracking?.lat != null && s.tracking?.lng != null) {
        addMarker([s.tracking.lat, s.tracking.lng], `${s.id} · live truck location`, "🚚");
        const line = new maps.Polyline({ path: [{ lat: Number(s.tracking.lat), lng: Number(s.tracking.lng) },
          { lat: Number(s.destination[0]), lng: Number(s.destination[1]) }], strokeColor: "#187b69",
          strokeOpacity: .8, strokeWeight: 3, map: map.current });
        overlays.current.push(line);
      }
    });
    if (preview) { addMarker(preview.origin, "Selected pickup", "P"); addMarker(preview.destination, "Selected dropoff", "D"); }
    if (!bounds.isEmpty()) map.current.fitBounds(bounds, 40);
  }
  useEffect(() => { if (window.google?.maps) draw(window.google.maps); }, [shipments, preview]);
  return <div ref={el} className="map" aria-label="Google map with shipment locations" />;
}

function OpenStreetMapView({ shipments, pool, color, onPick, preview }) {
  const el = useRef(), map = useRef(), layer = useRef();
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; }, [onPick]);

  useEffect(() => {
    map.current = L.map(el.current).setView([27.7, 76.4], 8);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      { attribution: "© OpenStreetMap contributors" }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("click", event => pick.current?.([event.latlng.lat, event.latlng.lng]));
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    layer.current.clearLayers();
    const at = st => shipments.find(s => s.id === st.shipment)?.[st.type === "pickup" ? "origin" : "destination"];
    if (pool) L.polyline(pool.stops.map(at).filter(Boolean),
      { color: "#14213d", weight: 5, dashArray: "12 8" }).addTo(layer.current);
    const points = [];
    shipments.forEach((s, i) => [s.origin, s.destination].forEach((p, end) => {
      points.push(p);
      L.circleMarker(p, { radius: 12 - i, color: "#fff", weight: 2, fillColor: color(s.id), fillOpacity: 1 })
        .bindTooltip(`${s.id} ${end ? (s.destination_label || "drop") : (s.origin_label || "pickup")}`).addTo(layer.current);
    }));
    shipments.filter(s => s.tracking?.lat != null && s.tracking?.lng != null).forEach(s => {
      const truck = [s.tracking.lat, s.tracking.lng];
      L.marker(truck, { icon: L.divIcon({ className: "truck-marker", html: "🚚", iconSize: [32, 32], iconAnchor: [16, 16] }) })
        .bindTooltip(`${s.id} · live truck location`).addTo(layer.current);
      L.polyline([truck, s.destination], { color: "#187b69", weight: 3, dashArray: "7 7" }).addTo(layer.current);
      points.push(truck);
    });
    if (preview) [preview.origin, preview.destination].forEach((p, i) => {
      L.marker(p).bindTooltip(i === 0 ? "Selected pickup" : "Selected dropoff").addTo(layer.current);
      points.push(p);
    });
    if (points.length) map.current.fitBounds(points, { padding: [30, 30] });
  }, [shipments, pool, preview]);

  return <div ref={el} className="map" aria-label="Shipment map" />;
}
