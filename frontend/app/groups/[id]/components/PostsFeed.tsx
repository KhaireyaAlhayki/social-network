"use client";
import React from "react";
import Link from "next/link";

interface Post {
  id: string;
  user_id: string;
  group_id?: string;
  content: string;
  image_path?: string;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
  comment_count: number;
}

export default function PostsFeed({ posts, loading, groupId }: { posts: Post[]; loading: boolean; groupId: string; }) {
  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="loading-spinner w-12 h-12 mx-auto mb-4"></div>
        <p className="text-lg text-neutral-600">Loading posts...</p>
      </div>
    );
  }
  if (posts.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 mx-auto bg-neutral-100 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8 text-neutral-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-neutral-800 mb-2">No posts yet</h3>
        <p className="text-neutral-600">Be the first to share something!</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {posts.map((post, index) => (
        <div key={post.id} className="card card-hover p-6 mb-6 animate-fade-in" style={{ animationDelay: `${index * 0.1}s` }}>
          <Link href={`/posts/${post.id}?groupId=${groupId}`} className="block" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="flex items-center space-x-4 mb-4">
              <div className="avatar avatar-md overflow-hidden">
                {post.user?.avatar_path ? (
                  <img src={post.user.avatar_path.startsWith('/static/') ? `http://localhost:8080${post.user.avatar_path}` : post.user.avatar_path} alt={`${post.user.first_name} ${post.user.last_name}`} className="object-cover w-full h-full" />
                ) : (
                  <div className="avatar-placeholder">{post.user?.first_name?.[0]}{post.user?.last_name?.[0]}</div>
                )}
              </div>
              <div>
                <h4 className="font-semibold">{post.user?.first_name} {post.user?.last_name}</h4>
                <p className="text-sm text-neutral-500">{new Date(post.created_at).toLocaleString()}</p>
              </div>
            </div>
            <p className="text-neutral-800 whitespace-pre-wrap">{post.content}</p>
            {post.image_path && (
              <img src={`http://localhost:8080${post.image_path}`} alt="Post Image" className="mt-4 rounded-lg border" />
            )}
            <div className="mt-4 text-sm text-neutral-600">{post.comment_count} comments</div>
          </Link>
        </div>
      ))}
    </div>
  );
}
