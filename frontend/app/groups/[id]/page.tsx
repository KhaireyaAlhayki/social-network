
'use client'
import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Users, MessageCircle, Calendar, Settings, UserPlus, UserMinus, MoreVertical, Clock, Lock, Plus, User, Image } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import UserProfilePage from '../../dashboard/UserProfilePage'
import UserListItem from '@/components/UserListItem'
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
  avatar_path?: string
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
interface EventVoter {
  user_id: string
  first_name: string
  last_name: string
  avatar_path: string
}
interface EventVoterDetails {
  option_id: string
  option_text: string
  voters: EventVoter[]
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

interface EventVoter {
  user_id: string
  first_name: string
  last_name: string
  avatar_path: string
}

interface EventVoterDetails {
  option_id: string
  option_text: string
  voters: EventVoter[]
}
interface Post {
  id: string
  user_id: string
  group_id?: string
  content: string
  image_path?: string
  created_at: string
  updated_at: string
  user?: {
    id: string
    first_name: string
    last_name: string
    avatar_path?: string
  }
  comment_count: number
}
interface GroupDetailPageProps {
  groupId?: string;
  onOpenGroupChat?: (groupId: string) => void;
}

export default function GroupDetailPage({ 
  groupId: propGroupId, 
  onOpenGroupChat,
  unreadCount = 0
}: { 
  groupId?: string;
  onOpenGroupChat?: (groupId: string) => void;
  unreadCount?: number;
}) {
  const params = useParams()
  const router = useRouter()
  const groupId = propGroupId || (params.id as string)
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'posts' | 'members' | 'events'>('posts')
  const [eventsSubTab, setEventsSubTab] = useState<'upcoming' | 'past'>('upcoming')
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [showCreateEventForm, setShowCreateEventForm] = useState(false)
  const [showResultsForEvent, setShowResultsForEvent] = useState<string | null>(null)
  const [voterDetails, setVoterDetails] = useState<{ [eventId: string]: EventVoterDetails[] }>({})
  const [loadingResults, setLoadingResults] = useState<string | null>(null)
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    event_date: '',
    options: ['Going', 'Not Going']
  })
  
  // Posts state
  const [postContent, setPostContent] = useState('')
  const [postImage, setPostImage] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedLoading, setFeedLoading] = useState(true)
  const [isInIframe, setIsInIframe] = useState(false)
  
  // Avatar update state
  const [showAvatarUpdate, setShowAvatarUpdate] = useState(false)
  const [newAvatar, setNewAvatar] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [updatingAvatar, setUpdatingAvatar] = useState(false)
  
  // User invitation state
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [selectedUsers, setSelectedUsers] = useState<User[]>([])
  const [inviting, setInviting] = useState(false)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)

  useEffect(() => {
    if (groupId) {
      fetchGroupData()
      fetchCurrentUser()
      fetchMembers()
      fetchEvents()
      fetchPosts()
    }
    // Check if accessed from dashboard via URL parameter
    const urlParams = new URLSearchParams(window.location.search)
    const fromDashboard = urlParams.get('from') === 'dashboard'
    console.log('[DEBUG] Group page - From dashboard:', fromDashboard)
    setIsInIframe(fromDashboard)
  }, [groupId])
  useEffect(() => {
    if (group && activeTab === 'members') {
      fetchMembers()
    } else if (group && activeTab === 'events') {
      fetchEvents()
    } else if (group && activeTab === 'posts') {
      fetchPosts()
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
  const fetchCurrentUser = async () => {
    try {
      const response = await axios.get('http://localhost:8080/api/auth/me', {
        withCredentials: true
      })
      setCurrentUser(response.data)
    } catch (error) {
      console.error('Error fetching current user:', error)
      setCurrentUser(null)
    }
  }
  const fetchMembers = async () => {
    try {
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/members`, {
        withCredentials: true
      })
      setMembers(response.data || [])
    } catch (error: any) {
      console.error('Error fetching members:', error)
      // Only show error notification if user is a member (403 errors for non-members are expected)
      if (group?.is_member && error.response?.status !== 403) {
        toast.error('Failed to load members')
      }
    }
  }
  const fetchEvents = async () => {
    try {
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/events`, {
        withCredentials: true
      })
      setEvents(response.data || [])
    } catch (error: any) {
      console.error('Error fetching events:', error)
      // Only show error notification if user is a member (403 errors for non-members are expected)
      if (group?.is_member && error.response?.status !== 403) {
        toast.error('Failed to load events')
      }
    }
  }
  const fetchPosts = async () => {
    try {
      setFeedLoading(true)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/posts`, {
        withCredentials: true
      })
      setPosts(response.data || [])
    } catch (error: any) {
      console.error('Error fetching posts:', error)
      // Only show error notification if user is a member (403 errors for non-members are expected)
      if (group?.is_member && error.response?.status !== 403) {
        toast.error('Failed to load posts')
      }
    } finally {
      setFeedLoading(false)
    }
  }
  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!postContent.trim() && !postImage) {
      toast.error('Please add some content or an image to your post')
      return
    }
    
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('content', postContent)
      formData.append('group_id', groupId)
      
      if (postImage) {
        formData.append('image', postImage)
      }
      
      await axios.post(`http://localhost:8080/api/groups/${groupId}/posts`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        withCredentials: true
      })
      
      toast.success('Post created successfully!')
      setPostContent('')
      setPostImage(null)
      fetchPosts() // Refresh posts
    } catch (error: any) {
      console.error('Error creating post:', error)
      toast.error(error.response?.data?.error || 'Failed to create post')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        toast.error('Image must be less than 10MB')
        return
      }
      setNewAvatar(file)
      const reader = new FileReader()
      reader.onload = (e) => setAvatarPreview(e.target?.result as string)
      reader.readAsDataURL(file)
    }
  }

  const handleAvatarUpdate = async () => {
    if (!newAvatar) return

    setUpdatingAvatar(true)
    try {
      const formData = new FormData()
      formData.append('avatar', newAvatar)

      const response = await axios.put(`http://localhost:8080/api/groups/${groupId}/avatar`, formData, {
        withCredentials: true,
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      // Update group state immediately with the returned data
      if (response.data) {
        setGroup(response.data)
      }

      toast.success('Group avatar updated successfully!')
      setShowAvatarUpdate(false)
      setNewAvatar(null)
      setAvatarPreview(null)
      
      // Also refresh group data to ensure consistency
      setTimeout(() => {
        fetchGroupData()
      }, 500)
    } catch (error: any) {
      console.error('Error updating avatar:', error)
      toast.error(error.response?.data?.error || 'Failed to update avatar')
    } finally {
      setUpdatingAvatar(false)
    }
  }

  const searchUsers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([])
      return
    }

    try {
      // Get all users and filter client-side by name or nickname only (not email)
      const response = await axios.get('http://localhost:8080/api/users', {
        withCredentials: true
      })
      const allUsers = response.data || []
      
      // Filter users by full name or nickname only (matching PeoplePage.tsx logic)
      const filteredUsers = allUsers.filter((user: User) => {
        // Exclude current user from search results
        if (user.id === currentUser?.id) return false
        
        const searchQuery = query.toLowerCase()
        const fullName = `${user.first_name} ${user.last_name}`.toLowerCase()
        const nickname = user.nickname?.toLowerCase() || ""
        return fullName.includes(searchQuery) || nickname.includes(searchQuery)
      })
      
      setSearchResults(filteredUsers)
    } catch (error) {
      console.error('Error searching users:', error)
      setSearchResults([])
    }
  }

  const handleUserSelect = (user: User) => {
    if (!selectedUsers.find(u => u.id === user.id)) {
      setSelectedUsers([...selectedUsers, user])
    }
    setSearchQuery('')
    setSearchResults([])
  }

  const handleUserRemove = (userId: string) => {
    setSelectedUsers(selectedUsers.filter(u => u.id !== userId))
  }

  const handleInviteUsers = async () => {
    if (selectedUsers.length === 0) return

    setInviting(true)
    try {
      // Enforce limit of 15 invitations per submission
      const usersToInvite = selectedUsers.slice(0, 15)

      const results = await Promise.allSettled(
        usersToInvite.map(user =>
          axios.post(`http://localhost:8080/api/groups/${groupId}/invite`, {
            user_id: user.id
          }, {
            withCredentials: true
          })
        )
      )

      const successfulInvites = results.filter(r => r.status === 'fulfilled').length
      const failedInvites = results.filter(r => r.status === 'rejected').length

      if (successfulInvites > 0) {
        toast.success(`Invited ${successfulInvites} user${successfulInvites > 1 ? 's' : ''} successfully${failedInvites > 0 ? `, ${failedInvites} failed` : ''}.`)
        setShowInviteModal(false)
        setSelectedUsers([])
        setSearchQuery('')
        setSearchResults([])
      } else {
        // Show first error message if available
        const firstError: any = (results.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined)?.reason
        const errMsg = firstError?.response?.data?.error || firstError?.message || 'Failed to invite users'
        toast.error(errMsg)
      }
    } catch (error: any) {
      console.error('Error inviting users:', error)
      toast.error(error.response?.data?.error || 'Failed to invite users')
    } finally {
      setInviting(false)
    }
  }

  const createEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!newEvent.title.trim() || !newEvent.description.trim() || !newEvent.event_date) {
      toast.error('Please fill in all fields')
      return
    }
    
    // Validate options
    const validOptions = newEvent.options.filter(option => option.trim() !== '')
    if (validOptions.length < 2) {
      toast.error('Please provide at least 2 response options')
      return
    }
    if (validOptions.length > 4) {
      toast.error('Maximum 4 response options allowed')
      return
    }
    try {
      await axios.post(`http://localhost:8080/api/groups/${groupId}/events`, newEvent, {
        withCredentials: true
      })
      
      toast.success('Event created successfully!')
      setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
      setShowCreateEventForm(false)
      fetchEvents()
    } catch (error) {
      console.error('Error creating event:', error)
      toast.error('Failed to create event')
    }
  }
  const respondToEvent = async (eventId: string, optionId: string, optionText: string) => {
    try {
      const currentEvent = events.find(e => e.id === eventId)
      const isAlreadySelected = currentEvent?.user_response?.option_id === optionId
      
      if (isAlreadySelected) {
        await axios.delete(`http://localhost:8080/api/groups/${groupId}/events/${eventId}/respond`, {
          withCredentials: true
        })
        toast.success(`Vote removed for: ${optionText}`)
      } else {
        await axios.post(`http://localhost:8080/api/groups/${groupId}/events/${eventId}/respond`, {
          option_id: optionId
        }, {
          withCredentials: true
        })
        toast.success(`Response updated: ${optionText}`)
      }
      
      fetchEvents()
    } catch (error) {
      console.error('Error responding to event:', error)
      toast.error('Failed to update response')
    }
  }
  const isEventPast = (dateString: string) => {
    const eventDate = new Date(dateString)
    const now = new Date()
    const oneHourInMs = 1 * 60 * 3 * 1000 // 1 hour in milliseconds
    return (eventDate.getTime() + oneHourInMs) < now.getTime()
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
  const handleLeaveClick = () => {
    setShowLeaveConfirm(true)
  }
  
  const leaveGroup = async () => {
    setShowLeaveConfirm(false)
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
      
      // Redirect to dashboard groups tab after leaving
      setTimeout(() => {
        router.push('/dashboard?tab=groups')
      }, 1500)
    } catch (error: any) {
      console.error('Error leaving group:', error)
      const errorMessage = error.response?.data?.error || error.response?.data || 'Failed to leave group'
      toast.error(errorMessage)
    }
  }
  const formatEventDate = (dateString: string) => {
    const date = new Date(dateString)
    const formattedDate = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
    const formattedTime = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    return { date: formattedDate, time: formattedTime }
  }

  const fetchEventVoterDetails = async (eventId: string) => {
    try {
      setLoadingResults(eventId)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/events/${eventId}/voters`, {
        withCredentials: true
      })
      setVoterDetails(prev => ({ ...prev, [eventId]: response.data }))
    } catch (error: any) {
      console.error('Failed to fetch voter details:', error)
      // Only show error notification if user is a member (403 errors for non-members are expected)
      if (group?.is_member && error.response?.status !== 403) {
        toast.error('Failed to load voter details')
      }
    } finally {
      setLoadingResults(null)
    }
  }
  const toggleShowResults = async (eventId: string) => {
    if (showResultsForEvent === eventId) {
      // Hide results
      setShowResultsForEvent(null)
    } else {
      // Show results
      setShowResultsForEvent(eventId)
      if (!voterDetails[eventId]) {
        await fetchEventVoterDetails(eventId)
      }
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
    )
  }
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="flex items-start gap-4 flex-1">
            <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
              {group.avatar_path ? (
                <img
                  src={`http://localhost:8080${group.avatar_path}`}
                  alt={`${group.name} avatar`}
                  className="w-16 h-16 rounded-lg object-cover"
                />
              ) : (
                <Users className="w-8 h-8 text-blue-600" />
              )}
            </div>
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
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            {group.is_member ? (
              <>
                {onOpenGroupChat ? (
                  <button
                    onClick={() => onOpenGroupChat(groupId)}
                    className="p-2 text-gray-600 hover:text-blue-600 transition-colors relative"
                    title="Group Chat"
                  >
                    <MessageCircle className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-medium">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <Link
                    href={`/groups/${groupId}/chat`}
                    className="p-2 text-gray-600 hover:text-blue-600 transition-colors relative"
                    title="Group Chat"
                  >
                    <MessageCircle className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center font-medium">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </Link>
                )}
                {group.is_member && (
                  <button
                    onClick={() => setShowInviteModal(true)}
                    className="p-2 text-gray-600 hover:text-green-600 transition-colors"
                    title="Invite Users"
                  >
                    <UserPlus className="w-5 h-5" />
                  </button>
                )}
                {group.is_creator ? (
                  <>
                    <button
                      onClick={() => setShowAvatarUpdate(true)}
                      className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
                      title="Update Avatar"
                    >
                      <Image className="w-5 h-5" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleLeaveClick}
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
            data-tab="events"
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
            {activeTab === 'posts' && group.is_member && (
              <div className="space-y-6">
                {/* Create Post Form */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-medium text-gray-900 mb-4">Create Post</h3>
                  <form onSubmit={handlePostSubmit} className="space-y-4">
                    <div className="flex items-start space-x-3">
                      <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden flex-shrink-0">
                        {currentUser && currentUser.avatar_path ? (
                          <img 
                            src={getAvatarUrl(currentUser.avatar_path)} 
                            alt={`${currentUser.first_name} ${currentUser.last_name}`} 
                            className="object-cover w-full h-full" 
                          />
                        ) : (
                          <User className="h-5 w-5 text-gray-600" />
                        )}
                      </div>
                      <textarea
                        value={postContent}
                        onChange={(e) => setPostContent(e.target.value)}
                        placeholder="What's on your mind?"
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                        rows={3}
                      />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 cursor-pointer text-gray-600 hover:text-gray-900">
                          <Image className="w-5 h-5" />
                          <span>Add Photo or GIF</span>
                          <input
                            type="file"
                            accept="image/*,image/gif"
                            onChange={(e) => setPostImage(e.target.files?.[0] || null)}
                            className="hidden"
                          />
                        </label>
                        {postImage && (
                          <span className="text-sm text-gray-500">
                            {postImage.name}
                          </span>
                        )}
                      </div>
                      
                      <button
                        type="submit"
                        disabled={submitting || (!postContent.trim() && !postImage)}
                        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {submitting ? 'Posting...' : 'Post'}
                      </button>
                    </div>
                    
                    {postImage && (
                      <div className="mt-4">
                        <img
                          src={URL.createObjectURL(postImage)}
                          alt="Preview"
                          className="max-w-xs max-h-40 rounded-lg border"
                        />
                        <button
                          type="button"
                          onClick={() => setPostImage(null)}
                          className="mt-2 text-red-600 hover:text-red-800 text-sm"
                        >
                          Remove image
                        </button>
                      </div>
                    )}
                  </form>
                </div>
                {/* Posts Feed */}
                <div className="card card-hover p-8 mb-8">
                  <h2 className="text-2xl font-bold text-gray-900 mb-6">Group Posts</h2>
                  
                  {feedLoading ? (
                    <div className="text-center py-12">
                      <div className="loading-spinner w-12 h-12 mx-auto mb-4"></div>
                      <p className="text-lg text-neutral-600">Loading posts...</p>
                    </div>
                  ) : posts.length === 0 ? (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 mx-auto bg-neutral-100 rounded-full flex items-center justify-center mb-4">
                        <svg className="w-8 h-8 text-neutral-400" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                      </div>
                      <h3 className="text-lg font-medium text-neutral-800 mb-2">No posts yet</h3>
                      <p className="text-neutral-600">Be the first to share something!</p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {posts.map((post, index) => (
                        <div key={post.id} className="card card-hover p-6 mb-6 animate-fade-in" style={{ animationDelay: `${index * 0.1}s` }}>
                          <Link href={`/posts/${post.id}?groupId=${groupId}`} className="block" style={{ textDecoration: 'none', color: 'inherit' }}>
                            <div className="flex items-center space-x-4 mb-4">
                              <div className="avatar avatar-md overflow-hidden">
                                {post.user && post.user.avatar_path ? (
                                  <img src={getAvatarUrl(post.user.avatar_path)} alt={post.user.first_name} className="object-cover w-full h-full" />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-neutral-400 to-neutral-500 flex items-center justify-center">
                                    <User className="h-5 w-5 text-white" />
                                  </div>
                                )}
                              </div>
                              <div>
                                <h4 className="font-medium text-neutral-900 text-base">{post.user ? `${post.user.first_name} ${post.user.last_name}` : 'Unknown'}</h4>
                                <p className="text-xs text-neutral-500">{new Date(post.created_at).toLocaleString()}</p>
                              </div>
                            </div>
                            <p className="text-neutral-800 mb-4 text-base leading-relaxed">{post.content}</p>
                            {post.image_path && (
                              <img 
                                src={`http://localhost:8080${post.image_path}`} 
                                alt="Post" 
                                className="max-w-full rounded-xl border shadow-soft mb-4" 
                              />
                            )}
                          </Link>
                          <div className="flex items-center justify-between mt-4">
                            <div className="badge badge-primary">
                              {groupId ? '👥 Group Post' : '🌍 Public'}
                            </div>
                            <Link 
                              href={`/posts/${post.id}?groupId=${groupId}`}
                              className="btn btn-ghost btn-sm"
                            >
                              <MessageCircle className="h-4 w-4 mr-2" />
                              <span>Comment{post.comment_count === 1 ? '' : 's'} ({post.comment_count ?? 0})</span>
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {activeTab === 'posts' && !group.is_member && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
                <Lock className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Members Only Content</h3>
                <p className="text-gray-500">You need to be a member of this group to view and create posts.</p>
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
            {activeTab === 'events' && !group.is_member && (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
                <Lock className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Members Only Content</h3>
                <p className="text-gray-500">You need to be a member of this group to view and create events.</p>
              </div>
            )}
            {activeTab === 'events' && group.is_member && (
              <div className="space-y-6">
                {/* Create Event Button */}
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">Events</h2>
                    <p className="text-gray-600 mt-1">Discover and join group events</p>
                  </div>
                  <button
                    onClick={() => setShowCreateEventForm(true)}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                  >
                    <Plus className="w-5 h-5" />
                    Create Event
                  </button>
                </div>
                {/* Create Event Form */}
                {showCreateEventForm && (
                  <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-medium text-gray-900">Create New Event</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCreateEventForm(false)
                          setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
                        }}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        ×
                      </button>
                    </div>
                    
                    <form onSubmit={createEvent} className="space-y-4">
                      <div>
                        <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                          Event Title
                        </label>
                        <input
                          type="text"
                          id="title"
                          value={newEvent.title}
                          onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Enter event title..."
                          required
                        />
                      </div>
                      
                      <div>
                        <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                          Description
                        </label>
                        <textarea
                          id="description"
                          value={newEvent.description}
                          onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                          rows={3}
                          placeholder="Describe your event..."
                          required
                        />
                      </div>
                      
                      <div>
                        <label htmlFor="event_date" className="block text-sm font-medium text-gray-700 mb-2">
                          Event Date & Time
                        </label>
                        <input
                          type="datetime-local"
                          id="event_date"
                          value={newEvent.event_date}
                          onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          required
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Response Options (2-4 options)
                        </label>
                        <div className="space-y-2">
                          {newEvent.options.map((option, index) => (
                            <div key={index} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={option}
                                onChange={(e) => {
                                  const updatedOptions = [...newEvent.options]
                                  updatedOptions[index] = e.target.value
                                  setNewEvent({ ...newEvent, options: updatedOptions })
                                }}
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                placeholder={`Option ${index + 1}`}
                                required
                              />
                              {newEvent.options.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const updatedOptions = newEvent.options.filter((_, i) => i !== index)
                                    setNewEvent({ ...newEvent, options: updatedOptions })
                                  }}
                                  className="p-2 text-red-600 hover:text-red-800 transition-colors"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          ))}
                          {newEvent.options.length < 4 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (newEvent.options.length < 4) {
                                  setNewEvent({ ...newEvent, options: [...newEvent.options, ''] })
                                }
                              }}
                              className="text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors"
                            >
                              + Add Option
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          You can have 2-4 response options. Users will be able to select one option.
                        </p>
                      </div>
                      
                      <div className="flex justify-end gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreateEventForm(false)
                            setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
                          }}
                          className="px-6 py-2 text-gray-600 hover:text-gray-900 transition-colors"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          Create Event
                        </button>
                      </div>
                    </form>
                  </div>
                )}
                {/* Events Sub-tabs */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                  <div className="border-b border-gray-200">
                    <nav className="-mb-px flex">
                      <button
                        onClick={() => setEventsSubTab('upcoming')}
                        className={`py-4 px-6 border-b-2 font-medium text-sm transition-colors ${
                          eventsSubTab === 'upcoming'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        Upcoming Events
                      </button>
                      <button
                        onClick={() => setEventsSubTab('past')}
                        className={`py-4 px-6 border-b-2 font-medium text-sm transition-colors ${
                          eventsSubTab === 'past'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        Past Events
                      </button>
                    </nav>
                  </div>
                  {/* Events List */}
                  <div className="p-6">
                    <div className="space-y-4">
                      {(() => {
                        const upcomingEvents = events.filter(event => !isEventPast(event.event_date))
                        const pastEvents = events.filter(event => isEventPast(event.event_date))
                        const currentEvents = eventsSubTab === 'upcoming' ? upcomingEvents : pastEvents
                        
                        if (currentEvents.length === 0) {
                          return (
                            <div className="text-center py-8">
                              <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                              <p className="text-gray-500">
                                {eventsSubTab === 'upcoming' ? 'No upcoming events' : 'No past events'}
                              </p>
                              {eventsSubTab === 'upcoming' && !showCreateEventForm && (
                                <button
                                  onClick={() => setShowCreateEventForm(true)}
                                  className="mt-4 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
                                >
                                  Create First Event
                                </button>
                              )}
                            </div>
                          )
                        }
                        
                        return currentEvents.map((event) => {
                          const { date, time } = formatEventDate(event.event_date)
                          const isPast = isEventPast(event.event_date)
                          return (
                            <div key={event.id} className={`bg-white rounded-lg shadow-sm border border-gray-200 p-6 ${isPast ? 'opacity-75' : ''}`}>
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                      <div className="bg-blue-100 p-2 rounded-lg">
                                        <Calendar className="w-5 h-5 text-blue-600" />
                                      </div>
                                      <div>
                                        <h3 className="font-semibold text-lg">{event.title}</h3>
                                        <p className="text-sm text-blue-600 font-medium">Created by {event.creator_name || 'Unknown User'}</p>
                                      </div>
                                    </div>
                                    {isPast && (
                                      <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-full">
                                        Past Event
                                      </span>
                                    )}
                                  </div>
                                  
                                  <p className="text-gray-700 mb-4">{event.description}</p>
                                  
                                  <div className="flex items-center gap-6 text-sm text-gray-600 mb-4">
                                    <div className="flex items-center gap-2">
                                      <Calendar className="w-4 h-4" />
                                      <span>{date}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Clock className="w-4 h-4" />
                                      <span>{time}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <Users className="w-4 h-4" />
                                      <span>{Object.values(event.response_counts || {}).reduce((a, b) => a + b, 0)} responses</span>
                                    </div>
                                  </div>
                                  
                                  <div className="mt-4">
                                    <h4 className="text-sm font-medium text-gray-700 mb-3">Response Options:</h4>
                                    <div className="flex flex-col gap-3">
                                      {event.options?.sort((a: EventOption, b: EventOption) => a.option_order - b.option_order).map((option: EventOption, index: number) => {
                                        const isSelected = event.user_response?.option_id === option.id
                                        const responseCount = event.response_counts?.[option.option_text] || 0
                                        
                                        // Dynamic color scheme based on option index
                                        const getColorClasses = (index: number, isSelected: boolean, isPast: boolean) => {
                                          const colors = [
                                            { bg: 'bg-green-100', text: 'text-green-700', hover: 'hover:bg-green-200', selected: 'bg-green-600 text-white' },
                                            { bg: 'bg-red-100', text: 'text-red-700', hover: 'hover:bg-red-200', selected: 'bg-red-600 text-white' },
                                            { bg: 'bg-blue-100', text: 'text-blue-700', hover: 'hover:bg-blue-200', selected: 'bg-blue-600 text-white' },
                                            { bg: 'bg-purple-100', text: 'text-purple-700', hover: 'hover:bg-purple-200', selected: 'bg-purple-600 text-white' }
                                          ]
                                          const colorSet = colors[index % colors.length]
                                           const baseClasses = isSelected ? colorSet.selected : `${colorSet.bg} ${colorSet.text} ${!isPast ? colorSet.hover : ''}`
                                           return isPast ? `${baseClasses} opacity-30 cursor-not-allowed shadow-md` : baseClasses
                                        }
                                        
                                        return (
                                          <button
                                            key={option.id}
                                            onClick={!isPast ? () => respondToEvent(event.id, option.id, option.option_text) : undefined}
                                            disabled={isPast}
                                            className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-between border-2 ${
                                              getColorClasses(index, isSelected, isPast)
                                            }`}
                                          >
                                            <span className="font-semibold">{option.option_text}</span>
                                            <span className="bg-white bg-opacity-40 px-3 py-1 rounded-full text-xs font-bold border">
                                              {responseCount} votes
                                            </span>
                                          </button>
                                        )
                                      })}
                                    </div>
                                  </div>
                                  {/* Show Results Button */}
                                  <div className="mt-4 pt-4 border-t border-gray-200">
                                    <button
                                      onClick={() => toggleShowResults(event.id)}
                                      disabled={loadingResults === event.id}
                                      className="text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors flex items-center gap-2"
                                    >
                                      {loadingResults === event.id ? (
                                        <>
                                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                                          Loading...
                                        </>
                                      ) : showResultsForEvent === event.id ? (
                                        'Hide Results'
                                      ) : (
                                        'Show Results'
                                      )}
                                    </button>
                                  </div>
                                  {/* Voter Details */}
                                  {showResultsForEvent === event.id && voterDetails[event.id] && (
                                    <div className="mt-4 pt-4 border-t border-gray-200">
                                      <h5 className="text-sm font-medium text-gray-700 mb-3">Voting Results:</h5>
                                      <div className="space-y-4">
                                        {voterDetails[event.id].map((optionDetail, index) => {
                                          const colors = [
                                            'border-green-200 bg-green-50',
                                            'border-red-200 bg-red-50',
                                            'border-blue-200 bg-blue-50',
                                            'border-purple-200 bg-purple-50'
                                          ]
                                          const colorClass = colors[index % colors.length]
                                          
                                          return (
                                            <div key={optionDetail.option_id} className={`border rounded-lg p-3 ${colorClass}`}>
                                              <div className="flex items-center justify-between mb-2">
                                                <h6 className="font-medium text-gray-800">{optionDetail.option_text}</h6>
                                                <span className="text-sm text-gray-600">
                                                  {optionDetail.voters.length} {optionDetail.voters.length === 1 ? 'vote' : 'votes'}
                                                </span>
                                              </div>
                                              {optionDetail.voters.length > 0 ? (
                                                <div className="flex flex-wrap gap-2">
                                                  {optionDetail.voters.map((voter) => (
                                                    <div key={voter.user_id} className="flex items-center gap-2 bg-white rounded-full px-3 py-1 text-sm">
                                                      <div className="h-6 w-6 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden flex-shrink-0">
                                                        {voter.avatar_path ? (
                                                          <img 
                                                            src={getAvatarUrl(voter.avatar_path)} 
                                                            alt={`${voter.first_name} ${voter.last_name}`} 
                                                            className="object-cover w-full h-full" 
                                                          />
                                                        ) : (
                                                          <span className="text-xs font-medium text-gray-600">
                                                            {voter.first_name.charAt(0)}{voter.last_name.charAt(0)}
                                                          </span>
                                                        )}
                                                      </div>
                                                      <span className="text-gray-700">{voter.first_name} {voter.last_name}</span>
                                                    </div>
                                                  ))}
                                                </div>
                                              ) : (
                                                <p className="text-sm text-gray-500 italic">No votes yet</p>
                                              )}
                                            </div>
                                          )
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })
                      })()
                    }
                    </div>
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
                {/* Members can access all features */}
                {group.is_member ? (
                  <>
                    <button
                      onClick={() => {
                        if (onOpenGroupChat) {
                          onOpenGroupChat(groupId);
                        } else {
                          // Fallback for standalone usage
                          window.location.href = `/groups/${groupId}/chat`;
                        }
                      }}
                      className="flex items-center gap-3 p-3 text-gray-700 hover:bg-gray-50 rounded-lg transition-colors w-full text-left"
                    >
                      <MessageCircle className="w-5 h-5" />
                      Group Chat
                    </button>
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

        {/* Avatar Update Modal */}
        {showAvatarUpdate && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Update Group Avatar</h3>
              
              <div className="space-y-4">
                <div className="flex justify-center">
                  <div className="w-24 h-24 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt="Avatar preview"
                        className="w-24 h-24 rounded-lg object-cover"
                      />
                    ) : group.avatar_path ? (
                      <img
                        src={`http://localhost:8080${group.avatar_path}`}
                        alt="Current avatar"
                        className="w-24 h-24 rounded-lg object-cover"
                      />
                    ) : (
                      <Users className="w-12 h-12 text-gray-400" />
                    )}
                  </div>
                </div>

                <div>
                  <div>
                    <label htmlFor="avatar-upload" className="block text-sm font-medium text-gray-700 mb-2">
                      Choose new avatar
                    </label>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarSelect}
                      aria-label="Choose a new avatar image"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Max size: 10MB</p>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setShowAvatarUpdate(false)
                      setNewAvatar(null)
                      setAvatarPreview(null)
                    }}
                    className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleAvatarUpdate}
                    disabled={!newAvatar || updatingAvatar}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {updatingAvatar ? 'Updating...' : 'Update Avatar'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Invite Users Modal */}
        {showInviteModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4 max-h-[80vh] overflow-y-auto">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Invite Users to Group</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Search users
                  </label>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      searchUsers(e.target.value)
                    }}
                    placeholder="Type to search users..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                {/* Search Results */}
                {searchResults.length > 0 && (
                  <div className="border border-gray-200 rounded-lg max-h-40 overflow-y-auto">
                    {searchResults.map((user) => (
                      <UserListItem
                        key={user.id}
                        user={user}
                        onClick={() => handleUserSelect(user)}
                        className="w-full p-3 text-left border-b border-gray-100 last:border-b-0"
                      />
                    ))}
                  </div>
                )}

                {/* Selected Users */}
                {selectedUsers.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Selected users ({selectedUsers.length})
                    </label>
                    <div className="space-y-2 max-h-32 overflow-y-auto">
                      {selectedUsers.map((user) => (
                        <div
                          key={user.id}
                          className="flex items-center justify-between p-2 bg-blue-50 rounded-lg"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                              {user.avatar_path ? (
                                <img
                                  src={getAvatarUrl(user.avatar_path)}
                                  alt={`${user.first_name} ${user.last_name}`}
                                  className="w-6 h-6 rounded-full object-cover"
                                />
                              ) : (
                                <User className="w-3 h-3 text-gray-500" />
                              )}
                            </div>
                            <span className="text-sm font-medium text-gray-900">
                              {user.first_name} {user.last_name}
                            </span>
                          </div>
                          <button
                            onClick={() => handleUserRemove(user.id)}
                            className="text-red-600 hover:text-red-800 text-sm"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => {
                      setShowInviteModal(false)
                      setSelectedUsers([])
                      setSearchQuery('')
                      setSearchResults([])
                    }}
                    className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleInviteUsers}
                    disabled={selectedUsers.length === 0 || inviting}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {inviting ? 'Inviting...' : `Invite ${selectedUsers.length} User${selectedUsers.length !== 1 ? 's' : ''}`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Leave Group Confirmation Modal */}
        {showLeaveConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Leave Group</h3>
              <p className="text-gray-600 mb-6">Are you sure you want to leave <strong>{group.name}</strong>?? You will no longer have access to group content and will need to request to join again.</p>
              
              <div className="flex gap-3">
                <button
                  onClick={() => setShowLeaveConfirm(false)}
                  className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={leaveGroup}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Leave Group
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
