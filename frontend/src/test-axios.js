// Test axios configuration
import axios from 'axios';

// Add request interceptor to log requests
axios.interceptors.request.use(
  (config) => {
    console.log('Axios Request:', config);
    return config;
  },
  (error) => {
    console.log('Axios Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor to log responses
axios.interceptors.response.use(
  (response) => {
    console.log('Axios Response:', response);
    return response;
  },
  (error) => {
    console.log('Axios Response Error:', error);
    return Promise.reject(error);
  }
);

export default axios;