import axios from 'axios';

// Configure axios to use the backend server
const api = axios.create({
  baseURL: '', // Use relative URLs so Next.js rewrites work
  withCredentials: true, // Important for cookies/sessions
});

export default api;