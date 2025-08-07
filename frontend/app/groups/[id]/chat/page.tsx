'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Send, Users, Smile } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { useWebSocket } from '@/lib/useWebSocket'

interface Group {
  id: string
  name: string
  description: string
  is_member: boolean
}

interface Message {
  id: string
  sender_id: string
  sender_name: string
  sender_avatar: string
  content: string
  created_at: string
  message_id?: string
  timestamp?: number
}

interface User {
  id: string
  first_name: string
  last_name: string
  avatar?: string
}

export default function GroupChatPage() {
  const params = useParams()
  const router = useRouter()
  const groupId = params.id as string
  const { send, lastMessage, isConnected } = useWebSocket()

  const [group, setGroup] = useState<Group | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (groupId) {
      fetchGroupData()
      fetchMessages()
      fetchCurrentUser()
    }
  }, [groupId])

  // Handle incoming WebSocket messages for group chat
  useEffect(() => {
    if (lastMessage?.type === 'group_message' && lastMessage.group_id === groupId) {
      console.log('WEBSOCKET MESSAGE:', JSON.stringify(lastMessage, null, 2))
      // Use sender info directly from WebSocket message (backend sends it correctly)
      const senderName = lastMessage.sender_name || lastMessage.data?.sender_name || 'Unknown User'
      const senderAvatar = lastMessage.sender_avatar || lastMessage.data?.sender_avatar || ''
      
      const newMsg: Message = {
        id: lastMessage.message_id || Date.now().toString(),
        sender_id: lastMessage.sender_id,
        sender_name: senderName,
        sender_avatar: senderAvatar,
        content: lastMessage.content,
        created_at: new Date().toISOString(),
        message_id: lastMessage.message_id,
        timestamp: lastMessage.timestamp
      }
      
      setMessages(prev => {
        // Avoid duplicate messages
        const exists = prev.some(msg => 
          msg.message_id === newMsg.message_id || 
          (msg.content === newMsg.content && msg.sender_id === newMsg.sender_id)
        )
        if (exists) return prev
        return [...prev, newMsg]
      })
    }
  }, [lastMessage, groupId, group, user])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const fetchCurrentUser = async () => {
    try {
      const response = await axios.get('http://localhost:8080/api/auth/me', {
        withCredentials: true
      })
      setUser(response.data)
    } catch (error) {
      console.error('Error fetching user:', error)
      router.push('/login')
    }
  }

  const fetchGroupData = async () => {
    try {
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}`, {
        withCredentials: true
      })
      setGroup(response.data)
    } catch (error) {
      console.error('Error fetching group:', error)
      toast.error('Failed to load group')
      router.push('/groups')
    }
  }

  const fetchMessages = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/messages`, {
        withCredentials: true
      })
      setMessages(response.data || [])
    } catch (error) {
      console.error('Error fetching messages:', error)
      toast.error('Failed to load messages')
    } finally {
      setLoading(false)
    }
  }



  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!newMessage.trim() || !isConnected || !user) {
      return
    }

    const messageData = {
      type: 'group_message',
      content: newMessage.trim(),
      group_id: groupId,
      sender_id: user.id,
      sender_name: `${user.first_name} ${user.last_name}`,
      sender_avatar: user.avatar || '',
      timestamp: Date.now(),
      message_id: Date.now().toString()
    }

    // Use the working send function from useWebSocket
    send(messageData)
    
    // Immediately add the message to local state for instant feedback
    setMessages(prev => [
      ...prev,
      {
        id: messageData.message_id,
        sender_id: messageData.sender_id,
        sender_name: messageData.sender_name,
        sender_avatar: messageData.sender_avatar,
        content: messageData.content,
        created_at: new Date().toISOString(),
        message_id: messageData.message_id,
        timestamp: messageData.timestamp
      }
    ])
    
    setNewMessage('')
    
    // Focus back on input
    if (messageInputRef.current) {
      messageInputRef.current.focus()
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const formatTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const today = new Date()
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    if (date.toDateString() === today.toDateString()) {
      return 'Today'
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday'
    } else {
      return date.toLocaleDateString()
    }
  }

  const getInitials = (name: string) => {
    if (!name) return '?'
    const names = name.trim().split(' ')
    if (names.length >= 2) {
      return (names[0].charAt(0) + names[names.length - 1].charAt(0)).toUpperCase()
    }
    return name.charAt(0).toUpperCase()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading chat...</p>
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



  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href={`/groups/${groupId}`}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{group.name}</h1>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
              </div>
            </div>
          </div>
          <Link
            href={`/groups/${groupId}`}
            className="text-blue-600 hover:text-blue-700 text-sm font-medium"
          >
            Group Info
          </Link>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-hidden">
        <div className="max-w-6xl mx-auto h-full flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No messages yet</h3>
                <p className="text-gray-600">Be the first to start the conversation!</p>
              </div>
            ) : (
              messages.map((message, index) => {
                const showDate = index === 0 || 
                  formatDate(messages[index - 1].created_at) !== formatDate(message.created_at)
                const isCurrentUser = user && message.sender_id === user.id

                return (
                  <div key={message.id || index}>
                    {showDate && (
                      <div className="text-center py-2">
                        <span className="bg-gray-100 text-gray-600 text-xs px-3 py-1 rounded-full">
                          {formatDate(message.created_at)}
                        </span>
                      </div>
                    )}
                    
                    <div className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                      <div className={`flex items-start gap-3 max-w-xs lg:max-w-md ${isCurrentUser ? 'flex-row-reverse' : ''}`}>
                        {!isCurrentUser && (
                          <div className="w-8 h-8 bg-gray-300 rounded-full flex-shrink-0 flex items-center justify-center">
                            {message.sender_avatar ? (
                              <img
                                src={`http://localhost:8080${message.sender_avatar}`}
                                alt={message.sender_name}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                            ) : (
                              <span className="text-sm font-medium text-gray-700">
                                {getInitials(message.sender_name)}
                              </span>
                            )}
                          </div>
                        )}
                        
                        <div className={`${isCurrentUser ? 'text-right' : 'text-left'}`}>
                          {!isCurrentUser && (
                            <p className="text-xs text-gray-600 mb-1">{message.sender_name}</p>
                          )}
                          <div className={`inline-block px-4 py-2 rounded-lg ${
                            isCurrentUser 
                              ? 'bg-blue-600 text-white' 
                              : 'bg-white text-gray-900 border border-gray-200'
                          }`}>
                            <p className="whitespace-pre-wrap">{message.content}</p>
                          </div>
                          <p className={`text-xs text-gray-500 mt-1 ${isCurrentUser ? 'text-right' : 'text-left'}`}>
                            {formatTime(message.created_at)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input */}
          <div className="border-t border-gray-200 bg-white p-4">
            <form onSubmit={sendMessage} className="flex items-center gap-3">
              <input
                ref={messageInputRef}
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={!isConnected}
              />
              <button
                type="submit"
                disabled={!newMessage.trim() || !isConnected}
                className="bg-blue-600 text-white p-2 rounded-full hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
