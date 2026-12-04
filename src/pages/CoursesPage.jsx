import { useState, useMemo } from "react";
import { Link } from "react-router";
import { useFetch } from "../hooks/useFetch";
import { useAuth } from "../hooks/useAuth";
import { extractArray, getId, getTrainerName } from "../utils/helpers";

function CoursesPage() {
  const { token } = useAuth();
  const { data, loading, error, refetch } = useFetch("/api/courses", { token });

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date");

  const courses = useMemo(() => extractArray(data, ["courses"]), [data]);

  // Build unique category options from the loaded courses
  const categories = useMemo(() => {
    const unique = new Set();
    courses.forEach((course) => {
      if (course.category) unique.add(course.category);
    });
    return Array.from(unique).sort();
  }, [courses]);

  // Filter and sort courses
  const filteredCourses = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = courses.filter((course) => {
      const matchesSearch =
        !query ||
        (course.title || "").toLowerCase().includes(query) ||
        (course.description || "").toLowerCase().includes(query);

      const matchesCategory =
        categoryFilter === "all" || course.category === categoryFilter;

      const matchesLevel =
        levelFilter === "all" ||
        (course.level || "").toLowerCase() === levelFilter;

      return matchesSearch && matchesCategory && matchesLevel;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "popularity") {
        const popA = a.enrolledCount ?? a.learnersCount ?? a.studentsCount ?? 0;
        const popB = b.enrolledCount ?? b.learnersCount ?? b.studentsCount ?? 0;
        return popB - popA;
      }

      // Default sort: newest first by createdAt
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
  }, [courses, search, categoryFilter, levelFilter, sortBy]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Catalogue des cours</h1>
          <p className="muted">
            Explorez les formations disponibles et commencez à apprendre.
          </p>
        </div>
        <button onClick={refetch} className="btn btn-secondary" disabled={loading}>
          Actualiser
        </button>
      </div>

      {/* Search, filters & sort bar */}
      <div className="card filters-bar">
        <input
          type="text"
          placeholder="Rechercher un cours..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="all">Toutes les catégories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
        >
          <option value="all">Tous les niveaux</option>
          <option value="beginner">Débutant (beginner)</option>
          <option value="intermediate">Intermédiaire (intermediate)</option>
          <option value="advanced">Avancé (advanced)</option>
        </select>

        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="date">Trier par : Plus récents</option>
          <option value="popularity">Trier par : Popularité</option>
        </select>
      </div>

      {loading && <p className="center-box">Chargement du catalogue...</p>}
      {error && <p className="alert alert-error">{error}</p>}

      {!loading && !error && filteredCourses.length === 0 && (
        <div className="card center-box">
          <p>Aucun cours ne correspond à vos critères.</p>
        </div>
      )}

      {!loading && !error && filteredCourses.length > 0 && (
        <div className="courses-grid">
          {filteredCourses.map((course) => {
            const id = getId(course);
            return (
              <div key={id} className="card course-card">
                <div className="badges-row">
                  {course.category && (
                    <span className="badge">{course.category}</span>
                  )}
                  {course.level && (
                    <span className="badge badge-outline">{course.level}</span>
                  )}
                </div>

                <h3>{course.title}</h3>
                <p className="muted">
                  {course.description || course.shortDescription || "Aucune description."}
                </p>

                <div className="course-meta">
                  <span>Formateur : {getTrainerName(course)}</span>
                  {typeof course.enrolledCount === "number" && (
                    <span>{course.enrolledCount} inscrits</span>
                  )}
                </div>

                <Link to={`/courses/${id}`} className="btn btn-primary">
                  Voir le détail
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default CoursesPage;
