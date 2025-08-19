'use client';

import { useSearchParams, useRouter } from 'next/navigation';
import BackButton from '../components/BackButton';
import PostHeader from '../components/PostHeader';
import CommentsList from '../components/CommentsList';
import CommentForm from '../components/CommentForm';
import { usePostDetail } from '../hooks/usePostDetail';

export default function PostPage({ params }: { params: { id: string } }) {
  const postId = params.id;
  const searchParams = useSearchParams();
  const groupId = searchParams.get('groupId');
  const router = useRouter();

  const {
    state: { post, comments, loading, user, commentContent, commentImage, submitting },
    actions: { setCommentContent, setCommentImage, handleCommentSubmit },
    refs: { fileInputRef },
  } = usePostDetail(postId, groupId);

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (!post) return <div className="p-8 text-center text-red-500">Post not found.</div>;

  return (
    <div className="max-w-2xl mx-auto mt-10 px-4">
      <BackButton groupId={groupId} />
      <PostHeader post={post} />
      <CommentsList comments={comments} />
      <CommentForm
        user={user}
        commentContent={commentContent}
        setCommentContent={setCommentContent}
        commentImage={commentImage}
        setCommentImage={setCommentImage}
        submitting={submitting}
        onSubmit={handleCommentSubmit}
        fileInputRef={fileInputRef}
      />
    </div>
  );
}