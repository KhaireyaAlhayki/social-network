'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Send, Users, Smile, Image, Paperclip } from 'lucide-react'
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
  image_path?: string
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
  const [showEmojis, setShowEmojis] = useState(false)
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isInIframe, setIsInIframe] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messageInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const emojiList = ['😀','😂','😍','😎','😭','👍','🎉','🔥','❤️','😅','😇','😉','😜','🤔','🙌','🥳','😡','🤩','😏']

  useEffect(() => {
    if (groupId) {
      fetchGroupData()
      fetchMessages()
      fetchCurrentUser()
    }
    // Check if accessed from dashboard via URL parameter
    const urlParams = new URLSearchParams(window.location.search)
    const fromDashboard = urlParams.get('from') === 'dashboard'
    console.log('[DEBUG] From dashboard:', fromDashboard)
    setIsInIframe(fromDashboard)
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
        image_path: lastMessage.image_path,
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



  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Check file type (support images and GIFs)
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image or GIF file')
        return
      }
      
      // Check file size (max 10MB for GIFs, 5MB for other images)
      const maxSize = file.type === 'image/gif' ? 10 * 1024 * 1024 : 5 * 1024 * 1024
      const sizeLabel = file.type === 'image/gif' ? '10MB' : '5MB'
      if (file.size > maxSize) {
        toast.error(`File size must be less than ${sizeLabel}`)
        return
      }
      
      setSelectedImage(file)
      
      // Create preview
      const reader = new FileReader()
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const removeImage = () => {
    setSelectedImage(null)
    setImagePreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if ((!newMessage.trim() && !selectedImage) || !isConnected || !user) {
      return
    }

    try {
      if (selectedImage) {
        // Send image via HTTP API
        const formData = new FormData()
        formData.append('content', newMessage || '')
        formData.append('image', selectedImage)
        
        await axios.post(`http://localhost:8080/api/groups/${groupId}/messages`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          },
          withCredentials: true
        })
        
        // Clear image after sending
        removeImage()
      } else {
        // Send text message via WebSocket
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
      }
      
      setNewMessage('')
      setShowEmojis(false)
      
      // Focus back to input
      if (messageInputRef.current) {
        messageInputRef.current.focus()
      }
    } catch (error) {
      console.error('Error sending message:', error)
      toast.error('Failed to send message')
    }
  }

  const addEmoji = (emoji: string) => {
    setNewMessage(prev => prev + emoji)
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
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* Fixed Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Only show back arrow when NOT in iframe (not from dashboard) */}
            {!isInIframe && (
              <Link
                href={`/groups/${groupId}`}
                className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
            )}
            <div>
              <h1 className="text-xl font-semibold text-gray-900">{group.name}</h1>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
              </div>
            </div>
          </div>
          {/* Only show Group Info link when NOT in iframe (not from dashboard) */}
          {!isInIframe && (
            <Link
              href={`/groups/${groupId}`}
              className="text-blue-600 hover:text-blue-700 text-sm font-medium"
            >
              Group Info
            </Link>
          )}
        </div>
      </div>

      {/* Messages Container */}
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
                            {message.image_path && (
                              <div className="mb-2">
                                <img
                                  src={`http://localhost:8080/${message.image_path.replace(/\\/g, '/')}`}
                                  alt="Shared image"
                                  className="max-w-xs max-h-64 rounded-lg cursor-pointer"
                                  onClick={() => window.open(`http://localhost:8080/${message.image_path?.replace(/\\/g, '/') || ''}`, '_blank')}
                                  onError={(e) => {
                                    console.error('Failed to load image:', `http://localhost:8080/${message.image_path?.replace(/\\/g, '/') || ''}`)
                                    console.error('Original image_path:', message.image_path)
                                  }}
                                  onLoad={() => {
                                    console.log('Image loaded successfully:', `http://localhost:8080/${message.image_path?.replace(/\\/g, '/') || ''}`)
                                  }}
                                />
                              </div>
                            )}
                            {message.content && (
                              <p className="whitespace-pre-wrap">{message.content}</p>
                            )}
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
        </div>
      </div>

      {/* Fixed Message Input */}
      <div className="border-t border-gray-200 bg-white sticky bottom-0 z-10">
        <div className="max-w-6xl mx-auto p-4">
          {/* Image Preview */}
          {imagePreview && (
            <div className="mb-4 relative inline-block">
              <img
                src={imagePreview}
                alt="Preview"
                className="max-w-xs max-h-32 rounded-lg border border-gray-300"
              />
              <button
                type="button"
                onClick={removeImage}
                className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600"
              >
                ×
              </button>
            </div>
          )}
          
          {/* Emoji Picker */}
          {showEmojis && (
            <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
              <div className="grid grid-cols-10 gap-2">
                {emojiList.map((emoji, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => addEmoji(emoji)}
                    className="text-xl hover:bg-gray-200 rounded p-1 transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          <form onSubmit={sendMessage} className="flex items-center gap-3">
            {/* Hidden file input */}
            <input
              id="image-upload"
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
              aria-label="Upload an image"
            />
            
            {/* Image upload button */}
            <button
              type="button"
              onClick={() => document.getElementById('image-upload')?.click()}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
              disabled={!isConnected}
              aria-label="Upload an image"
              aria-controls="image-upload"
              title="Upload an image"
            >
              <Image 
                className="w-5 h-5"
                aria-hidden="true"
              />
            </button>
            
            {/* Emoji toggle button */}
            <button
              type="button"
              onClick={() => setShowEmojis(!showEmojis)}
              className={`p-2 transition-colors ${
                showEmojis ? 'text-blue-600' : 'text-gray-600 hover:text-gray-900'
              }`}
              disabled={!isConnected}
              aria-label={showEmojis ? "Hide emoji picker" : "Show emoji picker"}
            >
              <Smile className="w-5 h-5" />
            </button>
            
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
              disabled={(!newMessage.trim() && !selectedImage) || !isConnected}
              className="bg-blue-600 text-white p-2 rounded-full hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label="Send message"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
