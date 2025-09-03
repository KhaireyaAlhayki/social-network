"use client";
import React, { useEffect, useState } from "react";
import api from "../../lib/axios";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getAvatarUrl } from "../../lib/utils/avatar";
import { generateUsername } from "../../lib/utils/username";

interface User {
  id: string;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
  is_public: boolean;
}



export default function UsersPage() {
  const pathname = usePathname();
  const [users, setUsers] = useState<User[]>([]);
  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get("/api/users"),
      api.get("/api/auth/me")
    ])
      .then(([usersRes, meRes]) => {
        setUsers(usersRes.data);
        setMe(meRes.data);
      })
      .catch(() => setError("Failed to load users"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">{error}</div>;

  // Filter out yourself
  const filteredUsers = users.filter(u => u.id !== me?.id);

  return (
    <div className="max-w-2xl mx-auto mt-10 px-4">
      {/* Return to Home button (hidden on /dashboard routes) */}
      {!pathname.startsWith("/dashboard") && (
        <div className="mb-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center px-3 py-1.5 rounded border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Return to Home
          </Link>
        </div>
      )}
      <h1 className="text-2xl font-bold mb-6">People</h1>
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
              <Link href={`/profile/${generateUsername(user.first_name, user.last_name)}`} className="font-semibold text-blue-600 hover:underline">
                {user.first_name} {user.last_name}
              </Link>
              {user.nickname && <span className="ml-2 text-blue-400">@{user.nickname}</span>}
            </div>
            <FollowUserButton userId={user.id} isPublic={user.is_public} />
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Inline follow button for each user ---
interface FollowUserButtonProps {
  userId: string;
  isPublic?: boolean;
}

function FollowUserButton({ userId, isPublic = false }: FollowUserButtonProps) {
  const [status, setStatus] = useState<"none" | "requested" | "following">("none");
  const [loading, setLoading] = useState(false);
  console.log('FollowUserButton render (people page):', { userId, isPublic, status, loading });

  useEffect(() => {
    let mounted = true;
    // Only check relationship status
    api.get(`/api/users/${userId}/relationship`)
      .then(res => {
        if (mounted) {
          const relationshipStatus = res.data;
          console.log('Relationship status from API:', relationshipStatus);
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
        console.error('Error fetching relationship status:', error);
        if (mounted) setStatus("none");
      });
    
    return () => { mounted = false; };
  }, [userId]);

  const handleFollow = async () => {
    console.log('handleFollow called', { isPublic });
    if (loading) {
      console.log('Already loading, ignoring follow click');
      return;
    }
    
    setLoading(true);
    try {
      console.log('Sending follow request...');
      await api.post(`/api/users/${userId}/follow`);
      console.log('Follow request successful');
      
      // Always get the latest status from the server
      const res = await api.get(`/api/users/${userId}/relationship`);
      console.log('Relationship status from server after follow:', res.data);
      
      // Update status based on server response
      const newStatus = res.data === "accepted" ? "following" : "requested";
      console.log('Setting status to:', newStatus);
      setStatus(newStatus);
    } catch (e) {
      console.error('Error in follow action:', e);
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
      console.error('Error in unfollow action:', e);
    } finally {
      setLoading(false);
    }
  };

  console.log('Rendering button with status:', status);
  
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
    console.log('Rendering requested state, isPublic:', isPublic);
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
