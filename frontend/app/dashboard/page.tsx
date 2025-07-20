'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../lib/axios';
import toast from 'react-hot-toast';
import { User, LogOut, Home, Users, MessageCircle, Bell, Settings } from 'lucide-react';
import { ProfilePage } from '../profile/page';
import PeoplePage from './PeoplePage';
import React, { useRef } from 'react';
import Link from 'next/link';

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
  const [selectedPage, setSelectedPage] = useState<'home' | 'profile' | 'people'>('home');
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState<File | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'almost_private' | 'private'>('public');
  const [followers, setFollowers] = useState<User[]>([]);
  const [allowedFollowers, setAllowedFollowers] = useState<string[]>([]);
  const [fetchingFollowers, setFetchingFollowers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);


  const fetchPosts = async () => {
    setFeedLoading(true);
    try { // TODO: add pagination api/all-posts
      const res = await api.get('/api/posts', { withCredentials: true });
      setPosts(res.data);
    } catch {
      setPosts([]);
    } finally {
      setFeedLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
    fetchPosts();
  }, []);

  useEffect(() => {
    if (privacy === 'private' && user) {
      setFetchingFollowers(true);
      api.get(`/api/users/${user.id}/followers`).then(res => {
        setFollowers(res.data);
      }).catch(() => setFollowers([])).finally(() => setFetchingFollowers(false));
    }
  }, [privacy, user]);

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

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    // Create optimistic post
    const optimisticId = 'temp-' + Date.now();
    const now = new Date();
    const optimisticPost = {
      id: optimisticId,
      user_id: user!.id,
      content: postContent,
      image_path: postImage ? URL.createObjectURL(postImage) : null, // Show preview for optimistic
      privacy,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
      user: {
        id: user!.id,
        first_name: user!.first_name,
        last_name: user!.last_name,
        avatar_path: user!.avatar_path,
      },
    };
    setPosts(prev => [optimisticPost, ...((prev ?? []))]);

    try {
      const formData = new FormData();
      formData.append('content', postContent);
      formData.append('privacy', privacy);
      if (postImage) formData.append('image', postImage);
      if (privacy === 'private') {
        allowedFollowers.forEach(fid => formData.append('allowed_followers', fid));
      }
      await api.post('/api/posts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true, // Ensure cookies/session are sent
      });
      toast.success('Post created!');
      setPostContent('');
      setPostImage(null);
      setPrivacy('public');
      setAllowedFollowers([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchPosts(); // Refresh feed with real data
    } catch (err: any) {
      // Remove optimistic post
      setPosts(prev => (prev ?? []).filter(p => p.id !== optimisticId));
      toast.error(err.response?.data?.error || 'Failed to create post');
    } finally {
      setSubmitting(false);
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
                      className="h-8 w-8 rounded-full cursor-pointer"
                      onClick={() => setSelectedPage('profile')}
                    />
                  ) : (
                    <div
                      className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center cursor-pointer"
                      onClick={() => setSelectedPage('profile')}
                    >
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
            <button
              onClick={() => setSelectedPage('home')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'home' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <Home className="h-5 w-5" />
              <span>Home</span>
            </button>
            <button
              onClick={() => setSelectedPage('people')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'people' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <Users className="h-5 w-5" />
              <span>People</span>
            </button>
            <a
              href="/groups"
              className="flex items-center space-x-2 py-4 px-1 border-b-2 border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
            >
              <Users className="h-5 w-5" />
              <span>Groups</span>
            </a>
            <button
              onClick={() => setSelectedPage('profile')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'profile' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <User className="h-5 w-5" />
              <span>Profile</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {selectedPage === 'profile' ? (
            <ProfilePage />
          ) : selectedPage === 'people' ? (
            <PeoplePage />
          ) : (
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
                  <form onSubmit={handlePostSubmit} encType="multipart/form-data">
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
                        <label htmlFor="post-content" className="sr-only">Post Content</label>
                        <textarea
                          id="post-content"
                          placeholder="What's on your mind?"
                          className="input resize-none w-full"
                          rows={3}
                          value={postContent}
                          onChange={e => setPostContent(e.target.value)}
                          // Remove required so image-only posts are allowed
                        />
                      </div>
                    </div>
                    <div className="flex flex-col md:flex-row md:items-center md:space-x-4 mb-3">
                      <div className="flex items-center space-x-2 mb-2 md:mb-0">
                        <label htmlFor="post-image" className="text-sm font-medium">Add Photo or GIF:</label>
                        <input
                          id="post-image"
                          type="file"
                          accept="image/*,image/gif"
                          ref={fileInputRef}
                          onChange={e => {
                            if (e.target.files && e.target.files[0]) {
                              setPostImage(e.target.files[0]);
                            } else {
                              setPostImage(null);
                            }
                          }}
                        />
                        {postImage && (
                          <>
                            <span className="text-xs text-gray-500">{postImage.name}</span>
                            <button
                              type="button"
                              className="ml-2 px-2 py-1 bg-red-100 text-red-600 rounded hover:bg-red-200"
                              onClick={() => {
                                setPostImage(null);
                                if (fileInputRef.current) fileInputRef.current.value = '';
                              }}
                            >
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                      <div className="flex items-center space-x-2">
                        <label htmlFor="privacy-select" className="text-sm font-medium">Privacy:</label>
                        <select
                          id="privacy-select"
                          className="input"
                          value={privacy}
                          onChange={e => setPrivacy(e.target.value as any)}
                        >
                          <option value="public">Public</option>
                          <option value="almost_private">Almost Private (Followers)</option>
                          <option value="private">Private (Selected Followers)</option>
                        </select>
                      </div>
                      {privacy === 'private' && (
                        <div className="flex flex-col md:flex-row md:items-center md:space-x-2 mt-2 md:mt-0">
                          <label htmlFor="allowed-followers-select" className="text-sm font-medium mr-2">Allowed Followers:</label>
                          {fetchingFollowers ? (
                            <span className="text-xs text-gray-500">Loading followers...</span>
                          ) : (
                            <select
                              id="allowed-followers-select"
                              multiple
                              className="input"
                              value={allowedFollowers}
                              onChange={e => {
                                const options = Array.from(e.target.selectedOptions).map(o => o.value);
                                setAllowedFollowers(options);
                              }}
                              title="Select allowed followers"
                            >
                              {followers.map(f => (
                                <option key={f.id} value={f.id}>
                                  {f.first_name} {f.last_name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </div>
                    {/* Image preview */}
                    {postImage && (
                      <div className="mb-3">
                        <img
                          src={URL.createObjectURL(postImage)}
                          alt="Preview"
                          className="max-w-xs max-h-60 rounded border"
                        />
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submitting || (!postContent && !postImage)} // Disable if both are empty
                      >
                        {submitting ? 'Posting...' : 'Post'}
                      </button>
                    </div>
                  </form>
                </div>
                {/* Posts Feed */}
                {feedLoading ? (
                  <div className="text-center text-gray-500">Loading posts...</div>
                ) : (posts ?? []).length === 0 ? (
                  <div className="text-center text-gray-500">No posts yet.</div>
                ) : (
                  (posts ?? []).map(post => (
                    <div key={post.id} className="card p-6 mb-4">
                      <Link href={`/posts/${post.id}`} className="block cursor-pointer" style={{ textDecoration: 'none', color: 'inherit' }}>
                        <div className="flex items-center space-x-3 mb-4">
                          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
                            {post.user && post.user.avatar_path ? (
                              <img src={getAvatarUrl(post.user.avatar_path)} alt={post.user.first_name} className="object-cover w-full h-full" />
                            ) : (
                              <User className="h-5 w-5 text-gray-600" />
                            )}
                          </div>
                          <div>
                            <h4 className="font-medium text-gray-900">{post.user ? `${post.user.first_name} ${post.user.last_name}` : 'Unknown'}</h4>
                            <p className="text-sm text-gray-500">{new Date(post.created_at).toLocaleString()}</p>
                          </div>
                        </div>
                        <p className="text-gray-800 mb-2">{post.content}</p>
                        {post.image_path && (
                          <img src={`http://localhost:8080${post.image_path}`} alt="Post" className="max-w-full rounded mb-2" />
                        )}
                        <div className="text-xs text-gray-400">Privacy: {post.privacy}</div>
                      </Link>
                      <div className="flex justify-end mt-2">
                        <Link href={`/posts/${post.id}`} className="flex items-center space-x-1 text-blue-500 hover:underline">
                          <MessageCircle className="h-5 w-5" />
                          <span>Comment</span>
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}