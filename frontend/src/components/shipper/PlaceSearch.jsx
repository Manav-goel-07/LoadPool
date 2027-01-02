import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps } from "../common/MapView";
import { GOOGLE_MAPS_KEY } from "../../services/maps";

export default function PlaceSearch({ label, value, onChange }) {
  const host = useRef(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!GOOGLE_MAPS_KEY || !host.current) return;
    let active = true, widget;
    loadGoogleMaps(GOOGLE_MAPS_KEY).then(async maps => {
      if (!active || !host.current) return;
      const { PlaceAutocompleteElement } = await maps.importLibrary("places");
      if (!active || !host.current) return;
      widget = new PlaceAutocompleteElement();
      widget.placeholder = label === "Pickup location" ? "Search warehouse, address, or place" : "Search delivery address or place";
      widget.includedRegionCodes = ["in"];
      widget.style.width = "100%";
      widget.style.minHeight = "42px";
      widget.value = value || "";
      widget.addEventListener("gmp-select", async event => {
        try {
          const place = event.placePrediction.toPlace();
          await place.fetchFields({ fields: ["displayName", "formattedAddress", "location"] });
          if (place.location) onChange({ label: place.formattedAddress || place.displayName || label,
            point: [place.location.lat(), place.location.lng()] });
        } catch (err) { setError(err.message); }
      });
      host.current.replaceChildren(widget);
    }).catch(err => setError(err.message));
    return () => { active = false; if (host.current) host.current.replaceChildren(); };
  }, [label, onChange, value]);
  return <div className="form-field place-field"><span>{label}</span>
    {GOOGLE_MAPS_KEY ? <div ref={host} className="place-autocomplete-host" /> : <input readOnly value={value} aria-label={label} />}
    <small>{error || (GOOGLE_MAPS_KEY ? "Choose a suggestion to pin the exact place." : "Choose this point from the map below; enable Places API for text search.")}</small>
  </div>;
}
