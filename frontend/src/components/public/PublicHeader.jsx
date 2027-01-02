import { useEffect, useState } from "react";
import Brand from "../common/Brand";
import SiteLink from "../common/SiteLink";

export default function PublicHeader({ path }) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [path]);
  const close = () => setMenuOpen(false);
  return <header className="public-header">
    <div className="public-header-inner">
      <Brand />
      <button className="public-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="public-nav" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? "Close" : "Menu"}</button>
      <nav id="public-nav" className={menuOpen ? "public-nav is-open" : "public-nav"} aria-label="Main navigation">
        <SiteLink to="/" onClick={close} aria-current={path === "/" ? "page" : undefined}>Home</SiteLink>
        <SiteLink to="/about" onClick={close} aria-current={path === "/about" ? "page" : undefined}>About</SiteLink>
        <SiteLink to="/#how-it-works" onClick={close}>How it works</SiteLink>
      </nav>
      <div className="public-header-actions">
        <SiteLink to="/login" className="header-login">Log in</SiteLink>
        <SiteLink to="/register" className="public-button">Get started <span aria-hidden="true">↗</span></SiteLink>
      </div>
    </div>
  </header>;
}
