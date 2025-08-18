'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '../lib/axios';

export default function HomePage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [loadingText, setLoadingText] = useState('Initializing...');

  useEffect(() => {
    const checkAuth = async () => {
      try {
        await api.get('/api/auth/me');
        router.push('/dashboard');
      } catch {
        router.push('/login');
      }
    };

    // Simulate loading states for better UX
    const loadingStates = [
      'Initializing...',
      'Loading components...',
      'Preparing interface...',
      'Almost ready...',
      'Redirecting...'
    ];

    let currentState = 0;
    const interval = setInterval(() => {
      if (currentState < loadingStates.length - 1) {
        setLoadingText(loadingStates[currentState]);
        currentState++;
      }
    }, 800);

    // Check auth after a brief delay for better UX
    const authTimer = setTimeout(() => {
    checkAuth();
    }, 2000);

    return () => {
      clearInterval(interval);
      clearTimeout(authTimer);
    };
  }, [router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Animated background shapes */}
        <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/20 to-secondary-400/20 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/20 to-accent-purple/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-br from-accent-teal/20 to-primary-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
        
        {/* Grid pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(59,130,246,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.05)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 text-center space-y-8 animate-fade-in">
        {/* Logo and Title */}
        <div className="space-y-6">
          <div className="relative">
            <div className="w-24 h-24 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-3xl shadow-2xl flex items-center justify-center animate-scale-in">
              <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
              </svg>
            </div>
            <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-r from-success-400 to-success-500 rounded-full animate-pulse-gentle"></div>
          </div>
          
          <div className="space-y-4">
            <h1 className="gradient-text font-display font-bold tracking-tight">
              Social
            </h1>
            <p className="text-xl md:text-2xl text-neutral-600 max-w-2xl mx-auto leading-relaxed">
              Where connections come to life. Share moments, build communities, and grow together in our modern social network.
            </p>
          </div>
        </div>

        {/* Loading Animation */}
        <div className="space-y-6">
          <div className="flex justify-center">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-neutral-200 rounded-full animate-spin">
                <div className="absolute top-0 left-0 w-full h-full border-4 border-transparent border-t-primary-500 rounded-full animate-spin"></div>
              </div>
              <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-secondary-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
            </div>
          </div>
          
          <div className="space-y-2">
            <p className="text-lg text-neutral-600 font-medium">{loadingText}</p>
            <div className="flex justify-center space-x-2">
              <div className="w-2 h-2 bg-primary-500 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-secondary-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-2 h-2 bg-accent-purple rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto pt-8">
          <div className="card card-hover p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-primary-100 to-primary-200 rounded-2xl flex items-center justify-center">
              <svg className="w-6 h-6 text-primary-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-6-3a2 2 0 11-4 0 2 2 0 014 0zm-2 4a5 5 0 00-4.546 2.916A5.986 5.986 0 0010 16a5.986 5.986 0 004.546-2.084A5 5 0 0010 11z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="font-semibold text-neutral-800">Smart Connections</h3>
            <p className="text-sm text-neutral-600">AI-powered friend suggestions and community matching</p>
          </div>
          
          <div className="card card-hover p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-secondary-100 to-secondary-200 rounded-2xl flex items-center justify-center">
              <svg className="w-6 h-6 text-secondary-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" />
              </svg>
            </div>
            <h3 className="font-semibold text-neutral-800">Real-time Chat</h3>
            <p className="text-sm text-neutral-600">Instant messaging with groups and communities</p>
          </div>
          
          <div className="card card-hover p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto bg-gradient-to-br from-accent-teal/20 to-accent-teal/30 rounded-2xl flex items-center justify-center">
              <svg className="w-6 h-6 text-accent-teal" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="font-semibold text-neutral-800">Rich Media</h3>
            <p className="text-sm text-neutral-600">Share photos, videos, and stories seamlessly</p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-center">
        <p className="text-sm text-neutral-500">
          Built with ❤️ using Next.js & Go
        </p>
      </div>
    </div>
  );
} 