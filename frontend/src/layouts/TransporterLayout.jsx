import DashboardLayout from "./DashboardLayout";
import { transporterNavigation } from "../routes/workspace";

export default function TransporterLayout(props) {
  return <DashboardLayout {...props} navigation={transporterNavigation} />;
}
