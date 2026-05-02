import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

// withCredentials: true so the httpOnly session_token cookie is sent on requests
export const api = axios.create({
    baseURL: API,
    withCredentials: true,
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
