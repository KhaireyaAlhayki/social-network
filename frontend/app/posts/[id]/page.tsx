'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../../lib/axios';
import { User, MessageCircle, Home } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PostPage({ params }: { params: { id: string } }) {
  const postId = params.id;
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
    fetchComments();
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
      const res = await api.get(`/api/posts/${postId}`, { withCredentials: true });
      setPost(res.data);
    } catch {
      setPost(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchComments = async () => {
    try {
      const res = await api.get(`/api/posts/${postId}`);
      setComments(res.data.comments || []);
    } catch {
      setComments([]);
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
      fetchPost();
      fetchComments();
    } catch (err: any) {
      if (err.response?.status === 401) {
        toast.error('Please log in to comment');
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
      {/* Home button */}
      <button
        className="mb-4 flex items-center space-x-2 text-blue-600 hover:underline"
        onClick={() => router.push('/dashboard')}
        title="Back to Home"
      >
        <Home className="h-5 w-5" />
        <span>Home</span>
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