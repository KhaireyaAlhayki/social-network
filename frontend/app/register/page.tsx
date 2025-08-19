'use client';

import { User, Camera, Sparkles, Heart, Star, Zap, Shield, Users } from 'lucide-react';
import RegisterForm from './RegisterForm';

export default function RegisterPage() {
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

      <div className="relative z-10 w-full max-w-2xl">
        {/* Enhanced Header */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="relative">
            <div className="w-20 h-20 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-2xl shadow-glow-lg flex items-center justify-center mb-6 animate-scale-in">
            <Sparkles className="w-10 h-10 text-white" />
            </div>
          </div>
          
          <h1 className="gradient-text font-display font-bold text-4xl mb-2 animate-fade-in-up">
            Join Social
          </h1>
          <p className="text-lg text-muted animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Start your social networking journey today
          </p>
        </div>

        {/* Enhanced Registration Form */}
        <div className="card card-creative p-8 animate-slide-up relative overflow-hidden">
          {/* Background pattern inside the card */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-2xl"></div>
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 bg-gradient-to-br from-success-100/20 to-warning-100/20 rounded-full blur-xl"></div>
          
          <div className="relative z-10">
          <RegisterForm />
          </div>

          {/* Enhanced Divider */}
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-neutral-200"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-muted flex items-center gap-2">
                <div className="w-2 h-2 bg-primary-300 rounded-full animate-pulse-gentle"></div>
                Already have an account?
                <div className="w-2 h-2 bg-secondary-300 rounded-full animate-pulse-gentle" style={{ animationDelay: '0.5s' }}></div>
              </span>
            </div>
          </div>

          {/* Enhanced Login Link */}
          <div className="text-center relative z-10">
            <a
              href="/login"
              className="btn btn-outline w-full hover-glow hover-glow-lg transition-all duration-300 hover:scale-105 group"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 group-hover:rotate-12 transition-transform" />
              Sign in to your account
                <Users className="w-4 h-4 group-hover:-rotate-12 transition-transform" />
              </span>
            </a>
          </div>
        </div>

        {/* Enhanced Benefits */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 animate-fade-in" style={{ animationDelay: '0.3s' }}>
          <div className="text-center p-6 bg-elevated rounded-2xl hover-lift animate-stagger-1 group relative overflow-hidden">
            {/* Background pattern */}
            <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-primary-100/30 to-primary-200/30 rounded-full blur-xl"></div>
            
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-primary-100 to-primary-200 rounded-2xl shadow-soft flex items-center justify-center mb-3 hover-glow transition-all duration-300 group-hover:scale-110 relative z-10">
              <User className="w-6 h-6 text-primary-600" />
            </div>
            <h3 className="font-semibold text-neutral-800 mb-1 group-hover:text-primary-600 transition-colors">Connect</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Build meaningful relationships</p>
          </div>
          
          <div className="text-center p-6 bg-elevated rounded-2xl hover-lift animate-stagger-2 group relative overflow-hidden">
            {/* Background pattern */}
            <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-secondary-100/30 to-secondary-200/30 rounded-full blur-xl"></div>
            
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-secondary-100 to-secondary-200 rounded-2xl shadow-soft flex items-center justify-center mb-3 hover-glow-secondary transition-all duration-300 group-hover:scale-110 relative z-10">
              <Sparkles className="w-6 h-6 text-secondary-600" />
            </div>
            <h3 className="font-semibold text-neutral-800 mb-1 group-hover:text-secondary-600 transition-colors">Share</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Express yourself freely</p>
          </div>
          
          <div className="text-center p-6 bg-elevated rounded-2xl hover-lift animate-stagger-3 group relative overflow-hidden">
            {/* Background pattern */}
            <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-success-100/30 to-success-200/30 rounded-full blur-xl"></div>
            
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-success-100 to-success-200 rounded-2xl shadow-soft flex items-center justify-center mb-3 hover-glow transition-all duration-300 group-hover:scale-110 relative z-10">
              <Camera className="w-6 h-6 text-success-600" />
            </div>
            <h3 className="font-semibold text-neutral-800 mb-1 group-hover:text-success-600 transition-colors">Grow</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Discover new opportunities</p>
          </div>
        </div>

        {/* Additional Creative Elements */}
        <div className="mt-8 text-center animate-fade-in" style={{ animationDelay: '0.6s' }}>
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary-100/50 to-secondary-100/50 rounded-full border border-primary-200/30">
            <div className="w-2 h-2 bg-primary-400 rounded-full animate-pulse-gentle"></div>
            <span className="text-sm text-primary-700 font-medium">Join thousands of users worldwide</span>
            <div className="w-2 h-2 bg-secondary-400 rounded-full animate-pulse-gentle" style={{ animationDelay: '0.5s' }}></div>
          </div>
        </div>
      </div>
    </div>
  );
}
 