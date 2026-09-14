import PrivateRoute from "@/components/PrivateRoute";
import Notifications from "@/views/Notifications";

export default function NotificationsRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Notifications />
    </PrivateRoute>
  );
}
