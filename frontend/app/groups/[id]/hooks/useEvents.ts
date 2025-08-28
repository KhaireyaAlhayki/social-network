"use client";

import { useCallback, useEffect, useState } from 'react'
import axios from '../../../../lib/axios'
import toast from 'react-hot-toast'

import type { Event, EventVoterDetails } from '../../../../types/group'
import { formatEventDate, isEventPast } from '../../../../lib/utils/groups'
import { GROUP_EVENT_DESC_MAX, GROUP_EVENT_NAME_MAX, validateGroupOrEventDescription, validateGroupOrEventName } from '../../../../lib/utils/textUtils'

export function useEvents(groupId: string, isMember?: boolean) {
  const [events, setEvents] = useState<Event[]>([])
  const [eventsSubTab, setEventsSubTab] = useState<'upcoming' | 'past'>('upcoming')
  const [showCreateEventForm, setShowCreateEventForm] = useState(false)
  const [showResultsForEvent, setShowResultsForEvent] = useState<string | null>(null)
  const [voterDetails, setVoterDetails] = useState<{ [eventId: string]: EventVoterDetails[] }>({})
  const [loadingResults, setLoadingResults] = useState<string | null>(null)
  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    event_date: '',
    options: ['Going', 'Not Going'] as string[],
  })

  const fetchEvents = useCallback(async () => {
    try {
      const response = await axios.get(`/api/groups/${groupId}/events`)
      setEvents(response.data || [])
    } catch (error: any) {
      console.error('Error fetching events:', error)
      if (isMember && error.response?.status !== 403) {
        toast.error('Failed to load events')
      }
    }
  }, [groupId, isMember])

  useEffect(() => {
    if (groupId) fetchEvents()
  }, [groupId, fetchEvents])

  const createEvent = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()

    if (!newEvent.title.trim() || !newEvent.description.trim() || !newEvent.event_date) {
      toast.error('Please fill in all fields')
      return
    }

    // Length validation for title and description
    const titleCheck = validateGroupOrEventName(newEvent.title)
    if (!titleCheck.isValid) {
      toast.error(titleCheck.message || `Title too long (max ${GROUP_EVENT_NAME_MAX})`)
      return
    }

    const descCheck = validateGroupOrEventDescription(newEvent.description)
    if (!descCheck.isValid) {
      toast.error(descCheck.message || `Description too long (max ${GROUP_EVENT_DESC_MAX})`)
      return
    }

    const validOptions = newEvent.options.filter(o => o.trim() !== '')
    if (validOptions.length < 2) {
      toast.error('Please provide at least 2 response options')
      return
    }
    if (validOptions.length > 4) {
      toast.error('Maximum 4 response options allowed')
      return
    }

    try {
      await axios.post(`/api/groups/${groupId}/events`, newEvent)
      toast.success('Event created successfully!')
      setNewEvent({ title: '', description: '', event_date: '', options: ['Going', 'Not Going'] })
      setShowCreateEventForm(false)
      fetchEvents()
    } catch (error) {
      console.error('Error creating event:', error)
      toast.error('Failed to create event')
    }
  }, [groupId, newEvent, fetchEvents])

  const respondToEvent = useCallback(async (eventId: string, optionId: string, optionText: string) => {
    try {
      const currentEvent = events.find(e => e.id === eventId)
      const isAlreadySelected = currentEvent?.user_response?.option_id === optionId

      if (isAlreadySelected) {
        await axios.delete(`/api/groups/${groupId}/events/${eventId}/respond`)
        toast.success(`Vote removed for: ${optionText}`)
      } else {
        await axios.post(`/api/groups/${groupId}/events/${eventId}/respond`, {
          option_id: optionId
        })
        toast.success(`Response updated: ${optionText}`)
      }

      fetchEvents()
    } catch (error) {
      console.error('Error responding to event:', error)
      toast.error('Failed to update response')
    }
  }, [groupId, events, fetchEvents])

  const fetchEventVoterDetails = useCallback(async (eventId: string) => {
    try {
      setLoadingResults(eventId)
      const response = await axios.get(`/api/groups/${groupId}/events/${eventId}/voters`)
      setVoterDetails(prev => ({ ...prev, [eventId]: response.data }))
    } catch (error: any) {
      console.error('Failed to fetch voter details:', error)
      if (isMember && error.response?.status !== 403) {
        toast.error('Failed to load voter details')
      }
    } finally {
      setLoadingResults(null)
    }
  }, [groupId, isMember])

  const toggleShowResults = useCallback(async (eventId: string) => {
    if (showResultsForEvent === eventId) {
      setShowResultsForEvent(null)
    } else {
      setShowResultsForEvent(eventId)
      if (!voterDetails[eventId]) {
        await fetchEventVoterDetails(eventId)
      }
    }
  }, [showResultsForEvent, voterDetails, fetchEventVoterDetails])

  return {
    // state
    events,
    eventsSubTab, setEventsSubTab,
    showCreateEventForm, setShowCreateEventForm,
    newEvent, setNewEvent,
    showResultsForEvent,
    voterDetails,
    loadingResults,

    // actions
    fetchEvents,
    createEvent,
    respondToEvent,
    toggleShowResults,

    // helpers
    isEventPast,
    formatEventDate,
  }
}
