"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, MessageCircle, Image as ImageIcon } from "lucide-react";
import api from "../../lib/axios";

interface Post {
  id: string;
  user_id: string;
  content: string;
  image_path?: string | null;
  privacy: string;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string | null;
  };
  comments?: any[];
  comment_count: number;
}

interface UserPostsProps {
  userId: string;
  isOwnProfile: boolean;
  isPublic?: boolean;
  isFollowing?: boolean;
}

// Helper function to get image URL
const getImageUrl = (imagePath?: string | null) => {
  if (!imagePath) return undefined;
  if (imagePath.startsWith("/static/uploads/")) {
    return `http://localhost:8080${imagePath}`;
  }
  if (imagePath.startsWith("/static/")) {
    return `http://localhost:8080${imagePath}`;
  }
  return imagePath;
};

// Helper function to get avatar URL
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

// Helper function to format date
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (diffInSeconds < 60) {
    return "Just now";
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes}m ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours}h ago`;
  } else if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days}d ago`;
  } else {
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
};

export default function UserPosts({ userId, isOwnProfile, isPublic = true, isFollowing = false }: UserPostsProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isPrivateAndNotFollowing, setIsPrivateAndNotFollowing] = useState(false);

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true);
      
      // Check if this is a private profile and we're not following
      if (!isPublic && !isOwnProfile && !isFollowing) {
        setIsPrivateAndNotFollowing(true);
        setLoading(false);
        return;
      }
      
      try {
        const response = await api.get(`/api/users/${userId}/posts`, { withCredentials: true });
        setPosts(response.data || []);
        setIsPrivateAndNotFollowing(false);
      } catch (err: any) {
        // Check if error is due to privacy restrictions
        if (err.response && err.response.status === 403) {
          setIsPrivateAndNotFollowing(true);
        } else {
          setError("Failed to load posts");
        }
        console.error("Error fetching posts:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, [userId, isPublic, isOwnProfile, isFollowing]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-red-500">{error}</p>
      </div>
    );
  }

  if (isPrivateAndNotFollowing) {
    return (
      <div className="text-center py-8">
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
          <div className="text-gray-600 mb-2">
            <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">This account is private</h3>
          <p className="text-gray-600">
            You need to follow this user to see their posts.
          </p>
        </div>
      </div>
    );
  }

  if (posts.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">
          {isOwnProfile ? "You haven't created any posts yet." : "This user hasn't created any posts yet."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-gray-900 mb-4">
        {isOwnProfile ? "My Posts" : "Posts"}
      </h2>
      
      {posts.map((post) => (
        <div key={post.id} className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          {/* Post Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
              {post.user?.avatar_path ? (
                <img
                  src={getAvatarUrl(post.user.avatar_path)}
                  alt={post.user.first_name}
                  className="object-cover w-full h-full"
                />
              ) : (
                <span className="text-gray-400 font-bold text-lg">
                  {post.user?.first_name?.[0] || "?"}
                </span>
              )}
            </div>
            <div className="flex-1">
              <div className="font-medium text-gray-900">
                {post.user?.first_name} {post.user?.last_name}
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Calendar className="h-4 w-4" />
                {formatDate(post.created_at)}
                <span className="text-xs px-2 py-1 bg-gray-100 rounded-full capitalize">
                  {post.privacy}
                </span>
              </div>
            </div>
          </div>

          {/* Post Content */}
          <div className="mb-4">
            <p className="text-gray-800 whitespace-pre-wrap">{post.content}</p>
          </div>

          {/* Post Image */}
          {post.image_path && (
            <div className="mb-4">
              <img
                src={getImageUrl(post.image_path)}
                alt="Post image"
                className="rounded-lg max-w-full h-auto max-h-96 object-cover"
              />
            </div>
          )}

          {/* Post Footer */}
          <div className="flex items-center gap-4 pt-3 border-t border-gray-100">
            <Link
              href={`/posts/${post.id}`}
              className="flex items-center gap-1 text-gray-500 hover:text-gray-700 hover:underline"
              title="View comments"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="text-sm">{post.comment_count} comments</span>
            </Link>
            {post.image_path && (
              <div className="flex items-center gap-1 text-gray-500">
                <ImageIcon className="h-4 w-4" />
                <span className="text-sm">Image</span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
