'use client';

import { User, Camera, Sparkles } from 'lucide-react';
import RegisterForm from './RegisterForm';

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden py-12 px-4 sm:px-6 lg:px-8">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/20 to-secondary-400/20 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/20 to-accent-purple/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-br from-accent-teal/20 to-primary-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
        
        {/* Grid pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(59,130,246,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.05)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
      </div>

      <div className="relative z-10 w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="w-20 h-20 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl shadow-2xl flex items-center justify-center mb-6 animate-scale-in">
            <Sparkles className="w-10 h-10 text-white" />
          </div>
          
          <h1 className="gradient-text font-display font-bold text-4xl mb-2">
            Join Social
          </h1>
          <p className="text-lg text-neutral-600">
            Start your social networking journey today
          </p>
        </div>

        {/* Registration Form */}
        <div className="card card-hover p-8 animate-slide-up">
          <RegisterForm />

          {/* Divider */}
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-white text-neutral-500">Already have an account?</span>
            </div>
          </div>

          {/* Login Link */}
          <div className="text-center">
            <a
              href="/login"
              className="btn btn-outline w-full"
            >
              Sign in to your account
            </a>
          </div>
        </div>

        {/* Benefits */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in" style={{ animationDelay: '0.3s' }}>
          <div className="text-center p-4">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-primary-100 to-primary-200 rounded-2xl flex items-center justify-center mb-3">
              <User className="w-6 h-6 text-primary-600" />
            </div>
            <h3 className="font-semibold text-neutral-800 mb-1">Connect</h3>
            <p className="text-sm text-neutral-600">Build meaningful relationships</p>
          </div>
          
          <div className="text-center p-4">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-secondary-100 to-secondary-200 rounded-2xl flex items-center justify-center mb-3">
              <Sparkles className="w-6 h-6 text-secondary-600" />
            </div>
            <h3 className="font-semibold text-neutral-800 mb-1">Share</h3>
            <p className="text-sm text-neutral-600">Express yourself freely</p>
          </div>
          
          <div className="text-center p-4">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-accent-teal/20 to-accent-teal/30 rounded-2xl flex items-center justify-center mb-3">
              <Camera className="w-6 h-6 text-accent-teal" />
            </div>
            <h3 className="font-semibold text-neutral-800 mb-1">Grow</h3>
            <p className="text-sm text-neutral-600">Discover new opportunities</p>
          </div>
        </div>
      </div>
    </div>
  );
}
 