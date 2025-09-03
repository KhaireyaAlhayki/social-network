"use client";
import React, { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import UnauthorizedCard from "@/components/ui/UnauthorizedCard";
import { User as UserIcon, Calendar, Lock, Globe, Mail, Cake } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import axios from "../../../lib/axios";
import FollowSection from "../FollowSection";
import UserPosts from "../UserPosts";
import { getAvatarUrl } from "../../../lib/utils/avatar";
import { generateUsername } from "../../../lib/utils/username";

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



export default function UserProfilePage() {
  const params = useParams();
  const param = params.id as string; // could be UUID or username slug
  const pathname = usePathname();
  
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFoundFlag, setNotFoundFlag] = useState(false);
  const [unauthorizedFlag, setUnauthorizedFlag] = useState(false);

  // Simple UUID v4 checker
  const isUUID = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);

  // Resolve param -> userId (UUID) if needed
  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      if (!param) return;
      // If already a UUID, use directly
      if (isUUID(param)) {
        setResolvedUserId(param);
        return;
      }
      try {
        // Fallback: fetch users and map username slug -> id
        const usersRes = await axios.get("/api/users", { withCredentials: true });
        const users: Array<{ id: string; first_name: string; last_name: string }> = usersRes.data || [];
        const match = users.find(u => generateUsername(u.first_name, u.last_name) === param);
        if (!cancelled) {
          if (match) setResolvedUserId(match.id);
          else {
            setResolvedUserId(null);
            setNotFoundFlag(true);
          }
        }
      } catch (e) {
        if (!cancelled) setError("Failed to resolve user");
      }
    }
    resolve();
    return () => { cancelled = true; };
  }, [param]);

  useEffect(() => {
    if (!resolvedUserId) return;

    setLoading(true);
    Promise.all([
      axios.get(`/api/users/${resolvedUserId}`, { withCredentials: true }),
      axios.get("/api/auth/me", { withCredentials: true })
    ])
      .then(([profileRes, currentUserRes]) => {
        setProfile(profileRes.data);
        setCurrentUser(currentUserRes.data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.response && err.response.status === 404) {
          setNotFoundFlag(true);
        } else if (err.response && err.response.status === 401) {
          setUnauthorizedFlag(true);
          setError("You need to be logged in to view profiles");
        } else {
          setError("Failed to load profile");
        }
        setLoading(false);
      });
  }, [resolvedUserId]);

  // If the URL used an ID, replace it with the username slug once we have the profile (no navigation)
  useEffect(() => {
    if (!profile || !param) return;
    if (typeof window === 'undefined') return;
    if (isUUID(param)) {
      const username = generateUsername(profile.first_name, profile.last_name);
      const nextUrl = `/profile/${encodeURIComponent(username)}` + (window.location.search || "");
      window.history.replaceState({}, '', nextUrl);
    }
  }, [profile, param]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (notFoundFlag) {
    return notFound();
  }
  if (unauthorizedFlag) {
    return (
      <UnauthorizedCard
        loginHref="/login"
        homeHref="/"
        title="You need to be logged in to view profiles"
        description="Please sign in to view user profiles. If you don't have an account, you can create one from the login page."
      />
    );
  }
  if (error || !profile) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">{error || "Failed to load profile"}</p>
      </div>
    );
  }

  // Check if this is the current user's own profile
  const isOwnProfile = currentUser?.id === profile.id;

  return (
    <div className="max-w-4xl mx-auto mt-10 px-4">
      {/* Return to Home button (only show when not inside dashboard) */}
      {!pathname.startsWith("/dashboard") && (
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex items-center px-3 py-1.5 rounded border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Return to Home
          </Link>
        </div>
      )}
      <div className="bg-white rounded-xl shadow-lg border border-gray-100 overflow-visible min-h-[600px]">
        {/* Header with avatar and name */}
        <div className="flex flex-col items-center pt-16 pb-4 px-8 bg-gradient-to-r from-blue-50 to-purple-50">
          <div className="w-32 h-32 rounded-full border-4 border-white shadow-lg bg-white mb-4 flex items-center justify-center overflow-hidden">
            {profile.avatar_path ? (
              <img
                src={getAvatarUrl(profile.avatar_path)}
                alt={profile.first_name}
                className="object-cover w-full h-full"
              />
            ) : (
              <UserIcon className="h-20 w-20 text-gray-300" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-1">
            {profile.first_name} {profile.last_name}
          </h1>
          {profile.nickname && (
            <span className="text-blue-500 text-lg mb-1">@{profile.nickname}</span>
          )}
          <span className="text-gray-500 text-sm mb-2 flex items-center gap-1">
            {profile.is_public ? (
              <><Globe className="h-4 w-4 inline" /> Public Profile</>
            ) : (
              <><Lock className="h-4 w-4 inline" /> Private Profile</>
            )}
          </span>
          
          {/* Follow/Unfollow/Pending section */}
          <FollowSection
            userId={profile.id}
            isOwnProfile={isOwnProfile}
            isPublic={profile.is_public}
          />
        </div>
        
        {/* Details section - only show email for own profile */}
        <div className="px-8 py-6 space-y-4">
          {isOwnProfile && (
            <div className="flex items-center gap-2 text-gray-700">
              <Mail className="h-5 w-5 text-blue-500" />
              <span className="font-medium">Email:</span>
              <span>{profile.email}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-gray-700">
            <Cake className="h-5 w-5 text-pink-400" />
            <span className="font-medium">Birthday:</span>
            <span>{formatDate(profile.date_of_birth)}</span>
          </div>
          <div className="flex items-center gap-2 text-gray-700">
            <Calendar className="h-5 w-5 text-green-500" />
            <span className="font-medium">Joined:</span>
            <span>{formatDate(profile.created_at)}</span>
          </div>
          {profile.about_me && (
            <div className="pt-2">
              <span className="block font-medium text-gray-800 mb-1">About Me:</span>
              <p className="text-gray-700 whitespace-pre-line bg-gray-50 rounded p-3 border border-gray-100">
                {profile.about_me}
              </p>
            </div>
          )}
        </div>
        
        {/* User Posts Section */}
        <div className="px-8 py-6 border-t border-gray-100">
          <UserPosts userId={profile.id} isOwnProfile={isOwnProfile} />
        </div>
      </div>
    </div>
  );
}
