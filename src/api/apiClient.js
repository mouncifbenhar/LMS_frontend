import axios from "axios";

// Base URL comes from .env (VITE_API_URL) or defaults to the Postman backend URL
export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3101";

const api = axios.create({
  baseURL: API_BASE_URL,
});

/**
 * Small helper to check if an error came from AbortController.abort().
 * We ignore aborted requests so switching pages does not show fake errors.
 */
export function isAbortError(error) {
  return (
    error?.name === "CanceledError" ||
    error?.name === "AbortError" ||
    error?.code === "ERR_CANCELED"
  );
}

/**
 * Helper to call the backend API.
 * Supports JSON bodies, FormData uploads, Bearer tokens, AbortController signal,
 * and blob responses (for file downloads).
 */
export async function apiRequest(
  endpoint,
  { method = "GET", body = null, token = null, signal = null, responseType = "json" } = {}
) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Only set JSON content-type when body is NOT FormData.
  // For FormData, the browser sets "multipart/form-data; boundary=..." automatically.
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await api({
      url: endpoint,
      method,
      headers,
      data: body,
      signal,
      responseType,
    });

    return response.data;
  } catch (error) {
    // Re-throw abort errors as-is so callers can ignore them cleanly
    if (isAbortError(error)) {
      throw error;
    }

    const status = error.response?.status;
    const serverMessage =
      error.response?.data?.message || error.response?.data?.error;

    const err = new Error(
      serverMessage || "Une erreur est survenue. Veuillez réessayer."
    );
    err.status = status;
    throw err;
  }
}
