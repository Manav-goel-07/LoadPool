import SiteLink from "../common/SiteLink";

export default function DashboardFooter() {
  return <footer className="workspace-footer">
    <span>LoadPool · Freight coordination</span>
    <nav aria-label="Workspace footer navigation"><SiteLink to="/about">About LoadPool</SiteLink></nav>
  </footer>;
}
