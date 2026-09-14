import PrivateRoute from "@/components/PrivateRoute";
import Profile from "@/views/Profile";

export default function ProfileRoute() {
  return (
    <PrivateRoute allowedRoles={["user", "admin"]}>
      <Profile />
    </PrivateRoute>
  );
}
