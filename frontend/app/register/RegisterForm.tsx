import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Mail, User, Calendar, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { uploadAvatar } from '@/lib/api/auth';
import { cn } from '@/lib/utils';

interface RegisterFormValues {
  email: string;
  password: string;
  confirmPassword: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  nickname?: string;
  about_me?: string;
  avatar?: FileList;
}

export default function RegisterForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const router = useRouter();
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>();

  const password = watch('password');
  const firstName = watch('first_name') || '';
  const lastName = watch('last_name') || '';
  const nickname = watch('nickname') || '';
  const aboutMe = watch('about_me') || '';
  // Max selectable DOB: today minus 13 years
  const dobMaxDate = new Date();
  dobMaxDate.setHours(0, 0, 0, 0);
  dobMaxDate.setFullYear(dobMaxDate.getFullYear() - 13);
  const dobMaxStr = dobMaxDate.toISOString().split('T')[0];

  const onSubmit = async (data: RegisterFormValues) => {
    if (isSubmitting) return;
    
    setIsSubmitting(true);
    
    try {
      // Handle avatar upload if file is selected
      let avatarPath: string | undefined;
      if (avatarFile) {
        avatarPath = await uploadAvatar(avatarFile);
      }

      // Register the user
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          first_name: data.first_name,
          last_name: data.last_name,
          date_of_birth: data.date_of_birth,
          nickname: data.nickname,
          about_me: data.about_me,
          avatar_path: avatarPath,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Registration failed');
      }

      // Login the user after successful registration
      await login({
        email: data.email,
        password: data.password,
      });

      // Redirect to dashboard on successful registration and login
      toast.success('Registration successful! Welcome to Social.');
      router.push('/dashboard');
    } catch (error: any) {
      console.error('Registration error:', error);
      toast.error(
        error.message || 'Registration failed. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
        {/* First Name */}
        <div className="sm:col-span-3">
          <label htmlFor="first_name" className="form-label">
            First name
          </label>
          <div className="mt-1">
            <input
              type="text"
              id="first_name"
              autoComplete="given-name"
              className={cn(
                'input',
                errors.first_name ? 'input-error' : 'input-primary'
              )}
              {...register('first_name', { required: 'First name is required' })}
            />
            {errors.first_name && (
              <p className="mt-1 text-sm text-red-600">
                {errors.first_name.message}
              </p>
            )}
          </div>
        </div>

        {/* Last Name */}
        <div className="sm:col-span-3">
          <label htmlFor="last_name" className="form-label">
            Last name
          </label>
          <div className="mt-1">
            <input
              type="text"
              id="last_name"
              autoComplete="family-name"
              className={cn(
                'input',
                errors.last_name ? 'input-error' : 'input-primary'
              )}
              {...register('last_name', { required: 'Last name is required' })}
            />
            {errors.last_name && (
              <p className="mt-1 text-sm text-red-600">
                {errors.last_name.message}
              </p>
            )}
          </div>
        </div>

        {/* Email */}
        <div className="sm:col-span-6">
          <label htmlFor="email" className="form-label">
            Email address
          </label>
          <div className="mt-1 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-gray-400" />
            </div>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className={cn(
                'input pl-10',
                errors.email ? 'input-error' : 'input-primary'
              )}
              {...register('email', {
                required: 'Email is required',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Invalid email address',
                },
              })}
            />
          </div>
          {errors.email && (
            <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
          )}
        </div>

        {/* Password */}
        <div className="sm:col-span-6">
          <label htmlFor="password" className="form-label">
            Password
          </label>
          <div className="mt-1">
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              className={cn(
                'input',
                errors.password ? 'input-error' : 'input-primary'
              )}
              {...register('password', {
                required: 'Password is required',
                minLength: {
                  value: 8,
                  message: 'Password must be at least 8 characters',
                },
              })}
            />
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>
        </div>

        {/* Confirm Password */}
        <div className="sm:col-span-6">
          <label htmlFor="confirmPassword" className="form-label">
            Confirm Password
          </label>
          <div className="mt-1">
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className={cn(
                'input',
                errors.confirmPassword ? 'input-error' : 'input-primary'
              )}
              {...register('confirmPassword', {
                validate: (value) =>
                  value === password || 'Passwords do not match',
              })}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-sm text-red-600">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>
        </div>

        {/* Date of Birth */}
        <div className="sm:col-span-6">
          <label htmlFor="date_of_birth" className="form-label">
            Date of Birth
          </label>
          <div className="mt-1 relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Calendar className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="date"
              id="date_of_birth"
              max={dobMaxStr}
              className={cn(
                'input pl-10',
                errors.date_of_birth ? 'input-error' : 'input-primary'
              )}
              {...register('date_of_birth', {
                required: 'Date of birth is required',
              })}
            />
            {errors.date_of_birth && (
              <p className="mt-1 text-sm text-red-600">
                {errors.date_of_birth.message}
              </p>
            )}
          </div>
        </div>

        {/* Avatar Upload */}
        <div className="sm:col-span-6">
          <label className="form-label">Profile Picture (Optional)</label>
          <div className="mt-1 flex items-center">
            <input
              type="file"
              id="avatar"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  setAvatarFile(e.target.files[0]);
                }
              }}
            />
            <label
              htmlFor="avatar"
              className="cursor-pointer flex items-center space-x-2 text-sm text-primary-600 hover:text-primary-800"
            >
              <User className="w-5 h-5" />
              <span>{avatarFile ? avatarFile.name : 'Upload photo'}</span>
            </label>
          </div>
        </div>
      </div>

      <div className="pt-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gradient-to-r from-primary-600 to-primary-500 hover:from-primary-700 hover:to-primary-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
              Creating account...
            </>
          ) : (
            'Create Account'
          )}
        </button>
      </div>
    </form>

    <div className="mt-6">
      <p className="text-center text-sm text-gray-600">
        Already have an account?{' '}
        <a
          href="/login"
          className="font-medium text-primary-600 hover:text-primary-500"
        >
          Sign in
        </a>
        </p>
      </div>
    </>
  );
}
