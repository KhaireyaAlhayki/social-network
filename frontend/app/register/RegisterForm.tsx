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
  } = useForm<RegisterFormValues>({
    mode: 'onChange',
    reValidateMode: 'onChange',
  });

  const password = watch('password');
  const firstName = watch('first_name') || '';
  const lastName = watch('last_name') || '';
  const nickname = watch('nickname') || '';
  const aboutMe = watch('about_me') || '';
  const dobValue = watch('date_of_birth') || '';
  // Max selectable DOB: today minus 13 years
  const dobMaxDate = new Date();
  dobMaxDate.setHours(0, 0, 0, 0);
  dobMaxDate.setFullYear(dobMaxDate.getFullYear() - 13);
  const dobMaxStr = dobMaxDate.toISOString().split('T')[0];
  // Min selectable DOB: today minus 100 years (disallow age > 100)
  const dobMinDate = new Date();
  dobMinDate.setHours(0, 0, 0, 0);
  dobMinDate.setFullYear(dobMinDate.getFullYear() - 100);
  const dobMinStr = dobMinDate.toISOString().split('T')[0];

  const getAge = (isoDate: string): number | null => {
    if (!isoDate) return null;
    const dob = new Date(isoDate);
    if (isNaN(dob.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  };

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
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                <User className="h-5 w-5 text-neutral-400" />
              </div>
              <input
                id="first_name"
                type="text"
                className={`input pl-12 ${errors.first_name ? 'input-error' : ''}`}
                placeholder="First name"
                maxLength={10}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === '-') e.preventDefault();
                }}
                onInput={(e) => {
                  const t = e.currentTarget as HTMLInputElement;
                  const clean = t.value.replace(/[\s-]+/g, '');
                  if (t.value !== clean) t.value = clean;
                }}
                aria-invalid={errors.first_name ? 'true' : 'false'}
                aria-describedby={errors.first_name ? 'first_name-error' : undefined}
                {...register('first_name', {
                  required: 'First name is required',
                  maxLength: {
                    value: 10,
                    message: 'First name must be at most 10 characters',
                  },
                  pattern: {
                    value: /^[A-Za-z]+$/,
                    message: 'First name can only contain letters',
                  },
                  setValueAs: (v) => (typeof v === 'string' ? v.replace(/[\s-]+/g, '') : v),
                })}
              />
              <div className="mt-1 flex justify-end text-xs text-neutral-500">
                <span>{firstName.length}/10</span>
              </div>
            </div>
            {errors.first_name && (
              <p id="first_name-error" className="form-error">{errors.first_name.message}</p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="last_name" className="form-label">
              Last name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                <User className="h-5 w-5 text-neutral-400" />
              </div>
              <input
                id="last_name"
                type="text"
                className={`input pl-12 ${errors.last_name ? 'input-error' : ''}`}
                placeholder="Last name"
                maxLength={10}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === '-') e.preventDefault();
                }}
                onInput={(e) => {
                  const t = e.currentTarget as HTMLInputElement;
                  const clean = t.value.replace(/[\s-]+/g, '');
                  if (t.value !== clean) t.value = clean;
                }}
                aria-invalid={errors.last_name ? 'true' : 'false'}
                aria-describedby={errors.last_name ? 'last_name-error' : undefined}
                {...register('last_name', {
                  required: 'Last name is required',
                  maxLength: {
                    value: 10,
                    message: 'Last name must be at most 10 characters',
                  },
                  pattern: {
                    value: /^[A-Za-z]+$/,
                    message: 'Last name can only contain letters',
                  },
                  setValueAs: (v) => (typeof v === 'string' ? v.replace(/[\s-]+/g, '') : v),
                })}
              />
              <div className="mt-1 flex justify-end text-xs text-neutral-500">
                <span>{lastName.length}/10</span>
              </div>
            </div>
            {errors.last_name && (
              <p id="last_name-error" className="form-error">{errors.last_name.message}</p>
            )}
          </div>
        </div>

        {/* Email */}
        <div className="form-group">
          <label htmlFor="email" className="form-label">
            Email address
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
              <Mail className="h-5 w-5 text-neutral-400" />
            </div>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className={`input pl-12 ${errors.email ? 'input-error' : ''}`}
              placeholder="Enter your email"
              aria-invalid={errors.email ? 'true' : 'false'}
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
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
              <Calendar className="h-5 w-5 text-neutral-400" />
            </div>
            <input
              id="date_of_birth"
              type="date"
              className={`input pl-12 ${errors.date_of_birth ? 'input-error' : ''}`}
              max={dobMaxStr}
              min={dobMinStr}
              {...register('date_of_birth', {
                required: 'Date of birth is required',
                validate: {
                  notInFuture: value => {
                    const selectedDate = new Date(value);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return selectedDate <= today || 'Date of birth cannot be in the future';
                  },
                  atLeast13: value => {
                    if (!value) return true;
                    const dob = new Date(value);
                    const cutoff = new Date();
                    cutoff.setHours(0,0,0,0);
                    cutoff.setFullYear(cutoff.getFullYear() - 13);
                    return dob <= cutoff || 'You must be at least 13 years old to register';
                  },
                  atMost100: value => {
                    if (!value) return true;
                    const dob = new Date(value);
                    const min = new Date();
                    min.setHours(0,0,0,0);
                    min.setFullYear(min.getFullYear() - 100);
                    return dob >= min || 'Age cannot be greater than 100 years';
                  }
                }
              })}
            />
          </div>
          {errors.date_of_birth && (
            <p className="form-error">{errors.date_of_birth.message}</p>
          )}
          {!errors.date_of_birth && (
            <div className="mt-1 text-xs text-neutral-500 flex items-center justify-between">
              <p>Allowed age: 13–100 years.</p>
              {getAge(dobValue) !== null && (
                <span className="text-neutral-600">Age: {getAge(dobValue)} years</span>
              )}
            </div>
          )}
        </div>

        {/* Optional Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="form-group">
            <label htmlFor="nickname" className="form-label">
              Nickname <span className="text-neutral-400">(optional)</span>
            </label>
            <div className="relative">
              <input
                id="nickname"
                type="text"
                className={`input pr-12 ${errors.nickname ? 'input-error' : ''}`}
                placeholder="Enter a nickname"
                maxLength={20}
                onInput={(e) => {
                  const t = e.currentTarget as HTMLInputElement;
                  const clean = t.value.replace(/[^A-Za-z0-9]/g, '');
                  if (t.value !== clean) t.value = clean;
                }}
                aria-invalid={errors.nickname ? 'true' : 'false'}
                aria-describedby={errors.nickname ? 'nickname-error' : undefined}
                {...register('nickname', {
                  validate: {
                    length: (v) => !v || (v.length >= 5 && v.length <= 20) || 'Nickname must be 5-20 characters',
                    alnum: (v) => !v || /^[A-Za-z0-9]+$/.test(v) || 'Nickname can contain only letters and numbers',
                  },
                })}
              />
              <span className="pointer-events-none select-none absolute bottom-2 right-3 text-xs leading-none text-neutral-400">
                {nickname.length}/20
              </span>
            </div>
            {errors.nickname && (
              <p id="nickname-error" className="form-error">{errors.nickname.message as string}</p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="about_me" className="form-label">
              About me <span className="text-neutral-400">(optional)</span>
            </label>
            <div className="relative">
              <textarea
                id="about_me"
                rows={3}
                className={`input resize-y pr-16 min-h-32 ${errors.about_me ? 'input-error' : ''}`}
                placeholder="Tell us about yourself"
                maxLength={1000}
                aria-invalid={errors.about_me ? 'true' : 'false'}
                aria-describedby={errors.about_me ? 'about_me-error' : undefined}
                {...register('about_me', {
                  validate: (v) => !v || v.length <= 1000 || 'About me must be 1000 characters or less',
                })}
              />
              <span className="pointer-events-none select-none absolute bottom-2 right-3 text-xs leading-none text-neutral-400">
                {aboutMe.length}/1000
              </span>
            </div>
            {errors.about_me && (
              <p id="about_me-error" className="form-error">{errors.about_me.message as string}</p>
            )}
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
