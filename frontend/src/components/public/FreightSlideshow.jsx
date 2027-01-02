import { useEffect, useState } from "react";
import highway from "../../assets/images/freight-1.jpg";
import truck from "../../assets/images/freight-2.jpg";
import dock from "../../assets/images/freight-3.jpg";
import loading from "../../assets/images/freight-4.jpg";

const slides = [
  { image: truck, title: "At the loading dock", alt: "Semi truck parked at a loading dock", author: "Indy beetle", source: "Southeastern_Freight_Lines_truck.jpg", license: "zero/1.0" },
  { image: highway, title: "Freight on the road", alt: "Freight truck travelling on a highway", author: "Soulful sunshine", source: "Freight_truck_as_seen_on_highway.jpg", license: "by-sa/4.0" },
  { image: dock, title: "Warehouse operations", alt: "A warehouse yard with multiple loading docks", author: "Mark LS", source: "Modern_loading_dock.jpg", license: "by-sa/4.0" },
  { image: loading, title: "Loading and dispatch", alt: "A truck backing up to a loading dock", author: "Eric Fischer", source: "Truck_backs_up_to_loading_dock_(42111562102).jpg", license: "by/2.0" }
];

export default function FreightSlideshow() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing || hovered || focused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [playing, hovered, focused]);
  const slide = slides[index];
  return <section className="freight-slideshow" aria-label="Freight photography"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
    <div className="slide-images">
      {slides.map((item, i) => <img key={item.image} src={item.image} alt={item.alt} aria-hidden={i !== index}
        className={i === index ? "slide-image active" : "slide-image"} loading={i === 0 ? "eager" : "lazy"} />)}
      <div className="slide-shade" />
      <span className="slide-index">FREIGHT PHOTOGRAPHY <b>{String(index + 1).padStart(2, "0")} / 04</b></span>
      <span className="slide-title">{slide.title}</span>
    </div>
    <div className="slide-toolbar">
      <div className="slide-dots" aria-label="Choose a photograph">
        {slides.map((item, i) => <button key={item.title} type="button" aria-label={`Show slide ${i + 1}: ${item.title}`} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)} />)}
      </div>
      <div className="slide-controls">
        <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause slideshow" : "Play slideshow"}>{playing ? "Ⅱ" : "▶"}</button>
        <button type="button" onClick={() => setIndex((index + slides.length - 1) % slides.length)} aria-label="Previous photograph">←</button>
        <button type="button" onClick={() => setIndex((index + 1) % slides.length)} aria-label="Next photograph">→</button>
      </div>
    </div>
    <div className="photo-credit">
      <a href={`https://commons.wikimedia.org/wiki/File:${slide.source}`} target="_blank" rel="noreferrer">{slide.author}</a>
      {" · "}<a href={slide.license.startsWith("zero") ? "https://creativecommons.org/publicdomain/zero/1.0/" : `https://creativecommons.org/licenses/${slide.license}/`} target="_blank" rel="noreferrer">{slide.license.toUpperCase()}</a>
      {" · resized"}
    </div>
  </section>;
}
