import { apiRequest } from "../api/apiClient";
import { extractArray, extractObject } from "../utils/helpers";

export async function getTrainerCourses(token, signal = null) {
  const response = await apiRequest("/api/trainer/courses", {
    method: "GET",
    token,
    signal,
  });
  return extractArray(response, ["courses"]);
}

export async function createCourse(courseData, token) {
  const response = await apiRequest("/api/courses", {
    method: "POST",
    body: courseData,
    token,
  });
  return extractObject(response, ["course"]);
}

export async function updateCourse(courseId, courseData, token) {
  const response = await apiRequest(`/api/courses/${courseId}`, {
    method: "PATCH",
    body: courseData,
    token,
  });
  return extractObject(response, ["course"]);
}

export async function publishCourse(courseId, token) {
  const response = await apiRequest(`/api/courses/${courseId}/publish`, {
    method: "PATCH",
    token,
  });
  return extractObject(response, ["course"]);
}

export async function unpublishCourse(courseId, token) {
  const response = await apiRequest(`/api/courses/${courseId}/unpublish`, {
    method: "PATCH",
    token,
  });
  return extractObject(response, ["course"]);
}

export async function createModule(courseId, moduleData, token) {
  const response = await apiRequest(`/api/courses/${courseId}/modules`, {
    method: "POST",
    body: moduleData,
    token,
  });
  return extractObject(response, ["module"]);
}

export async function updateModule(moduleId, moduleData, token) {
  const response = await apiRequest(`/api/modules/${moduleId}`, {
    method: "PATCH",
    body: moduleData,
    token,
  });
  return extractObject(response, ["module"]);
}

export async function createResource(moduleId, resourceData, token) {
  const response = await apiRequest(`/api/modules/${moduleId}/resources`, {
    method: "POST",
    body: resourceData,
    token,
  });
  return extractObject(response, ["resource"]);
}

/**
 * Upload a file resource (PDF, image, etc.) using multipart/form-data.
 */
export async function uploadResourceFile(moduleId, { file, title }, token) {
  const formData = new FormData();
  formData.append("file", file);
  if (title) {
    formData.append("title", title);
  }

  const response = await apiRequest(`/api/modules/${moduleId}/resources/upload`, {
    method: "POST",
    body: formData,
    token,
  });
  return extractObject(response, ["resource"]);
}

export async function getCourseLearners(courseId, token, signal = null) {
  const response = await apiRequest(`/api/trainer/courses/${courseId}/learners`, {
    method: "GET",
    token,
    signal,
  });
  return extractArray(response, ["learners", "enrollments"]);
}

export async function getLearnerProgress(courseId, learnerId, token, signal = null) {
  const response = await apiRequest(
    `/api/trainer/courses/${courseId}/learners/${learnerId}/progress`,
    {
      method: "GET",
      token,
      signal,
    }
  );
  return extractObject(response, ["progress"]);
}
