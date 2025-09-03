"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User as UserIcon, Calendar, Lock, Globe, Mail, Cake } from "lucide-react";
import axios from "../../lib/axios";
import { getAvatarUrl } from "../../lib/utils/avatar";
import UnauthorizedCard from "../../components/ui/UnauthorizedCard";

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

import EditProfile from "./EditProfile";
import FollowSection from "./FollowSection";
import UserPosts from "./UserPosts";

export const ProfilePage: React.FC = () => {
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    axios
      .get("/api/auth/me", { withCredentials: true })
      .then((res) => {
        setProfile(res.data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.response && err.response.status === 401) {
          // Not logged in
          setUnauthorized(true);
          setProfile(null);
        } else {
          setError("Failed to load profile");
        }
        setLoading(false);
      });
  }, []);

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

  if (unauthorized) {
    return (
      <UnauthorizedCard
        loginHref="/login"
        homeHref="/"
        title="You need to be logged in to view profiles"
        description="Please sign in to view user profiles. If you don't have an account, you can create one from the login page."
      />
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">{error}</p>
      </div>
    );
  }

  // Extra safety for TypeScript to ensure non-null profile below
  if (!profile) {
    return null;
  }

  // Only allow editing if this is the logged-in user's own profile
  // You may need to compare with an auth context or session user id
  // For demo, we always allow editing
  const isOwnProfile = true; // TODO: Replace with real check

  return (
    <div className="max-w-4xl mx-auto mt-10 px-4">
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
      {editing && profile && (
        <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-30 z-50">
          <div className="bg-white rounded-lg p-6 shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto mx-4">
            <EditProfile
              user={profile}
              onClose={() => setEditing(false)}
              onProfileUpdated={async () => {
                // Refresh profile data after update
                setLoading(true);
                try {
                  const res = await axios.get("/api/auth/me", { withCredentials: true });
                  setProfile(res.data);
                } catch {
                  setError("Failed to reload profile");
                }
                setLoading(false);
              }}
            />
          </div>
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
          {isOwnProfile && (
            <button
              className="mt-2 px-4 py-2 bg-blue-600 text-white rounded shadow hover:bg-blue-700"
              onClick={() => setEditing(true)}
            >
              Edit Profile
            </button>
          )}
          {/* Follow/Unfollow/Pending section */}
          <FollowSection
            userId={profile.id}
            isOwnProfile={isOwnProfile}
            isPublic={profile.is_public}
          />
        </div>
        {/* Details section */}
        <div className="px-8 py-6 space-y-4">
          <div className="flex items-center gap-2 text-gray-700">
            <Mail className="h-5 w-5 text-blue-500" />
            <span className="font-medium">Email:</span>
            <span>{profile.email}</span>
          </div>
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
          <UserPosts 
            userId={profile.id} 
            isOwnProfile={isOwnProfile} 
            isPublic={profile.is_public}
            isFollowing={true} // Always true for own profile
          />
        </div>
      </div>
    </div>
  );
}

// Default export required by Next.js App Router
export default function Page() {
  return <ProfilePage />;
}