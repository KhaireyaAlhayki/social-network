'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../lib/axios';
import toast from 'react-hot-toast';
import { User, LogOut, Home, Users, MessageCircle, Bell, Settings } from 'lucide-react';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
}

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
    } catch (error) {
      // User not authenticated, redirect to login
      router.push('/login');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
      setUser(null);
      router.push('/login');
      toast.success('Logged out successfully');
    } catch (error) {
      toast.error('Failed to logout');
    }
  };

  // Helper to get full avatar URL
  const getAvatarUrl = (avatarPath?: string) => {
    if (!avatarPath) return undefined;
    if (avatarPath.startsWith('/static/uploads/')) {
      return `http://localhost:8080${avatarPath}`;
    }
    return avatarPath;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">Social Network</h1>
            </div>
            
            <div className="flex items-center space-x-4">
              <button 
                className="p-2 text-gray-400 hover:text-gray-500"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="h-6 w-6" />
              </button>
              <button 
                className="p-2 text-gray-400 hover:text-gray-500"
                title="Messages"
                aria-label="Messages"
              >
                <MessageCircle className="h-6 w-6" />
              </button>
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2">
                  {user.avatar_path ? (
                    <img
                      src={getAvatarUrl(user.avatar_path)}
                      alt={`${user.first_name} ${user.last_name}`}
                      className="h-8 w-8 rounded-full"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center">
                      <User className="h-4 w-4 text-white" />
                    </div>
                  )}
                  <span className="text-sm font-medium text-gray-700">
                    {user.first_name} {user.last_name}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-400 hover:text-gray-500"
                  title="Logout"
                  aria-label="Logout"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            <a
              href="/dashboard"
              className="flex items-center space-x-2 py-4 px-1 border-b-2 border-primary-500 text-primary-600"
            >
              <Home className="h-5 w-5" />
              <span>Home</span>
            </a>
            <a
              href="/users"
              className="flex items-center space-x-2 py-4 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              <Users className="h-5 w-5" />
              <span>People</span>
            </a>
            <a
              href="/groups"
              className="flex items-center space-x-2 py-4 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              <Users className="h-5 w-5" />
              <span>Groups</span>
            </a>
            <a
              href="/profile"
              className="flex items-center space-x-2 py-4 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              <User className="h-5 w-5" />
              <span>Profile</span>
            </a>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Sidebar */}
            <div className="lg:col-span-1">
              <div className="card p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
                <div className="space-y-3">
                  <button className="w-full btn btn-primary">
                    Create Post
                  </button>
                  <button className="w-full btn btn-outline">
                    Create Group
                  </button>
                  <button className="w-full btn btn-outline">
                    Find People
                  </button>
                </div>
              </div>
            </div>

            {/* Main Feed */}
            <div className="lg:col-span-2">
              <div className="card p-6 mb-6">
                <div className="flex items-center space-x-3 mb-4">
                  {user.avatar_path ? (
                    <img
                      src={getAvatarUrl(user.avatar_path)}
                      alt={`${user.first_name} ${user.last_name}`}
                      className="h-10 w-10 rounded-full"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center">
                      <User className="h-5 w-5 text-white" />
                    </div>
                  )}
                  <div className="flex-1">
                    <textarea
                      placeholder="What's on your mind?"
                      className="input resize-none"
                      rows={3}
                    />
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex space-x-2">
                    <button className="btn btn-outline text-sm">
                      Add Photo
                    </button>
                    <button className="btn btn-outline text-sm">
                      Add GIF
                    </button>
                  </div>
                  <button className="btn btn-primary">
                    Post
                  </button>
                </div>
              </div>

              {/* Posts Feed */}
              <div className="space-y-6">
                <div className="card p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                      <User className="h-5 w-5 text-gray-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">John Doe</h4>
                      <p className="text-sm text-gray-500">2 hours ago</p>
                    </div>
                  </div>
                  <p className="text-gray-900 mb-4">
                    Just finished building this amazing social network! 🚀
                  </p>
                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <button className="flex items-center space-x-1 hover:text-primary-600">
                      <span>👍</span>
                      <span>Like</span>
                    </button>
                    <button className="flex items-center space-x-1 hover:text-primary-600">
                      <span>💬</span>
                      <span>Comment</span>
                    </button>
                    <button className="flex items-center space-x-1 hover:text-primary-600">
                      <span>↗️</span>
                      <span>Share</span>
                    </button>
                  </div>
                </div>

                <div className="card p-6">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                      <User className="h-5 w-5 text-gray-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">Jane Smith</h4>
                      <p className="text-sm text-gray-500">5 hours ago</p>
                    </div>
                  </div>
                  <p className="text-gray-900 mb-4">
                    Excited to be part of this new social network! The features are incredible.
                  </p>
                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <button className="flex items-center space-x-1 hover:text-primary-600">
                      <span>👍</span>
                      <span>Like</span>
                    </button>
                    <button className="flex items-center space-x-1 hover:text-primary-600">
                      <span>💬</span>
                      <span>Comment</span>
                    </button>
                    <button className="flex items-center space-x-1 hover:text-primary-600">
                      <span>↗️</span>
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
} 