import { useEffect, useRef } from "react";
import Brand from "../common/Brand";
import SiteLink from "../common/SiteLink";
import DashboardIcon from "./DashboardIcon";
import { workspacePath } from "../../routes/workspace";

export default function DashboardHeader({ identity, label, onMenu, onSignOut, menuRef, menuOpen, preview }) {
  const profileRef = useRef(null);
  useEffect(() => {
    const dismiss = event => {
      if (event.type === "pointerdown" && !profileRef.current?.contains(event.target)) profileRef.current?.removeAttribute("open");
      if (event.type === "keydown" && event.key === "Escape") profileRef.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", dismiss); };
  }, []);
  return <><a className="workspace-skip" href="#workspace-content">Skip to content</a><header className="workspace-header">
    <div className="workspace-header-start">
      <button ref={menuRef} className="workspace-menu-toggle" onClick={onMenu} aria-label="Open navigation" aria-controls="workspace-sidebar" aria-expanded={menuOpen}><DashboardIcon name="menu" /></button>
      <div className="workspace-mobile-brand"><Brand to={preview ? window.location.pathname + window.location.search : workspacePath()} /></div>
      <div className="workspace-breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{label}</strong></div>
    </div>
    <details ref={profileRef} className="workspace-profile">
      <summary><span className="profile-avatar">{identity.email?.[0]?.toUpperCase() || "L"}</span><span className="profile-email">{identity.email}</span><span aria-hidden="true">⌄</span></summary>
      <div className="profile-menu">
        <SiteLink to={workspacePath("profile")} onClick={e => e.currentTarget.closest("details").removeAttribute("open")}>Profile</SiteLink>
        <SiteLink to={workspacePath("settings")} onClick={e => e.currentTarget.closest("details").removeAttribute("open")}>Settings</SiteLink>
        <button onClick={onSignOut}>Sign out</button>
      </div>
    </details>
  </header></>;
}
