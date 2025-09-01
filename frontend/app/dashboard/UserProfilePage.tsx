"use client";
import React, { useEffect, useState } from "react";
import { User as UserIcon, Calendar, Lock, Globe, Mail, Cake } from "lucide-react";
import axios from "../../lib/axios";
import { getAvatarUrl } from "../../lib/utils/avatar";
import FollowSection from "../profile/FollowSection";
import UserPosts from "../profile/UserPosts";

interface UserProfile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  avatar_path?: string | null;
  nickname?: string | null;
  about_me?: string | null;
  is_public: boolean;
  created_at: string;
}

interface UserProfilePageProps {
  userId: string;
  onBack: () => void;
}

export default function UserProfilePage({ userId, onBack }: UserProfilePageProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    if (!userId) return;

    setLoading(true);
    Promise.all([
      axios.get(`/api/users/${userId}`, { withCredentials: true }),
      axios.get("/api/auth/me", { withCredentials: true }),
      axios.get(`/api/users/${userId}/relationship`, { withCredentials: true })
    ])
      .then(([profileRes, currentUserRes, relationshipRes]) => {
        setProfile(profileRes.data);
        setCurrentUser(currentUserRes.data);
        setIsFollowing(relationshipRes.data === "accepted");
        setLoading(false);
      })
      .catch((err) => {
        if (err.response && err.response.status === 404) {
          setError("User not found");
        } else if (err.response && err.response.status === 401) {
          setError("You need to be logged in to view profiles");
        } else {
          setError("Failed to load profile");
        }
        setLoading(false);
      });
  }, [userId]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // Instead of an early spinner, show a skeleton within the final layout to avoid flicker

  if (!loading && (error || !profile)) {
    return (
      <div className="text-center py-8">
        <button
          onClick={onBack}
          className="mb-4 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
        >
          ← Back
        </button>
        <p className="text-gray-500">{error || "Profile not found"}</p>
      </div>
    );
  }

  // Check if this is the current user's own profile
  const isOwnProfile = currentUser?.id === profile?.id;

  return (
    <div className="max-w-4xl mx-auto">
      <button
        onClick={onBack}
        className="mb-4 px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
      >
        ← Back to People
      </button>
      
      <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-visible min-h-[600px]">
        {/* Header with avatar and name */}
        <div className="flex flex-col items-center pt-16 pb-4 px-8 bg-gradient-to-r from-blue-50 to-purple-50">
          <div className="w-32 h-32 rounded-full border-4 border-white shadow-lg bg-white mb-4 flex items-center justify-center overflow-hidden">
            {loading ? (
              <div className="w-full h-full animate-pulse bg-gray-100" />
            ) : profile?.avatar_path ? (
              <img
                src={getAvatarUrl(profile.avatar_path)}
                alt={profile.first_name}
                className="object-cover w-full h-full"
              />
            ) : (
              <UserIcon className="h-20 w-20 text-gray-300" />
            )}
          </div>
          {loading ? (
            <>
              <div className="h-6 w-48 bg-gray-200 rounded animate-pulse mb-2" />
              <div className="h-4 w-32 bg-gray-200 rounded animate-pulse mb-2" />
              <div className="h-4 w-40 bg-gray-200 rounded animate-pulse mb-2" />
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">
                {profile?.first_name} {profile?.last_name}
              </h1>
              {profile?.nickname && (
                <span className="text-blue-500 text-lg mb-1">@{profile.nickname}</span>
              )}
              <span className="text-gray-500 text-sm mb-2 flex items-center gap-1">
                {profile?.is_public ? (
                  <><Globe className="h-4 w-4 inline" /> Public Profile</>
                ) : (
                  <><Lock className="h-4 w-4 inline" /> Private Profile</>
                )}
              </span>
            </>
          )}
          
          {/* Follow/Unfollow/Pending section */}
          {!loading && profile && (
            <FollowSection
              userId={profile.id}
              isOwnProfile={isOwnProfile}
              isPublic={profile.is_public}
            />
          )}
        </div>
        
        {/* Details section - only show email for own profile */}
        <div className="px-8 py-6 space-y-4">
          {loading ? (
            <>
              <div className="h-5 w-56 bg-gray-200 rounded animate-pulse" />
              <div className="h-5 w-64 bg-gray-200 rounded animate-pulse" />
              <div className="h-24 w-full bg-gray-100 rounded animate-pulse" />
            </>
          ) : (
            <>
              {isOwnProfile && (
                <div className="flex items-center gap-2 text-gray-700">
                  <Mail className="h-5 w-5 text-blue-500" />
                  <span className="font-medium">Email:</span>
                  <span>{profile?.email}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-gray-700">
                <Cake className="h-5 w-5 text-pink-400" />
                <span className="font-medium">Birthday:</span>
                <span>{profile && formatDate(profile.date_of_birth)}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-700">
                <Calendar className="h-5 w-5 text-green-500" />
                <span className="font-medium">Joined:</span>
                <span>{profile && formatDate(profile.created_at)}</span>
              </div>
              {profile?.about_me && (
                <div className="pt-2">
                  <span className="block font-medium text-gray-800 mb-1">About Me:</span>
                  <p className="text-gray-700 whitespace-pre-line break-words overflow-hidden bg-gray-50 rounded p-3 border border-gray-100">
                    {profile.about_me}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
        
        {/* User Posts Section */}
        <div className="px-8 py-6 border-t border-gray-100">
          {loading || !profile ? (
            <div className="space-y-3">
              <div className="h-5 w-40 bg-gray-200 rounded animate-pulse" />
              <div className="h-24 w-full bg-gray-100 rounded animate-pulse" />
              <div className="h-24 w-full bg-gray-100 rounded animate-pulse" />
            </div>
          ) : (
            <UserPosts 
              userId={profile.id} 
              isOwnProfile={isOwnProfile} 
              isPublic={profile.is_public}
              isFollowing={isFollowing}
            />
          )}
        </div>
      </div>
    </div>
  );
}
