import { useState, useEffect } from "react";
import { Link, useParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { isAbortError } from "../api/apiClient";
import {
  getCourseById,
  getCourseModules,
  getCourseResume,
  enrollInCourse,
} from "../services/courseService";
import { getId, getTrainerName, sortModulesByOrder } from "../utils/helpers";

function CourseDetailPage() {
  const { courseId } = useParams();
  const { user, token, isAuthenticated } = useAuth();

  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [isEnrolled, setIsEnrolled] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [enrolling, setEnrolling] = useState(false);
  const [enrollMessage, setEnrollMessage] = useState("");
  const [enrollError, setEnrollError] = useState("");

  useEffect(() => {
    if (!courseId) return;

    const controller = new AbortController();

    async function loadCourseDetails() {
      setLoading(true);
      setError("");

      try {
        // Load course info and its modules in parallel
        const [courseData, modulesData] = await Promise.all([
          getCourseById(courseId, token, controller.signal),
          getCourseModules(courseId, token, controller.signal),
        ]);

        setCourse(courseData);
        setModules(sortModulesByOrder(modulesData));

        // Check if current learner is already enrolled
        if (isAuthenticated && user?.role === "learner" && token) {
          if (courseData?.isEnrolled === true) {
            setIsEnrolled(true);
          } else {
            try {
              await getCourseResume(courseId, token, controller.signal);
              setIsEnrolled(true);
            } catch (resumeErr) {
              if (isAbortError(resumeErr)) return;
              // 403/404 from /resume simply means learner is not enrolled yet
              setIsEnrolled(false);
            }
          }
        } else {
          setIsEnrolled(false);
        }
      } catch (err) {
        if (isAbortError(err)) return;
        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCourseDetails();

    return () => controller.abort();
  }, [courseId, token, isAuthenticated, user?.role]);

  const handleEnroll = async () => {
    // Prevent double clicks / duplicate enrollments
    if (enrolling || isEnrolled) return;

    setEnrolling(true);
    setEnrollMessage("");
    setEnrollError("");

    try {
      await enrollInCourse(courseId, token);
      setIsEnrolled(true);
      setEnrollMessage("Inscription réussie ! Vous pouvez commencer la formation.");
    } catch (err) {
      // If backend says already enrolled (400/409), reflect enrolled state cleanly
      if (err.status === 409 || (err.message || "").toLowerCase().includes("already")) {
        setIsEnrolled(true);
        setEnrollMessage("Vous êtes déjà inscrit à ce cours.");
      } else {
        setEnrollError(err.message);
      }
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return <p className="center-box">Chargement du cours...</p>;
  }

  if (error) {
    return (
      <div className="card">
        <p className="alert alert-error">{error}</p>
        <Link to="/courses" className="btn btn-secondary">
          Retour au catalogue
        </Link>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="card center-box">
        <p>Cours introuvable.</p>
        <Link to="/courses" className="btn btn-secondary">
          Retour au catalogue
        </Link>
      </div>
    );
  }

  // Prerequisites can be a string or an array of strings depending on backend schema
  const prerequisites = Array.isArray(course.prerequisites)
    ? course.prerequisites
    : course.prerequisites
      ? [course.prerequisites]
      : [];

  return (
    <div>
      <Link to="/courses" className="back-link">
        &larr; Retour au catalogue
      </Link>

      <div className="card course-detail-header">
        <div className="badges-row">
          {course.category && <span className="badge">{course.category}</span>}
          {course.level && (
            <span className="badge badge-outline">{course.level}</span>
          )}
        </div>

        <h1>{course.title}</h1>
        <p className="muted">Formateur : {getTrainerName(course)}</p>
        <p>{course.description || "Aucune description disponible."}</p>

        {prerequisites.length > 0 && (
          <div className="section-block">
            <h3>Prérequis</h3>
            <ul>
              {prerequisites.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {enrollMessage && <p className="alert alert-success">{enrollMessage}</p>}
        {enrollError && <p className="alert alert-error">{enrollError}</p>}

        {/* Dynamic action button based on authentication & enrollment status */}
        <div className="actions-row">
          {!isAuthenticated && (
            <Link to="/login" className="btn btn-primary">
              Se connecter pour s&apos;inscrire
            </Link>
          )}

          {isAuthenticated && user?.role === "learner" && !isEnrolled && (
            <button
              onClick={handleEnroll}
              className="btn btn-primary"
              disabled={enrolling}
            >
              {enrolling ? "Inscription en cours..." : "S'inscrire au cours"}
            </button>
          )}

          {isAuthenticated && user?.role === "learner" && isEnrolled && (
            <Link to={`/learn/${courseId}`} className="btn btn-success">
              Continuer la formation
            </Link>
          )}

          {isAuthenticated && user?.role === "trainer" && (
            <Link to="/trainer/courses" className="btn btn-secondary">
              Gérer mes cours (Formateur)
            </Link>
          )}
        </div>
      </div>

      {/* Ordered Course Program (Modules) */}
      <div className="card">
        <h2>Programme du cours ({modules.length} modules)</h2>

        {modules.length === 0 ? (
          <p className="muted">Aucun module n&apos;a encore été ajouté à ce cours.</p>
        ) : (
          <ol className="module-program-list">
            {modules.map((mod, index) => (
              <li key={getId(mod)} className="module-program-item">
                <strong>
                  Module {mod.order ?? index + 1} : {mod.title}
                </strong>
                {mod.description && <p className="muted">{mod.description}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

export default CourseDetailPage;
