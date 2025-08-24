"use client";
import React, { useEffect, useState } from "react";
import api from "../../lib/axios";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface User {
  id: string;
  first_name: string;
  last_name: string;
  nickname?: string | null;
  avatar_path?: string | null;
}

const getAvatarUrl = (avatarPath?: string | null) => {
  if (!avatarPath) return undefined;
  if (avatarPath.startsWith("/static/")) return `http://localhost:8080${avatarPath}`;
  return avatarPath;
};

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
              <Link href={`/profile/${user.id}`} className="font-semibold text-blue-600 hover:underline">
                {user.first_name} {user.last_name}
              </Link>
              {user.nickname && <span className="ml-2 text-blue-400">@{user.nickname}</span>}
            </div>
            <FollowUserButton userId={user.id} />
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Inline follow button for each user ---
function FollowUserButton({ userId }: { userId: string }) {
  const [status, setStatus] = useState<"none" | "requested" | "following">("none");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
     // Check relationship status using the new endpoint
    api.get(`/api/users/${userId}/relationship`).then(res => {
      if (mounted) {
        const relationshipStatus = res.data;
        if (relationshipStatus === "accepted") {
          setStatus("following");
        } else if (relationshipStatus === "pending") {
          setStatus("requested");
        } else {
         setStatus("none");
        }
      }
    }).catch(() => {
      if (mounted) setStatus("none");
    });
    return () => { mounted = false; };
  }, [userId]);

  const handleFollow = async () => {
    setLoading(true);
    setStatus("requested"); // Immediately disable button
    try {
      await api.post(`/api/users/${userId}/follow`);
      // Re-fetch relationship status
      const res = await api.get(`/api/users/${userId}/relationship`);
      const relationshipStatus = res.data;
      if (relationshipStatus === "accepted") {
        setStatus("following");
      } else if (relationshipStatus === "pending") {
        setStatus("requested");
      } else {
        setStatus("none");
      }
    } catch (e: any) {
      if (e?.response?.status === 400) {
        setStatus("requested");
      } else {
        setStatus("none");
      }
    }
    setLoading(false);
  };


  const handleUnfollow = async () => {
    setLoading(true);
    await api.delete(`/api/users/${userId}/follow`);
    setStatus("none");
    setLoading(false);
  };

  if (status === "following") {
    return <button onClick={handleUnfollow} disabled={loading} className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300">Unfollow</button>;
  }
  if (status === "requested") {
    return <button onClick={handleUnfollow} disabled={loading} className="px-3 py-1 bg-yellow-100 rounded hover:bg-yellow-200">Cancel Request</button>;
  }
  return <button onClick={handleFollow} disabled={loading || status !== "none"} className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700">Follow</button>;
}
