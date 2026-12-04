import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";

function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/courses" className="brand">
          EduLearn LMS
        </Link>

        <nav className="nav-links">
          <NavLink to="/courses" className={({ isActive }) => (isActive ? "active" : "")}>
            Catalogue
          </NavLink>

          {isAuthenticated && user?.role === "learner" && (
            <NavLink to="/dashboard" className={({ isActive }) => (isActive ? "active" : "")}>
              Mon Tableau de bord
            </NavLink>
          )}

          {isAuthenticated && user?.role === "trainer" && (
            <NavLink to="/trainer/courses" className={({ isActive }) => (isActive ? "active" : "")}>
              Espace Formateur
            </NavLink>
          )}
        </nav>

        <div className="nav-auth">
          {isAuthenticated ? (
            <>
              <span className="user-badge">
                {user?.name || user?.fullName || user?.email} ({user?.role})
              </span>
              <button onClick={handleLogout} className="btn btn-secondary btn-sm">
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Connexion
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Inscription
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
