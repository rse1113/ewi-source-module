import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API });

// Persistent anonymous user id for saved sourcing & bookmarks
export function getUserId() {
    let uid = localStorage.getItem("ewi_user_id");
    if (!uid) {
        uid = (crypto.randomUUID && crypto.randomUUID()) ||
            `u_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem("ewi_user_id", uid);
    }
    return uid;
}
