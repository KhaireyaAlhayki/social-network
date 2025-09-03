// A people page component that can be embedded in dashboard
"use client";
import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api from "../../lib/axios";
import { getAvatarUrl } from "../../lib/utils/avatar";
import { generateUsernameFromUser, createUsernameToIdMap, getUserIdFromUsername } from "../../lib/utils/username";
import UserProfilePage from "./UserProfilePage";

interface User {
  id: string;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
  is_public: boolean;
}

export default function PeoplePage() {
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [usernameToIdMap, setUsernameToIdMap] = useState<Record<string, string>>({});
  const router = useRouter();
  const searchParams = useSearchParams();

  // Restore selection from URL on mount
  useEffect(() => {
    const usernameFromUrl = searchParams?.get("user");
    if (usernameFromUrl) {
      const userId = getUserIdFromUsername(usernameFromUrl, usernameToIdMap);
      if (userId) {
        setSelectedUserId(userId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usernameToIdMap]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get("/api/users"),
      api.get("/api/auth/me")
    ])
      .then(([usersRes, meRes]) => {
        const usersData = usersRes.data;
        setUsers(usersData);
        setMe(meRes.data);
        // Create username to ID mapping
        setUsernameToIdMap(createUsernameToIdMap(usersData));
      })
      .catch(() => setError("Failed to load users"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  // If a user is selected, show their profile
  if (selectedUserId) {
    return (
      <UserProfilePage 
        userId={selectedUserId} 
        onBack={() => {
          setSelectedUserId(null);
          // Clear query param to persist list view on refresh
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('user');
            // Update the URL without triggering a Next.js navigation/re-render
            window.history.replaceState(null, '', url.toString());
          }
        }} 
      />
    );
  }

  // Filter out yourself and apply search query
  const filteredUsers = users
    .filter(u => u.id !== me?.id)
    .filter(u => {
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase();
      const fullName = `${u.first_name} ${u.last_name}`.toLowerCase();
      const nickname = u.nickname?.toLowerCase() || "";
      return fullName.includes(query) || nickname.includes(query);
    });

  return (
    <div className="max-w-2xl mx-auto mt-10 px-4">
      
      <h1 className="text-2xl font-bold mb-6">People</h1>
      
      {/* Search Input */}
      <div className="mb-6">
        <input
          type="text"
          placeholder="Search people by name or nickname..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      
      <div className="space-y-4">
        {filteredUsers.length === 0 && <div className="text-gray-500">No other users found.</div>}
        {filteredUsers.map(user => (
          <div key={user.id} className="flex items-center gap-4 bg-white rounded shadow p-4">
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
              {user.avatar_path ? (
                <img src={getAvatarUrl(user.avatar_path)} alt={user.first_name} className="object-cover w-full h-full" />
              ) : (
                <span className="text-gray-400 font-bold text-xl">{user.first_name[0]}</span>
              )}
            </div>
            <div className="flex-1">
              <button 
                onClick={() => {
                  setSelectedUserId(user.id);
                  // Push selection to URL using username instead of userId
                  const username = generateUsernameFromUser(user);
                  if (typeof window !== 'undefined') {
                    const url = new URL(window.location.href);
                    url.searchParams.set('user', username);
                    // Update the URL without triggering a Next.js navigation/re-render
                    window.history.replaceState(null, '', url.toString());
                  }
                }}
                className="font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {user.first_name} {user.last_name}
              </button>
              {user.nickname && <span className="ml-2 text-blue-400">@{user.nickname}</span>}
            </div>
            <FollowUserButton userId={user.id} isPublic={user.is_public} />
          </div>
        ))}
      </div>
    </div>
  );
}

interface FollowUserButtonProps {
  userId: string;
  isPublic?: boolean;
}

function FollowUserButton({ userId, isPublic = false }: FollowUserButtonProps) {
  const [status, setStatus] = useState<"none" | "requested" | "following">("none");
  const [loading, setLoading] = useState(false);
  console.log('FollowUserButton render (dashboard):', { userId, isPublic, status, loading });

  useEffect(() => {
    let mounted = true;
    // Only check relationship status
    api.get(`/api/users/${userId}/relationship`)
      .then(res => {
        if (mounted) {
          const relationshipStatus = res.data;
          console.log('Relationship status from API (dashboard):', relationshipStatus);
          if (relationshipStatus === "accepted") {
            setStatus("following");
          } else if (relationshipStatus === "pending") {
            setStatus("requested");
          } else {
            setStatus("none");
          }
        }
      })
      .catch((error) => {
        console.error('Error fetching relationship status (dashboard):', error);
        if (mounted) setStatus("none");
      });
    
    return () => { mounted = false; };
  }, [userId]);

  const handleFollow = async () => {
    console.log('handleFollow called (dashboard)', { isPublic });
    if (loading) {
      console.log('Already loading, ignoring follow click');
      return;
    }
    
    setLoading(true);
    try {
      console.log('Sending follow request (dashboard)...');
      await api.post(`/api/users/${userId}/follow`);
      console.log('Follow request successful (dashboard)');
      
      // Always get the latest status from the server
      const res = await api.get(`/api/users/${userId}/relationship`);
      console.log('Relationship status from server after follow (dashboard):', res.data);
      
      // Update status based on server response
      const newStatus = res.data === "accepted" ? "following" : "requested";
      console.log('Setting status to (dashboard):', newStatus);
      setStatus(newStatus);
    } catch (e) {
      console.error('Error in follow action (dashboard):', e);
      setStatus("none");
    } finally {
      setLoading(false);
    }
  };

  const handleUnfollow = async () => {
    setLoading(true);
    try {
      await api.delete(`/api/users/${userId}/follow`);
      setStatus("none");
    } catch (e) {
      console.error('Error in unfollow action (dashboard):', e);
    } finally {
      setLoading(false);
    }
  };

  console.log('Rendering button with status (dashboard):', status);
  
  if (status === "following") {
    return <button 
      onClick={handleUnfollow} 
      disabled={loading} 
      className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300"
    >
      Unfollow
    </button>;
  }
  
  if (status === "requested") {
    console.log('Rendering requested state (dashboard), isPublic:', isPublic);
    // Only show Cancel Request for private accounts
    if (!isPublic) {
      return <button 
        onClick={handleUnfollow} 
        disabled={loading} 
        className="px-3 py-1 bg-yellow-100 rounded hover:bg-yellow-200"
      >
        Cancel Request
      </button>;
    }
    // For public accounts, if we somehow got here, show Follow button
    return <button 
      onClick={handleFollow} 
      disabled={loading} 
      className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
    >
      Follow
    </button>;
  }
  
  return (
    <button 
      onClick={handleFollow} 
      disabled={loading || status !== "none"} 
      className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
    >
      Follow
    </button>
  );
}
