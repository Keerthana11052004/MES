// api.js - Centralized API configuration
import axios from 'axios';

// Get configuration from environment variables
const FRONTEND_PORT = import.meta.env.VITE_FRONTEND_PORT || '3000';
const BACKEND_PORT = import.meta.env.VITE_BACKEND_PORT || '5000';
const APP_PREFIX = import.meta.env.VITE_APP_PREFIX || '';

// Construct the base URL for API calls
const BASE_URL = `http://localhost:${BACKEND_PORT}${APP_PREFIX}`;

// Create an axios instance with default configuration
const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true
});

// Add request interceptor to log requests (optional)
api.interceptors.request.use(
  (config) => {
    console.log('API Request:', config);
    return config;
  },
  (error) => {
    console.log('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor to log responses (optional)
api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response);
    return response;
  },
  (error) => {
    console.log('API Response Error:', error);
    return Promise.reject(error);
  }
);

export default api;
export { BASE_URL, APP_PREFIX };