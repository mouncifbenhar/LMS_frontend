import { useState, useEffect } from "react";
import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { isAbortError } from "../api/apiClient";
import { getAllCourses, getCourseResume } from "../services/courseService";
import { getId, getProgressPercent } from "../utils/helpers";
import ProgressBar from "../components/ProgressBar";

function extractCurrentModuleId(resume) {
  if (!resume || typeof resume !== "object") return "";
  return (
    resume.currentModuleId ||
    resume.nextModuleId ||
    resume.moduleId ||
    getId(resume.currentModule) ||
    getId(resume.nextModule) ||
    getId(resume.module) ||
    ""
  );
}

function LearnerDashboardPage() {
  const { user, token } = useAuth();

  const [enrolledCourses, setEnrolledCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const allCourses = await getAllCourses(token, controller.signal);

        // Check /api/courses/:id/resume for each course to find enrolled courses
        // and get the real server-side progress percentage & current module.
        const checks = await Promise.allSettled(
          allCourses.map(async (course) => {
            const courseId = getId(course);
            const resume = await getCourseResume(courseId, token, controller.signal);
            return {
              course,
              progress: getProgressPercent(resume),
              currentModuleId: extractCurrentModuleId(resume),
            };
          })
        );

        if (controller.signal.aborted) return;

        const enrolled = checks
          .filter((result) => result.status === "fulfilled")
          .map((result) => result.value);

        setEnrolledCourses(enrolled);
      } catch (err) {
        if (isAbortError(err)) return;
        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => controller.abort();
  }, [token]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Bonjour, {user?.name || user?.fullName || "Apprenant"}</h1>
          <p className="muted">
            Suivez votre progression et reprenez vos formations là où vous vous êtes arrêté.
          </p>
        </div>
        <Link to="/courses" className="btn btn-secondary">
          Explorer le catalogue
        </Link>
      </div>

      {loading && <p className="center-box">Chargement de vos formations...</p>}
      {error && <p className="alert alert-error">{error}</p>}

      {!loading && !error && enrolledCourses.length === 0 && (
        <div className="card center-box">
          <h2>Vous n&apos;êtes inscrit à aucun cours</h2>
          <p className="muted">
            Parcourez le catalogue pour vous inscrire à votre première formation.
          </p>
          <Link to="/courses" className="btn btn-primary">
            Découvrir les cours
          </Link>
        </div>
      )}

      {!loading && !error && enrolledCourses.length > 0 && (
        <div className="courses-grid">
          {enrolledCourses.map(({ course, progress, currentModuleId }) => {
            const courseId = getId(course);
            const learnUrl = currentModuleId
              ? `/learn/${courseId}/modules/${currentModuleId}`
              : `/learn/${courseId}`;

            return (
              <div key={courseId} className="card course-card">
                <div className="badges-row">
                  {course.category && (
                    <span className="badge">{course.category}</span>
                  )}
                  {course.level && (
                    <span className="badge badge-outline">{course.level}</span>
                  )}
                </div>

                <h3>{course.title}</h3>
                <p className="muted">{course.description || ""}</p>

                <div className="section-block">
                  <span className="small-label">Progression</span>
                  <ProgressBar percent={progress} />
                </div>

                <div className="actions-row">
                  <Link to={learnUrl} className="btn btn-primary">
                    {progress === 100
                      ? "Revoir le cours"
                      : "Accéder au module courant"}
                  </Link>
                  <Link to={`/courses/${courseId}`} className="btn btn-secondary">
                    Fiche cours
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default LearnerDashboardPage;
