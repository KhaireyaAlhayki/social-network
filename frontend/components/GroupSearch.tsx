'use client'

import { useState } from 'react'
import { Search, X } from 'lucide-react'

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
  creator?: {
    id: string
    first_name: string
    last_name: string
    avatar_path?: string
  }
}

interface GroupSearchProps {
  groups: Group[]
  onFilteredGroupsChange: (filteredGroups: Group[]) => void
  placeholder?: string
}

export default function GroupSearch({ groups, onFilteredGroupsChange, placeholder = "Search groups..." }: GroupSearchProps) {
  const [searchQuery, setSearchQuery] = useState('')

  const handleSearch = (query: string) => {
    setSearchQuery(query)
    
    if (!query.trim()) {
      onFilteredGroupsChange(groups)
      return
    }

    const filtered = groups.filter(group => {
      const searchTerm = query.toLowerCase()
      const groupName = group.name.toLowerCase()
      const groupDescription = group.description.toLowerCase()
      const creatorName = group.creator 
        ? `${group.creator.first_name} ${group.creator.last_name}`.toLowerCase()
        : ''

      return groupName.includes(searchTerm) || 
             groupDescription.includes(searchTerm) || 
             creatorName.includes(searchTerm)
    })

    onFilteredGroupsChange(filtered)
  }

  const clearSearch = () => {
    setSearchQuery('')
    onFilteredGroupsChange(groups)
  }

  return (
    <div className="relative mb-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <input
          type="text"
          placeholder={placeholder}
          value={searchQuery}
          onChange={(e) => handleSearch(e.target.value)}
          className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {searchQuery && (
          <button
            onClick={clearSearch}
            aria-label="Clear search"
            title="Clear search"
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
      {searchQuery && (
        <p className="text-sm text-gray-500 mt-2">
          {groups.filter(group => {
            const searchTerm = searchQuery.toLowerCase()
            const groupName = group.name.toLowerCase()
            const groupDescription = group.description.toLowerCase()
            const creatorName = group.creator 
              ? `${group.creator.first_name} ${group.creator.last_name}`.toLowerCase()
              : ''
            return groupName.includes(searchTerm) || 
                   groupDescription.includes(searchTerm) || 
                   creatorName.includes(searchTerm)
          }).length} groups found
        </p>
      )}
    </div>
  )
}
