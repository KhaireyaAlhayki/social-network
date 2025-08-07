'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../lib/axios';
import toast from 'react-hot-toast';
import { User, LogOut, Home, Users, MessageCircle, Bell, Settings } from 'lucide-react';
import { ProfilePage } from '../profile/page';
import PeoplePage from './PeoplePage';
import GroupsPage from '../groups/page';
import React, { useRef } from 'react';
import Link from 'next/link';
import { WebSocketProvider, useWebSocket } from '../../lib/useWebSocket';
import Chat from '../chat/chat';
import { fetchEligibleUsers } from '../../lib/fetchEligibleUsers';
import ConversationList from '../chat/conversationList';
import type { User as ChatUser } from '../../lib/fetchEligibleUsers';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
}

interface Follower {
  id: string;
  follower: User;
}

function DashboardContent() {
  // All hooks at the top
  const { lastMessage } = useWebSocket(); // Get WebSocket message
  const [chatState, setChatState] = useState<{
    isOpen: boolean;
    recipient: ChatUser | null;
    showUserList: boolean;
  }>({
    isOpen: false,
    recipient: null,
    showUserList: true
  });
  const [eligibleUsers, setEligibleUsers] = useState<ChatUser[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null); 
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const [selectedPage, setSelectedPage] = useState<'home' | 'profile' | 'people' | 'groups'>('home');
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState<File | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'almost_private' | 'private'>('public');
  const [followers, setFollowers] = useState<any[]>([]);
  const [allowedFollowers, setAllowedFollowers] = useState<string[]>([]);
  const [fetchingFollowers, setFetchingFollowers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [recentConversations, setRecentConversations] = useState<string[]>([]);


  useEffect(() => {
    checkAuth();
    fetchPosts();
  }, []);

  useEffect(() => {
    if (privacy === 'private' && user) {
      setFetchingFollowers(true);
      api.get(`/api/users/${user.id}/followers`).then(res => {
        setFollowers(Array.isArray(res.data) ? res.data : []);
      }).catch(() => setFollowers([])).finally(() => setFetchingFollowers(false));
    }
  }, [privacy, user]);

  useEffect(() => {
    if (user) {
      fetchEligibleUsers(user.id).then(users => {
        setEligibleUsers(users as ChatUser[]);
      });
    }
  }, [user]);

  // Handle WebSocket messages for real-time updates
  useEffect(() => {
    if (!lastMessage || !user) return;

    // Handle eligible users updates in real-time
    if (lastMessage.type === 'eligible_users_update') {
      console.log('Received eligible users update via WebSocket');
      
      // Refresh eligible users list immediately
      fetchEligibleUsers(user.id).then(users => {
        setEligibleUsers(users as ChatUser[]);
        console.log('Eligible users list updated in real-time');
      }).catch(error => {
        console.error('Error refreshing eligible users:', error);
      });
    }
    
    // Legacy support for other message types
    if (lastMessage.type === 'user_registered' || 
        lastMessage.type === 'follow_relationship_changed') {
      console.log('Received legacy real-time update:', lastMessage.type);
      
      // Refresh eligible users list
      fetchEligibleUsers(user.id).then(users => {
        setEligibleUsers(users as ChatUser[]);
      }).catch(error => {
        console.error('Error refreshing eligible users:', error);
      });
    }
  }, [lastMessage, user]);

  // Auto-refresh posts every 10 seconds for smooth updates
  useEffect(() => {
    const interval = setInterval(() => {
      if (user && selectedPage === 'home') {
        fetchPosts();
      }
    }, 10000); // 10 seconds for smooth updates
    return () => clearInterval(interval);
  }, [user, selectedPage]);

  // Auto-refresh user data every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (user) {
        checkAuth(); // This will update user data if needed
      }
    }, 60000); // 60 seconds
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    if (privacy === 'private' && user) {
      setFetchingFollowers(true);
      api.get(`/api/users/${user.id}/followers`).then(res => {
        setFollowers(res.data);
      }).catch(() => setFollowers([])).finally(() => setFetchingFollowers(false));
    }
  }, [privacy, user]);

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

  function isUser(obj: any): obj is { id: string; name: string; avatar?: string } {
    return obj && typeof obj === 'object' && typeof obj.id === 'string' && typeof obj.name === 'string';
  }

  const handleMessageActivity = (userId: string) => {
    setRecentConversations(prev => [
      userId,
      ...prev.filter(id => id !== userId)
    ]);
  };

  // Order eligible users by recency
  const orderedEligibleUsers = useMemo(() => {
    return [...eligibleUsers].sort((a, b) => {
      const aIdx = recentConversations.indexOf(a.id);
      const bIdx = recentConversations.indexOf(b.id);
      if (aIdx === -1 && bIdx === -1) return 0;
      if (aIdx === -1) return 1;
      if (bIdx === -1) return -1;
      return aIdx - bIdx;
    });
  }, [eligibleUsers, recentConversations]);
  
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
                    onClick={() => {
                      setChatState({
                        isOpen: !chatState.isOpen,
                        recipient: null,
                        showUserList: true,
                      });
                    }}
                    className={`p-2 relative ${chatState.isOpen ? 'text-blue-500' : 'text-gray-400 hover:text-gray-500'}`}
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
            <button
              onClick={() => setSelectedPage('groups')}
              className={`flex items-center space-x-2 py-4 px-1 border-b-2 ${selectedPage === 'groups' ? 'border-primary-500 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
            >
              <Users className="h-5 w-5" />
              <span>Groups</span>
            </button>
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
          ) : selectedPage === 'groups' ? (
            <GroupsPage />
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
                <div className="card p-6 mb-6 bg-white shadow-lg rounded-xl border border-gray-100">
                  <form onSubmit={handlePostSubmit} encType="multipart/form-data" className="space-y-6">
                    <div className="flex items-center space-x-3 mb-4">
                      {user.avatar_path ? (
                        <img
                          src={getAvatarUrl(user.avatar_path)}
                          alt={`${user.first_name} ${user.last_name}`}
                          className="h-12 w-12 rounded-full border-2 border-primary-200 shadow-sm object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-full bg-primary-600 flex items-center justify-center">
                          <User className="h-6 w-6 text-white" />
                        </div>
                      )}
                      <div className="flex-1">
                        <label htmlFor="post-content" className="sr-only">Post Content</label>
                        <textarea
                          id="post-content"
                          placeholder="What's on your mind?"
                          className="input resize-none w-full min-h-[60px] border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-primary-300 focus:border-primary-400 transition text-base bg-gray-50 shadow-sm"
                          rows={3}
                          value={postContent}
                          onChange={e => setPostContent(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                      <div className="flex flex-col space-y-2">
                        <label htmlFor="post-image" className="text-sm font-medium">Add Photo or GIF:</label>
                        <input
                          id="post-image"
                          type="file"
                          accept="image/*,image/gif"
                          ref={fileInputRef}
                          className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 transition"
                          onChange={e => {
                            if (e.target.files && e.target.files[0]) {
                              setPostImage(e.target.files[0]);
                            } else {
                              setPostImage(null);
                            }
                          }}
                        />
                        {postImage && (
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-xs text-gray-500">{postImage.name}</span>
                            <button
                              type="button"
                              className="px-2 py-1 bg-red-100 text-red-600 rounded hover:bg-red-200"
                              onClick={() => {
                                setPostImage(null);
                                if (fileInputRef.current) fileInputRef.current.value = '';
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col space-y-2">
                        <span className="text-sm font-semibold text-gray-700">Privacy & Allowed Followers</span>
                      <div className="flex items-center space-x-2">
                        <label htmlFor="privacy-select" className="text-sm font-medium">Privacy:</label>
                        <select
                          id="privacy-select"
                            className="input border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-300 focus:border-primary-400 transition text-sm bg-gray-50 shadow-sm"
                          value={privacy}
                          onChange={e => setPrivacy(e.target.value as any)}
                        >
                          <option value="public">Public</option>
                          <option value="almost_private">Almost Private (Followers)</option>
                          <option value="private">Private (Selected Followers)</option>
                        </select>
                      </div>
                        {privacy === 'almost_private' && (
                          <div className="mt-1 text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded px-3 py-2">
                            Only your followers <b>(and you)</b> will be able to see this post.
                          </div>
                        )}
                      {privacy === 'private' && (
                          <div className="flex flex-col mt-2">
                            <label htmlFor="allowed-followers-select" className="text-sm font-medium mb-1">Allowed Followers:</label>
                            {(followers ?? []).length === 0 ? (
                              <div className="flex flex-col items-start bg-yellow-50 border border-yellow-200 rounded p-3 mb-2">
                                <span className="text-sm text-yellow-800 mb-2">You have no followers yet. Go to the People page to find and follow users!</span>
                                <button
                                  type="button"
                                  className="inline-block px-4 py-2 bg-primary-600 text-white rounded hover:bg-primary-700 transition text-sm font-medium"
                                  onClick={() => setSelectedPage('people')}
                                >
                                  Go to People
                                </button>
                              </div>
                            ) : (
                              <div className="flex-1">
                                {/* Selected followers as chips */}
                                <div className="flex flex-wrap gap-2 mb-2">
                                  {allowedFollowers.length === 0 && (
                                    <span className="text-xs text-gray-400">No followers selected</span>
                                  )}
                                  {(followers ?? [])
                                    .filter(f => allowedFollowers.includes(f.follower.id))
                                    .map(f => (
                                      <span key={f.follower.id} className="flex items-center bg-primary-100 text-primary-700 rounded-full px-3 py-1 text-xs font-medium shadow hover:bg-primary-200 transition">
                                        {f.follower.avatar_path ? (
                                          <img src={`http://localhost:8080${f.follower.avatar_path}`} alt={f.follower.first_name} className="w-5 h-5 rounded-full mr-2" />
                                        ) : (
                                          <span className="w-5 h-5 rounded-full bg-primary-300 flex items-center justify-center mr-2">
                                            <User className="h-3 w-3 text-white" />
                                          </span>
                                        )}
                                        {f.follower.first_name} {f.follower.last_name}
                                        <button
                                          type="button"
                                          aria-label={`Remove ${f.follower.first_name} ${f.follower.last_name}`}
                                          className="ml-2 text-primary-500 hover:text-red-500 focus:outline-none"
                                          onClick={() => setAllowedFollowers(allowedFollowers.filter(id => id !== f.follower.id))}
                                        >
                                          &times;
                                        </button>
                                      </span>
                                    ))}
                                </div>
                                {/* Clickable followers list */}
                                <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-300 rounded-lg p-2 bg-gray-50">
                                  {(followers ?? []).map(f => {
                                    const isSelected = allowedFollowers.includes(f.follower.id);
                                    return (
                                      <button
                                        key={f.follower.id}
                                        type="button"
                                        className={`w-full flex items-center space-x-3 p-2 rounded-lg transition-all ${
                                          isSelected 
                                            ? 'bg-primary-100 border border-primary-300 text-primary-700' 
                                            : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:border-gray-300'
                                        }`}
                                        onClick={() => {
                                          if (isSelected) {
                                            setAllowedFollowers(allowedFollowers.filter(id => id !== f.follower.id));
                                          } else {
                                            setAllowedFollowers([...allowedFollowers, f.follower.id]);
                                          }
                                        }}
                                      >
                                        {f.follower.avatar_path ? (
                                          <img src={`http://localhost:8080${f.follower.avatar_path}`} alt={f.follower.first_name} className="w-8 h-8 rounded-full" />
                                        ) : (
                                          <span className="w-8 h-8 rounded-full bg-primary-300 flex items-center justify-center">
                                            <User className="h-4 w-4 text-white" />
                                          </span>
                                        )}
                                        <span className="flex-1 text-left font-medium">
                                          {f.follower.first_name} {f.follower.last_name}
                                        </span>
                                        {isSelected && (
                                          <span className="text-primary-600 text-sm">✓ Selected</span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="text-xs text-gray-500 mt-1">Click on a follower to select/deselect them for this private post.</div>
                              </div>
                          )}
                        </div>
                      )}
                      </div>
                    </div>
                    {/* Image preview */}
                    {postImage && (
                      <div className="mb-3">
                        <img
                          src={URL.createObjectURL(postImage)}
                          alt="Preview"
                          className="max-w-xs max-h-60 rounded border shadow"
                        />
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="btn btn-primary bg-gradient-to-r from-primary-500 to-primary-700 text-white font-semibold px-6 py-2 rounded-lg shadow hover:from-primary-600 hover:to-primary-800 focus:outline-none focus:ring-2 focus:ring-primary-400 transition disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={submitting || (!postContent && !postImage)}
                      >
                        {submitting ? 'Posting...' : 'Post'}
                      </button>
                    </div>
                  </form>
                </div>
                {/* Divider */}
                <div className="border-t border-gray-200 my-6"></div>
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
                          <span>Comment{post.comment_count === 1 ? '' : 's'} ({post.comment_count ?? 0})</span>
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
      {chatState.isOpen && (
        <div className="fixed bottom-0 right-0 w-full md:w-96 h-[500px] bg-white shadow-lg rounded-t-lg border border-gray-200 flex flex-col z-50">
          <div className="flex justify-between items-center p-3 border-b bg-gray-50">
            <h3 className="font-medium">
              {chatState.recipient 
                ? `Chat with ${chatState.recipient.name}`
                : 'Messages'}
            </h3>
            <div className="flex space-x-2">
              {chatState.recipient && (
                <button
                  onClick={() => setChatState(prev => ({
                    ...prev,
                    recipient: null,
                    showUserList: true
                  }))}
                  className="text-gray-500 hover:text-gray-700"
                  aria-label="Back to conversations"
                >
                  <Users className="h-5 w-5" />
                </button>
              )}
              <button
                onClick={() => setChatState(prev => ({
                  ...prev,
                  isOpen: false
                }))}
                className="text-gray-500 hover:text-gray-700"
                aria-label="Close chat"
              >
	                ×
              </button>
            </div>
          </div>
          
          <div className="flex-1 overflow-hidden flex">
            {chatState.showUserList && (
              <div className="w-full md:w-1/3 border-r">
                <ConversationList 
                  users={orderedEligibleUsers}
                  startConversation={(user) => {
                    setChatState({
                      isOpen: true,
                      recipient: user,
                      showUserList: false,
                    });
                  }}
                />
              </div>
            )}
            
            <div className={`${chatState.showUserList ? 'hidden md:block md:w-2/3' : 'w-full'}`}>
              {chatState.recipient && user ? (
                <Chat
                  currentUser={{
                    id: user.id,
                    name: `${user.first_name} ${user.last_name}`,
                    avatar: getAvatarUrl(user.avatar_path)
                  }}
                  recipient={chatState.recipient}
                  onClose={() => setChatState(prev => ({
                    ...prev,
                    showUserList: true,
                    recipient: null
                  }))}
                  onMessageActivity={handleMessageActivity}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                  <div className="text-center p-4">
                    <MessageCircle className="h-8 w-8 mx-auto mb-2" />
                    <p>Select a conversation</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <WebSocketProvider>
      <DashboardContent />
    </WebSocketProvider>
  );
}