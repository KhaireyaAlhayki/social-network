"use client";
import React from "react";
import { Calendar, Clock } from "lucide-react";
import { GROUP_EVENT_DESC_MAX, GROUP_EVENT_NAME_MAX } from "../../../../lib/utils/textUtils";

interface EventOption {
  id: string;
  event_id: string;
  option_text: string;
  option_order: number;
  created_at: string;
}
interface EventResponse {
  id: string;
  event_id: string;
  user_id: string;
  option_id: string;
  created_at: string;
}
interface EventType {
  id: string;
  group_id: string;
  title: string;
  description: string;
  event_date: string;
  created_by: string;
  created_at: string;
  options: EventOption[];
  user_response?: EventResponse;
  response_counts: { [key: string]: number };
  creator_name?: string;
}
interface VoterDetailItem {
  option_id: string;
  option_text: string;
  voters: { user_id: string; first_name: string; last_name: string; avatar_path: string }[];
}

export default function EventsSection({
  events,
  showCreateEventForm,
  setShowCreateEventForm,
  newEvent,
  setNewEvent,
  createEvent,
  eventsSubTab,
  setEventsSubTab,
  isEventPast,
  formatEventDate,
  respondToEvent,
  toggleShowResults,
  loadingResults,
  showResultsForEvent,
  voterDetails,
  getAvatarUrl,
}: {
  events: EventType[];
  showCreateEventForm: boolean;
  setShowCreateEventForm: (v: boolean) => void;
  newEvent: { title: string; description: string; event_date: string; options: string[] };
  setNewEvent: (v: { title: string; description: string; event_date: string; options: string[] }) => void;
  createEvent: (e: React.FormEvent) => void;
  eventsSubTab: 'upcoming' | 'past';
  setEventsSubTab: (v: 'upcoming' | 'past') => void;
  isEventPast: (date: string) => boolean;
  formatEventDate: (date: string) => { date: string; time: string };
  respondToEvent: (eventId: string, optionId: string, optionText: string) => void;
  toggleShowResults: (eventId: string) => void | Promise<void>;
  loadingResults: string | null;
  showResultsForEvent: string | null;
  voterDetails: { [eventId: string]: VoterDetailItem[] };
  getAvatarUrl: (path?: string | null) => string | undefined;
}) {
  return (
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
          <span className="inline-flex"><Calendar className="w-5 h-5" /></span>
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
                maxLength={GROUP_EVENT_NAME_MAX}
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
                maxLength={GROUP_EVENT_DESC_MAX}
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
                            <div className="min-w-0">
                              <h3 className="font-semibold text-lg whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{event.title}</h3>
                              <p className="text-sm text-blue-600 font-medium">Created by {event.creator_name || 'Unknown User'}</p>
                            </div>
                          </div>
                          {isPast && (
                            <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-full">
                              Past Event
                            </span>
                          )}
                        </div>
                        
                        <p className="text-gray-700 mb-4 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{event.description}</p>
                        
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
                            <span className="inline-flex"><svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg></span>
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
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
