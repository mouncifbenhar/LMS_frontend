import { apiRequest } from "../api/apiClient";
import { extractArray, extractObject } from "../utils/helpers";

export async function getModuleResources(moduleId, token = null, signal = null) {
  const response = await apiRequest(`/api/modules/${moduleId}/resources`, {
    method: "GET",
    token,
    signal,
  });
  return extractArray(response, ["resources"]);
}

export async function getResourceContent(resourceId, token, signal = null) {
  const response = await apiRequest(`/api/resources/${resourceId}/content`, {
    method: "GET",
    token,
    signal,
  });
  return extractObject(response, ["resource"]);
}

export async function completeResource(resourceId, token) {
  return apiRequest(`/api/resources/${resourceId}/complete`, {
    method: "POST",
    token,
  });
}

export async function downloadResourceFile(resourceId, token) {
  return apiRequest(`/api/resources/${resourceId}/download`, {
    method: "GET",
    token,
    responseType: "blob",
  });
}
