import { useState } from "react";
import { Link, Navigate } from "react-router";
import { registerRequest } from "../services/authService";
import { useAuth } from "../hooks/useAuth";

function RegisterPage() {
  const { isAuthenticated, user } = useAuth();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("learner");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated && user) {
    const defaultHome = user.role === "trainer" ? "/trainer/courses" : "/dashboard";
    return <Navigate to={defaultHome} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim() || !email.trim() || !password) {
      setError("Veuillez remplir tous les champs.");
      return;
    }

    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }

    setIsSubmitting(true);

    try {
      await registerRequest({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
      });

      setName("");
      setEmail("");
      setPassword("");
      setRole("learner");
      setSuccess("Compte créé avec succès ! Vous pouvez maintenant vous connecter.");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-container card">
      <h1>Créer un compte</h1>

      {error && <p className="alert alert-error">{error}</p>}
      {success && <p className="alert alert-success">{success}</p>}

      <form onSubmit={handleSubmit} className="form">
        <div className="form-group">
          <label htmlFor="reg-name">Nom complet</label>
          <input
            id="reg-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Sara Benali"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="exemple@email.com"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="reg-password">Mot de passe</label>
          <input
            id="reg-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 caractères"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="reg-role">Rôle</label>
          <select
            id="reg-role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="learner">Apprenant (learner)</option>
            <option value="trainer">Formateur (trainer)</option>
          </select>
        </div>

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? "Création..." : "S'inscrire"}
        </button>
      </form>

      <p className="auth-footer">
        Déjà un compte ? <Link to="/login">Se connecter</Link>
      </p>
    </div>
  );
}

export default RegisterPage;
