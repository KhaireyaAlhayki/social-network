'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Calendar, MapPin, Users, Plus, Clock } from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'

interface Group {
  id: string
  name: string
  is_member: boolean
  is_creator: boolean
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

export default function GroupEventsPage() {
  const params = useParams()
  const router = useRouter()
  const groupId = params.id as string

  const [group, setGroup] = useState<Group | null>(null)
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    event_date: '',
    options: ['Going', 'Not Going'] // Default options
  })

  useEffect(() => {
    if (groupId) {
      fetchGroupData()
      fetchEvents()
    }
  }, [groupId])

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

  const fetchEvents = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`http://localhost:8080/api/groups/${groupId}/events`, {
        withCredentials: true
      })
      setEvents(response.data || [])
    } catch (error) {
      console.error('Error fetching events:', error)
      toast.error('Failed to load events')
    } finally {
      setLoading(false)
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
      // Send the datetime-local format directly (backend now handles this format)
      const eventData = {
        ...newEvent,
        event_date: newEvent.event_date, // Keep original format
        options: validOptions
      }
      
      await axios.post(`http://localhost:8080/api/groups/${groupId}/events`, eventData, {
        withCredentials: true
      })
      
      toast.success('Event created successfully!')
      setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
      setShowCreateForm(false)
      fetchEvents()
    } catch (error) {
      console.error('Error creating event:', error)
      toast.error('Failed to create event')
    }
  }

  const respondToEvent = async (eventId: string, optionId: string, optionText: string) => {
    try {
      await axios.post(`http://localhost:8080/api/groups/${groupId}/events/${eventId}/respond`, {
        option_id: optionId
      }, {
        withCredentials: true
      })
      
      toast.success(`Response updated: ${optionText}`)
      fetchEvents() // Refresh to show updated response
    } catch (error) {
      console.error('Error responding to event:', error)
      toast.error('Failed to update response')
    }
  }

  const formatEventDate = (dateString: string) => {
    const date = new Date(dateString)
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  }

  const isEventPast = (dateString: string) => {
    // Use Bahrain timezone (UTC+3)
    const eventDate = new Date(dateString)
    const bahrainTime = new Date(new Date().getTime() + (3 * 60 * 60 * 1000))
    return eventDate < bahrainTime
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading events...</p>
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
    <div className="min-h-screen bg-gray-50">
      <div className="bg-red-500 text-white text-center py-4 text-xl font-bold">🔥 FILE IS BEING READ - CHANGES SHOULD BE VISIBLE 🔥</div>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Link
              href={`/groups/${groupId}`}
              className="p-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{group.name} Events</h1>
              <p className="text-gray-600 mt-2">Discover and join group events</p>
            </div>
          </div>
          
          {group.is_member && (
            <button
              onClick={() => setShowCreateForm(true)}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Create Event
            </button>
          )}
        </div>

        {/* Create Event Form */}
        {showCreateForm && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-medium text-gray-900">Create New Event</h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false)
                  setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
                }}
                className="px-6 py-2 text-gray-600 hover:text-gray-900 transition-colors"
              >
                Cancel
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
                    setShowCreateForm(false)
                    setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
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

        {/* Events List */}
        {events.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
            <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-900 mb-2">No events yet</h3>
            <p className="text-gray-600 mb-6">
              {group.is_member 
                ? 'Be the first to create an event for this group!' 
                : 'Events will appear here when they are created.'}
            </p>
            {group.is_member && !showCreateForm && (
              <button
                onClick={() => setShowCreateForm(true)}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Create First Event
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {events.map((event) => {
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
                      
                      {group.is_member && !isPast && (
                        <div className="mt-4">
                          <h4 className="text-sm font-medium text-gray-700 mb-3">Response Options:</h4>
                          <div className="flex flex-col gap-3">
                            {event.options?.sort((a, b) => a.option_order - b.option_order).map((option, index) => {
                              const isSelected = event.user_response?.option_id === option.id
                              const responseCount = event.response_counts?.[option.option_text] || 0
                              
                              // Dynamic color scheme based on option index
                              const getColorClasses = (index: number, isSelected: boolean) => {
                                const colors = [
                                  { bg: 'bg-green-100', text: 'text-green-700', hover: 'hover:bg-green-200', selected: 'bg-green-600 text-white' },
                                  { bg: 'bg-red-100', text: 'text-red-700', hover: 'hover:bg-red-200', selected: 'bg-red-600 text-white' },
                                  { bg: 'bg-blue-100', text: 'text-blue-700', hover: 'hover:bg-blue-200', selected: 'bg-blue-600 text-white' },
                                  { bg: 'bg-purple-100', text: 'text-purple-700', hover: 'hover:bg-purple-200', selected: 'bg-purple-600 text-white' }
                                ]
                                const colorSet = colors[index % colors.length]
                                return isSelected ? colorSet.selected : `${colorSet.bg} ${colorSet.text} ${colorSet.hover}`
                              }
                              
                              return (
                                <button
                                  key={option.id}
                                  onClick={() => respondToEvent(event.id, option.id, option.option_text)}
                                  className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-between border-2 ${
                                    getColorClasses(index, isSelected)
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
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
