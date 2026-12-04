import { useState, useEffect, useRef } from "react";
import { Link, useParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { isAbortError } from "../api/apiClient";
import { getCourseById, getCourseModules } from "../services/courseService";
import { getModuleResources } from "../services/learningService";
import {
  createModule,
  updateModule,
  createResource,
  uploadResourceFile,
} from "../services/trainerService";
import { getId, sortModulesByOrder } from "../utils/helpers";

function CourseBuilderPage() {
  const { courseId } = useParams();
  const { token } = useAuth();

  const [course, setCourse] = useState(null);
  const [modules, setModules] = useState([]);
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [resources, setResources] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingResources, setLoadingResources] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // Module form (create or edit)
  const [editingModuleId, setEditingModuleId] = useState(null);
  const [modTitle, setModTitle] = useState("");
  const [modDescription, setModDescription] = useState("");
  const [modOrder, setModOrder] = useState(1);
  const [savingModule, setSavingModule] = useState(false);

  // Text/Video/Link Resource form
  const [resTitle, setResTitle] = useState("");
  const [resType, setResType] = useState("text");
  const [resContent, setResContent] = useState("");
  const [savingResource, setSavingResource] = useState(false);

  // File Upload form (multipart/form-data)
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const [modulesReloadKey, setModulesReloadKey] = useState(0);
  const [resourcesReloadKey, setResourcesReloadKey] = useState(0);

  // 1. Load course info + ordered modules
  useEffect(() => {
    if (!courseId || !token) return;

    const controller = new AbortController();

    async function loadCourseAndModules() {
      setLoading(true);
      setError("");

      try {
        const [courseData, modulesData] = await Promise.all([
          getCourseById(courseId, token, controller.signal),
          getCourseModules(courseId, token, controller.signal),
        ]);

        const ordered = sortModulesByOrder(modulesData);
        setCourse(courseData);
        setModules(ordered);
        setModOrder(ordered.length + 1);

        // Select the first module automatically if none is selected
        setSelectedModuleId((prev) => {
          if (prev && ordered.some((m) => getId(m) === prev)) return prev;
          return ordered[0] ? getId(ordered[0]) : "";
        });
      } catch (err) {
        if (isAbortError(err)) return;
        setError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadCourseAndModules();

    return () => controller.abort();
  }, [courseId, token, modulesReloadKey]);

  // 2. Load resources whenever selectedModuleId changes
  useEffect(() => {
    if (!selectedModuleId || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadResources() {
      setLoadingResources(true);
      try {
        const list = await getModuleResources(
          selectedModuleId,
          token,
          controller.signal
        );
        setResources(list);
      } catch (err) {
        if (isAbortError(err)) return;
        setActionError(err.message);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingResources(false);
        }
      }
    }

    loadResources();

    return () => controller.abort();
  }, [selectedModuleId, token, resourcesReloadKey]);

  const resetModuleForm = () => {
    setEditingModuleId(null);
    setModTitle("");
    setModDescription("");
    setModOrder(modules.length + 1);
  };

  const handleEditModule = (mod) => {
    setEditingModuleId(getId(mod));
    setModTitle(mod.title || "");
    setModDescription(mod.description || "");
    setModOrder(mod.order ?? 1);
    setMessage("");
    setActionError("");
  };

  const handleSaveModule = async (e) => {
    e.preventDefault();
    setMessage("");
    setActionError("");

    if (!modTitle.trim()) {
      setActionError("Le titre du module est obligatoire.");
      return;
    }

    setSavingModule(true);

    try {
      const payload = {
        title: modTitle.trim(),
        description: modDescription.trim(),
        order: Number(modOrder) || modules.length + 1,
      };

      if (editingModuleId) {
        await updateModule(editingModuleId, payload, token);
        setMessage("Module modifié avec succès.");
      } else {
        const created = await createModule(courseId, payload, token);
        setMessage("Module ajouté avec succès.");
        if (getId(created)) {
          setSelectedModuleId(getId(created));
        }
      }

      resetModuleForm();
      setModulesReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingModule(false);
    }
  };

  const handleMoveModule = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= modules.length) return;

    const currentMod = modules[index];
    const swapMod = modules[targetIndex];
    const currentOrder = currentMod.order ?? index + 1;
    const swapOrder = swapMod.order ?? targetIndex + 1;

    setMessage("");
    setActionError("");

    try {
      await Promise.all([
        updateModule(getId(currentMod), { order: swapOrder }, token),
        updateModule(getId(swapMod), { order: currentOrder }, token),
      ]);
      setMessage("Ordre des modules mis à jour.");
      setModulesReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
  };

  const handleCreateResource = async (e) => {
    e.preventDefault();
    if (!selectedModuleId) return;

    setMessage("");
    setActionError("");

    if (!resTitle.trim() || !resContent.trim()) {
      setActionError("Le titre et le contenu de la ressource sont obligatoires.");
      return;
    }

    setSavingResource(true);

    try {
      await createResource(
        selectedModuleId,
        {
          title: resTitle.trim(),
          type: resType,
          content: resContent.trim(),
        },
        token
      );
      setResTitle("");
      setResContent("");
      setResType("text");
      setMessage("Ressource ajoutée avec succès.");
      setResourcesReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSavingResource(false);
    }
  };

  const handleUploadFile = async (e) => {
    e.preventDefault();
    if (!selectedModuleId) return;

    setMessage("");
    setActionError("");

    if (!uploadFile) {
      setActionError("Veuillez sélectionner un fichier à uploader.");
      return;
    }

    setUploading(true);

    try {
      await uploadResourceFile(
        selectedModuleId,
        {
          file: uploadFile,
          title: uploadTitle.trim() || uploadFile.name,
        },
        token
      );

      setUploadTitle("");
      setUploadFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setMessage("Fichier uploadé avec succès !");
      setResourcesReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setUploading(false);
    }
  };

  if (loading && !course) {
    return <p className="center-box">Chargement du constructeur de cours...</p>;
  }

  if (error) {
    return (
      <div className="card">
        <p className="alert alert-error">{error}</p>
        <Link to="/trainer/courses" className="btn btn-secondary">
          Retour à mes cours
        </Link>
      </div>
    );
  }

  const selectedModule = modules.find((m) => getId(m) === selectedModuleId);

  return (
    <div>
      <Link to="/trainer/courses" className="back-link">
        &larr; Retour à mes cours
      </Link>

      <div className="page-header">
        <div>
          <h1>Constructeur de cours : {course?.title}</h1>
          <p className="muted">
            Organisez les modules dans l&apos;ordre et ajoutez des ressources pédagogiques.
          </p>
        </div>
        <Link
          to={`/trainer/courses/${courseId}/learners`}
          className="btn btn-secondary"
        >
          Voir les apprenants
        </Link>
      </div>

      {message && <p className="alert alert-success">{message}</p>}
      {actionError && <p className="alert alert-error">{actionError}</p>}

      <div className="builder-layout">
        {/* Left Column: Modules list + Create/Edit Module form */}
        <div className="builder-col">
          <div className="card">
            <h2>Modules ({modules.length})</h2>

            {modules.length === 0 ? (
              <p className="muted">Aucun module pour le moment. Créez-en un ci-dessous.</p>
            ) : (
              <ul className="builder-modules-list">
                {modules.map((mod, idx) => {
                  const id = getId(mod);
                  const isSelected = id === selectedModuleId;

                  return (
                    <li
                      key={id}
                      className={`builder-module-item ${isSelected ? "is-active" : ""}`}
                    >
                      <button
                        type="button"
                        className="module-select-btn"
                        onClick={() => setSelectedModuleId(id)}
                      >
                        <strong>
                          {mod.order ?? idx + 1}. {mod.title}
                        </strong>
                        {mod.description && (
                          <span className="muted small-text">{mod.description}</span>
                        )}
                      </button>

                      <div className="actions-row">
                        <button
                          type="button"
                          onClick={() => handleMoveModule(idx, -1)}
                          disabled={idx === 0}
                          className="btn btn-secondary btn-sm"
                          title="Monter"
                        >
                          &uarr;
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveModule(idx, 1)}
                          disabled={idx === modules.length - 1}
                          className="btn btn-secondary btn-sm"
                          title="Descendre"
                        >
                          &darr;
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditModule(mod)}
                          className="btn btn-secondary btn-sm"
                        >
                          Modifier
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <h3>{editingModuleId ? "Modifier le module" : "Ajouter un module"}</h3>

            <form onSubmit={handleSaveModule} className="form">
              <div className="form-group">
                <label htmlFor="mod-title">Titre du module</label>
                <input
                  id="mod-title"
                  type="text"
                  value={modTitle}
                  onChange={(e) => setModTitle(e.target.value)}
                  placeholder="Ex: Module 1 — Les bases"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="mod-desc">Description</label>
                <textarea
                  id="mod-desc"
                  rows={2}
                  value={modDescription}
                  onChange={(e) => setModDescription(e.target.value)}
                  placeholder="Description courte du module..."
                />
              </div>

              <div className="form-group">
                <label htmlFor="mod-order">Ordre</label>
                <input
                  id="mod-order"
                  type="number"
                  min={1}
                  value={modOrder}
                  onChange={(e) => setModOrder(e.target.value)}
                />
              </div>

              <div className="actions-row">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingModule}
                >
                  {savingModule
                    ? "Enregistrement..."
                    : editingModuleId
                      ? "Mettre à jour"
                      : "Ajouter le module"}
                </button>
                {editingModuleId && (
                  <button
                    type="button"
                    onClick={resetModuleForm}
                    className="btn btn-secondary"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Selected Module Resources + Add Resource / Upload File forms */}
        <div className="builder-col">
          <div className="card">
            <h2>
              Ressources{" "}
              {selectedModule ? `— ${selectedModule.title}` : ""}
            </h2>

            {!selectedModuleId && (
              <p className="muted">
                Sélectionnez un module à gauche pour gérer ses ressources.
              </p>
            )}

            {selectedModuleId && loadingResources && (
              <p>Chargement des ressources...</p>
            )}

            {selectedModuleId && !loadingResources && resources.length === 0 && (
              <p className="muted">Aucune ressource dans ce module pour le moment.</p>
            )}

            {selectedModuleId && !loadingResources && resources.length > 0 && (
              <ul className="resources-simple-list">
                {resources.map((res) => (
                  <li key={getId(res)} className="resource-row">
                    <div>
                      <strong>{res.title || res.originalName || "Ressource"}</strong>
                      <span className="badge badge-outline">{res.type || "file"}</span>
                    </div>
                    {res.content && (
                      <p className="muted small-text">{res.content}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {selectedModuleId && (
            <>
              {/* Form 1: Add Text / Video / Link Resource */}
              <div className="card">
                <h3>Ajouter une ressource (Texte, Vidéo ou Lien)</h3>
                <form onSubmit={handleCreateResource} className="form">
                  <div className="form-group">
                    <label htmlFor="res-title">Titre</label>
                    <input
                      id="res-title"
                      type="text"
                      value={resTitle}
                      onChange={(e) => setResTitle(e.target.value)}
                      placeholder="Ex: Introduction aux hooks React"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="res-type">Type</label>
                    <select
                      id="res-type"
                      value={resType}
                      onChange={(e) => setResType(e.target.value)}
                    >
                      <option value="text">Article / Texte (text)</option>
                      <option value="video">Vidéo (video)</option>
                      <option value="link">Lien externe (link)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="res-content">
                      {resType === "text" ? "Contenu" : "URL de la ressource"}
                    </label>
                    <textarea
                      id="res-content"
                      rows={3}
                      value={resContent}
                      onChange={(e) => setResContent(e.target.value)}
                      placeholder={
                        resType === "text"
                          ? "Écrivez le contenu pédagogique ici..."
                          : "https://..."
                      }
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={savingResource}
                  >
                    {savingResource ? "Ajout..." : "Ajouter la ressource"}
                  </button>
                </form>
              </div>

              {/* Form 2: Upload File via multipart/form-data */}
              <div className="card">
                <h3>Uploader un fichier (PDF, Image, Document)</h3>
                <form onSubmit={handleUploadFile} className="form">
                  <div className="form-group">
                    <label htmlFor="upload-title">Titre (optionnel)</label>
                    <input
                      id="upload-title"
                      type="text"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder="Ex: Support de cours PDF"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="upload-file">Fichier</label>
                    <input
                      id="upload-file"
                      ref={fileInputRef}
                      type="file"
                      onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-success"
                    disabled={uploading}
                  >
                    {uploading ? "Upload en cours..." : "Uploader le fichier"}
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CourseBuilderPage;
