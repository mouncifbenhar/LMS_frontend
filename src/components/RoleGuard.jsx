import { Outlet } from "react-router";
import { useAuth } from "../hooks/useAuth";
import ForbiddenPage from "../pages/ForbiddenPage";

/**
 * Protects routes by user role (e.g. ["learner"] or ["trainer"]).
 * Shows the 403 Accès Refusé page if the user does not have permission.
 */
function RoleGuard({ allowedRoles = [], children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="center-box">
        <p>Vérification des droits d&apos;accès...</p>
      </div>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return <ForbiddenPage />;
  }

  return children || <Outlet />;
}

export default RoleGuard;
