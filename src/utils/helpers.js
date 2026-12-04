/**
 * Small helper functions to read fields safely from API responses,
 * because Mongoose/Express responses can wrap data in different shapes
 * (e.g. { data: [...] } or { courses: [...] } or direct array [...]).
 */

export function getId(item) {
  return item?._id || item?.id || "";
}

export function extractArray(response, keys = []) {
  if (Array.isArray(response)) return response;
  if (!response || typeof response !== "object") return [];

  for (const key of keys) {
    if (Array.isArray(response[key])) return response[key];
    if (Array.isArray(response.data?.[key])) return response.data[key];
  }

  if (Array.isArray(response.data)) return response.data;
  return [];
}

export function extractObject(response, keys = []) {
  if (!response || typeof response !== "object") return null;

  for (const key of keys) {
    if (response[key] && typeof response[key] === "object") return response[key];
    if (response.data?.[key] && typeof response.data[key] === "object") {
      return response.data[key];
    }
  }

  if (response.data && typeof response.data === "object" && !Array.isArray(response.data)) {
    return response.data;
  }

  return response;
}

/**
 * Normalizes a module's status returned by the API into one of:
 * "completed" | "in_progress" | "accessible" | "locked"
 */
export function getModuleStatus(mod) {
  const rawStatus = (mod?.status || mod?.progressStatus || "").toLowerCase();

  if (rawStatus === "completed" || rawStatus === "done" || mod?.isCompleted || mod?.completed) {
    return "completed";
  }
  if (rawStatus === "locked" || mod?.isLocked === true || mod?.locked === true) {
    return "locked";
  }
  if (rawStatus === "in_progress" || rawStatus === "in-progress" || rawStatus === "current") {
    return "in_progress";
  }
  if (rawStatus === "accessible" || rawStatus === "unlocked" || rawStatus === "available") {
    return "accessible";
  }

  // Default fallback if backend only sends boolean flags
  if (mod?.isLocked === false || mod?.locked === false) {
    return "accessible";
  }

  return "accessible";
}

export function getProgressPercent(obj) {
  if (!obj || typeof obj !== "object") return 0;

  const raw =
    obj.progressPercentage ??
    obj.completionPercentage ??
    obj.progress ??
    obj.percentage;

  if (typeof raw === "number" && !Number.isNaN(raw)) {
    return Math.min(100, Math.max(0, Math.round(raw)));
  }

  if (typeof obj.completedResources === "number" && typeof obj.totalResources === "number" && obj.totalResources > 0) {
    return Math.round((obj.completedResources / obj.totalResources) * 100);
  }

  if (typeof obj.completedModules === "number" && typeof obj.totalModules === "number" && obj.totalModules > 0) {
    return Math.round((obj.completedModules / obj.totalModules) * 100);
  }

  return 0;
}

export function getTrainerName(course) {
  if (!course) return "Formateur";
  if (typeof course.trainer === "object" && course.trainer) {
    return course.trainer.name || course.trainer.fullName || course.trainer.email || "Formateur";
  }
  if (typeof course.instructor === "object" && course.instructor) {
    return course.instructor.name || course.instructor.fullName || "Formateur";
  }
  return course.trainerName || course.instructorName || "Formateur";
}

export function sortModulesByOrder(modules) {
  return [...modules].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
