import { useState, useEffect } from "react";
import { Link, useParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { isAbortError } from "../api/apiClient";
import { getCourseById } from "../services/courseService";
import {
  getCourseLearners,
  getLearnerProgress,
} from "../services/trainerService";
import { getId, getProgressPercent } from "../utils/helpers";
import ProgressBar from "../components/ProgressBar";

function normalizeLearner(item) {
  const userObj = item.learner || item.user || item;
  return {
    id: getId(userObj) || item.learnerId || item.userId || getId(item),
    name: userObj?.name || userObj?.fullName || "Apprenant",
    email: userObj?.email || "-",
    enrolledAt: item.enrolledAt || item.createdAt || null,
    progress: getProgressPercent(item),
  };
}

function CourseLearnersPage() {
  const { courseId } = useParams();
  const { token } = useAuth();

  const [course, setCourse] = useState(null);
  const [learners, setLearners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedLearner, setSelectedLearner] = useState(null);
  const [learnerDetail, setLearnerDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState("");

  // 1. Load course details and enrolled learners
  useEffect(() => {
    if (!courseId || !token) return;

    const controller = new AbortController();

    async function loadLearners() {
      setLoading(true);
      setError("");

      try {
        const [courseData, learnersData] = await Promise.all([
          getCourseById(courseId, token, controller.signal),
          getCourseLearners(courseId, token, controller.signal),
        ]);

        setCourse(courseData);
        setLearners(learnersData.map(normalizeLearner));
      } catch (err) {
        if (isAbortError(err)) return;
        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadLearners();

    return () => controller.abort();
  }, [courseId, token]);

  // 2. Load detailed progress for the selected learner
  useEffect(() => {
    if (!courseId || !selectedLearner?.id || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadDetail() {
      setLoadingDetail(true);
      setDetailError("");
      setLearnerDetail(null);

      try {
        const detail = await getLearnerProgress(
          courseId,
          selectedLearner.id,
          token,
          controller.signal
        );
        setLearnerDetail(detail);
      } catch (err) {
        if (isAbortError(err)) return;
        setDetailError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingDetail(false);
        }
      }
    }

    loadDetail();

    return () => controller.abort();
  }, [courseId, selectedLearner, token]);

  if (loading) {
    return <p className="center-box">Chargement des apprenants inscrits...</p>;
  }

  return (
    <div>
      <Link to="/trainer/courses" className="back-link">
        &larr; Retour à mes cours
      </Link>

      <div className="page-header">
        <div>
          <h1>Apprenants inscrits — {course?.title || "Cours"}</h1>
          <p className="muted">
            Consultez la liste des inscrits et suivez leur taux de progression.
          </p>
        </div>
        <Link
          to={`/trainer/courses/${courseId}/builder`}
          className="btn btn-secondary"
        >
          Gérer les modules
        </Link>
      </div>

      {error && <p className="alert alert-error">{error}</p>}

      {!error && learners.length === 0 && (
        <div className="card center-box">
          <p className="muted">Aucun apprenant n&apos;est encore inscrit à ce cours.</p>
        </div>
      )}

      {!error && learners.length > 0 && (
        <div className="card">
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Email</th>
                  <th>Progression</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {learners.map((learner) => (
                  <tr key={learner.id}>
                    <td>
                      <strong>{learner.name}</strong>
                    </td>
                    <td>{learner.email}</td>
                    <td style={{ minWidth: "180px" }}>
                      <ProgressBar percent={learner.progress} />
                    </td>
                    <td>
                      <button
                        onClick={() => setSelectedLearner(learner)}
                        className="btn btn-secondary btn-sm"
                      >
                        Voir le détail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Learner Detailed Progress Panel */}
      {selectedLearner && (
        <div className="card">
          <div className="page-header">
            <h2>Progression détaillée : {selectedLearner.name}</h2>
            <button
              onClick={() => {
                setSelectedLearner(null);
                setLearnerDetail(null);
              }}
              className="btn btn-secondary btn-sm"
            >
              Fermer
            </button>
          </div>

          {loadingDetail && <p>Chargement du détail de progression...</p>}
          {detailError && <p className="alert alert-error">{detailError}</p>}

          {!loadingDetail && !detailError && learnerDetail && (
            <div>
              <div className="section-block">
                <span className="small-label">Avancement global</span>
                <ProgressBar percent={getProgressPercent(learnerDetail)} />
              </div>

              {typeof learnerDetail.completedResources === "number" &&
                typeof learnerDetail.totalResources === "number" && (
                  <p>
                    Ressources terminées :{" "}
                    <strong>
                      {learnerDetail.completedResources} / {learnerDetail.totalResources}
                    </strong>
                  </p>
                )}

              {Array.isArray(learnerDetail.modules) &&
                learnerDetail.modules.length > 0 && (
                  <ul className="resources-simple-list">
                    {learnerDetail.modules.map((mod, idx) => (
                      <li key={getId(mod) || idx} className="resource-row">
                        <span>
                          <strong>{mod.title || `Module ${idx + 1}`}</strong>
                        </span>
                        <span className="badge badge-outline">
                          {mod.status ||
                            (mod.completed ? "completed" : "in_progress")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default CourseLearnersPage;
