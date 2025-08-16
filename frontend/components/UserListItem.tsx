'use client'

import { User } from 'lucide-react'

interface UserListItemProps {
  user: {
    id: string
    first_name: string
    last_name: string
    nickname?: string | null
    avatar_path?: string | null
  }
  onClick?: () => void
  className?: string
  showRemoveButton?: boolean
  onRemove?: () => void
  avatarSize?: 'sm' | 'md' | 'lg'
}

const getAvatarUrl = (avatarPath?: string | null) => {
  if (!avatarPath) return undefined
  if (avatarPath.startsWith("/static/")) return `http://localhost:8080${avatarPath}`
  return avatarPath
}

export default function UserListItem({ 
  user, 
  onClick, 
  className = "", 
  showRemoveButton = false,
  onRemove,
  avatarSize = 'md'
}: UserListItemProps) {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8', 
    lg: 'w-12 h-12'
  }
  
  const avatarClass = sizeClasses[avatarSize]
  
  const Component = onClick ? 'button' : 'div'
  
  return (
    <Component
      onClick={onClick}
      className={`flex items-center gap-3 ${onClick ? 'hover:bg-gray-50 cursor-pointer' : ''} ${className}`}
    >
      <div className={`bg-gray-200 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0 ${avatarClass}`}>
        {user.avatar_path ? (
          <img
            src={getAvatarUrl(user.avatar_path)}
            alt={`${user.first_name} ${user.last_name}`}
            className={`rounded-full object-cover ${avatarClass}`}
          />
        ) : (
          <User className={`${avatarSize === 'sm' ? 'w-3 h-3' : avatarSize === 'lg' ? 'w-6 h-6' : 'w-4 h-4'} text-gray-500`} />
        )}
      </div>
      
      <div className="flex-1">
        <div className="font-medium text-gray-900">
          {user.first_name} {user.last_name}
        </div>
        {user.nickname && (
          <div className="text-sm text-gray-500">@{user.nickname}</div>
        )}
      </div>
      
      {showRemoveButton && onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="text-red-500 hover:text-red-700 text-sm"
        >
          Remove
        </button>
      )}
    </Component>
  )
}

export type { UserListItemProps }
