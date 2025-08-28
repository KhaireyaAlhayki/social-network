import api from '../axios';

export interface RegisterPayload {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  nickname?: string;
  about_me?: string;
  avatar_path?: string;
}

export async function uploadAvatar(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post('/api/auth/upload-avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.file_path as string;
}

export async function registerUser(payload: RegisterPayload): Promise<void> {
  await api.post('/api/auth/register', payload);
}

export async function getMe<T = any>(): Promise<T> {
  try {
    const res = await api.get('/api/auth/me');
    return res.data as T;
  } catch (error: any) {
    if (error.response?.status === 401) {
      // Clear any invalid auth state
      localStorage.removeItem('token');
      document.cookie = 'session_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    }
    throw error;
  }
}

export async function logout(): Promise<void> {
  // Invalidate the server-side session cookie
  await api.post('/api/auth/logout');
}
