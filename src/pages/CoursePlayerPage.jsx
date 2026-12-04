import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { API_BASE_URL, isAbortError } from "../api/apiClient";
import {
  getCourseById,
  getCourseModules,
  getCourseResume,
} from "../services/courseService";
import {
  getModuleResources,
  getResourceContent,
  completeResource,
  downloadResourceFile,
} from "../services/learningService";
import {
  getId,
  getModuleStatus,
  getProgressPercent,
  sortModulesByOrder,
} from "../utils/helpers";
import ProgressBar from "../components/ProgressBar";

const STATUS_LABELS = {
  completed: "Terminé",
  in_progress: "En cours",
  accessible: "Accessible",
  locked: "Verrouillé",
};

function mergeModuleStatuses(modules, resume) {
  const resumeModules = Array.isArray(resume?.modules) ? resume.modules : [];
  if (resumeModules.length === 0) {
    return modules;
  }

  const statusMap = new Map();
  resumeModules.forEach((rm) => {
    statusMap.set(getId(rm), rm);
  });

  return modules.map((mod) => {
    const match = statusMap.get(getId(mod));
    return match ? { ...mod, ...match } : mod;
  });
}

function CoursePlayerPage() {
  const { courseId, moduleId } = useParams();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [courseProgress, setCourseProgress] = useState(0);
  const [suggestedModuleId, setSuggestedModuleId] = useState("");

  const [loadingCourse, setLoadingCourse] = useState(true);
  const [courseError, setCourseError] = useState("");

  const [resources, setResources] = useState([]);
  const [loadingResources, setLoadingResources] = useState(false);
  const [resourcesError, setResourcesError] = useState("");
  const [moduleBlockedByApi, setModuleBlockedByApi] = useState(false);

  // Store loaded text content per resourceId when fetched via /content
  const [loadedContents, setLoadedContents] = useState({});
  const [completingId, setCompletingId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // Incrementing this reloads modules, progress and resources after completion
  const [reloadKey, setReloadKey] = useState(0);

  // 1. Load course details, ordered modules with statuses, and resume progress
  useEffect(() => {
    if (!courseId || !token) return;

    const controller = new AbortController();

    async function loadCourseContext() {
      setLoadingCourse(true);
      setCourseError("");

      try {
        const [courseData, rawModules, resumeData] = await Promise.all([
          getCourseById(courseId, token, controller.signal),
          getCourseModules(courseId, token, controller.signal),
          getCourseResume(courseId, token, controller.signal),
        ]);

        const merged = sortModulesByOrder(mergeModuleStatuses(rawModules, resumeData));
        setCourse(courseData);
        setModules(merged);

        // Compute progress % from resume API (or fallback to completed modules ratio)
        let percent = getProgressPercent(resumeData);
        if (percent === 0 && merged.length > 0) {
          const completedCount = merged.filter(
            (m) => getModuleStatus(m) === "completed"
          ).length;
          percent = Math.round((completedCount / merged.length) * 100);
        }
        setCourseProgress(percent);

        // Determine current/recommended unlocked module
        const resumeModId =
          resumeData?.currentModuleId ||
          resumeData?.nextModuleId ||
          resumeData?.moduleId ||
          getId(resumeData?.currentModule) ||
          getId(resumeData?.nextModule) ||
          "";

        const firstUnlocked =
          merged.find((m) => getModuleStatus(m) === "in_progress") ||
          merged.find((m) => getModuleStatus(m) === "accessible") ||
          merged.find((m) => getModuleStatus(m) !== "locked") ||
          merged[0];

        const fallbackId = resumeModId || (firstUnlocked ? getId(firstUnlocked) : "");
        setSuggestedModuleId(fallbackId);

        // If user opened /learn/:courseId without :moduleId, redirect to current module
        if (!moduleId && fallbackId) {
          navigate(`/learn/${courseId}/modules/${fallbackId}`, { replace: true });
        }
      } catch (err) {
        if (isAbortError(err)) return;
        setCourseError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingCourse(false);
        }
      }
    }

    loadCourseContext();

    return () => controller.abort();
  }, [courseId, token, moduleId, navigate, reloadKey]);

  const currentIndex = modules.findIndex((m) => getId(m) === moduleId);
  const currentModule = currentIndex >= 0 ? modules[currentIndex] : null;
  const currentStatus = currentModule ? getModuleStatus(currentModule) : null;
  const isLocked = currentStatus === "locked";

  const nextModule =
    currentIndex >= 0 && currentIndex + 1 < modules.length
      ? modules[currentIndex + 1]
      : null;
  const isNextUnlocked = nextModule && getModuleStatus(nextModule) !== "locked";

  // 2. Load resources for the selected unlocked module
  useEffect(() => {
    if (!moduleId || !token || loadingCourse || isLocked) {
      return;
    }

    const controller = new AbortController();

    async function loadResources() {
      setLoadingResources(true);
      setResourcesError("");
      setModuleBlockedByApi(false);

      try {
        const list = await getModuleResources(moduleId, token, controller.signal);
        setResources(list);
      } catch (err) {
        if (isAbortError(err)) return;
        // Backend enforces sequential lock with 403 -> show locked state
        if (err.status === 403) {
          setModuleBlockedByApi(true);
        } else {
          setResourcesError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingResources(false);
        }
      }
    }

    loadResources();

    return () => controller.abort();
  }, [moduleId, token, loadingCourse, isLocked, reloadKey]);

  const handleLoadContent = async (resourceId) => {
    setActionError("");
    try {
      const data = await getResourceContent(resourceId, token);
      const text =
        data?.content ||
        data?.text ||
        (typeof data === "string" ? data : JSON.stringify(data, null, 2));
      setLoadedContents((prev) => ({ ...prev, [resourceId]: text }));
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleDownload = async (resource) => {
    const resourceId = getId(resource);
    setActionError("");

    try {
      const blob = await downloadResourceFile(resourceId, token);
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = resource.originalName || resource.fileName || resource.title || "resource";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleCompleteResource = async (resourceId) => {
    setCompletingId(resourceId);
    setActionMessage("");
    setActionError("");

    try {
      await completeResource(resourceId, token);
      setActionMessage("Ressource marquée comme terminée ! Progression mise à jour.");
      // Refresh modules, statuses, progress bar, and resources from server
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setCompletingId(null);
    }
  };

  if (loadingCourse && !course) {
    return <p className="center-box">Chargement de l&apos;espace d&apos;apprentissage...</p>;
  }

  if (courseError) {
    return (
      <div className="card">
        <p className="alert alert-error">{courseError}</p>
        <div className="actions-row">
          <Link to={`/courses/${courseId}`} className="btn btn-primary">
            Voir la fiche du cours
          </Link>
          <Link to="/dashboard" className="btn btn-secondary">
            Retour au tableau de bord
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Top Bar with course title and live progress */}
      <div className="card player-header">
        <div>
          <Link to="/dashboard" className="back-link">
            &larr; Retour au tableau de bord
          </Link>
          <h1>{course?.title || "Formation"}</h1>
        </div>
        <div className="player-progress-box">
          <span className="small-label">Progression globale</span>
          <ProgressBar percent={courseProgress} />
        </div>
      </div>

      <div className="player-layout">
        {/* Left Sidebar: Modules list with real API statuses */}
        <aside className="card player-sidebar">
          <h2>Modules</h2>
          {modules.length === 0 ? (
            <p className="muted">Aucun module disponible.</p>
          ) : (
            <ul className="sidebar-modules">
              {modules.map((mod, idx) => {
                const id = getId(mod);
                const status = getModuleStatus(mod);
                const modLocked = status === "locked";
                const isActive = id === moduleId;

                return (
                  <li
                    key={id}
                    className={`sidebar-module-item ${isActive ? "is-active" : ""} status-${status}`}
                  >
                    {modLocked ? (
                      <div className="module-locked-row" title="Terminez le module précédent pour débloquer">
                        <span>
                          🔒 {mod.order ?? idx + 1}. {mod.title}
                        </span>
                        <span className={`status-pill status-${status}`}>
                          {STATUS_LABELS[status]}
                        </span>
                      </div>
                    ) : (
                      <Link
                        to={`/learn/${courseId}/modules/${id}`}
                        className="module-link-row"
                      >
                        <span>
                          {status === "completed" ? "✅ " : ""}
                          {mod.order ?? idx + 1}. {mod.title}
                        </span>
                        <span className={`status-pill status-${status}`}>
                          {STATUS_LABELS[status]}
                        </span>
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Right Main Area: Selected Module Content */}
        <section className="card player-main">
          {!moduleId && <p className="muted">Sélectionnez un module pour commencer.</p>}

          {moduleId && (isLocked || moduleBlockedByApi) && (
            <div className="locked-notice center-box">
              <h2>🔒 Module verrouillé</h2>
              <p>
                Vous devez d&apos;abord terminer le module précédent pour accéder à ce contenu.
              </p>
              {suggestedModuleId && suggestedModuleId !== moduleId && (
                <Link
                  to={`/learn/${courseId}/modules/${suggestedModuleId}`}
                  className="btn btn-primary"
                >
                  Aller au module accessible
                </Link>
              )}
            </div>
          )}

          {moduleId && !isLocked && !moduleBlockedByApi && (
            <>
              <div className="module-header">
                <h2>{currentModule?.title || "Module"}</h2>
                {currentStatus && (
                  <span className={`status-pill status-${currentStatus}`}>
                    {STATUS_LABELS[currentStatus]}
                  </span>
                )}
              </div>

              {currentModule?.description && (
                <p className="muted">{currentModule.description}</p>
              )}

              {actionMessage && <p className="alert alert-success">{actionMessage}</p>}
              {actionError && <p className="alert alert-error">{actionError}</p>}

              {loadingResources && <p>Chargement des ressources...</p>}
              {resourcesError && <p className="alert alert-error">{resourcesError}</p>}

              {!loadingResources && !resourcesError && resources.length === 0 && (
                <p className="muted">Aucune ressource dans ce module pour le moment.</p>
              )}

              <div className="resources-list">
                {resources.map((resource) => {
                  const resId = getId(resource);
                  const resType = (resource.type || "text").toLowerCase();
                  const isDone =
                    resource.completed === true ||
                    resource.isCompleted === true ||
                    resource.status === "completed";
                  const textContent = loadedContents[resId] ?? resource.content;
                  const fileUrl = resource.fileUrl || resource.url || "";
                  const isFileResource =
                    Boolean(resource.filePath || resource.fileName || resource.originalName) ||
                    ["pdf", "file", "image", "document"].includes(resType);

                  return (
                    <div key={resId} className="resource-card">
                      <div className="resource-header">
                        <div>
                          <h3>{resource.title || "Ressource"}</h3>
                          <span className="badge badge-outline">{resType}</span>
                        </div>
                        {isDone && (
                          <span className="status-pill status-completed">
                            ✓ Terminé
                          </span>
                        )}
                      </div>

                      {/* Text / Article content */}
                      {textContent && (resType === "text" || resType === "article" || !fileUrl) && (
                        <div className="resource-content">{textContent}</div>
                      )}

                      {/* If text resource content is not inline, allow fetching via /content */}
                      {!textContent && !isFileResource && !fileUrl && (
                        <button
                          onClick={() => handleLoadContent(resId)}
                          className="btn btn-secondary btn-sm"
                        >
                          Afficher le contenu
                        </button>
                      )}

                      {/* External link */}
                      {resType === "link" && (fileUrl || textContent) && (
                        <p>
                          <a
                            href={fileUrl || textContent}
                            target="_blank"
                            rel="noreferrer"
                            className="external-link"
                          >
                            Ouvrir le lien externe &rarr;
                          </a>
                        </p>
                      )}

                      {/* Video resource */}
                      {resType === "video" && (fileUrl || textContent) && (
                        <div className="section-block">
                          <a
                            href={fileUrl || textContent}
                            target="_blank"
                            rel="noreferrer"
                            className="external-link"
                          >
                            Regarder la vidéo &rarr;
                          </a>
                        </div>
                      )}

                      {/* Image preview if public path is available */}
                      {resType === "image" && fileUrl && (
                        <img
                          src={fileUrl.startsWith("http") ? fileUrl : `${API_BASE_URL}${fileUrl}`}
                          alt={resource.title || "Illustration"}
                          className="resource-image"
                        />
                      )}

                      {/* Actions row: download file + mark as completed */}
                      <div className="actions-row">
                        {isFileResource && (
                          <button
                            onClick={() => handleDownload(resource)}
                            className="btn btn-secondary btn-sm"
                          >
                            Télécharger le fichier
                          </button>
                        )}

                        <button
                          onClick={() => handleCompleteResource(resId)}
                          className="btn btn-success btn-sm"
                          disabled={isDone || completingId === resId}
                        >
                          {isDone
                            ? "Déjà terminé"
                            : completingId === resId
                              ? "Validation..."
                              : "Marquer comme terminé"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Next module shortcut once unlocked */}
              {nextModule && (
                <div className="next-module-bar">
                  {isNextUnlocked ? (
                    <Link
                      to={`/learn/${courseId}/modules/${getId(nextModule)}`}
                      className="btn btn-primary"
                    >
                      Passer au module suivant : {nextModule.title} &rarr;
                    </Link>
                  ) : (
                    <span className="muted">
                      🔒 Terminez toutes les ressources de ce module pour débloquer :{" "}
                      <strong>{nextModule.title}</strong>
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default CoursePlayerPage;
