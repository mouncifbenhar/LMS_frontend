import { apiRequest } from "../api/apiClient";
import { extractObject } from "../utils/helpers";

export async function loginRequest(email, password) {
  const response = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });

  const token =
    response?.token ||
    response?.accessToken ||
    response?.data?.token ||
    response?.data?.accessToken ||
    null;

  const user = response?.user || response?.data?.user || null;

  return { token, user };
}

export async function registerRequest({ name, email, password, role }) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: { name, email, password, role },
  });
}

export async function getMeRequest(token, signal = null) {
  const response = await apiRequest("/api/auth/me", {
    method: "GET",
    token,
    signal,
  });

  return extractObject(response, ["user"]);
}
