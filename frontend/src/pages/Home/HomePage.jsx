import FreightSlideshow from "../../components/public/FreightSlideshow";
import LoginBox from "../Auth/LoginBox";
import SiteLink from "../../components/common/SiteLink";
import RoleSection from "./RoleSection";
import HowItWorks from "./HowItWorks";
import AboutIntro from "../About/AboutIntro";

export default function HomePage({ mode, initialRole, onSignedIn }) {
  return <>
    <section className="home-hero">
      <div className="hero-inner">
        <div className="hero-story">
          <div className="hero-kicker"><span /> FREIGHT COORDINATION</div>
          <h1>Ship smarter.<br /><em>Together.</em></h1>
          <p className="hero-description">Pool compatible shipments, compare transport costs and connect with transporters on shared routes.</p>
          <FreightSlideshow />
        </div>
        <div className="hero-access"><LoginBox key={mode + initialRole} mode={mode} initialRole={initialRole} onSignedIn={onSignedIn} />
          <div className="access-note"><span aria-hidden="true">●</span> Shipper & transporter workspaces</div>
        </div>
      </div>
    </section>
    <AboutIntro />
    <RoleSection />
    <HowItWorks />
    <section className="public-cta"><div><h2>Ready to move freight?</h2><p>Set up your LoadPool account to get started.</p></div>
      <SiteLink className="public-button" to="/register">Create an account <span aria-hidden="true">↗</span></SiteLink>
    </section>
  </>;
}
