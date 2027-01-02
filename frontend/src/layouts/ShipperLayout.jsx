import DashboardLayout from "./DashboardLayout";
import { shipperNavigation } from "../routes/workspace";

export default function ShipperLayout(props) {
  return <DashboardLayout {...props} navigation={shipperNavigation} />;
}
