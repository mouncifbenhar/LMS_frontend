import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";

function ForbiddenPage() {
  const { user } = useAuth();
  const homeLink = user?.role === "trainer" ? "/trainer/courses" : "/dashboard";

  return (
    <div className="card center-box">
      <h1>403 — Accès Refusé</h1>
      <p>Vous n&apos;avez pas les permissions nécessaires pour accéder à cette page.</p>
      <div className="actions-row">
        <Link to="/courses" className="btn btn-secondary">
          Voir le catalogue
        </Link>
        {user && (
          <Link to={homeLink} className="btn btn-primary">
            Retour à mon espace
          </Link>
        )}
      </div>
    </div>
  );
}

export default ForbiddenPage;
