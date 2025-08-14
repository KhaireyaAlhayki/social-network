'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import api from '../../../lib/axios';
import { User, MessageCircle, Home } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PostPage({ params }: { params: { id: string } }) {
  const postId = params.id;
  const searchParams = useSearchParams();
  const groupId = searchParams.get('groupId'); // Get group ID from URL params
  const [post, setPost] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentContent, setCommentContent] = useState('');
  const [commentImage, setCommentImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    fetchPost();
    fetchUser();
  }, [postId]);

  const fetchUser = async () => {
    try {
      const res = await api.get('/api/auth/me');
      setUser(res.data);
    } catch (err: any) {
      setUser(null);
    }
  };

  const fetchPost = async () => {
    setLoading(true);
    try {
      // First try to fetch as a regular post
      const res = await api.get(`/api/posts/${postId}`, { withCredentials: true });
      setPost(res.data);
      setComments(res.data.comments || []);
      console.log('Found regular post:', res.data);
    } catch (regularPostError) {
      // If we have a group ID, fetch directly from that group
      if (groupId) {
        console.log(`Regular post not found, fetching from group ${groupId}...`);
        try {
          const groupPostsRes = await api.get(`/api/groups/${groupId}/posts`, { withCredentials: true });
          const groupPosts = groupPostsRes.data || [];
          console.log(`Group ${groupId} has ${groupPosts.length} posts`);
          
          const foundPost = groupPosts.find((post: any) => post.id === postId);
          if (foundPost) {
            console.log('Found group post:', foundPost);
            foundPost.isGroupPost = true;
            foundPost.groupId = groupId;
            // Set comments from the group post data
            setPost(foundPost);
            setComments(foundPost.comments || []);
          } else {
            console.log(`Post ${postId} not found in group ${groupId}`);
            setPost(null);
          }
        } catch (groupError) {
          console.error(`Error fetching posts from group ${groupId}:`, groupError);
          setPost(null);
        }
      } else {
        // Fallback: search all groups (old method)
        console.log('Regular post not found, searching all groups...');
        try {
          const groupsRes = await api.get('/api/groups', { withCredentials: true });
          const groups = groupsRes.data || [];
          console.log('Found groups:', groups.length);
          
          let foundPost = null;
          for (const group of groups) {
            try {
              const groupPostsRes = await api.get(`/api/groups/${group.id}/posts`, { withCredentials: true });
              const groupPosts = groupPostsRes.data || [];
              console.log(`Group ${group.name} has ${groupPosts.length} posts`);
              foundPost = groupPosts.find((post: any) => post.id === postId);
              if (foundPost) {
                console.log('Found group post:', foundPost);
                foundPost.group = group;
                foundPost.isGroupPost = true;
                foundPost.groupId = group.id;
                break;
              }
            } catch (groupError) {
              console.log(`Error fetching posts for group ${group.id}:`, groupError);
              continue;
            }
          }
          
          if (foundPost) {
            setPost(foundPost);
          } else {
            console.log('Post not found in any group');
            setPost(null);
          }
        } catch (groupSearchError) {
          console.error('Error searching groups:', groupSearchError);
          setPost(null);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    // Don't fetch comments separately - they should come with the post data
    console.log('Comments will be set when post is fetched');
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
      
      // The comment endpoint should work for both regular and group posts
      // since they share the same comments table and post_id structure
      await api.post(`/api/posts/${postId}/comments`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      });
      
      toast.success('Comment posted successfully!');
      setCommentContent('');
      setCommentImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      
      // For group posts, we need a different approach since comment fetching doesn't work properly
      if (post && post.isGroupPost) {
        console.log('Group post comment submitted, attempting to fetch updated data...');
        // Try to refetch the post only (comments should come with the post data)
        await fetchPost();
        
        // If comments still don't show up, refresh the page as last resort
        setTimeout(() => {
          if (comments.length === 0 && post.comment_count > 0) {
            console.log('Comments still not visible, refreshing page...');
            window.location.reload();
          }
        }, 1000);
      } else {
        // For regular posts, use the normal refresh method
        fetchPost();
        fetchComments();
      }
    } catch (err: any) {
      console.error('Comment submission error:', err);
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

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (!post) return <div className="p-8 text-center text-red-500">Post not found.</div>;

  const getAvatarUrl = (avatarPath?: string) => {
    if (!avatarPath) return undefined;
    if (avatarPath.startsWith('/static/uploads/')) {
      return `http://localhost:8080${avatarPath}`;
    }
    return avatarPath;
  };

  return (
    <div className="max-w-2xl mx-auto mt-10 px-4">
      {/* Navigation button */}
      <button
        className="mb-4 flex items-center space-x-2 text-blue-600 hover:underline"
        onClick={() => {
          if (groupId) {
            router.push(`/dashboard?group=${groupId}`);
          } else {
            router.push('/dashboard');
          }
        }}
        title={groupId ? "Back to Group" : "Back to Home"}
      >
        <Home className="h-5 w-5" />
        <span>{groupId ? "Back to Group" : "Home"}</span>
      </button>
      <div className="card p-6 mb-6">
        <div className="flex items-center space-x-3 mb-4">
          <div className="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center overflow-hidden">
            {post.user && post.user.avatar_path ? (
              <img src={getAvatarUrl(post.user.avatar_path)} alt={post.user.first_name} className="object-cover w-full h-full" />
            ) : (
              <User className="h-5 w-5 text-gray-600" />
            )}
          </div>
          <div>
            <h4 className="font-medium text-gray-900">{post.user ? `${post.user.first_name} ${post.user.last_name}` : 'Unknown'}</h4>
            <p className="text-sm text-gray-500">{new Date(post.created_at).toLocaleString()}</p>
          </div>
        </div>
        <p className="text-gray-800 mb-2">{post.content}</p>
        {post.image_path && (
          <img src={`http://localhost:8080${post.image_path}`} alt="Post" className="max-w-full rounded mb-2" />
        )}
        <div className="text-xs text-gray-400">Privacy: {post.privacy}</div>
      </div>
      <div className="card p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center"><MessageCircle className="h-5 w-5 mr-2" />Comments</h3>
        {comments.length === 0 && <div className="text-gray-500 mb-4">No comments yet.</div>}
        {comments.map(comment => (
          <div key={comment.id} className="mb-4 border-b pb-3">
            <div className="flex items-center space-x-2 mb-1">
              <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                {comment.user && comment.user.avatar_path ? (
                  <img src={getAvatarUrl(comment.user.avatar_path)} alt={comment.user.first_name} className="object-cover w-full h-full" />
                ) : (
                  <User className="h-4 w-4 text-gray-600" />
                )}
              </div>
              <span className="font-medium text-gray-800">{comment.user ? `${comment.user.first_name} ${comment.user.last_name}` : 'Unknown'}</span>
              <span className="text-xs text-gray-500">{new Date(comment.created_at).toLocaleString()}</span>
            </div>
            <div className="ml-10">
              <p className="text-gray-700 mb-1">{comment.content}</p>
              {comment.image_path && (
                <img src={`http://localhost:8080${comment.image_path}`} alt="Comment" className="max-w-xs rounded" />
              )}
            </div>
          </div>
        ))}
        
        {user ? (
          <form onSubmit={handleCommentSubmit} encType="multipart/form-data" className="mt-4">
            <div className="flex items-center space-x-2 mb-2">
              {user.avatar_path ? (
                <img src={getAvatarUrl(user.avatar_path)} alt={user.first_name} className="h-8 w-8 rounded-full" />
              ) : (
                <div className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center">
                  <User className="h-4 w-4 text-white" />
                </div>
              )}
              <textarea
                className="input resize-none w-full"
                rows={2}
                placeholder="Write a comment..."
                value={commentContent}
                onChange={e => setCommentContent(e.target.value)}
              />
            </div>
            <div className="flex items-center space-x-2 mb-2">
              <label htmlFor="comment-image" className="sr-only">Add Photo or GIF to comment</label>
              <input
                id="comment-image"
                type="file"
                accept="image/*,image/gif"
                ref={fileInputRef}
                onChange={e => {
                  if (e.target.files && e.target.files[0]) {
                    setCommentImage(e.target.files[0]);
                  } else {
                    setCommentImage(null);
                  }
                }}
              />
              {commentImage && (
                <>
                  <span className="text-xs text-gray-500">{commentImage.name}</span>
                  <button
                    type="button"
                    className="ml-2 px-2 py-1 bg-red-100 text-red-600 rounded hover:bg-red-200"
                    onClick={() => {
                      setCommentImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    Remove
                  </button>
                </>
              )}
            </div>
            {commentImage && (
              <div className="mb-2">
                <img
                  src={URL.createObjectURL(commentImage)}
                  alt="Preview"
                  className="max-w-xs max-h-40 rounded border"
                />
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || (!commentContent && !commentImage)}
              >
                {submitting ? 'Posting...' : 'Comment'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg text-center">
            <p className="text-gray-600 mb-2">Please log in to comment</p>
            <button
              onClick={() => router.push('/login')}
              className="btn btn-primary"
            >
              Log In
            </button>
          </div>
        )}
      </div>
    </div>
  );
} 