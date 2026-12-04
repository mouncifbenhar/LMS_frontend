import { Link } from "react-router";

function NotFoundPage() {
  return (
    <div className="card center-box">
      <h1>404 — Page introuvable</h1>
      <p>La page que vous recherchez n&apos;existe pas ou a été déplacée.</p>
      <Link to="/courses" className="btn btn-primary">
        Retour au catalogue
      </Link>
    </div>
  );
}

export default NotFoundPage;
