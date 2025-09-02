import { useCallback, useEffect, useState } from 'react'
import api from '../../../../lib/axios'
import toast from 'react-hot-toast'

import type { Post } from '../../../../types/group'

export function usePosts(groupId: string, isMember?: boolean) {
  const [posts, setPosts] = useState<Post[]>([])
  const [postContent, setPostContent] = useState('')
  const [postImage, setPostImage] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [feedLoading, setFeedLoading] = useState(true)

  const fetchPosts = useCallback(async () => {
    // If user is not a member, don't attempt to fetch posts
    if (!isMember) {
      setPosts([])
      setFeedLoading(false)
      return
    }
    try {
      setFeedLoading(true)
      const response = await api.get(`/api/groups/${groupId}/posts`, {
        params: {
          sort: 'newest',
          limit: 20,
        },
        withCredentials: true,
      })
      setPosts(response.data || [])
    } catch (error: any) {
      console.error('Error fetching posts:', error)
      // Suppress error toast for expected permission errors when not a member
      const status = error?.response?.status
      if (status !== 403) {
        toast.error('Failed to load posts')
      }
    } finally {
      setFeedLoading(false)
    }
  }, [groupId, isMember])

  useEffect(() => {
    if (groupId && isMember) fetchPosts()
  }, [groupId, isMember, fetchPosts])

  const handlePostSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()

    if (!postContent.trim() && !postImage) {
      toast.error('Please add some content or an image to your post')
      return
    }

    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('content', postContent)
      formData.append('group_id', groupId)

      if (postImage) {
        formData.append('image', postImage)
      }

      await api.post(`/api/groups/${groupId}/posts`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        withCredentials: true,
      })

      toast.success('Post created successfully!')
      setPostContent('')
      setPostImage(null)
      fetchPosts()
    } catch (error: any) {
      console.error('Error creating post:', error)
      toast.error(error.response?.data?.error || 'Failed to create post')
    } finally {
      setSubmitting(false)
    }
  }, [groupId, postContent, postImage, fetchPosts])

  return {
    posts,
    feedLoading,
    postContent,
    setPostContent,
    postImage,
    setPostImage,
    submitting,
    handlePostSubmit,
    fetchPosts,
  }
}


