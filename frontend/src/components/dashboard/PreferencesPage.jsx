import { useWorkspacePreferences } from "../../hooks/useWorkspacePreferences";
import { DashboardSection, PageHeading } from "./DashboardUI";

export default function PreferencesPage() {
  const { autoRefresh, setAutoRefresh } = useWorkspacePreferences();
  return <><PageHeading title="Settings" description="Manage preferences for this browser." />
    <DashboardSection title="Workspace preferences"><label className="workspace-preference">
      <span><strong>Automatic refresh</strong><small>Refresh shipment and pool data every 10 seconds while viewing the workspace.</small></span>
      <input type="checkbox" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} />
    </label></DashboardSection></>;
}
