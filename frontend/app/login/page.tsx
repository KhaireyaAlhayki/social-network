'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import api from '../../lib/axios';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Mail, Lock, Users, Shield, Zap, Sparkles, Heart, Star } from 'lucide-react';

interface LoginForm {
  email: string;
  password: string;
}

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        await api.get('/api/auth/me');
        router.push('/dashboard');
      } catch (err: any) {
        if (err.response && err.response.status === 401) {
          // Not authenticated, show login form (normal)
        } else {
          // Optionally handle other errors
        }
      } finally {
        setCheckingAuth(false);
      }
    };
    checkAuth();
  }, [router]);

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    try {
      await api.post('/api/auth/login', data, {
        withCredentials: true, // for ws
      });
      
      toast.success('Welcome back! Redirecting to dashboard...');
      router.push('/dashboard');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center layout-creative relative overflow-hidden">
        {/* Enhanced Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/30 to-secondary-400/30 rounded-full blur-3xl animate-float-slow"></div>
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/30 to-primary-400/30 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-br from-primary-300/30 to-secondary-300/30 rounded-full blur-3xl animate-float-fast" style={{ animationDelay: '2s' }}></div>
        </div>
        
        <div className="relative z-10 text-center animate-fade-in">
          <div className="loading-creative w-16 h-16 mx-auto"></div>
          <p className="mt-4 text-lg text-muted">Checking authentication...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen min-h-dvh flex items-center justify-center layout-creative relative overflow-hidden py-12 px-4 sm:px-6 lg:px-8">
      {/* Enhanced Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/30 to-secondary-400/30 rounded-full blur-3xl animate-float-slow"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/30 to-primary-400/30 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-br from-primary-300/30 to-secondary-300/30 rounded-full blur-3xl animate-float-fast" style={{ animationDelay: '2s' }}></div>
        
        {/* Enhanced mesh pattern with creative elements */}
        <div className="absolute inset-0 bg-mesh"></div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Enhanced Header */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="relative">
            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl shadow-glow-lg flex items-center justify-center mb-6 animate-scale-in">
              <svg className="w-10 h-10 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
              </svg>
            </div>
          </div>
          
          <h1 className="gradient-text font-display font-bold text-4xl mb-2 animate-fade-in-up">
            Welcome Back
          </h1>
          <p className="text-lg text-muted animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Sign in to continue your journey
          </p>
        </div>

        {/* Enhanced Login Form */}
        <div className="card card-creative p-8 animate-slide-up relative overflow-hidden">
          {/* Background pattern inside the card */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-2xl"></div>
          
          <form className="space-y-6 relative z-10" onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-4">
              <div className="form-group">
                <label htmlFor="email" className="form-label flex items-center gap-2">
                  <Mail className="w-4 h-4 text-primary-500" />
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
                    className={`input-creative pl-12 ${errors.email ? 'input-error' : ''}`}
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
                  <p className="form-error animate-bounce-in">{errors.email.message}</p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="password" className="form-label flex items-center gap-2">
                  <Lock className="w-4 h-4 text-primary-500" />
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-neutral-400" />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className={`input-creative pl-12 pr-12 ${errors.password ? 'input-error' : ''}`}
                    placeholder="Enter your password"
                    {...register('password', {
                      required: 'Password is required',
                      minLength: {
                        value: 6,
                        message: 'Password must be at least 6 characters',
                      },
                    })}
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-4 flex items-center hover:text-neutral-600 transition-colors hover-glow"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="form-error animate-bounce-in">{errors.password.message}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-creative w-full hover-glow-lg relative overflow-hidden group"
            >
              {/* Animated background */}
              <div className="absolute inset-0 bg-gradient-to-r from-primary-600 via-secondary-600 to-primary-600 bg-size-200 animate-pulse-gentle opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <span className="relative z-10">
                {loading ? (
                  <div className="flex items-center gap-2">
                    <div className="loading-creative w-5 h-5"></div>
                    Signing in...
                  </div>
                ) : (
                  'Sign in to Social'
                )}
              </span>
            </button>
          </form>

          {/* Enhanced Footer */}
          <div className="mt-8 text-center relative z-10">
            <p className="text-muted">
              Don't have an account?{' '}
              <a href="/register" className="text-primary hover:text-primary-800 font-medium hover-glow transition-all duration-300 hover:scale-105 inline-block">
                Sign up
              </a>
            </p>
          </div>
        </div>

        {/* Enhanced Features Section */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
          <div className="space-y-2 animate-stagger-1 group">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-primary-100 to-primary-200 rounded-2xl shadow-soft flex items-center justify-center hover-lift hover-glow transition-all duration-300 group-hover:scale-110">
              <Users className="w-6 h-6 text-primary-600" />
            </div>
            <h3 className="font-medium text-neutral-900 group-hover:text-primary-600 transition-colors">Connect</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Build meaningful relationships</p>
          </div>
          
          <div className="space-y-2 animate-stagger-2 group">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-secondary-100 to-secondary-200 rounded-2xl shadow-soft flex items-center justify-center hover-lift hover-glow-secondary transition-all duration-300 group-hover:scale-110">
              <Shield className="w-6 h-6 text-secondary-600" />
            </div>
            <h3 className="font-medium text-neutral-900 group-hover:text-secondary-600 transition-colors">Secure</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Your data is protected</p>
          </div>
          
          <div className="space-y-2 animate-stagger-3 group">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-success-100 to-success-200 rounded-2xl shadow-soft flex items-center justify-center hover-lift hover-glow transition-all duration-300 group-hover:scale-110">
              <Zap className="w-6 h-6 text-success-600" />
            </div>
            <h3 className="font-medium text-neutral-900 group-hover:text-success-600 transition-colors">Fast</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Lightning-fast performance</p>
          </div>
        </div>
      </div>
    </div>
  );
} 