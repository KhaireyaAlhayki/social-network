'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import axios from 'axios'
import toast from 'react-hot-toast'
import Link from 'next/link'
import { ArrowLeft, Users, MessageCircle, Settings, UserPlus, UserMinus, Clock, Lock, Plus, Calendar, User } from 'lucide-react'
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

interface EventOption {
  id: string
  event_id: string
  option_text: string
  option_order: number
  created_at: string
}

interface EventResponse {
  id: string
  event_id: string
  user_id: string
  option_id: string
  created_at: string
}

interface Event {
  id: string
  group_id: string
  title: string
  description: string
  event_date: string
  created_by: string
  created_at: string
  options: EventOption[]
  user_response?: EventResponse
  response_counts: { [key: string]: number }
  creator_name?: string
}

export default function GroupDetailPage() {
  const params = useParams()
  const router = useRouter()
  const groupId = params.id as string

  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [posts, setPosts] = useState<any[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'posts' | 'members' | 'events'>('posts')
  const [eventsSubTab, setEventsSubTab] = useState<'upcoming' | 'past'>('upcoming')
  
  // Posts state
  const [postContent, setPostContent] = useState('')
  const [postImage, setPostImage] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedLoading, setFeedLoading] = useState(true)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [showCreateEventForm, setShowCreateEventForm] = useState(false)
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    event_date: '',
    options: ['Going', 'Not Going']
  })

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
    } else if (group && activeTab === 'events') {
      fetchEvents()
    }
  }, [activeTab, group])

  const fetchGroupData = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}`, {
        withCredentials: true
      })
      setGroup(response.data)
    } catch (error) {
      console.error('Error fetching group:', error)
      toast.error('Failed to load group')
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
    }
  }

  const fetchPosts = async () => {
    try {
      setFeedLoading(true)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/posts`, {
        withCredentials: true
      })
      setPosts(response.data || [])
    } catch (error) {
      console.error('Error fetching posts:', error)
      setPosts([])
    } finally {
      setFeedLoading(false)
    }
  }

  const fetchEvents = async () => {
    try {
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/events`, {
        withCredentials: true
      })
      setEvents(response.data || [])
    } catch (error) {
      console.error('Error fetching events:', error)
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

  if (selectedUserId) {
    return (
      <UserProfilePage 
        userId={selectedUserId} 
        onBack={() => setSelectedUserId(null)} 
      />
    )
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
                {group.is_creator && (
                  <Link
                    href={`/groups/${groupId}/settings`}
                    className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 transition-colors flex items-center gap-2"
                  >
                    <Settings className="w-4 h-4" />
                    Settings
                  </Link>
                )}
              </>
            ) : (
              <button
                className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Join Group
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-8">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('posts')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'posts'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Posts
            </button>
            <button
              onClick={() => setActiveTab('events')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'events'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Events
            </button>
            <button
              onClick={() => setActiveTab('members')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'members'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Members ({group.member_count || 0})
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            {activeTab === 'posts' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900">Group Posts</h2>
                {group.is_member ? (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <p className="text-gray-600">Posts functionality will be implemented here.</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 text-center">
                    <Lock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Members Only</h3>
                    <p className="text-gray-600 mb-4">Join this group to view and create posts.</p>
                    <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                      Join Group
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'events' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900">Group Events</h2>
                {group.is_member ? (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <p className="text-gray-600">Events functionality will be implemented here.</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 text-center">
                    <Lock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Members Only</h3>
                    <p className="text-gray-600 mb-4">Join this group to view and participate in events.</p>
                    <button className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                      Join Group
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'members' && (
              <div className="space-y-6">
                <h2 className="text-xl font-semibold text-gray-900">Group Members</h2>
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {members.map((member) => (
                      <div key={member.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                        <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-medium">
                          {member.user.first_name[0]}{member.user.last_name[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {member.user.first_name} {member.user.last_name}
                          </p>
                          <p className="text-xs text-gray-500">
                            Joined {new Date(member.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-3">
                {group.is_member ? (
                  <>
                    <Link
                      href={`/groups/${groupId}/chat`}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-5 h-5" />
                      Group Chat
                    </Link>
                    <button
                      onClick={() => setActiveTab('events')}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
                    >
                      <Calendar className="w-5 h-5" />
                      Events
                    </button>
                    <button
                      onClick={() => setActiveTab('members')}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
                    >
                      <Users className="w-5 h-5" />
                      View All Members
                    </button>
                  </>
                ) : (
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
