import axios from 'axios';

// Configure axios to use the backend server
const api = axios.create({
  baseURL: 'http://localhost:3000',
  withCredentials: true, // Important for cookies/sessions
});

export default api; 