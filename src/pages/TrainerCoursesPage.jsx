import { useState, useMemo } from "react";
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import {
  createCourse,
  updateCourse,
  publishCourse,
  unpublishCourse,
} from "../services/trainerService";
import { extractArray, getId } from "../utils/helpers";

const STATUS_LABELS = {
  draft: "Brouillon",
  published: "Publié",
  archived: "Archivé",
};

function TrainerCoursesPage() {
  const { token } = useAuth();
  const { data, loading, error, refetch } = useFetch("/api/trainer/courses", {
    token,
    enabled: Boolean(token),
  });

  const [statusFilter, setStatusFilter] = useState("all");

  // Create / Edit form states
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("beginner");

  const [saving, setSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const courses = useMemo(() => extractArray(data, ["courses"]), [data]);

  const filteredCourses = useMemo(() => {
    if (statusFilter === "all") return courses;
    return courses.filter((course) => {
      const status = (course.status || (course.isPublished ? "published" : "draft")).toLowerCase();
      return status === statusFilter;
    });
  }, [courses, statusFilter]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setCategory("");
    setLevel("beginner");
  };

  const handleStartEdit = (course) => {
    setEditingId(getId(course));
    setTitle(course.title || "");
    setDescription(course.description || "");
    setCategory(course.category || "");
    setLevel(course.level || "beginner");
    setActionMessage("");
    setActionError("");
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setActionMessage("");
    setActionError("");

    if (!title.trim() || !description.trim() || !category.trim()) {
      setActionError("Le titre, la description et la catégorie sont obligatoires.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        level,
      };

      if (editingId) {
        await updateCourse(editingId, payload, token);
        setActionMessage("Cours mis à jour avec succès.");
      } else {
        await createCourse(payload, token);
        setActionMessage("Cours créé avec succès.");
      }

      resetForm();
      refetch();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (courseId) => {
    setActionMessage("");
    setActionError("");
    try {
      await publishCourse(courseId, token);
      setActionMessage("Cours publié !");
      refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleUnpublish = async (courseId) => {
    setActionMessage("");
    setActionError("");
    try {
      await unpublishCourse(courseId, token);
      setActionMessage("Cours repassé en brouillon.");
      refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleArchive = async (courseId) => {
    const confirmed = window.confirm("Archiver ce cours ?");
    if (!confirmed) return;

    setActionMessage("");
    setActionError("");
    try {
      await updateCourse(courseId, { status: "archived" }, token);
      setActionMessage("Cours archivé.");
      refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Espace Formateur — Mes cours</h1>
          <p className="muted">
            Créez, modifiez, publiez vos cours et suivez vos apprenants.
          </p>
        </div>
        <button onClick={refetch} className="btn btn-secondary" disabled={loading}>
          Actualiser
        </button>
      </div>

      {actionMessage && <p className="alert alert-success">{actionMessage}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      {/* Create / Edit Course Form */}
      <div className="card">
        <h2>{editingId ? "Modifier le cours" : "Créer un nouveau cours"}</h2>

        <form onSubmit={handleSaveCourse} className="form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="course-title">Titre</label>
              <input
                id="course-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Introduction à Node.js"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="course-category">Catégorie</label>
              <input
                id="course-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Development"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="course-level">Niveau</label>
              <select
                id="course-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="beginner">Débutant (beginner)</option>
                <option value="intermediate">Intermédiaire (intermediate)</option>
                <option value="advanced">Avancé (advanced)</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="course-description">Description</label>
            <textarea
              id="course-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez le contenu et les objectifs du cours..."
              required
            />
          </div>

          <div className="actions-row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving
                ? "Enregistrement..."
                : editingId
                  ? "Enregistrer les modifications"
                  : "Créer le cours"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="btn btn-secondary"
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Filter & Courses List */}
      <div className="card">
        <div className="page-header">
          <h2>Mes cours ({filteredCourses.length})</h2>
          <div className="filter-inline">
            <label htmlFor="trainer-status-filter">Statut :</label>
            <select
              id="trainer-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Tous</option>
              <option value="draft">Brouillon</option>
              <option value="published">Publié</option>
              <option value="archived">Archivé</option>
            </select>
          </div>
        </div>

        {loading && <p>Chargement de vos cours...</p>}
        {error && <p className="alert alert-error">{error}</p>}

        {!loading && !error && filteredCourses.length === 0 && (
          <p className="muted">Aucun cours trouvé pour ce filtre.</p>
        )}

        {!loading && !error && filteredCourses.length > 0 && (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Titre</th>
                  <th>Catégorie</th>
                  <th>Niveau</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourses.map((course) => {
                  const id = getId(course);
                  const status = (
                    course.status || (course.isPublished ? "published" : "draft")
                  ).toLowerCase();

                  return (
                    <tr key={id}>
                      <td>
                        <strong>{course.title}</strong>
                      </td>
                      <td>{course.category || "-"}</td>
                      <td>{course.level || "-"}</td>
                      <td>
                        <span className={`status-pill status-${status}`}>
                          {STATUS_LABELS[status] || status}
                        </span>
                      </td>
                      <td>
                        <div className="actions-row">
                          <Link
                            to={`/trainer/courses/${id}/builder`}
                            className="btn btn-primary btn-sm"
                          >
                            Modules &amp; Ressources
                          </Link>
                          <Link
                            to={`/trainer/courses/${id}/learners`}
                            className="btn btn-secondary btn-sm"
                          >
                            Apprenants
                          </Link>
                          <button
                            onClick={() => handleStartEdit(course)}
                            className="btn btn-secondary btn-sm"
                          >
                            Modifier
                          </button>

                          {status !== "published" ? (
                            <button
                              onClick={() => handlePublish(id)}
                              className="btn btn-success btn-sm"
                            >
                              Publier
                            </button>
                          ) : (
                            <button
                              onClick={() => handleUnpublish(id)}
                              className="btn btn-warning btn-sm"
                            >
                              Dépublier
                            </button>
                          )}

                          {status !== "archived" && (
                            <button
                              onClick={() => handleArchive(id)}
                              className="btn btn-danger btn-sm"
                            >
                              Archiver
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default TrainerCoursesPage;
