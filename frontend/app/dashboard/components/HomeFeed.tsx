"use client";

import { RefObject, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { User as LucideUser, MessageCircle, Sparkles, Heart, Star, Camera, Shield, Smile } from "lucide-react";

type Privacy = "public" | "almost_private" | "private";

export interface FollowerItem {
  id: string;
  follower: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
}

export interface HomeFeedProps {
  user: {
    id: string;
    first_name: string;
    last_name: string;
    avatar_path?: string;
  };
  posts: any[];
  setPosts: React.Dispatch<React.SetStateAction<any[]>>;
  feedLoading: boolean;
  postContent: string;
  setPostContent: (v: string) => void;
  postImage: File | null;
  setPostImage: (f: File | null) => void;
  privacy: Privacy;
  setPrivacy: (p: Privacy) => void;
  followers: FollowerItem[];
  allowedFollowers: string[];
  setAllowedFollowers: (ids: string[]) => void;
  fetchingFollowers: boolean;
  fileInputRef: RefObject<HTMLInputElement>;
  submitting: boolean;
  handleSubmit: (e: React.FormEvent) => Promise<void> | void;
  getAvatarUrl: (path?: string) => string | undefined;
  onGoToPeople: () => void;
}

export default function HomeFeed({
  user,
  posts,
  setPosts,
  feedLoading,
  postContent,
  setPostContent,
  postImage,
  setPostImage,
  privacy,
  setPrivacy,
  followers,
  allowedFollowers,
  setAllowedFollowers,
  fetchingFollowers,
  fileInputRef,
  submitting,
  handleSubmit,
  getAvatarUrl,
  onGoToPeople,
}: HomeFeedProps) {
  const router = useRouter();
  const MAX_POST_CHARS = 1000;
  const postCharCount = (postContent || "").length;
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const postTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const EMOJIS = ["😀","😂","😍","🥰","😎","🤔","😭","👏","🔥","❤️","👍","🎉","😅","😁","😇","😊"];

  const insertEmoji = (emoji: string) => {
    const ta = postTextareaRef.current;
    if (!ta) {
      // Fallback: append
      const next = (postContent + emoji).slice(0, MAX_POST_CHARS);
      setPostContent(next);
      return;
    }
    const start = ta.selectionStart ?? postContent.length;
    const end = ta.selectionEnd ?? postContent.length;
    const before = postContent.slice(0, start);
    const after = postContent.slice(end);
    let next = (before + emoji + after);
    if (next.length > MAX_POST_CHARS) {
      next = next.slice(0, MAX_POST_CHARS);
    }
    const newCaret = Math.min(before.length + emoji.length, next.length);
    setPostContent(next);
    // Restore caret after state update
    setTimeout(() => {
      if (postTextareaRef.current) {
        postTextareaRef.current.focus();
        postTextareaRef.current.selectionStart = newCaret;
        postTextareaRef.current.selectionEnd = newCaret;
      }
    }, 0);
  };
  return (
    <div className="lg:col-span-2">
      <div className="card card-creative p-8 mb-8 animate-fade-in relative overflow-hidden">
        {/* Background pattern inside the card */}
        <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-2xl"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-2xl"></div>
        
        <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-6 relative z-10">
          <div className="flex items-center space-x-4 mb-6">
            {user.avatar_path ? (
              <img
                src={getAvatarUrl(user.avatar_path)}
                alt={`${user.first_name} ${user.last_name}`}
                className="avatar avatar-lg border-2 border-primary-200 shadow-glow hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="avatar avatar-lg bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center shadow-glow hover:scale-105 transition-transform duration-300">
                <LucideUser className="h-8 w-8 text-white" />
              </div>
            )}
            <div className="flex-1">
              <label htmlFor="post-content" className="sr-only">Post Content</label>
              <textarea
                id="post-content"
                placeholder="What's on your mind?"
                className="input-creative resize-y w-full min-h-[80px] max-h-[400px] text-base focus:shadow-glow transition-all duration-300"
                rows={3}
                value={postContent}
                maxLength={MAX_POST_CHARS}
                onChange={e => {
                  const val = e.target.value.slice(0, MAX_POST_CHARS);
                  setPostContent(val);
                }}
                ref={postTextareaRef}
              />
              <div className="mt-1 flex items-center justify-between text-xs text-neutral-500 relative">
                <div className="relative">
                  <button
                    type="button"
                    className="p-1.5 rounded-full hover:bg-neutral-100 border border-neutral-200 text-neutral-600 transition focus:outline-none focus:ring-2 focus:ring-primary-200"
                    aria-label="Add emoji"
                    title="Add emoji"
                    onClick={() => setShowEmojiPicker(v => !v)}
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                  {showEmojiPicker && (
                    <div className="absolute z-20 mt-2 w-52 p-2 bg-white border border-neutral-200 rounded-xl shadow-soft grid grid-cols-8 gap-1">
                      {EMOJIS.map(e => (
                        <button
                          key={e}
                          type="button"
                          className="text-xl leading-none hover:scale-110 transition"
                          onClick={() => insertEmoji(e)}
                          aria-label={`Insert ${e}`}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-neutral-500"><span className="tabular-nums">{postCharCount}</span>/{MAX_POST_CHARS} <span className="text-neutral-400">characters</span></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="form-group">
              <label htmlFor="post-image" className="form-label flex items-center gap-2">
                <Camera className="w-4 h-4 text-primary-500" />
                Add Photo or GIF:
              </label>
              <input
                id="post-image"
                type="file"
                accept="image/*,image/gif"
                ref={fileInputRef}
                className="input-creative cursor-pointer file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-gradient-to-r file:from-primary-50 file:to-secondary-50 file:text-primary-700 hover:file:from-primary-100 hover:file:to-secondary-100 transition-all duration-300"
                onChange={e => {
                  if (e.target.files && e.target.files[0]) {
                    setPostImage(e.target.files[0]);
                  } else {
                    setPostImage(null);
                  }
                }}
              />
              {postImage && (
                <div className="flex items-center space-x-3 mt-3 p-3 bg-gradient-to-r from-primary-50/80 to-secondary-50/80 rounded-xl border border-primary-200/50 shadow-soft">
                  <span className="text-sm text-neutral-600 flex-1">{postImage.name}</span>
                  <button
                    type="button"
                    className="btn btn-error btn-sm hover:scale-105 transition-transform duration-300"
                    onClick={() => {
                      setPostImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="form-group">
              <span className="form-label flex items-center gap-2">
                <Shield className="w-4 h-4 text-secondary-500" />
                Privacy & Allowed Followers
              </span>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <label htmlFor="privacy-select" className="text-sm font-medium">Privacy:</label>
                  <select
                    id="privacy-select"
                    className="input-creative text-sm focus:shadow-glow transition-all duration-300"
                    value={privacy}
                    onChange={e => setPrivacy(e.target.value as Privacy)}
                  >
                    <option value="public">Public</option>
                    <option value="almost_private">Almost Private (Followers)</option>
                    <option value="private">Private (Selected Followers)</option>
                  </select>
                </div>

                {privacy === "almost_private" && (
                  <div className="p-3 bg-gradient-to-r from-primary-50/90 to-secondary-50/90 border border-primary-200/50 rounded-xl shadow-soft">
                    <p className="text-sm text-primary-700">
                      Only your followers <b>(and you)</b> will be able to see this post.
                    </p>
                  </div>
                )}

                {privacy === "private" && (
                  <div className="space-y-3">
                    <label className="text-sm font-medium">Allowed Followers:</label>
                    {(followers ?? []).length === 0 ? (
                      <div className="p-4 bg-gradient-to-r from-warning-50/90 to-warning-100/90 border border-warning-200/50 rounded-xl shadow-soft">
                        <p className="text-sm text-warning-800 mb-3">
                          You have no followers yet. Go to the People page to find and follow users!
                        </p>
                        <button
                          type="button"
                          className="btn btn-warning btn-sm hover:scale-105 transition-transform duration-300 hover:shadow-glow"
                          onClick={onGoToPeople}
                        >
                          Go to People
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {allowedFollowers.length === 0 && (
                            <span className="text-sm text-neutral-400">No followers selected</span>
                          )}
                          {(followers ?? [])
                            .filter(f => allowedFollowers.includes(f.follower.id))
                            .map(f => (
                              <span key={f.follower.id} className="flex items-center bg-gradient-to-r from-primary-100 to-primary-200 text-primary-700 rounded-full px-3 py-1 text-sm font-medium shadow-soft hover:shadow-glow transition-all duration-300 hover:scale-105">
                                {f.follower.avatar_path ? (
                                  <img src={`http://localhost:8080${f.follower.avatar_path}`} alt={f.follower.first_name} className="w-5 h-5 rounded-full mr-2" />
                                ) : (
                                  <span className="w-5 h-5 rounded-full bg-primary-300 flex items-center justify-center mr-2">
                                    <LucideUser className="h-3 w-3 text-white" />
                                  </span>
                                )}
                                {f.follower.first_name} {f.follower.last_name}
                                <button
                                  type="button"
                                  aria-label={`Remove ${f.follower.first_name} ${f.follower.last_name}`}
                                  className="ml-2 text-primary-500 hover:text-error-500 focus:outline-none transition-colors hover:scale-110"
                                  onClick={() => setAllowedFollowers(allowedFollowers.filter(id => id !== f.follower.id))}
                                >
                                  &times;
                                </button>
                              </span>
                            ))}
                        </div>

                        <div className="max-h-40 overflow-y-auto border border-neutral-200/50 rounded-xl p-3 bg-gradient-to-r from-neutral-50/80 to-neutral-100/80 space-y-2 shadow-soft">
                          {(followers ?? []).map(f => {
                            const isSelected = allowedFollowers.includes(f.follower.id);
                            return (
                              <button
                                key={f.follower.id}
                                type="button"
                                className={`w-full flex items-center space-x-3 p-3 rounded-lg transition-all duration-300 hover:scale-102 ${
                                  isSelected
                                    ? "bg-gradient-to-r from-primary-100 to-primary-200 border border-primary-300 text-primary-700 shadow-soft"
                                    : "bg-white border border-neutral-200 text-neutral-700 hover:bg-gradient-to-r hover:from-neutral-100 hover:to-neutral-200 hover:border-neutral-300 hover:shadow-soft"
                                }`}
                                onClick={() => {
                                  if (isSelected) {
                                    setAllowedFollowers(allowedFollowers.filter(id => id !== f.follower.id));
                                  } else {
                                    setAllowedFollowers([...allowedFollowers, f.follower.id]);
                                  }
                                }}
                              >
                                {f.follower.avatar_path ? (
                                  <img src={`http://localhost:8080${f.follower.avatar_path}`} alt={f.follower.first_name} className="w-8 h-8 rounded-full" />
                                ) : (
                                  <span className="w-8 h-8 rounded-full bg-primary-300 flex items-center justify-center">
                                    <LucideUser className="h-4 w-4 text-white" />
                                  </span>
                                )}
                                <span className="flex-1 text-left font-medium">
                                  {f.follower.first_name} {f.follower.last_name}
                                </span>
                                {isSelected && (
                                  <span className="text-primary-600 text-sm">✓ Selected</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-xs text-neutral-500">Click on a follower to select/deselect them for this private post.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {postImage && (
            <div className="mb-6">
              <img
                src={URL.createObjectURL(postImage)}
                alt="Preview"
                className="max-w-xs max-h-60 rounded-xl border shadow-soft hover:shadow-glow transition-all duration-300"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="btn btn-creative hover:shadow-glow-lg transition-all duration-300 hover:scale-105"
              disabled={submitting || (!postContent && !postImage)}
            >
              {submitting ? (
                <div className="flex items-center gap-2">
                  <div className="loading-creative w-5 h-5"></div>
                  Posting...
                </div>
              ) : (
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Share Post
                </span>
              )}
            </button>
          </div>
        </form>
      </div>

      <div className="border-t border-neutral-200/50 my-8"></div>

      {feedLoading ? (
        <div className="text-center py-12">
          <div className="loading-creative w-12 h-12 mx-auto mb-4"></div>
          <p className="text-lg text-neutral-600">Loading posts...</p>
        </div>
      ) : (posts ?? []).length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto bg-gradient-to-br from-neutral-100 to-neutral-200 rounded-full flex items-center justify-center mb-4 shadow-soft">
            <svg className="w-8 h-8 text-neutral-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-neutral-800 mb-2">No posts yet</h3>
          <p className="text-neutral-600">Be the first to share something!</p>
        </div>
      ) : (
        (posts ?? []).map((post, index) => (
          <div key={post.id} className="card card-creative p-6 mb-6 animate-fade-in hover:shadow-glow transition-all duration-300" style={{ animationDelay: `${index * 0.1}s` }}>
            <div className="block" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="flex items-center space-x-4 mb-4">
                <div className="avatar avatar-md overflow-hidden hover:scale-105 transition-transform duration-300">
                  {post.user && post.user.avatar_path ? (
                    <img src={getAvatarUrl(post.user.avatar_path)} alt={post.user.first_name} className="object-cover w-full h-full" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-neutral-400 to-neutral-500 flex items-center justify-center">
                      <LucideUser className="h-5 w-5 text-white" />
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="font-medium text-neutral-900 text-base">{post.user ? `${post.user.first_name} ${post.user.last_name}` : 'Unknown'}</h4>
                  <p className="text-xs text-neutral-500">{new Date(post.created_at).toLocaleString()}</p>
                </div>
              </div>
              <p className="text-neutral-800 mb-4 text-base leading-relaxed break-words whitespace-pre-wrap">{post.content}</p>
              {post._isOptimistic && post.image_preview_url ? (
                <img src={post.image_preview_url} alt="Post preview" className="max-w-full rounded-xl border shadow-soft mb-4 hover:shadow-glow transition-all duration-300" />
              ) : post.image_path ? (
                <img src={`http://localhost:8080${post.image_path}`} alt="Post" className="max-w-full rounded-xl border shadow-soft mb-4 hover:shadow-glow transition-all duration-300" />
              ) : null}
              <div className="flex items-center justify-between">
                <div className="badge badge-creative">
                  {post.privacy === 'public' ? '🌍 Public' : post.privacy === 'almost_private' ? '👥 Followers Only' : '🔒 Private'}
                </div>
                <button onClick={() => router.push(`/posts/${post.id}`)} className="btn btn-ghost btn-sm hover:bg-gradient-to-r hover:from-primary-50 hover:to-secondary-50 hover:shadow-soft transition-all duration-300">
                  <MessageCircle className="h-4 w-4 mr-2" />
                  <span>Comment{post.comment_count === 1 ? '' : 's'} ({post.comment_count ?? 0})</span>
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
