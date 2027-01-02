import { useEffect, useState } from "react";
import { call } from "./services/api";
import { workspacePath, shipperNavigation, transporterNavigation, resolveWorkspaceSection } from "./routes/workspace";
import { navigate, scrollToRoute } from "./routes/navigation";
import PublicLayout from "./layouts/PublicLayout";
import ShipperLayout from "./layouts/ShipperLayout";
import TransporterLayout from "./layouts/TransporterLayout";
import HomePage from "./pages/Home/HomePage";
import AboutPage from "./pages/About/AboutPage";
import ShipperDashboard from "./pages/shipper/ShipperDashboard";
import TransporterDashboard from "./pages/transporter/TransporterDashboard";

export default function App() {
  const [identity, setIdentity] = useState(null);
  const [starting, setStarting] = useState(!!sessionStorage.getItem("token"));
  const [location, setLocation] = useState(() => window.location.pathname + window.location.search);
  useEffect(() => {
    const update = () => setLocation(window.location.pathname + window.location.search);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  useEffect(() => {
    if (["/login", "/register"].includes(window.location.pathname) || window.location.hash) requestAnimationFrame(scrollToRoute);
  }, []);
  useEffect(() => {
    if (!sessionStorage.getItem("token")) return;
    call("/me").then(setIdentity).catch(() => sessionStorage.clear()).finally(() => setStarting(false));
  }, []);
  function signedIn(user) { setIdentity(user); navigate(workspacePath(), { replace: true }); }
  function signOut() { sessionStorage.clear(); setIdentity(null); navigate("/", { replace: true }); }
  const path = location.split("?")[0];
  useEffect(() => {
    document.title = path === "/about" ? "About | LoadPool" : path === "/register" ? "Create account | LoadPool" : "LoadPool | Freight coordination";
  }, [path]);
  useEffect(() => {
    if (!starting && !identity && path.startsWith("/workspace")) navigate("/login", { replace: true });
  }, [starting, identity, path]);
  useEffect(() => {
    if (!identity || starting) return;
    const navigation = identity.role === "driver" ? transporterNavigation : shipperNavigation;
    if (["/login", "/register"].includes(path) ||
      (path.startsWith("/workspace/") && !navigation.some(([slug]) => slug === path.split("/")[2]))) {
      navigate(workspacePath(), { replace: true });
    }
  }, [identity, starting, path]);
  if (starting) return <div className="boot">Loading LoadPool…</div>;
  if (identity && path !== "/about") {
    const Layout = identity.role === "driver" ? TransporterLayout : ShipperLayout;
    const navigation = identity.role === "driver" ? transporterNavigation : shipperNavigation;
    const section = resolveWorkspaceSection(path, navigation);
    return <Layout identity={identity} onSignOut={signOut} section={section}>
      {identity.role === "driver" ? <TransporterDashboard identity={identity} section={section} /> : <ShipperDashboard identity={identity} section={section} />}
    </Layout>;
  }
  const role = new URLSearchParams(location.split("?")[1]).get("role") === "driver" ? "driver" : "shipper";
  return <PublicLayout path={path}>
    {path === "/about" ? <AboutPage /> : <HomePage mode={path === "/register" ? "register" : "login"} initialRole={role} onSignedIn={signedIn} />}
  </PublicLayout>;
}
