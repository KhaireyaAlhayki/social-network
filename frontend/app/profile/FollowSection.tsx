"use client";
import React, { useEffect, useState } from "react";
import api from "../../lib/axios";
import { useWebSocket } from "../../lib/useWebSocket";

interface UserProfileLite {
  id: string;
  first_name: string;
  last_name: string;
  avatar_path?: string | null;
  nickname?: string | null;
}

interface FollowSectionProps {
  userId: string;
  isOwnProfile: boolean;
  isPublic: boolean;
}

// Avatar URL helper (copied from profile/page.tsx)
const getAvatarUrl = (avatarPath?: string | null) => {
  if (!avatarPath) return undefined;
  if (avatarPath.startsWith("/static/uploads/")) {
    return `http://localhost:8080${avatarPath}`;
  }
  if (avatarPath.startsWith("/static/")) {
    return `http://localhost:8080${avatarPath}`;
  }
  return avatarPath;
};

// Follow button component with exact same logic as people list
function FollowUserButton({ userId }: { userId: string }) {
  const [status, setStatus] = useState<"none" | "requested" | "following">("none");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    // Check the relationship status using the new endpoint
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

export default function FollowSection({ userId, isOwnProfile, isPublic }: FollowSectionProps) {
  const [showFollowers, setShowFollowers] = useState(false);
  const [showFollowing, setShowFollowing] = useState(false);
  const [followers, setFollowers] = useState<UserProfileLite[]>([]);
  const [following, setFollowing] = useState<UserProfileLite[]>([]);
  const [pending, setPending] = useState<UserProfileLite[]>([]);
  const [pendingRelationships, setPendingRelationships] = useState<any[]>([]);
  const [postCount, setPostCount] = useState<number>(0);

  // Defensive: always use array fallback
  const safeFollowers = followers || [];
  const safeFollowing = following || [];
  const safePending = pending || [];
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { lastMessage } = useWebSocket();

  // Fetch followers/following/pending state and post count
  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/api/users/${userId}/followers`),
      api.get(`/api/users/${userId}/following`),
      isOwnProfile ? api.get(`/api/users/${userId}/follow-requests`) : Promise.resolve({ data: [] })
    ])
      .then(([followersRes, followingRes, pendingRes]) => {
        // Map backend Follower objects to flat UserProfileLite[]
        setFollowers((followersRes.data || []).map((item: any) => item.follower || item));
        setFollowing((followingRes.data || []).map((item: any) => item.following || item));
        setPending((pendingRes.data || []).map((item: any) => item.follower || item));
        setPendingRelationships(pendingRes.data || []);
        
        // Fetch post count separately with proper error handling
        api.get(`/api/users/${userId}/posts/count`, { withCredentials: true })
          .then((countRes) => {
            setPostCount(countRes.data.count || 0);
          })
          .catch(() => {
            setPostCount(0); // Set to 0 if post count can't be loaded
          });
        

      })
      .catch(() => setError("Failed to load follow data"))
      .finally(() => setLoading(false));
  }, [userId, isOwnProfile]);

  // Real-time: when a follow_request WS message arrives for this profile owner, update pending list immediately
  useEffect(() => {
    console.log('[WS] FollowSection - Received message:', lastMessage);
    if (!isOwnProfile) {
      console.log('[WS] Not own profile, ignoring message');
      return; // Only update live on your own profile
    }
    if (!lastMessage) return;
    if (lastMessage.type !== "follow_request") {
      console.log(`[WS] Not a follow_request (${lastMessage.type}), ignoring`);
      return;
    }
    if (lastMessage.recipient_id !== userId) {
      console.log(`[WS] Message not for this user (${lastMessage.recipient_id} != ${userId}), ignoring`);
      return;
    }
    console.log('[WS] Processing follow_request for this user');

    // Build minimal follower object from WS payload
    const follower: UserProfileLite = {
      id: lastMessage.sender_id,
      first_name: (lastMessage.sender_name || "").split(" ")[0] || lastMessage.sender_name || "",
      last_name: ((lastMessage.sender_name || "").split(" ").slice(1).join(" ")) || "",
      avatar_path: lastMessage.sender_avatar || null,
    };
    console.log('[WS] Built follower object:', follower);

    // Avoid duplicates
    setPending((prev) => {
      const exists = prev.some((p) => p.id === follower.id);
      if (exists) {
        console.log('[WS] Follower already in pending list, skipping');
        return prev;
      }
      console.log('[WS] Adding new follower to pending list');
      return [follower, ...prev];
    });

    // Maintain raw relationships array if used elsewhere
    setPendingRelationships((prev) => {
      const exists = (prev || []).some((p: any) => p?.follower?.id === follower.id);
      if (exists) return prev;
      return [
        {
          follower_id: follower.id,
          follower: {
            id: follower.id,
            first_name: follower.first_name,
            last_name: follower.last_name,
            avatar_path: follower.avatar_path,
          },
        },
        ...prev,
      ];
    });
  }, [lastMessage, isOwnProfile, userId]);

  // Accept/decline for pending requests (only for own profile)
  const handleAccept = async (followerUserId: string) => {
    setLoading(true);
    try {
      // Find the original follower relationship to get the correct ID for the API call
      const followerRelationship = pendingRelationships.find((f: any) => f.follower.id === followerUserId);
      if (followerRelationship) {
        await api.post(`/api/users/${userId}/follow-requests/${followerRelationship.follower_id}/accept`);
        setPending(pending.filter((f) => f.id !== followerUserId));
        setFollowers(await (await api.get(`/api/users/${userId}/followers`)).data);
      }
    } catch {
      setError("Failed to accept request");
    }
    setLoading(false);
  };
   const handleDecline = async (followerUserId: string) => {
    setLoading(true);
    try {
      // Find the original follower relationship to get the correct ID for the API call
      const followerRelationship = pendingRelationships.find((f: any) => f.follower.id === followerUserId);
      if (followerRelationship) {
        await api.post(`/api/users/${userId}/follow-requests/${followerRelationship.follower_id}/decline`);
        setPending(pending.filter((f) => f.id !== followerUserId));
      }
    } catch {
      setError("Failed to decline request");
    }
    setLoading(false);
  };

  return (
    <div className="w-full mt-4">
      {error && <div className="text-red-500 text-sm mb-2">{error}</div>}
      {/* Follow/Unfollow Button (not for own profile) */}
      {!isOwnProfile && (
        <div className="mb-4 flex justify-center">
          <FollowUserButton userId={userId} />
        </div>
      )}
      {/* Followers/Following counts */}
      <div className="flex justify-center gap-8 mb-4">
        <div className="text-center">
          <div className="text-xl font-bold text-blue-600">{postCount}</div>
          <div className="text-gray-500 text-sm">Posts</div>
        </div>
        <div className="text-center cursor-pointer" onClick={() => setShowFollowers(true)}>
          <div className="text-xl font-bold text-blue-600 hover:underline">{safeFollowers.length}</div>
          <div className="text-gray-500 text-sm">Followers</div>
        </div>
        <div className="text-center cursor-pointer" onClick={() => setShowFollowing(true)}>
          <div className="text-xl font-bold text-blue-600 hover:underline">{safeFollowing.length}</div>
          <div className="text-gray-500 text-sm">Following</div>
        </div>
      </div>

      {/* Followers Modal */}
      {showFollowers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md relative">
            <button className="absolute top-2 right-2 text-gray-400 hover:text-gray-600" onClick={() => setShowFollowers(false)}>&times;</button>
            <h2 className="text-lg font-bold mb-4">Followers</h2>
            {safeFollowers.length === 0 ? (
              <div className="text-gray-400 text-sm">No followers yet.</div>
            ) : (
              <ul className="space-y-3 max-h-80 overflow-y-auto">
                {safeFollowers.map(f => (
                  <li key={f.id} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                      {f.avatar_path ? (
                        <img src={getAvatarUrl(f.avatar_path)} alt={f.first_name} className="object-cover w-full h-full" />
                      ) : (
                        <span className="text-gray-400 font-bold text-lg">{f.first_name && f.first_name.length > 0 ? f.first_name[0] : '?'}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <span className="font-medium">{f.first_name} {f.last_name}</span>
                      {f.nickname && <span className="text-blue-500 ml-1">@{f.nickname}</span>}
                    </div>
                    {/* Only show follow button if this is your own profile and the follower is not you */}
                    {isOwnProfile && f.id !== userId && (
                      <FollowUserButton userId={f.id} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Following Modal */}
      {showFollowing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30">
          <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md relative">
            <button className="absolute top-2 right-2 text-gray-400 hover:text-gray-600" onClick={() => setShowFollowing(false)}>&times;</button>
            <h2 className="text-lg font-bold mb-4">Following</h2>
            {safeFollowing.length === 0 ? (
              <div className="text-gray-400 text-sm">Not following anyone yet.</div>
            ) : (
              <ul className="space-y-3 max-h-80 overflow-y-auto">
                {safeFollowing.map(f => (
                  <li key={f.id} className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                      {f.avatar_path ? (
                        <img src={getAvatarUrl(f.avatar_path)} alt={f.first_name} className="object-cover w-full h-full" />
                      ) : (
                        <span className="text-gray-400 font-bold text-lg">{f.first_name && f.first_name.length > 0 ? f.first_name[0] : '?'}</span>
                      )}
                    </div>
                    <div className="flex-1">
                      <span className="font-medium">{f.first_name} {f.last_name}</span>
                      {f.nickname && <span className="text-blue-500 ml-1">@{f.nickname}</span>}
                    </div>
                    {/* Only show follow button if this is your own profile */}
                    {isOwnProfile && (
                      <FollowUserButton userId={f.id} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Pending requests for own profile (if private) */}
      {isOwnProfile && !isPublic && (
        <div className="mt-4">
          <h3 className="font-semibold mb-2">Pending Follow Requests</h3>
          {safePending.length === 0 ? (
            <div className="text-gray-400 text-sm">No pending requests</div>
          ) : (
            <ul className="space-y-2">
              {safePending.map((f) => (
                <li key={f.id} className="flex items-center gap-3 bg-gray-50 p-3 rounded">
                  <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                    {f.avatar_path ? (
                      <img src={getAvatarUrl(f.avatar_path)} alt={f.first_name} className="object-cover w-full h-full" />
                    ) : (
                      <span className="text-gray-400 font-bold text-lg">{f.first_name && f.first_name.length > 0 ? f.first_name[0] : '?'}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <span className="font-medium">{f.first_name} {f.last_name}</span>
                    {f.nickname && <span className="text-blue-500 ml-1">@{f.nickname}</span>}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleAccept(f.id)} disabled={loading} className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600 text-sm">Accept</button>
                    <button onClick={() => handleDecline(f.id)} disabled={loading} className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-sm">Decline</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}