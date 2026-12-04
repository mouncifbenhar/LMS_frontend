import { apiRequest } from "../api/apiClient";
import { extractArray, extractObject } from "../utils/helpers";

export async function getAllCourses(token = null, signal = null) {
  const response = await apiRequest("/api/courses", {
    method: "GET",
    token,
    signal,
  });
  return extractArray(response, ["courses"]);
}

export async function getCourseById(courseId, token = null, signal = null) {
  const response = await apiRequest(`/api/courses/${courseId}`, {
    method: "GET",
    token,
    signal,
  });
  return extractObject(response, ["course"]);
}

export async function getCourseModules(courseId, token = null, signal = null) {
  const response = await apiRequest(`/api/courses/${courseId}/modules`, {
    method: "GET",
    token,
    signal,
  });
  return extractArray(response, ["modules"]);
}

export async function enrollInCourse(courseId, token) {
  return apiRequest(`/api/courses/${courseId}/enroll`, {
    method: "POST",
    token,
  });
}

export async function cancelEnrollment(courseId, token) {
  return apiRequest(`/api/courses/${courseId}/enroll`, {
    method: "DELETE",
    token,
  });
}

export async function getCourseResume(courseId, token, signal = null) {
  const response = await apiRequest(`/api/courses/${courseId}/resume`, {
    method: "GET",
    token,
    signal,
  });
  return extractObject(response, ["resume", "progress"]);
}
