'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Users, MessageCircle, Calendar, Settings, UserPlus, UserMinus, MoreVertical, Clock, Lock } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import UserProfilePage from '../../dashboard/UserProfilePage'

// Reuse functions from PeoplePage.tsx for consistency
const getAvatarUrl = (avatarPath?: string | null) => {
  if (!avatarPath) return undefined;
  if (avatarPath.startsWith("/static/")) return `http://localhost:8080${avatarPath}`;
  return avatarPath;
};

// Reuse User interface from PeoplePage.tsx for consistency
interface User {
  id: string;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
}

interface Group {
  id: string
  name: string
  description: string
  creator_id: string
  created_at: string
  member_count?: number
  is_member?: boolean
  is_creator?: boolean
  has_pending_request?: boolean
}

interface Member {
  id: string
  user_id: string
  status: string
  created_at: string
  user: {
    id: string
    first_name: string
    last_name: string
    avatar_path: string
  }
}

interface Post {
  id: string
  content: string
  image_path?: string
  created_at: string
  user_id: string
  first_name: string
  last_name: string
  avatar: string
}

export default function GroupDetailPage() {
  const params = useParams()
  const router = useRouter()
  const groupId = params.id as string

  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'posts' | 'members' | 'events'>('posts')
  const [newPost, setNewPost] = useState('')
  const [postLoading, setPostLoading] = useState(false)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)

  useEffect(() => {
    if (groupId) {
      fetchGroupData()
    }
  }, [groupId])

  useEffect(() => {
    if (group && activeTab === 'posts') {
      fetchPosts()
    } else if (group && activeTab === 'members') {
      fetchMembers()
    }
  }, [activeTab, group])

  const fetchGroupData = async () => {
    console.log('[DEBUG] fetchGroupData called for groupId:', groupId)
    try {
      setLoading(true)
      console.log('[DEBUG] Making API call to:', `http://localhost:8080/api/groups/${groupId}`)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}`, {
        withCredentials: true
      })
      console.log('[DEBUG] API response received:', response.data)
      setGroup(response.data)
      console.log('[DEBUG] Group data set successfully')
    } catch (error: any) {
      console.error('[ERROR] Error fetching group:', error)
      console.error('[ERROR] Error details:', error.response?.data)
      toast.error('Failed to load group')
      console.log('[DEBUG] Redirecting back to /groups due to error')
      router.push('/groups')
    } finally {
      setLoading(false)
    }
  }

  const fetchMembers = async () => {
    try {
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/members`, {
        withCredentials: true
      })
      setMembers(response.data || [])
    } catch (error) {
      console.error('Error fetching members:', error)
      toast.error('Failed to load members')
    }
  }

  const fetchPosts = async () => {
    try {
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/posts`, {
        withCredentials: true
      })
      setPosts(response.data || [])
    } catch (error) {
      console.error('Error fetching posts:', error)
      toast.error('Failed to load posts')
    }
  }

  const joinGroup = async () => {
    try {
      await axios.post(`http://localhost:8080/api/groups/${groupId}/join`, {}, {
        withCredentials: true
      })
      toast.success('Join request sent!')
      
      // IMMEDIATELY update the group state to show pending
      setGroup(prev => prev ? {
        ...prev,
        has_pending_request: true
      } : null)
      
      // Also fetch updated data
      fetchGroupData()
    } catch (error: any) {
      console.error('Error joining group:', error)
      // Show specific error message from backend
      const errorMessage = error.response?.data?.error || error.response?.data || 'Failed to join group'
      toast.error(errorMessage)
    }
  }

  const leaveGroup = async () => {
    if (!confirm('Are you sure you want to leave this group?')) {
      return
    }

    try {
      await axios.post(`http://localhost:8080/api/groups/${groupId}/leave`, {}, {
        withCredentials: true
      })
      toast.success('Successfully left the group')
      
      // Update the group state to reflect that user is no longer a member
      setGroup(prev => prev ? {
        ...prev,
        is_member: false,
        member_count: Math.max(0, (prev.member_count || 1) - 1)
      } : null)
      
      // Redirect to groups page after leaving
      setTimeout(() => {
        router.push('/groups')
      }, 1500)
    } catch (error: any) {
      console.error('Error leaving group:', error)
      const errorMessage = error.response?.data?.error || error.response?.data || 'Failed to leave group'
      toast.error(errorMessage)
    }
  }

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPost.trim()) return

    try {
      setPostLoading(true)
      await axios.post(`http://localhost:8080/api/groups/${groupId}/posts`, {
        content: newPost
      }, {
        withCredentials: true
      })
      setNewPost('')
      toast.success('Post created!')
      fetchPosts()
    } catch (error) {
      console.error('Error creating post:', error)
      toast.error('Failed to create post')
    } finally {
      setPostLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading group...</p>
        </div>
      </div>
    )
  }

  if (!group) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Group not found</h2>
          <p className="text-gray-600 mb-4">The group you're looking for doesn't exist.</p>
          <Link href="/groups" className="text-blue-600 hover:text-blue-700">
            Back to Groups
          </Link>
        </div>
      </div>
    )
  }

  // If a user is selected, show their profile
  if (selectedUserId) {
    return (
      <UserProfilePage 
        userId={selectedUserId} 
        onBack={() => setSelectedUserId(null)} 
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link
            href="/groups"
            className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-900">{group.name}</h1>
            <p className="text-gray-600 mt-2">{group.description}</p>
            <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                {group.member_count || 0} members
              </span>
              <span>Created {new Date(group.created_at).toLocaleDateString()}</span>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            {group.is_member ? (
              <>
                <Link
                  href={`/groups/${groupId}/chat`}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat
                </Link>
                {group.is_creator ? (
                  <Link
                    href={`/groups/${groupId}/settings`}
                    className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
                  >
                    <Settings className="w-5 h-5" />
                  </Link>
                ) : (
                  <button
                    onClick={leaveGroup}
                    className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                  >
                    <UserMinus className="w-4 h-4" />
                    Leave Group
                  </button>
                )}
              </>
            ) : group.has_pending_request ? (
              <button
                disabled
                className="bg-gray-400 text-white px-6 py-2 rounded-lg cursor-not-allowed flex items-center gap-2"
              >
                <Clock className="w-4 h-4" />
                Pending
              </button>
            ) : (
              <button
                onClick={joinGroup}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Join Group
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-8 w-fit">
          <button
            onClick={() => setActiveTab('posts')}
            className={`px-6 py-2 rounded-md transition-colors ${
              activeTab === 'posts'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Posts
          </button>
          <button
            onClick={() => setActiveTab('members')}
            className={`px-6 py-2 rounded-md transition-colors ${
              activeTab === 'members'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Members
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`px-6 py-2 rounded-md transition-colors ${
              activeTab === 'events'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Events
          </button>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">


            {/* Locked Content for Non-Members */}
            {activeTab === 'posts' && !group.is_member && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Lock className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">
                  Members Only Content
                </h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  You need to be a member of this group to view posts. Join the group to access all content and participate in discussions.
                </p>
                {group.has_pending_request ? (
                  <div className="inline-flex items-center gap-2 bg-yellow-50 text-yellow-700 px-4 py-2 rounded-lg">
                    <Clock className="w-4 h-4" />
                    <span>Join request pending</span>
                  </div>
                ) : (
                  <button
                    onClick={joinGroup}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    Join Group
                  </button>
                )}
              </div>
            )}

            {activeTab === 'posts' && group.is_member && (
              <div className="space-y-6">
                {/* Create Post */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                  <form onSubmit={createPost}>
                    <textarea
                      value={newPost}
                      onChange={(e) => setNewPost(e.target.value)}
                      placeholder="Share something with the group..."
                      className="w-full p-4 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      rows={3}
                    />
                    <div className="flex justify-end mt-4">
                      <button
                        type="submit"
                        disabled={!newPost.trim() || postLoading}
                        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {postLoading ? 'Posting...' : 'Post'}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Posts List */}
                {posts.length === 0 ? (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
                    <MessageCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No posts yet</h3>
                    <p className="text-gray-600">Be the first to share something with the group!</p>
                  </div>
                ) : (
                  posts.map((post) => (
                    <div key={post.id} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-gray-300 rounded-full flex-shrink-0">
                          {post.avatar && (
                            <img
                              src={`http://localhost:8080${post.avatar}`}
                              alt={`${post.first_name} ${post.last_name}`}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-medium text-gray-900">
                              {post.first_name} {post.last_name}
                            </span>
                            <span className="text-sm text-gray-500">
                              {new Date(post.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-gray-700 whitespace-pre-wrap">{post.content}</p>
                          {post.image_path && (
                            <img
                              src={`http://localhost:8080${post.image_path}`}
                              alt="Post image"
                              className="mt-4 rounded-lg max-w-full h-auto"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'members' && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <div className="p-6 border-b border-gray-200">
                  <h3 className="text-lg font-medium text-gray-900">Group Members</h3>
                </div>
                <div className="divide-y divide-gray-200">
                  {members.map((member) => (
                    <div key={member.id} className="p-6 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                          {member.user?.avatar_path ? (
                            <img
                              src={getAvatarUrl(member.user.avatar_path)}
                              alt={member.user.first_name}
                              className="object-cover w-full h-full"
                            />
                          ) : (
                            <span className="text-gray-400 font-bold text-xl">
                              {member.user ? member.user.first_name[0] : '?'}
                            </span>
                          )}
                        </div>
                        <div>
                          <button 
                            onClick={() => member.user && setSelectedUserId(member.user.id)}
                            className="font-medium text-blue-600 hover:text-blue-800 hover:underline cursor-pointer text-left"
                            disabled={!member.user}
                          >
                            {member.user ? `${member.user.first_name} ${member.user.last_name}` : 'Unknown User'}
                          </button>
                          <p className="text-sm text-gray-500">
                            Joined {new Date(member.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      {member.user_id === group.creator_id && (
                        <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                          Creator
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Locked Content for Events Tab - Non-Members */}
            {activeTab === 'events' && !group.is_member && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Lock className="w-8 h-8 text-gray-400" />
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">
                  Members Only Content
                </h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  You need to be a member of this group to view events. Join the group to access all content and participate in discussions.
                </p>
                {group.has_pending_request ? (
                  <div className="inline-flex items-center gap-2 bg-yellow-50 text-yellow-700 px-4 py-2 rounded-lg">
                    <Clock className="w-4 h-4" />
                    <span>Join request pending</span>
                  </div>
                ) : (
                  <button
                    onClick={joinGroup}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    Join Group
                  </button>
                )}
              </div>
            )}

            {activeTab === 'events' && group.is_member && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
                <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No events yet</h3>
                <p className="text-gray-600">Events will appear here when they're created.</p>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                {/* Members can access all features */}
                {group.is_member ? (
                  <>
                    <Link
                      href={`/groups/${groupId}/chat`}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                      Group Chat
                    </Link>
                    <Link
                      href={`/groups/${groupId}/events`}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                    >
                      <Calendar className="w-5 h-5" />
                      Events
                    </Link>
                    <Link
                      href={`/groups/${groupId}/members`}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                    >
                      <Users className="w-5 h-5" />
                      View All Members
                    </Link>
                  </>
                ) : (
                  /* Non-members can only view members */
                  <>
                    <button
                      onClick={() => setActiveTab('members')}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
                    >
                      <Users className="w-5 h-5" />
                      View Members
                    </button>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-2 text-gray-500 text-sm mb-2">
                        <Lock className="w-4 h-4" />
                        <span>Members Only</span>
                      </div>
                      <div className="space-y-1 text-sm text-gray-400">
                        <div className="flex items-center gap-2">
                          <MessageCircle className="w-4 h-4" />
                          <span>Group Chat</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          <span>Events</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
