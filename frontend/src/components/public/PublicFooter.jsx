import Brand from "../common/Brand";
import SiteLink from "../common/SiteLink";

export default function PublicFooter() {
  return <footer className="public-footer">
    <div className="public-footer-inner">
      <div><Brand /><p>Shared transportation for better-coordinated freight.</p></div>
      <nav aria-label="Footer navigation">
        <SiteLink to="/">Home</SiteLink><SiteLink to="/about">About</SiteLink><SiteLink to="/#how-it-works">How it works</SiteLink><SiteLink to="/login">Log in</SiteLink>
      </nav>
    </div>
    <div className="footer-bottom">LoadPool <span>Freight coordination platform</span></div>
  </footer>;
}
