'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams, useRouter } from 'next/navigation'
 
import GroupSearch from '../../components/GroupSearch'
import GroupsTabs from './components/GroupsTabs'
import GroupsHeader from './components/GroupsHeader'
import InvitationsSection from './components/InvitationsSection'
import GroupsGrid from './components/GroupsGrid'
import EmptyState from './components/EmptyState'
import { useGroupsPage } from './hooks/useGroupsPage'


interface GroupsPageProps {
  onGroupSelect?: (groupId: string) => void;
}

export default function GroupsPage({ onGroupSelect }: GroupsPageProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    groups,
    receivedInvitations,
    sentInvitations,
    invitationTab,
    setInvitationTab,
    loading,
    activeTab,
    setActiveTab,
    joinGroup,
    cancelJoinRequest,
    acceptInvitation,
    rejectInvitation,
  } = useGroupsPage()
  const [filteredGroups, setFilteredGroups] = useState<typeof groups>([])

  useEffect(() => {
    // keep filtered list in sync with groups on tab change/fetch
    setFilteredGroups(groups)
  }, [groups])

  // Navigation handlers to preserve previous behavior
  const viewGroup = (groupId: string) => {
    if (onGroupSelect) {
      onGroupSelect(groupId)
    } else {
      router.push(`/groups/${groupId}`)
    }
  }

  const openChat = (groupId: string) => {
    if (onGroupSelect) {
      onGroupSelect(groupId)
    } else {
      router.push(`/groups/${groupId}/chat`)
    }
  }

  const openEvents = (groupId: string) => {
    if (onGroupSelect) {
      onGroupSelect(groupId)
    } else {
      router.push(`/groups/${groupId}/events`)
    }
  }

  // data fetching and websocket logic moved into useGroupsPage hook

  // Read desired tab state from URL (e.g., ?active=invitations&invTab=received)
  useEffect(() => {
    const active = searchParams.get('active');
    const inv = searchParams.get('invTab');
    if (active === 'invitations') {
      if (activeTab !== 'invitations') setActiveTab('invitations');
      if (inv === 'received' || inv === 'sent') {
        if (invitationTab !== (inv as 'received' | 'sent')) setInvitationTab(inv as 'received' | 'sent');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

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
        {/* Return to Home button - hidden on /dashboard routes */}
        {!pathname.startsWith('/dashboard') && (
          <div className="mb-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center px-3 py-1.5 rounded border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Return to Home
            </Link>
          </div>
        )}
        {/* Header */}
        <GroupsHeader />

        {/* Tabs */}
        <GroupsTabs activeTab={activeTab} onSelect={setActiveTab} />



        {/* Group Invitations Content */}
        {activeTab === 'invitations' && (
          <InvitationsSection
            invitationTab={invitationTab as 'received' | 'sent'}
            onSelectTab={setInvitationTab}
            receivedInvitations={receivedInvitations}
            sentInvitations={sentInvitations}
            onAccept={acceptInvitation}
            onReject={rejectInvitation}
          />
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
          <EmptyState activeTab={activeTab} onBrowseAll={() => setActiveTab('all')} />
        ) : (
          <GroupsGrid
            groups={filteredGroups}
            activeTab={activeTab}
            onView={viewGroup}
            onJoin={joinGroup}
            onCancelJoin={cancelJoinRequest}
            onOpenChat={openChat}
            onOpenEvents={openEvents}
          />
        ))}
      </div>
    </div>
  )
}
