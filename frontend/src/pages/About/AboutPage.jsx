import AboutIntro from "./AboutIntro";
import HowItWorks from "../Home/HowItWorks";
import RoleSection from "../Home/RoleSection";

export default function AboutPage() {
  return <>
    <section className="about-banner"><div className="public-section"><div className="hero-kicker"><span /> ABOUT LOADPOOL</div>
      <h1>Freight, coordinated.</h1><p>Connecting shippers and transporters around compatible routes.</p></div></section>
    <AboutIntro /><RoleSection /><HowItWorks />
  </>;
}
