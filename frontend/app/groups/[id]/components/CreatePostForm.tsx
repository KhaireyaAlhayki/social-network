"use client";
import React from "react";
import { Image, User } from "lucide-react";

export default function CreatePostForm({
  currentUser,
  postContent,
  setPostContent,
  postImage,
  setPostImage,
  submitting,
  onSubmit,
}: {
  currentUser: any;
  postContent: string;
  setPostContent: (v: string) => void;
  postImage: File | null;
  setPostImage: (f: File | null) => void;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const MAX_POST_CHARS = 1000;
  const postCharCount = (postContent || "").length;
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <h3 className="text-lg font-medium text-gray-900 mb-4">Create Post</h3>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="flex items-start space-x-3">
          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden flex-shrink-0">
            {currentUser && currentUser.avatar_path ? (
              <img 
                src={currentUser.avatar_path.startsWith('/static/') ? `http://localhost:8080${currentUser.avatar_path}` : currentUser.avatar_path}
                alt={`${currentUser.first_name} ${currentUser.last_name}`} 
                className="object-cover w-full h-full" 
              />
            ) : (
              <User className="h-5 w-5 text-gray-600" />
            )}
          </div>
          <textarea
            value={postContent}
            onChange={(e) => setPostContent(e.target.value.slice(0, MAX_POST_CHARS))}
            placeholder="What's on your mind?"
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y min-h-[80px] max-h-[400px]"
            rows={3}
            maxLength={MAX_POST_CHARS}
          />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer text-gray-600 hover:text-gray-900">
              <Image className="w-5 h-5" />
              <span>Add Photo or GIF</span>
              <input
                type="file"
                accept="image/*,image/gif"
                onChange={(e) => setPostImage(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            {postImage && <span className="text-sm text-gray-500">{postImage.name}</span>}
          </div>
          <div className="text-xs text-gray-500 mr-auto ml-4">{postCharCount}/{MAX_POST_CHARS}</div>
          <button
            type="submit"
            disabled={submitting || (!postContent.trim() && !postImage)}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'Posting...' : 'Post'}
          </button>
        </div>
        {postImage && (
          <div className="mt-4">
            <img
              src={URL.createObjectURL(postImage)}
              alt="Preview"
              className="max-w-xs max-h-40 rounded-lg border"
            />
            <button
              type="button"
              onClick={() => setPostImage(null)}
              className="mt-2 text-red-600 hover:text-red-800 text-sm"
            >
              Remove image
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

