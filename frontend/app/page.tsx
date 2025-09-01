'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext'

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Redirect based on auth state
  useEffect(() => {
    if (!loading) {
      if (user) {
        // User is authenticated → redirect to dashboard
        router.replace('/dashboard');
      }
      // If not logged in, stay on landing page
    }
  }, [user, loading, router]);

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center layout-creative relative overflow-hidden">
        {/* Enhanced Background Elements */}
        <div className="absolute inset-0 overflow-hidden">
          {/* Animated background shapes */}
          <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/30 to-secondary-400/30 rounded-full blur-3xl animate-float-slow"></div>
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/30 to-primary-400/30 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-br from-primary-300/30 to-secondary-300/30 rounded-full blur-3xl animate-float-fast" style={{ animationDelay: '2s' }}></div>
          
          {/* Enhanced mesh pattern */}
          <div className="absolute inset-0 bg-mesh"></div>
          
          {/* Floating decorative elements */}
          <div className="absolute top-32 right-32 w-8 h-8 bg-primary-300/40 rounded-full animate-bounce-gentle"></div>
          <div className="absolute bottom-32 left-32 w-6 h-6 bg-secondary-300/40 rounded-full animate-pulse-gentle"></div>
          <div className="absolute top-1/3 right-1/4 w-4 h-4 bg-success-300/40 rounded-full animate-float" style={{ animationDelay: '3s' }}></div>
          <div className="absolute top-2/3 left-1/4 w-5 h-5 bg-warning-300/40 rounded-full animate-float-slow"></div>
          <div className="absolute top-1/4 left-1/3 w-3 h-3 bg-error-300/40 rounded-full animate-float-fast"></div>
          <div className="absolute top-3/4 right-1/3 w-7 h-7 bg-secondary-300/40 rounded-full animate-float" style={{ animationDelay: '4s' }}></div>
        </div>

        {/* Main Content */}
        <div className="relative z-10 text-center space-y-8 animate-fade-in">
          <div className="space-y-6">
            <div className="relative">
              <div className="w-24 h-24 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-3xl shadow-glow-lg flex items-center justify-center animate-scale-in relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-600 via-secondary-600 to-primary-600 bg-size-200 animate-pulse-gentle opacity-75"></div>
                <svg className="w-12 h-12 text-white relative z-10" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
                </svg>
              </div>
            </div>
            
            <div className="space-y-4">
              <h1 className="gradient-text font-display font-bold tracking-tight text-5xl animate-fade-in-up">
                Social
              </h1>
              <p className="text-xl md:text-2xl text-muted max-w-2xl mx-auto leading-relaxed animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
                Where connections come to life. Share moments, build communities, and grow together in our modern social network.
              </p>
            </div>
          </div>

          {/* Loading Spinner */}
          <div className="space-y-6">
            <div className="flex justify-center">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-neutral-200 rounded-full animate-spin relative">
                  <div className="absolute top-0 left-0 w-full h-full border-4 border-transparent border-t-primary-500 rounded-full animate-spin"></div>
                </div>
                <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-secondary-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
                
                <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-primary-400 rounded-full animate-bounce-gentle"></div>
                <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-secondary-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '0.5s' }}></div>
                <div className="absolute top-1/2 -right-2 transform -translate-y-1/2 w-3 h-3 bg-success-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '1s' }}></div>
                <div className="absolute top-1/2 -left-2 transform -translate-y-1/2 w-3 h-3 bg-warning-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '1.5s' }}></div>
              </div>
            </div>
            
            <div className="space-y-2">
              <p className="text-lg text-muted font-medium animate-fade-in-up">Authenticating...</p>
              <div className="flex justify-center space-x-2">
                <div className="w-2 h-2 bg-primary-500 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-secondary-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-primary-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-2 h-2 bg-secondary-600 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-center animate-fade-in" style={{ animationDelay: '1s' }}>
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-white/80 to-secondary-50/80 backdrop-blur-sm rounded-full border border-primary-200/30 shadow-soft">
              <div className="w-2 h-2 bg-primary-400 rounded-full animate-pulse-gentle"></div>
              <p className="text-sm text-muted font-medium">
                Built with ❤️ using Next.js & Go
              </p>
              <div className="w-2 h-2 bg-secondary-400 rounded-full animate-pulse-gentle" style={{ animationDelay: '0.5s' }}></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ✅ If not loading and not logged in, show full landing page
  // ✅ If logged in, they were already redirected by useEffect
  return (
    <div className="min-h-screen flex flex-col items-center justify-center layout-creative relative overflow-hidden">
      {/* Enhanced Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Animated background shapes */}
        <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/30 to-secondary-400/30 rounded-full blur-3xl animate-float-slow"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/30 to-primary-400/30 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-br from-primary-300/30 to-secondary-300/30 rounded-full blur-3xl animate-float-fast" style={{ animationDelay: '2s' }}></div>
        
        {/* Enhanced mesh pattern */}
        <div className="absolute inset-0 bg-mesh"></div>
        
        {/* Floating decorative elements */}
        <div className="absolute top-32 right-32 w-8 h-8 bg-primary-300/40 rounded-full animate-bounce-gentle"></div>
        <div className="absolute bottom-32 left-32 w-6 h-6 bg-secondary-300/40 rounded-full animate-pulse-gentle"></div>
        <div className="absolute top-1/3 right-1/4 w-4 h-4 bg-success-300/40 rounded-full animate-float" style={{ animationDelay: '3s' }}></div>
        <div className="absolute top-2/3 left-1/4 w-5 h-5 bg-warning-300/40 rounded-full animate-float-slow"></div>
        <div className="absolute top-1/4 left-1/3 w-3 h-3 bg-error-300/40 rounded-full animate-float-fast"></div>
        <div className="absolute top-3/4 right-1/3 w-7 h-7 bg-secondary-300/40 rounded-full animate-float" style={{ animationDelay: '4s' }}></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 text-center space-y-8 animate-fade-in">
        {/* Enhanced Logo and Title */}
        <div className="space-y-6">
          <div className="relative">
            <div className="w-24 h-24 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-3xl shadow-glow-lg flex items-center justify-center animate-scale-in relative overflow-hidden">
              {/* Animated background inside logo */}
              <div className="absolute inset-0 bg-gradient-to-r from-primary-600 via-secondary-600 to-primary-600 bg-size-200 animate-pulse-gentle opacity-75"></div>
              <svg className="w-12 h-12 text-white relative z-10" fill="currentColor" viewBox="0 0 20 20">
                <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
              </svg>
            </div>
            {/* Enhanced floating elements around logo */}
            <div className="absolute -top-3 -right-3 w-10 h-10 bg-success-500 rounded-full animate-bounce-gentle shadow-glow flex items-center justify-center">
              <div className="w-6 h-6 bg-white rounded-full animate-pulse-gentle"></div>
            </div>
            <div className="absolute -bottom-3 -left-3 w-8 h-8 bg-warning-500 rounded-full animate-float-slow shadow-glow flex items-center justify-center">
              <div className="w-4 h-4 bg-white rounded-full animate-bounce-gentle"></div>
            </div>
            <div className="absolute top-1/2 -right-4 w-6 h-6 bg-secondary-500 rounded-full animate-float-fast shadow-glow flex items-center justify-center">
              <div className="w-3 h-3 bg-white rounded-full animate-pulse-gentle"></div>
            </div>
            <div className="absolute top-1/2 -left-4 w-6 h-6 bg-primary-500 rounded-full animate-float shadow-glow flex items-center justify-center">
              <div className="w-3 h-3 bg-white rounded-full animate-bounce-gentle"></div>
            </div>
          </div>
          
          <div className="space-y-4">
            <h1 className="gradient-text font-display font-bold tracking-tight text-5xl animate-fade-in-up">
              Social
            </h1>
            <p className="text-xl md:text-2xl text-muted max-w-2xl mx-auto leading-relaxed animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
              Where connections come to life. Share moments, build communities, and grow together in our modern social network.
            </p>
          </div>
        </div>

        {/* Enhanced Loading Animation */}
        <div className="space-y-6">
          <div className="flex justify-center">
            <div className="relative">
              {/* Enhanced loading spinner */}
              <div className="w-16 h-16 border-4 border-neutral-200 rounded-full animate-spin relative">
                <div className="absolute top-0 left-0 w-full h-full border-4 border-transparent border-t-primary-500 rounded-full animate-spin"></div>
              </div>
              <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-secondary-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
              
              {/* Floating dots around spinner */}
              <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-primary-400 rounded-full animate-bounce-gentle"></div>
              <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-secondary-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '0.5s' }}></div>
              <div className="absolute top-1/2 -right-2 transform -translate-y-1/2 w-3 h-3 bg-success-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '1s' }}></div>
              <div className="absolute top-1/2 -left-2 transform -translate-y-1/2 w-3 h-3 bg-warning-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '1.5s' }}></div>
            </div>
          </div>
          
          <div className="space-y-2">
            <p className="text-lg text-muted font-medium animate-fade-in-up">Ready to connect?</p>
            <button
              onClick={() => router.push('/login')}
              className="mt-2 px-8 py-3 bg-primary-600 text-white rounded-full hover:bg-primary-700 transition-colors shadow-soft"
            >
              Get Started
            </button>
          </div>
        </div>

        {/* Enhanced Feature Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto pt-8">
          <div className="card card-creative p-6 text-center space-y-3 hover-lift animate-stagger-1 group relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-primary-100/30 to-primary-200/30 rounded-full blur-xl"></div>
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-primary-100 to-primary-200 rounded-2xl shadow-soft flex items-center justify-center hover-glow transition-all duration-300 group-hover:scale-110 relative z-10">
              <svg className="w-6 h-6 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <h3 className="font-semibold text-neutral-800 group-hover:text-primary-600 transition-colors">Smart Connections</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">AI-powered friend suggestions and community matching</p>
          </div>
          
          <div className="card card-creative p-6 text-center space-y-3 hover-lift animate-stagger-2 group relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-secondary-100/30 to-secondary-200/30 rounded-full blur-xl"></div>
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-secondary-100 to-secondary-200 rounded-2xl shadow-soft flex items-center justify-center hover-glow-secondary transition-all duration-300 group-hover:scale-110 relative z-10">
              <svg className="w-6 h-6 text-secondary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="font-semibold text-neutral-800 group-hover:text-secondary-600 transition-colors">Real-time Chat</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Instant messaging with groups and communities</p>
          </div>
          
          <div className="card card-creative p-6 text-center space-y-3 hover-lift animate-stagger-3 group relative overflow-hidden">
            <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-success-100/30 to-success-200/30 rounded-full blur-xl"></div>
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-success-100 to-success-200 rounded-2xl shadow-soft flex items-center justify-center hover-glow transition-all duration-300 group-hover:scale-110 relative z-10">
              <svg className="w-6 h-6 text-success-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="font-semibold text-neutral-800 group-hover:text-success-600 transition-colors">Rich Media</h3>
            <p className="text-sm text-muted group-hover:text-neutral-700 transition-colors">Share photos, videos, and stories seamlessly</p>
          </div>
        </div>

        {/* Enhanced Footer */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-center animate-fade-in" style={{ animationDelay: '1s' }}>
          <div className="inline-flex items-center gap-3 px-6 py-3 bg-gradient-to-r from-white/80 to-secondary-50/80 backdrop-blur-sm rounded-full border border-primary-200/30 shadow-soft">
            <div className="w-2 h-2 bg-primary-400 rounded-full animate-pulse-gentle"></div>
            <p className="text-sm text-muted font-medium">
              Built with ❤️ using Next.js & Go
            </p>
            <div className="w-2 h-2 bg-secondary-400 rounded-full animate-pulse-gentle" style={{ animationDelay: '0.5s' }}></div>
          </div>
        </div>
      </div>
    </div>
  );
}