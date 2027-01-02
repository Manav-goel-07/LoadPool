import { useEffect, useRef, useState } from "react";
import { WorkspacePreferences } from "../hooks/useWorkspacePreferences";
import DashboardHeader from "../components/dashboard/DashboardHeader";
import { DashboardSidebar } from "../components/dashboard/DashboardSidebar";
import DashboardFooter from "../components/dashboard/DashboardFooter";

export default function DashboardLayout({ identity, onSignOut, navigation, section, preview = false, children }) {
  const [open, setOpen] = useState(false);
  const sidebarRef = useRef(null);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const sidebar = sidebarRef.current;
    const focusable = () => [...(sidebar?.querySelectorAll("a, button") || [])];
    focusable()[0]?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function trap(event) {
      if (event.key !== "Tab") return;
      const elements = focusable(), first = elements[0], last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      document.body.style.overflow = previousOverflow;
      if (window.matchMedia("(max-width: 760px)").matches) menuRef.current?.focus({ preventScroll: true });
    };
  }, [open]);
  useEffect(() => {
    const close = event => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    const drawer = window.matchMedia("(max-width: 760px)");
    const closeOnResize = () => { if (!drawer.matches) setOpen(false); };
    drawer.addEventListener("change", closeOnResize);
    return () => drawer.removeEventListener("change", closeOnResize);
  }, []);
  const label = navigation.find(([slug]) => slug === section)?.[1] || "Overview";
  return <WorkspacePreferences><div className="workspace">
    <DashboardSidebar role={identity.role} navigation={navigation} section={section} preview={preview} open={open} sidebarRef={sidebarRef} onClose={() => setOpen(false)} />
    <div className="workspace-content">
      <DashboardHeader identity={identity} label={label} menuRef={menuRef} menuOpen={open} preview={preview} onMenu={() => setOpen(true)} onSignOut={onSignOut} />
      <div className="workspace-page" id="workspace-content" tabIndex={-1}>{children}</div>
      <DashboardFooter />
    </div>
  </div></WorkspacePreferences>;
}
