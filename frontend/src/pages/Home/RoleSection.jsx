import shipperImage from "../../assets/images/freight-3.jpg";
import transporterImage from "../../assets/images/freight-2.jpg";
import SiteLink from "../../components/common/SiteLink";

const roles = [
  { title: "For shippers", image: shipperImage, credit: "Mark LS · CC BY-SA 4.0", source: "Modern_loading_dock.jpg", items: ["List shipments and find compatible loads", "Explore pooling opportunities", "Compare transportation costs and bids"], role: "shipper" },
  { title: "For transporters", image: transporterImage, credit: "Indy beetle · CC0", source: "Southeastern_Freight_Lines_truck.jpg", items: ["Discover available shipment pools", "Submit bids for shared routes", "Manage transportation opportunities"], role: "transporter" }
];
export default function RoleSection() {
  return <section className="roles-section public-section">
    <div className="section-heading"><div className="section-label"><span className="label-line" /> WHO IT SERVES</div><h2>Two sides of the freight journey.</h2></div>
    <div className="role-cards">{roles.map(role => <article className="public-role-card" key={role.title}>
      <div className="role-photo"><img src={role.image} alt={role.role === "shipper" ? "Warehouse loading yard" : "Truck at a loading dock"} loading="lazy" /></div>
      <div className="role-card-content"><h3>{role.title}</h3><ul>{role.items.map(item => <li key={item}>{item}</li>)}</ul>
        <SiteLink to={`/register?role=${role.role === "transporter" ? "driver" : "shipper"}`}>Create an account <span aria-hidden="true">↗</span></SiteLink>
        <small className="role-credit"><a href={`https://commons.wikimedia.org/wiki/File:${role.source}`} target="_blank" rel="noreferrer">{role.credit} · resized</a></small>
      </div>
    </article>)}</div>
  </section>;
}
