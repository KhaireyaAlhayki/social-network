'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Users, Plus, MessageCircle, Calendar, Settings } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { useWebSocket } from '../../lib/useWebSocket'
import GroupSearch from '../../components/GroupSearch'

interface User {
  id: string
  first_name: string
  last_name: string
  avatar_path?: string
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
  has_pending_request?: boolean
}

interface GroupInvitation {
  id: string
  group_id: string
  inviter_id: string
  invitee_id: string
  status: string
  created_at: string
  group?: {
    id: string
    name: string
    description: string
    creator_id: string
  }
  inviter?: {
    id: string
    first_name: string
    last_name: string
    avatar_path?: string
  }
}

interface GroupsPageProps {
  onGroupSelect?: (groupId: string) => void;
}

export default function GroupsPage({ onGroupSelect }: GroupsPageProps) {
  const [groups, setGroups] = useState<Group[]>([])
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([])
  const [receivedInvitations, setReceivedInvitations] = useState<GroupInvitation[]>([])
  const [sentInvitations, setSentInvitations] = useState<GroupInvitation[]>([])
  const [invitationTab, setInvitationTab] = useState('received')
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'all' | 'my-groups' | 'invitations'>('all')
  const [user, setUser] = useState<User | null>(null)
  const router = useRouter()
  const { lastMessage } = useWebSocket()

  useEffect(() => {
    if (activeTab === 'invitations') {
      fetchReceivedInvitations()
      fetchSentInvitations()
    } else {
      fetchGroups()
    }
  }, [activeTab])

  // Initial load - fetch invitations and user data on component mount
  useEffect(() => {
    fetchReceivedInvitations()
    fetchSentInvitations()
    fetchCurrentUser()
  }, [])

  const fetchCurrentUser = async () => {
    try {
      const response = await axios.get('http://localhost:8080/api/auth/me', {
        withCredentials: true
      })
      setUser(response.data)
    } catch (error) {
      console.error('Error fetching current user:', error)
    }
  }

  // Handle real-time WebSocket messages for group invitations and join requests
  useEffect(() => {
    if (lastMessage && lastMessage.type === 'group_invite') {
      // Only refresh invitations list - toast is handled by dashboard
      fetchReceivedInvitations()
    } else if (lastMessage && lastMessage.type === 'group_join_request') {
      // Only refresh invitations list - toast is handled by dashboard
      fetchReceivedInvitations()
    } else if (lastMessage && lastMessage.type === 'member_joined') {
      // Show toast notification when someone joins your group
      toast.success(`${lastMessage.data.member} is now a member of ${lastMessage.data.group_name}`)
      
      // Refresh invitations list to update status
      fetchReceivedInvitations()
    } else if (lastMessage && lastMessage.type === 'join_request_accepted') {
      // Only refresh data - toast is handled by dashboard
      fetchGroups()
      fetchSentInvitations()
    } else if (lastMessage && lastMessage.type === 'join_request_rejected') {
      // Only refresh data - toast is handled by dashboard
      fetchGroups()
      fetchSentInvitations()
    } else if (lastMessage && lastMessage.type === 'join_request_cancelled') {
      // Only refresh invitations list - toast is handled by dashboard
      fetchReceivedInvitations()
    } else if (lastMessage && lastMessage.type === 'member_left') {
      // When user leaves a group, refresh all invitation lists
      if (lastMessage.data.user_id === user?.id) {
        fetchReceivedInvitations()
        fetchSentInvitations()
      } else {
        // When someone else leaves, only refresh received invitations
        fetchReceivedInvitations()
      }
    }
  }, [lastMessage])

  const fetchGroups = async () => {
    try {
      setLoading(true)
      const endpoint = activeTab === 'my-groups' ? '/api/groups/my-groups' : '/api/groups'
      const response = await axios.get(`http://localhost:8080${endpoint}`, {
        withCredentials: true
      })
      const groupsData = response.data || []
      setGroups(groupsData)
      setFilteredGroups(groupsData)
    } catch (error) {
      console.error('Error fetching groups:', error)
      toast.error('Failed to load groups')
    } finally {
      setLoading(false)
    }
  }

  const fetchReceivedInvitations = async () => {
    console.log('[DEBUG] Frontend: fetchReceivedInvitations called')
    try {
      console.log('[DEBUG] Frontend: Making API call to /api/groups/invitations')
      const response = await axios.get('http://localhost:8080/api/groups/invitations', {
        withCredentials: true
      })
      console.log('[DEBUG] Frontend: Received response:', response.data)
      setReceivedInvitations(response.data || [])
    } catch (error) {
      console.error('[ERROR] Frontend: Error fetching received invitations:', error)
    }
  }

  const fetchSentInvitations = async () => {
    try {
      const response = await axios.get('http://localhost:8080/api/groups/invitations/sent', {
        withCredentials: true
      })
      setSentInvitations(response.data || [])
    } catch (error) {
      console.error('Error fetching sent invitations:', error)
    }
  }

  const joinGroup = async (groupId: string) => {
    try {
      await axios.post(`http://localhost:8080/api/groups/${groupId}/join`, {}, {
        withCredentials: true
      })
      toast.success('Join request sent!')
      fetchGroups() // Refresh the list
    } catch (error: any) {
      console.error('Error joining group:', error)
      // Show specific error message from backend
      const errorMessage = error.response?.data?.error || error.response?.data || 'Failed to join group'
      toast.error(errorMessage)
    }
  }

  const cancelJoinRequest = async (groupId: string) => {
    try {
      await axios.delete(`http://localhost:8080/api/groups/${groupId}/join`, {
        withCredentials: true
      })
      toast.success('Join request cancelled!')
      fetchGroups() // Refresh the list
    } catch (error) {
      console.error('Error cancelling join request:', error)
      toast.error('Failed to cancel join request')
    }
  }

  const acceptInvitation = async (invitationId: string) => {
    try {
      await axios.post(`http://localhost:8080/api/groups/invitations/${invitationId}/accept`, {}, {
        withCredentials: true
      })
      // Real-time WebSocket notification will handle the success message
      // Refresh invitations and groups to reflect the changes
      fetchReceivedInvitations()
      fetchGroups()
    } catch (error) {
      console.error('Error accepting invitation:', error)
      toast.error('Failed to accept invitation')
    }
  }

  const rejectInvitation = async (invitationId: string) => {
    try {
      await axios.post(`http://localhost:8080/api/groups/invitations/${invitationId}/reject`, {}, {
        withCredentials: true
      })
      toast.success('Invitation rejected.')
      // Refresh invitations to reflect the status change
      fetchReceivedInvitations()
    } catch (error) {
      console.error('Error rejecting invitation:', error)
      toast.error('Failed to reject invitation')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading groups...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Groups</h1>
            <p className="text-gray-600 mt-2">Connect with communities that share your interests</p>
          </div>
          <Link
            href="/groups/create"
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus className="w-5 h-5" />
            Create Group
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-8 w-fit">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-6 py-2 rounded-md transition-colors ${
              activeTab === 'all'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            All Groups
          </button>
          <button
            onClick={() => setActiveTab('my-groups')}
            className={`px-6 py-2 rounded-md transition-colors ${
              activeTab === 'my-groups'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            My Groups
          </button>
          <button
            onClick={() => setActiveTab('invitations')}
            data-tab="invitations"
            className={`px-6 py-2 rounded-md transition-colors ${
              activeTab === 'invitations'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Group Invitations
          </button>
        </div>



        {/* Group Invitations Content */}
        {activeTab === 'invitations' && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Group Invitations</h2>
            
            {/* Invitation Tabs */}
            <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg mb-6 w-fit">
              <button
                onClick={() => setInvitationTab('received')}
                className={`px-4 py-2 rounded-md transition-colors text-sm ${
                  invitationTab === 'received'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Received ({receivedInvitations.length})
              </button>
              <button
                onClick={() => setInvitationTab('sent')}
                className={`px-4 py-2 rounded-md transition-colors text-sm ${
                  invitationTab === 'sent'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Sent ({sentInvitations.length})
              </button>
            </div>

            {/* Invitations Content */}
            <div className="space-y-4">
              {invitationTab === 'received' && receivedInvitations.map((invitation: GroupInvitation) => (
                <div key={invitation.id} className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <Users className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            <span className="text-blue-600">{invitation.inviter?.first_name} {invitation.inviter?.last_name}</span>
                            {' '}{invitation.invitee_id === invitation.group?.creator_id ? 'requested to join' : 'invited you to join'}{' '}
                            <span className="font-semibold">{invitation.group?.name}</span>
                          </p>
                          <p className="text-sm text-gray-600 mt-1">{invitation.group?.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              invitation.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                              invitation.status === 'accepted' ? 'bg-green-100 text-green-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {invitation.status.charAt(0).toUpperCase() + invitation.status.slice(1)}
                            </span>
                            <span className="text-xs text-gray-500">
                              {new Date(invitation.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                    {invitation.status === 'pending' && (
                      <div className="flex items-center gap-2 ml-4">
                        <button
                          onClick={() => acceptInvitation(invitation.id)}
                          className="bg-green-600 text-white px-4 py-2 rounded-md text-sm hover:bg-green-700 transition-colors"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => rejectInvitation(invitation.id)}
                          className="bg-red-600 text-white px-4 py-2 rounded-md text-sm hover:bg-red-700 transition-colors"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {invitationTab === 'sent' && sentInvitations.map((invitation: GroupInvitation) => (
                <div key={invitation.id} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                          <Users className="w-5 h-5 text-gray-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            You {invitation.invitee_id === invitation.group?.creator_id ? 'requested to join' : 'invited'}{' '}
                            {invitation.invitee_id === invitation.group?.creator_id ? (
                              <span className="font-semibold">{invitation.group?.name}</span>
                            ) : (
                              <>
                                <span className="text-blue-600">{(invitation as any).invitee?.first_name} {(invitation as any).invitee?.last_name}</span>
                                {' '}to join{' '}
                                <span className="font-semibold">{invitation.group?.name}</span>
                              </>
                            )}
                          </p>
                          <p className="text-sm text-gray-600 mt-1">{invitation.group?.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              invitation.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                              invitation.status === 'accepted' ? 'bg-green-100 text-green-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {invitation.status.charAt(0).toUpperCase() + invitation.status.slice(1)}
                            </span>
                            <span className="text-xs text-gray-500">
                              {new Date(invitation.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search Component for Groups */}
        {activeTab !== 'invitations' && (
          <GroupSearch 
            groups={groups}
            onFilteredGroupsChange={setFilteredGroups}
            placeholder={activeTab === 'my-groups' ? "Search your groups..." : "Search all groups..."}
          />
        )}

        {/* Groups Grid */}
        {activeTab !== 'invitations' && (filteredGroups.length === 0 ? (
          <div className="text-center py-12">
            <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-900 mb-2">
              {activeTab === 'my-groups' ? 'No groups joined yet' : 'No groups found'}
            </h3>
            <p className="text-gray-600 mb-6">
              {activeTab === 'my-groups' 
                ? 'Join some groups to get started!' 
                : 'Be the first to create a group in this community.'}
            </p>
            {activeTab === 'my-groups' && (
              <button
                onClick={() => setActiveTab('all')}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Browse all groups
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Show regular groups */}
            {filteredGroups.map((group) => (
              <div key={group.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start gap-3 flex-1">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
                        {group.avatar_path ? (
                          <img
                            src={`http://localhost:8080${group.avatar_path}`}
                            alt={`${group.name} avatar`}
                            className="w-12 h-12 rounded-lg object-cover"
                          />
                        ) : (
                          <Users className="w-6 h-6 text-blue-600" />
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">{group.name}</h3>
                        <p className="text-gray-600 text-sm line-clamp-2">{group.description}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center text-sm text-gray-500 mb-4">
                    <Users className="w-4 h-4 mr-1" />
                    <span>{group.member_count || 0} members</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => onGroupSelect ? onGroupSelect(group.id) : window.location.href = `/groups/${group.id}`}
                      className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                    >
                      View Group
                    </button>
                    
                    {activeTab === 'all' && !group.is_member && (
                      group.has_pending_request ? (
                        <button
                          onClick={() => cancelJoinRequest(group.id)}
                          className="bg-yellow-500 text-white px-4 py-2 rounded-md text-sm hover:bg-yellow-600 transition-colors"
                        >
                          Pending
                        </button>
                      ) : (
                        <button
                          onClick={() => joinGroup(group.id)}
                          className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 transition-colors"
                        >
                          Join
                        </button>
                      )
                    )}
                    
                    {group.is_member && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onGroupSelect ? onGroupSelect(group.id) : window.location.href = `/groups/${group.id}/chat`}
                          className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
                          title="Group Chat"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onGroupSelect ? onGroupSelect(group.id) : window.location.href = `/groups/${group.id}/events`}
                          className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
                          title="Events"
                        >
                          <Calendar className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
