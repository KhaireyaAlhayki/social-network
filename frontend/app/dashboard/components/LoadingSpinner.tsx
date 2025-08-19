"use client";
import React from "react";
import { Sparkles, Heart, Star } from "lucide-react";

const LoadingSpinner: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center layout-creative relative overflow-hidden">
    {/* Background decorative elements */}
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute top-20 left-20 w-72 h-72 bg-gradient-to-br from-primary-400/20 to-secondary-400/20 rounded-full blur-3xl animate-float-slow"></div>
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-gradient-to-br from-secondary-400/20 to-primary-400/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
    </div>
    
    <div className="relative z-10 text-center space-y-8">
      {/* Enhanced Logo */}
      <div className="relative">
        <div className="w-24 h-24 mx-auto bg-gradient-to-br from-primary-500 to-secondary-500 rounded-3xl shadow-glow-lg flex items-center justify-center mb-6 animate-scale-in relative overflow-hidden">
          {/* Animated background inside logo */}
          <div className="absolute inset-0 bg-gradient-to-r from-primary-600 via-secondary-600 to-primary-600 bg-size-200 animate-pulse-gentle opacity-75"></div>
          <svg className="w-12 h-12 text-white relative z-10" fill="currentColor" viewBox="0 0 20 20">
            <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3z" />
          </svg>
        </div>
      </div>
      
      {/* Enhanced Loading Animation */}
      <div className="space-y-6">
        <div className="flex justify-center">
          <div className="relative">
            {/* Enhanced loading spinner */}
            <div className="w-20 h-20 border-4 border-neutral-200 rounded-full animate-spin relative">
              <div className="absolute top-0 left-0 w-full h-full border-4 border-transparent border-t-primary-500 rounded-full animate-spin"></div>
            </div>
            <div className="absolute inset-0 w-20 h-20 border-4 border-transparent border-t-secondary-500 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
            
            {/* Floating dots around spinner */}
            <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-primary-400 rounded-full animate-bounce-gentle"></div>
            <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-secondary-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '0.5s' }}></div>
            <div className="absolute top-1/2 -right-2 transform -translate-y-1/2 w-3 h-3 bg-success-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '1s' }}></div>
            <div className="absolute top-1/2 -left-2 transform -translate-y-1/2 w-3 h-3 bg-warning-400 rounded-full animate-bounce-gentle" style={{ animationDelay: '1.5s' }}></div>
          </div>
        </div>
        
        <div className="space-y-2">
          <p className="text-lg text-neutral-600 font-medium animate-fade-in-up">Loading your dashboard...</p>
          <div className="flex justify-center space-x-2">
            <div className="w-2 h-2 bg-primary-500 rounded-full animate-bounce"></div>
            <div className="w-2 h-2 bg-secondary-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
            <div className="w-2 h-2 bg-primary-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            <div className="w-2 h-2 bg-secondary-600 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default LoadingSpinner;
