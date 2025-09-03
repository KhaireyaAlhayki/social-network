"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/axios";
import toast from "react-hot-toast";

export interface PostDetailState {
  post: any | null;
  comments: any[];
  loading: boolean;
  user: any | null;
  commentContent: string;
  commentImage: File | null;
  submitting: boolean;
}

export function usePostDetail(postId: string, groupId: string | null) {
  const [post, setPost] = useState<any | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any | null>(null);
  const [commentContent, setCommentContent] = useState("");
  const [commentImage, setCommentImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchPost();
    fetchUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  const fetchUser = async () => {
    try {
      const res = await api.get("/api/auth/me");
      setUser(res.data);
    } catch {
      setUser(null);
    }
  };

  const fetchPost = async () => {
    setLoading(true);
    try {
      // If a groupId is provided, strictly validate the post belongs to that group
      if (groupId) {
        try {
          const groupPostsRes = await api.get(`/api/groups/${groupId}/posts`, { withCredentials: true });
          const groupPosts = groupPostsRes.data || [];
          const foundPost = groupPosts.find((p: any) => p.id === postId);
          if (foundPost) {
            foundPost.isGroupPost = true;
            foundPost.groupId = groupId;
            setPost(foundPost);
            setComments(foundPost.comments || []);
          } else {
            // Not found within the specified group
            setPost(null);
            setComments([]);
          }
        } catch {
          // Group fetch failed; treat as not found within this context
          setPost(null);
          setComments([]);
        }
        return; // Do not fall back to global fetch when groupId is present
      }

      // No groupId: attempt regular post first
      try {
        const res = await api.get(`/api/posts/${postId}`, { withCredentials: true });
        setPost(res.data);
        setComments(res.data.comments || []);
      } catch {
        // As a convenience, attempt to locate the post within any group (best-effort)
        try {
          const groupsRes = await api.get('/api/groups', { withCredentials: true });
          const groups = groupsRes.data || [];
          let foundPost: any | null = null;
          for (const group of groups) {
            try {
              const groupPostsRes = await api.get(`/api/groups/${group.id}/posts`, { withCredentials: true });
              const groupPosts = groupPostsRes.data || [];
              foundPost = groupPosts.find((p: any) => p.id === postId);
              if (foundPost) {
                foundPost.group = group;
                foundPost.isGroupPost = true;
                foundPost.groupId = group.id;
                break;
              }
            } catch {
              continue;
            }
          }
          setPost(foundPost);
          setComments(foundPost?.comments || []);
        } catch {
          setPost(null);
          setComments([]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user) {
      toast.error('Please log in to comment');
      return;
    }
    if (!commentContent.trim() && !commentImage) {
      toast.error('Please add some content or an image to your comment');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('content', commentContent);
      if (commentImage) formData.append('image', commentImage);

      await api.post(`/api/posts/${postId}/comments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });

      toast.success('Comment posted successfully!');
      setCommentContent('');
      setCommentImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (post && post.isGroupPost) {
        await fetchPost();
        setTimeout(() => {
          if (comments.length === 0 && post.comment_count > 0) {
            window.location.reload();
          }
        }, 1000);
      } else {
        fetchPost();
      }
    } catch (err: any) {
      if (err.response?.status === 401) {
        toast.error('Please log in to comment');
      } else if (err.response?.status === 404) {
        toast.error('Post not found. Unable to add comment.');
      } else {
        toast.error(err.response?.data?.error || 'Failed to post comment');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return {
    state: { post, comments, loading, user, commentContent, commentImage, submitting },
    actions: { setCommentContent, setCommentImage, handleCommentSubmit, fetchPost },
    refs: { fileInputRef },
  };
}
