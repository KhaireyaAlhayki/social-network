// Minimal fetch-based API helpers for the SPA
// Uses same endpoints as Next.js app. Assumes same-origin proxy or dev server serving backend at /.

export interface RegisterPayload {
  email: string
  password: string
  first_name: string
  last_name: string
  date_of_birth: string
  nickname?: string
  about_me?: string
  avatar_path?: string
}

export async function uploadAvatar(file: File): Promise<string> {
  const formData = new FormData()
  formData.append('file', file)
  const res = await fetch('/api/auth/upload-avatar', {
    method: 'POST',
    body: formData,
    credentials: 'include',
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || 'Avatar upload failed')
  }
  const data = await res.json()
  return data.file_path as string
}

export async function registerUser(payload: RegisterPayload): Promise<void> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    credentials: 'include',
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || 'Registration failed')
  }
}
