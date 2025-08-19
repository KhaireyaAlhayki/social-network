import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../lib/axios';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  avatar_path?: string;
  is_public: boolean;
}

interface UsePostsArgs {
  user: User | null;
  lastMessage?: any;
}

export function usePosts({ user, lastMessage }: UsePostsArgs) {
  const [posts, setPosts] = useState<any[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [postContent, setPostContent] = useState('');
  const [postImage, setPostImage] = useState<File | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'almost_private' | 'private'>('public');
  const [followers, setFollowers] = useState<any[]>([]);
  const [allowedFollowers, setAllowedFollowers] = useState<string[]>([]);
  const [fetchingFollowers, setFetchingFollowers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch followers when needed
  useEffect(() => {
    if (privacy === 'private' && user) {
      setFetchingFollowers(true);
      api
        .get(`/api/users/${user.id}/followers`)
        .then((res: { data: any }) => {
          setFollowers(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => setFollowers([]))
        .finally(() => setFetchingFollowers(false));
    }
  }, [privacy, user]);

  // Handle WebSocket new_post updates
  useEffect(() => {
    if (!lastMessage) return;
    try {
      const message = lastMessage;
      if (message.type === 'new_post') {
        setPosts((prevPosts) => {
          const postExists = prevPosts.some((post) => post.id === message.data.id);
          if (postExists) return prevPosts;
          return [message.data, ...prevPosts];
        });
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  }, [lastMessage]);

  const fetchPosts = async () => {
    if (posts.length === 0) {
      // Only show loading if we don't have any posts yet
      setFeedLoading(true);
    }

    try {
      const res = await api.get('/api/posts', {
        params: {
          sort: 'newest',
          limit: 20,
        },
        withCredentials: true,
      });

      // Only update if we got new posts (normalize to array first)
      const dataArray = Array.isArray(res.data)
        ? res.data
        : Array.isArray((res as any)?.data?.posts)
          ? (res as any).data.posts
          : [];

      setPosts((prevPosts) => {
        const existingIds = new Set((prevPosts || []).map((p) => p.id));
        const newPosts = (dataArray as any[]).filter((post: any) => !existingIds.has(post.id));
        return [...newPosts, ...(prevPosts || [])];
      });
    } catch (error) {
      console.error('Error fetching posts:', error);
      toast.error('Failed to load posts');
    } finally {
      setFeedLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Allow posting if there is text OR an image (and user exists)
    if ((!postContent.trim() && !postImage) || !user) return;
    setSubmitting(true);

    const optimisticId = `temp-${Date.now()}`;
    const previewUrl = postImage ? URL.createObjectURL(postImage) : undefined;
    const optimisticPost = {
      id: optimisticId,
      user_id: user.id,
      content: postContent,
      privacy,
      created_at: new Date().toISOString(),
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        avatar_path: user.avatar_path,
      },
      _isOptimistic: true,
      // Used only for optimistic render of image immediately after submit
      image_preview_url: previewUrl,
    };

    // Optimistically add the post
    setPosts((prev) => [optimisticPost, ...(prev || [])]);
    setPostContent('');
    setPostImage(null);
    setPrivacy('public');
    setAllowedFollowers([]);
    if (fileInputRef.current) fileInputRef.current.value = '';

    try {
      const formData = new FormData();
      formData.append('content', optimisticPost.content);
      formData.append('privacy', optimisticPost.privacy);

      if (postImage) {
        formData.append('image', postImage);
      }

      if (privacy === 'private' && allowedFollowers.length > 0) {
        allowedFollowers.forEach((id) => {
          formData.append('allowed_followers[]', id);
        });
      }

      // Fire the request. On success, replace the optimistic post with the real one
      api.post('/api/posts', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }).then((res: any) => {
        // Replace the optimistic post with the actual server post
        // Merge back the optimistic user so the name/avatar remain visible
        const serverPost = {
          ...res.data,
          user: optimisticPost.user,
        };
        setPosts((prev) => (prev || []).map((p) => p.id === optimisticId ? serverPost : p));
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
      }).catch((err: any) => {
        // Remove the optimistic post on error
        setPosts((prev) => (prev || []).filter((p) => p.id !== optimisticId));
        toast.error(err.response?.data?.error || 'Failed to create post');
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
      });
    } catch (err: any) {
      // Remove the optimistic post on error
      setPosts((prev) => (prev || []).filter((p) => p.id !== optimisticId));
      toast.error('Failed to create post');
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return {
    // state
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
    // actions
    fetchPosts,
    handleSubmit,
  };
}
