"use client";

import { User as UserIcon, MessageCircle, Camera, Sparkles, Heart, Smile } from "lucide-react";
import { getAvatarUrl } from "@/lib/utils/avatar";
import React, { useRef, useState } from "react";

interface CommentFormProps {
  user: any | null;
  commentContent: string;
  setCommentContent: (v: string) => void;
  commentImage: File | null;
  setCommentImage: (f: File | null) => void;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
}

export default function CommentForm({
  user,
  commentContent,
  setCommentContent,
  commentImage,
  setCommentImage,
  submitting,
  onSubmit,
  fileInputRef,
}: CommentFormProps) {
  const MAX_COMMENT_CHARS = 100;
  const commentCharCount = (commentContent || '').length;
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const EMOJIS = ["😀","😂","😍","🥰","😎","🤔","😭","👏","🔥","❤️","👍","🎉","😅","😁","😇","😊"];

  const insertEmoji = (emoji: string) => {
    const ta = commentTextareaRef.current;
    if (!ta) {
      const next = (commentContent + emoji).slice(0, MAX_COMMENT_CHARS);
      setCommentContent(next);
      return;
    }
    const start = ta.selectionStart ?? commentContent.length;
    const end = ta.selectionEnd ?? commentContent.length;
    const before = commentContent.slice(0, start);
    const after = commentContent.slice(end);
    let next = (before + emoji + after);
    if (next.length > MAX_COMMENT_CHARS) {
      next = next.slice(0, MAX_COMMENT_CHARS);
    }
    const newCaret = Math.min(before.length + emoji.length, next.length);
    setCommentContent(next);
    setTimeout(() => {
      if (commentTextareaRef.current) {
        commentTextareaRef.current.focus();
        commentTextareaRef.current.selectionStart = newCaret;
        commentTextareaRef.current.selectionEnd = newCaret;
      }
    }, 0);
  };
  return (
    <div className="card card-creative p-6 mb-6 relative overflow-hidden">
      {/* Background pattern inside the card */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-xl"></div>
      <div className="absolute bottom-0 left-0 w-20 h-20 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-xl"></div>
      
      <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 relative z-10">
        <MessageCircle className="h-5 w-5 text-primary-500" />
        Comments
      </h3>

      {user ? (
        <form onSubmit={onSubmit} encType="multipart/form-data" className="mt-4 relative z-10">
          <div className="flex items-center space-x-3 mb-4">
            {user.avatar_path ? (
              <img 
                src={getAvatarUrl(user.avatar_path)} 
                alt={user.first_name} 
                className="h-10 w-10 rounded-full border-2 border-primary-200 shadow-soft hover:scale-105 transition-transform duration-300" 
              />
            ) : (
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary-500 to-secondary-500 flex items-center justify-center shadow-soft hover:scale-105 transition-transform duration-300">
                <UserIcon className="h-5 w-5 text-white" />
              </div>
            )}
            <textarea
              className="input-creative resize-y w-full min-h-[60px] max-h-[300px] focus:shadow-glow transition-all duration-300"
              rows={3}
              placeholder="Write a comment..."
              value={commentContent}
              maxLength={MAX_COMMENT_CHARS}
              onChange={e => {
                const val = e.target.value.slice(0, MAX_COMMENT_CHARS);
                setCommentContent(val);
              }}
              ref={commentTextareaRef}
            />
            
          </div>
          
          <div className="flex items-center space-x-3 mb-4 relative">
            <label htmlFor="comment-image" className="flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-primary-600 transition-colors duration-300 cursor-pointer">
              <Camera className="w-4 h-4" />
              Add Photo or GIF
            </label>
            <input
              id="comment-image"
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={(e) => setCommentImage(e.target.files && e.target.files[0] ? e.target.files![0] : null)}
            />
            <div className="ml-auto flex items-center gap-3 text-xs text-neutral-500">
              {commentImage && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-600 bg-neutral-100 px-2 py-1 rounded-full">{commentImage.name}</span>
                  <button
                    type="button"
                    className="px-3 py-1 bg-gradient-to-r from-error-100 to-error-200 text-error-600 rounded-full hover:from-error-200 hover:to-error-300 transition-all duration-300 hover:scale-105 shadow-soft"
                    onClick={() => {
                      setCommentImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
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
                  <div className="absolute right-0 z-20 mt-2 w-52 p-2 bg-white border border-neutral-200 rounded-xl shadow-soft grid grid-cols-8 gap-1">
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
              <div className="text-neutral-500"><span className="tabular-nums">{commentCharCount}</span>/{MAX_COMMENT_CHARS} <span className="text-neutral-400">characters</span></div>
            </div>
          </div>
          {commentImage && (
            <div className="mb-4">
              <img
                src={URL.createObjectURL(commentImage)}
                alt="Preview"
                className="max-w-xs max-h-40 rounded-xl border shadow-soft hover:shadow-glow transition-all duration-300"
              />
            </div>
          )}
          
          <div className="flex justify-end">
            <button
              type="submit"
              className="btn btn-creative hover:shadow-glow-lg transition-all duration-300 hover:scale-105"
              disabled={submitting || (!commentContent && !commentImage)}
            >
              {submitting ? (
                <div className="flex items-center gap-2">
                  <div className="loading-creative w-4 h-4"></div>
                  Posting...
                </div>
              ) : (
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Comment
                </span>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-4 p-6 bg-gradient-to-r from-neutral-50/80 to-neutral-100/80 rounded-xl text-center border border-neutral-200/50 shadow-soft">
          <div className="w-12 h-12 mx-auto bg-gradient-to-br from-neutral-200 to-neutral-300 rounded-full flex items-center justify-center mb-3">
            <Heart className="w-6 h-6 text-neutral-500" />
          </div>
          <p className="text-neutral-600 font-medium">Please log in to comment</p>
        </div>
      )}
    </div>
  );
}
