import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Mail, User, Calendar } from 'lucide-react';
import type { RegisterForm as RegisterFormValues } from './types';
import PasswordFields from './components/PasswordFields';
import AvatarUploader from './components/AvatarUploader';
import { uploadAvatar, registerUser } from '../../lib/api/auth';

export default function RegisterForm() {
  const [loading, setLoading] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormValues>();

  const password = watch('password');

  const onSubmit = async (data: RegisterFormValues) => {
    setLoading(true);
    let avatarPath = undefined as string | undefined;
    try {
      // Handle avatar upload if file is selected
      let fileToUpload = avatarFile;
      if (!fileToUpload && data.avatar && data.avatar.length > 0) {
        fileToUpload = data.avatar[0];
      }
      if (fileToUpload) {
        avatarPath = await uploadAvatar(fileToUpload);
      }

      // Prepare registration payload
      const payload: any = {
        email: data.email,
        password: data.password,
        first_name: data.first_name,
        last_name: data.last_name,
        date_of_birth: data.date_of_birth,
        nickname: data.nickname,
        about_me: data.about_me,
      };
      if (avatarPath) payload.avatar_path = avatarPath;

      await registerUser(payload);
      toast.success('Account created successfully! Welcome to Social!');
      router.push('/login');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
      <div className="space-y-6">
        {/* Name Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="form-group">
            <label htmlFor="first_name" className="form-label">
              First name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-neutral-400" />
              </div>
              <input
                id="first_name"
                type="text"
                className={`input pl-12 ${errors.first_name ? 'input-error' : ''}`}
                placeholder="First name"
                {...register('first_name', {
                  required: 'First name is required',
                })}
              />
            </div>
            {errors.first_name && (
              <p className="form-error">{errors.first_name.message}</p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="last_name" className="form-label">
              Last name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-neutral-400" />
              </div>
              <input
                id="last_name"
                type="text"
                className={`input pl-12 ${errors.last_name ? 'input-error' : ''}`}
                placeholder="Last name"
                {...register('last_name', {
                  required: 'Last name is required',
                })}
              />
            </div>
            {errors.last_name && (
              <p className="form-error">{errors.last_name.message}</p>
            )}
          </div>
        </div>

        {/* Email */}
        <div className="form-group">
          <label htmlFor="email" className="form-label">
            Email address
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-neutral-400" />
            </div>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className={`input pl-12 ${errors.email ? 'input-error' : ''}`}
              placeholder="Enter your email"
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
            <p className="form-error">{errors.email.message}</p>
          )}
        </div>

        {/* Date of Birth */}
        <div className="form-group">
          <label htmlFor="date_of_birth" className="form-label">
            Date of birth
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Calendar className="h-5 w-5 text-neutral-400" />
            </div>
            <input
              id="date_of_birth"
              type="date"
              className={`input pl-12 ${errors.date_of_birth ? 'input-error' : ''}`}
              max={new Date().toISOString().split('T')[0]}
              {...register('date_of_birth', {
                required: 'Date of birth is required',
                validate: {
                  notInFuture: value => {
                    const selectedDate = new Date(value);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return selectedDate <= today || 'Date of birth cannot be in the future';
                  }
                }
              })}
            />
          </div>
          {errors.date_of_birth && (
            <p className="form-error">{errors.date_of_birth.message}</p>
          )}
        </div>

        {/* Optional Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="form-group">
            <label htmlFor="nickname" className="form-label">
              Nickname <span className="text-neutral-400">(optional)</span>
            </label>
            <input
              id="nickname"
              type="text"
              className="input"
              placeholder="Enter a nickname"
              {...register('nickname')}
            />
          </div>

          <div className="form-group">
            <label htmlFor="about_me" className="form-label">
              About me <span className="text-neutral-400">(optional)</span>
            </label>
            <textarea
              id="about_me"
              rows={3}
              className="input resize-none"
              placeholder="Tell us about yourself"
              {...register('about_me')}
            />
          </div>
        </div>

        {/* Password Fields */}
        <PasswordFields register={register} errors={errors} passwordValue={password || ''} />

        {/* Avatar Upload */}
        <AvatarUploader register={register} onChangeFile={setAvatarFile} />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="btn btn-primary w-full"
      >
        {loading ? (
          <div className="flex items-center gap-2">
            <div className="loading-spinner w-5 h-5"></div>
            Creating your account...
          </div>
        ) : (
          'Create Social Account'
        )}
      </button>
    </form>
  );
}
