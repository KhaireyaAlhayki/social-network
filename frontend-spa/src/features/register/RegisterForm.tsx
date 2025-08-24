import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { registerUser, uploadAvatar } from '../../lib/api/auth'

// Keep the SPA form minimal to avoid extra dependencies. You can extend fields later.
type RegisterFormValues = {
  first_name: string
  last_name: string
  email: string
  date_of_birth: string
  password: string
  confirmPassword: string
  nickname?: string
  about_me?: string
  avatar?: FileList
}

export default function RegisterForm() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>({ mode: 'onChange' })

  const onSubmit = async (data: RegisterFormValues) => {
    setLoading(true)
    try {
      let avatarPath: string | undefined
      const file = data.avatar?.[0]
      if (file) {
        avatarPath = await uploadAvatar(file)
      }

      await registerUser({
        email: data.email,
        password: data.password,
        first_name: data.first_name,
        last_name: data.last_name,
        date_of_birth: data.date_of_birth,
        nickname: data.nickname || undefined,
        about_me: data.about_me || undefined,
        avatar_path: avatarPath,
      })

      toast.success('Account created successfully!')
      navigate('/login')
    } catch (err: any) {
      const message = err?.message || 'Registration failed. Please try again.'
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  const password = watch('password') || ''

  return (
    <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="form-group">
          <label htmlFor="first_name" className="form-label">First name</label>
          <input
            id="first_name"
            type="text"
            className={`input ${errors.first_name ? 'input-error' : ''}`}
            maxLength={10}
            {...register('first_name', { required: 'First name is required', maxLength: { value: 10, message: 'Max 10 chars' } })}
          />
          {errors.first_name && <p className="form-error">{errors.first_name.message}</p>}
        </div>
        <div className="form-group">
          <label htmlFor="last_name" className="form-label">Last name</label>
          <input
            id="last_name"
            type="text"
            className={`input ${errors.last_name ? 'input-error' : ''}`}
            maxLength={10}
            {...register('last_name', { required: 'Last name is required', maxLength: { value: 10, message: 'Max 10 chars' } })}
          />
          {errors.last_name && <p className="form-error">{errors.last_name.message}</p>}
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="email" className="form-label">Email</label>
        <input
          id="email"
          type="email"
          className={`input ${errors.email ? 'input-error' : ''}`}
          {...register('email', {
            required: 'Email is required',
            pattern: { value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i, message: 'Invalid email' },
          })}
        />
        {errors.email && <p className="form-error">{errors.email.message}</p>}
      </div>

      <div className="form-group">
        <label htmlFor="date_of_birth" className="form-label">Date of birth</label>
        <input
          id="date_of_birth"
          type="date"
          className={`input ${errors.date_of_birth ? 'input-error' : ''}`}
          {...register('date_of_birth', { required: 'Date of birth is required' })}
        />
        {errors.date_of_birth && <p className="form-error">{errors.date_of_birth.message}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="form-group">
          <label htmlFor="password" className="form-label">Password</label>
          <input
            id="password"
            type="password"
            className={`input ${errors.password ? 'input-error' : ''}`}
            {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'Min 8 chars' } })}
          />
          {errors.password && <p className="form-error">{errors.password.message}</p>}
        </div>
        <div className="form-group">
          <label htmlFor="confirmPassword" className="form-label">Confirm password</label>
          <input
            id="confirmPassword"
            type="password"
            className={`input ${errors.confirmPassword ? 'input-error' : ''}`}
            {...register('confirmPassword', {
              required: 'Please confirm your password',
              validate: (v: string) => v === password || 'Passwords do not match',
            })}
          />
          {errors.confirmPassword && <p className="form-error">{errors.confirmPassword.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="form-group">
          <label htmlFor="nickname" className="form-label">Nickname (optional)</label>
          <input id="nickname" type="text" className="input" {...register('nickname')} />
        </div>
        <div className="form-group">
          <label htmlFor="avatar" className="form-label">Avatar (optional)</label>
          <input id="avatar" type="file" accept="image/*" className="input" {...register('avatar')} />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="about_me" className="form-label">About me (optional)</label>
        <textarea id="about_me" rows={3} className="input resize-y" {...register('about_me')} />
      </div>

      <button type="submit" disabled={loading} className="btn btn-primary w-full">
        {loading ? 'Creating your account…' : 'Create Account'}
      </button>
    </form>
  )
}
