'use client'
import { useState, useEffect } from 'react'
import { useParams, useRouter, useSearchParams, notFound } from 'next/navigation'
import Link from 'next/link'
import { Lock, ArrowLeft } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import UserProfilePage from '../../dashboard/UserProfilePage'
import GroupHeader from './components/GroupHeader'
import GroupTabs from './components/GroupTabs'
import CreatePostForm from './components/CreatePostForm'
import PostsFeed from './components/PostsFeed'
import MembersSection from './components/MembersSection'
import Sidebar from './components/Sidebar'
import EventsSection from './components/EventsSection'
import AvatarUpdateModal from './components/AvatarUpdateModal'
import InviteUsersModal from './components/InviteUsersModal'
import LeaveGroupConfirmModal from './components/LeaveGroupConfirmModal'

import {
  User,
  Group,
  Member,
  EventOption,
  EventResponse,
  EventVoter,
  EventVoterDetails,
  Event,
} from '../../../types/group'
import { getAvatarUrl, isEventPast, formatEventDate } from '../../../lib/utils/groups'
import { usePosts } from './hooks/usePosts'
import { useEvents } from './hooks/useEvents'

// Reuse functions from PeoplePage.tsx for consistency
// Types and helpers are now imported from shared modules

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
  const searchParams = useSearchParams()
  const groupId = propGroupId || (params.id as string)
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  // Events via hook
  const {
    events,
    eventsSubTab, setEventsSubTab,
    showCreateEventForm, setShowCreateEventForm,
    newEvent, setNewEvent,
    showResultsForEvent,
    voterDetails,
    loadingResults,
    fetchEvents,
    createEvent,
    respondToEvent,
    toggleShowResults,
  } = useEvents(groupId, group?.is_member)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'posts' | 'members' | 'events'>('posts')
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [notFoundFlag, setNotFoundFlag] = useState(false)
  
  
  // Posts state via hook
  const {
    posts,
    feedLoading,
    postContent,
    setPostContent,
    postImage,
    setPostImage,
    submitting,
    handlePostSubmit,
    fetchPosts,
  } = usePosts(groupId, group?.is_member)
  
  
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
      // Posts will be fetched by hook only if user is a member
      fetchPosts()
    }
    
  }, [groupId])
  useEffect(() => {
    if (group && activeTab === 'members') {
      fetchMembers()
    } else if (group && activeTab === 'events') {
      fetchEvents()
    } else if (group && activeTab === 'posts' && group.is_member) {
      fetchPosts()
    }
  }, [activeTab, group, fetchEvents, fetchPosts])
  const fetchGroupData = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}`, {
        withCredentials: true
      })
      setGroup(response.data)
    } catch (error: any) {
      console.error('[ERROR] Error fetching group:', error)
      console.error('[ERROR] Error details:', error.response?.data)
      if (error.response?.status === 404) {
        setNotFoundFlag(true)
      } else {
        toast.error('Failed to load group')
        router.push('/groups')
      }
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
  // events fetching handled by hook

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

  // createEvent handled by hook
  // respondToEvent handled by hook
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
      
      // Redirect to dashboard groups path after leaving
      setTimeout(() => {
        router.push('/dashboard/groups')
      }, 1500)
    } catch (error: any) {
      console.error('Error leaving group:', error)
      const errorMessage = error.response?.data?.error || error.response?.data || 'Failed to leave group'
      toast.error(errorMessage)
    }
  }

  // voter details and toggle handled by hook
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
  if (notFoundFlag) {
    return notFound()
  }
  if (!group) {
    // For non-404 cases where group is still null, keep previous UX (no global 404)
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
        {/* Breadcrumb-style Back chip (clean URL) */}
        {(() => {
          let stored: { active?: string; invTab?: 'received' | 'sent' } | null = null
          try {
            const raw = sessionStorage.getItem('groups_return')
            if (raw) stored = JSON.parse(raw)
          } catch {}
          if (!stored || stored.active !== 'invitations') return null
          const label = stored.invTab === 'received' ? 'Back to Received Invitations' : stored.invTab === 'sent' ? 'Back to Sent Invitations' : 'Back to Group Invitations'
          const href = `/groups?active=invitations${stored.invTab ? `&invTab=${stored.invTab}` : ''}`
          return (
            <div className="mb-4">
              <button
                onClick={() => {
                  try { sessionStorage.removeItem('groups_return') } catch {}
                  // Prefer pushing the exact tab for deterministic UX
                  router.push(href)
                }}
                className="inline-flex items-center gap-1 text-sm rounded-full border border-gray-300 px-3 py-1.5 text-blue-700 hover:bg-blue-50"
              >
                <ArrowLeft className="w-4 h-4" />
                {label}
              </button>
            </div>
          )
        })()}
        {/* Header */}
        <GroupHeader
          group={group}
          groupId={groupId}
          unreadCount={unreadCount}
          onOpenGroupChat={onOpenGroupChat}
          onInviteClick={() => setShowInviteModal(true)}
          onUpdateAvatarClick={() => setShowAvatarUpdate(true)}
          onLeaveClick={handleLeaveClick}
          onJoinClick={joinGroup}
        />

        {/* Tabs */}
        <GroupTabs activeTab={activeTab} onSelect={setActiveTab} />

        {/* Content */}
        {activeTab === 'posts' && !group.is_member && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
            <Lock className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Members Only Content</h3>
            <p className="text-gray-500">You need to be a member of this group to view and create posts.</p>
          </div>
        )}
        {activeTab === 'posts' && group.is_member && (
          <div className="space-y-6">
            <CreatePostForm
              currentUser={currentUser}
              postContent={postContent}
              setPostContent={setPostContent}
              postImage={postImage}
              setPostImage={setPostImage}
              submitting={submitting}
              onSubmit={handlePostSubmit}
            />
            <PostsFeed posts={posts} loading={feedLoading} groupId={groupId} />
          </div>
        )}

        {activeTab === 'members' && (
          <MembersSection
            members={members}
            groupCreatorId={group.creator_id}
            onUserClick={(uid) => setSelectedUserId(uid)}
            getAvatarUrl={getAvatarUrl}
          />
        )}

        {activeTab === 'events' && !group.is_member && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
            <Lock className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Members Only Content</h3>
            <p className="text-gray-500">You need to be a member of this group to view and create events.</p>
          </div>
        )}
        {activeTab === 'events' && group.is_member && (
          <EventsSection
            events={events}
            showCreateEventForm={showCreateEventForm}
            setShowCreateEventForm={setShowCreateEventForm}
            newEvent={newEvent}
            setNewEvent={setNewEvent}
            createEvent={createEvent}
            eventsSubTab={eventsSubTab}
            setEventsSubTab={setEventsSubTab}
            isEventPast={isEventPast}
            formatEventDate={formatEventDate}
            respondToEvent={respondToEvent}
            toggleShowResults={toggleShowResults}
            loadingResults={loadingResults}
            showResultsForEvent={showResultsForEvent}
            voterDetails={voterDetails}
            getAvatarUrl={getAvatarUrl}
          />
        )}
      </div>

      {/* Sidebar */}
      <Sidebar
        isMember={!!group.is_member}
        groupId={groupId}
        onOpenGroupChat={onOpenGroupChat}
        onSetActiveTab={setActiveTab}
      />

      {/* Modals */}
      <AvatarUpdateModal
        open={showAvatarUpdate}
        onClose={() => {
          setShowAvatarUpdate(false);
          setNewAvatar(null);
          setAvatarPreview(null);
        }}
        avatarPreview={avatarPreview}
        groupAvatarUrl={getAvatarUrl(group?.avatar_path)}
        onFileChange={handleAvatarSelect}
        onUpdate={handleAvatarUpdate}
        canUpdate={!!newAvatar}
        updating={updatingAvatar}
      />

      <InviteUsersModal
        open={showInviteModal}
        onClose={() => {
          setShowInviteModal(false);
          setSelectedUsers([]);
          setSearchQuery('');
          setSearchResults([]);
        }}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          searchUsers(val);
        }}
        searchResults={searchResults}
        onSelectUser={handleUserSelect}
        selectedUsers={selectedUsers}
        onRemoveUser={handleUserRemove}
        onInvite={handleInviteUsers}
        inviting={inviting}
        getAvatarUrl={getAvatarUrl}
      />

      <LeaveGroupConfirmModal
        open={showLeaveConfirm}
        groupName={group?.name || ''}
        onCancel={() => setShowLeaveConfirm(false)}
        onConfirm={leaveGroup}
      />
    </div>
  )
}
