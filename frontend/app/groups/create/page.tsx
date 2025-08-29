'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Users, Search, X } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import api from '@/lib/axios'
import UserListItem from '@/components/UserListItem'
import { GROUP_EVENT_DESC_MAX, GROUP_EVENT_NAME_MAX, validateGroupOrEventDescription, validateGroupOrEventName } from '@/lib/utils/textUtils'

interface User {
  id: string
  first_name: string
  last_name: string
  email: string
  nickname?: string | null
  avatar_path?: string
}

export default function CreateGroupPage() {
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  })
  const [avatar, setAvatar] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [users, setUsers] = useState<User[]>([])
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [selectedMembers, setSelectedMembers] = useState<User[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [showUserSearch, setShowUserSearch] = useState(false)
  const router = useRouter()

  useEffect(() => {
    fetchUsers()
    fetchCurrentUser()
  }, [])

  const fetchUsers = async () => {
    try {
      const response = await api.get('/api/users')
      setUsers(response.data || [])
    } catch (error) {
      console.error('Error fetching users:', error)
    }
  }

  const fetchCurrentUser = async () => {
    try {
      const response = await api.get('/api/auth/me')
      setCurrentUser(response.data)
    } catch (error) {
      console.error('Error fetching current user:', error)
    }
  }

  const addMember = (user: User) => {
    if (!selectedMembers.find(m => m.id === user.id)) {
      setSelectedMembers([...selectedMembers, user])
    }
    setSearchQuery('')
    // Keep search open to allow selecting multiple users
    // setShowUserSearch(false) - removed to allow multiple selections
  }

  const removeMember = (userId: string) => {
    setSelectedMembers(selectedMembers.filter(m => m.id !== userId))
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) { // 10MB limit
        toast.error('Avatar file size must be less than 10MB')
        return
      }
      if (!file.type.startsWith('image/')) {
        toast.error('Avatar must be an image file')
        return
      }
      setAvatar(file)
      const reader = new FileReader()
      reader.onload = (e) => {
        setAvatarPreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const removeAvatar = () => {
    setAvatar(null)
    setAvatarPreview(null)
  }

  const filteredUsers = users.filter(user => 
    !selectedMembers.find(m => m.id === user.id) &&
    currentUser && user.id !== currentUser.id &&
    (() => {
      if (!searchQuery.trim()) return true
      const query = searchQuery.toLowerCase()
      const fullName = `${user.first_name} ${user.last_name}`.toLowerCase()
      const nickname = user.nickname?.toLowerCase() || ""
      return fullName.includes(query) || nickname.includes(query)
    })()
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.name.trim()) {
      toast.error('Group name is required')
      return
    }

    if (!formData.description.trim()) {
      toast.error('Group description is required')
      return
    }

    // Length validation
    const nameCheck = validateGroupOrEventName(formData.name)
    if (!nameCheck.isValid) {
      toast.error(nameCheck.message || `Name too long (max ${GROUP_EVENT_NAME_MAX})`)
      return
    }

    const descCheck = validateGroupOrEventDescription(formData.description)
    if (!descCheck.isValid) {
      toast.error(descCheck.message || `Description too long (max ${GROUP_EVENT_DESC_MAX})`)
      return
    }

    try {
      setLoading(true)
      
      // Create the group with avatar support
      const formDataToSend = new FormData()
      formDataToSend.append('name', formData.name)
      formDataToSend.append('description', formData.description)
      if (avatar) {
        formDataToSend.append('avatar', avatar)
      }
      
      const response = await axios.post('http://localhost:8080/api/groups', formDataToSend, {
        withCredentials: true,
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })
      
      const groupId = response.data.id
      
      // Send invitations to selected members
      if (selectedMembers.length > 0) {
        const invitationResults = await Promise.allSettled(
          selectedMembers.map(member => 
            axios.post(`http://localhost:8080/api/groups/${groupId}/invite`, {
              user_id: member.id
            }, {
              withCredentials: true
            })
          )
        )
        
        const successfulInvites = invitationResults.filter(result => result.status === 'fulfilled').length
        const failedInvites = invitationResults.filter(result => result.status === 'rejected').length
        
        if (failedInvites > 0) {
          console.error('Some invitations failed:', invitationResults.filter(r => r.status === 'rejected'))
        }
        
        if (successfulInvites > 0) {
          toast.success(`Group created successfully! ${successfulInvites} invitation(s) sent.${failedInvites > 0 ? ` ${failedInvites} failed.` : ''}`)
        } else {
          toast.success('Group created successfully! Note: All invitations failed to send.')
        }
      } else {
        toast.success('Group created successfully!')
      }
      
      // Navigate to group detail page in dashboard context (SPA navigation)
      router.push(`/dashboard?view=group&id=${groupId}`)
    } catch (error: any) {
      console.error('Error creating group:', error)
      const errorMessage = error.response?.data?.error || 'Failed to create group'
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link
            href="/dashboard"
            className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Create New Group</h1>
            <p className="text-gray-600 mt-2">Start a community around your interests</p>
          </div>
        </div>

        {/* Form */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Group Name */}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
                Group Name *
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter group name..."
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                maxLength={GROUP_EVENT_NAME_MAX}
                required
              />
              <p className="text-sm text-gray-500 mt-1">
                Choose a clear, descriptive name for your group
              </p>
            </div>

            {/* Group Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Description *
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Describe what your group is about..."
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                maxLength={GROUP_EVENT_DESC_MAX}
                required
              />
              <p className="text-sm text-gray-500 mt-1">
                Help people understand what your group is about and what they can expect
              </p>
            </div>

            {/* Group Avatar */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Group Avatar (Optional)
              </label>
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0">
                  {avatarPreview ? (
                    <div className="relative">
                      <img
                        src={avatarPreview}
                        alt="Group avatar preview"
                        className="w-20 h-20 rounded-lg object-cover border-2 border-gray-200"
                      />
                      <button
                        type="button"
                        onClick={removeAvatar}
                        aria-label="Remove group avatar"
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                      <Users className="w-8 h-8 text-gray-400" />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    aria-label="Upload group avatar image"
                    className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    Upload an image to represent your group. Max size: 10MB
                  </p>
                </div>
              </div>
            </div>

            {/* Member Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Invite Members (Optional)
              </label>
              
              {/* Selected Members */}
              {selectedMembers.length > 0 && (
                <div className="mb-3">
                  <div className="flex flex-wrap gap-2">
                    {selectedMembers.map((member) => (
                      <div key={member.id} className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm flex items-center gap-2">
                        <span>{member.first_name} {member.last_name}</span>
                        <button
                          type="button"
                          onClick={() => removeMember(member.id)}
                          className="text-blue-600 hover:text-blue-800"
                          aria-label={`Remove ${member.first_name} ${member.last_name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Search Input */}
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setShowUserSearch(e.target.value.length > 0)
                  }}
                  placeholder="Search users to invite..."
                  className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                
                {/* User Search Results */}
                {showUserSearch && searchQuery && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {filteredUsers.length > 0 ? (
                      filteredUsers.slice(0, 5).map((user) => (
                        <UserListItem
                          key={user.id}
                          user={user}
                          onClick={() => addMember(user)}
                          className="w-full px-4 py-3 text-left border-b border-gray-100 last:border-b-0"
                        />
                      ))
                    ) : (
                      <div className="px-4 py-3 text-gray-500 text-sm">
                        No users found
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <p className="text-sm text-gray-500 mt-1">
                You can invite members now or add them later. Invited members will receive notifications.
              </p>
            </div>

            {/* Preview */}
            {(formData.name || formData.description) && (
              <div className="border-t pt-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Preview</h3>
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center overflow-hidden">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Group avatar"
                          className="w-12 h-12 rounded-lg object-cover"
                        />
                      ) : (
                        <Users className="w-6 h-6 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 break-words">
                        {formData.name || 'Group Name'}
                      </h4>
                      <p className="text-gray-600 text-sm mt-1 break-words">
                        {formData.description || 'Group description will appear here...'}
                      </p>
                      <div className="flex items-center text-sm text-gray-500 mt-2">
                        <Users className="w-4 h-4 mr-1" />
                        <span>1 member</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-end gap-4 pt-6 border-t">
              <Link
                href="/dashboard?tab=groups"
                className="px-6 py-3 text-gray-600 hover:text-gray-900 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={loading || !formData.name.trim() || !formData.description.trim()}
                className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Creating...
                  </>
                ) : (
                  <>
                    <Users className="w-4 h-4" />
                    Create Group
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
