import axios from 'axios';

// Use relative URLs so API calls work on any domain (preview, deployed, custom domain).
// The Kubernetes ingress routes /api/* to the backend automatically.
const API_URL = '';

const api = axios.create({
  baseURL: API_URL,
});

// Attach auth token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ewi_access_token');
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export { API_URL };
export default api;
