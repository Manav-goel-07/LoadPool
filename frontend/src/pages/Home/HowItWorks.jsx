const steps = [
  ["List shipments", "Add pickup, delivery and cargo details to post a shipment."],
  ["Discover compatible pools", "Explore loads with compatible routes, timing and vehicle requirements."],
  ["Coordinate transportation", "Review transporter bids and follow the shipment’s progress."]
];
export default function HowItWorks() {
  return <section className="how-section" id="how-it-works"><div className="public-section">
    <div className="section-heading"><div className="section-label"><span className="label-line" /> THE PROCESS</div><h2>How LoadPool works.</h2></div>
    <ol className="steps">{steps.map(([title, text], i) => <li key={title}><span className="step-number">0{i + 1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol>
  </div></section>;
}
