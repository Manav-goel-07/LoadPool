import Brand from "../common/Brand";
import SiteLink from "../common/SiteLink";
import DashboardIcon from "./DashboardIcon";
import { shipperNavigation, transporterNavigation, workspacePath } from "../../routes/workspace";

export function DashboardSidebar({ role, navigation, section, open, onClose, sidebarRef, preview = false }) {
  const items = (navigation || (role === "driver" ? transporterNavigation : shipperNavigation)).filter(([slug]) => slug !== "earnings");
  return <>
    {open && <button className="workspace-backdrop" aria-label="Close navigation" onClick={onClose} />}
    <aside id="workspace-sidebar" ref={sidebarRef} aria-label="Workspace sidebar" className={open ? "workspace-sidebar open" : "workspace-sidebar"}>
      <div className="sidebar-brand"><Brand to={preview ? window.location.pathname + window.location.search : workspacePath()} /><button className="sidebar-close" onClick={onClose} aria-label="Close navigation"><DashboardIcon name="close" /></button></div>
      <div className="sidebar-role">{role === "driver" ? "Transporter workspace" : "Shipper workspace"}</div>
      <nav aria-label="Workspace navigation">
        {items.map(([slug, label, icon]) => preview && slug !== "overview" ?
          <span key={slug} aria-disabled="true" title="Sign in to open this page"><DashboardIcon name={icon} />{label}</span> :
          <SiteLink key={slug} to={preview ? window.location.pathname + window.location.search : workspacePath(slug)} title={label} aria-current={section === slug ? "page" : undefined} onClick={onClose}>
          <DashboardIcon name={icon} /><span>{label}</span>
        </SiteLink>)}
      </nav>
      <div className="sidebar-bottom">LoadPool · Freight coordination</div>
    </aside>
  </>;
}
