import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

// Plain axios instance — no withCredentials so that CORS wildcard origins are OK.
// Auth is delivered via Authorization: Bearer <token>, taken from localStorage.
export const api = axios.create({ baseURL: API });

const TOKEN_KEY = "ewi_session_token";

export function getSessionToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function setSessionToken(token) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
}

api.interceptors.request.use((config) => {
    const token = getSessionToken();
    if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Anonymous (pre-auth) user id — persists in localStorage and is merged into
// the authenticated account on first login.
export function getUserId() {
    let uid = localStorage.getItem("ewi_user_id");
    if (!uid) {
        uid = (crypto.randomUUID && crypto.randomUUID()) ||
            `u_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem("ewi_user_id", uid);
    }
    return uid;
}

export function clearAnonymousUser() {
    localStorage.removeItem("ewi_user_id");
}
