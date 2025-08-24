"use client";

import { User as UserIcon, MessageCircle, Calendar, Heart } from "lucide-react";
import { getAvatarUrl } from "@/lib/utils/avatar";

interface CommentsListProps {
  comments: any[];
}

export default function CommentsList({ comments }: CommentsListProps) {
  return (
    <div className="card card-creative p-6 mb-6 relative overflow-hidden">
      {/* Background pattern inside the card */}
      <div className="absolute top-0 right-0 w-20 h-20 bg-gradient-to-br from-secondary-100/20 to-primary-100/20 rounded-full blur-xl"></div>
      <div className="absolute bottom-0 left-0 w-16 h-16 bg-gradient-to-tr from-primary-100/20 to-secondary-100/20 rounded-full blur-xl"></div>
      
      <h3 className="text-lg font-semibold mb-6 flex items-center gap-2 relative z-10">
        <MessageCircle className="h-5 w-5 text-secondary-500" />
        Comments ({comments.length})
      </h3>
      
      {comments.length === 0 && (
        <div className="text-center py-8 relative z-10">
          <div className="w-16 h-16 mx-auto bg-gradient-to-br from-neutral-100 to-neutral-200 rounded-full flex items-center justify-center mb-3 shadow-soft">
            <Heart className="w-8 h-8 text-neutral-400" />
          </div>
          <p className="text-neutral-500 font-medium">No comments yet.</p>
          <p className="text-sm text-neutral-400">Be the first to share your thoughts!</p>
        </div>
      )}
      
      {comments.map((comment, index) => (
        <div 
          key={comment.id} 
          className="mb-6 border-b border-neutral-200/50 pb-4 last:border-b-0 relative z-10 animate-fade-in"
          style={{ animationDelay: `${index * 0.1}s` }}
        >
          <div className="flex items-center space-x-3 mb-3 group">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-neutral-200 to-neutral-300 flex items-center justify-center overflow-hidden shadow-soft hover:shadow-glow transition-all duration-300 hover:scale-105">
              {comment.user && comment.user.avatar_path ? (
                <img
                  src={getAvatarUrl(comment.user.avatar_path)}
                  alt={comment.user.first_name}
                  className="object-cover w-full h-full"
                />
              ) : (
                <UserIcon className="h-5 w-5 text-neutral-600" />
              )}
            </div>
            <div className="flex-1">
              <span className="font-medium text-neutral-800 group-hover:text-primary-600 transition-colors duration-300">
                {comment.user ? `${comment.user.first_name} ${comment.user.last_name}` : "Unknown"}
              </span>
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <Calendar className="w-3 h-3" />
                {new Date(comment.created_at).toLocaleString()}
              </div>
            </div>
          </div>
          
          <div className="ml-13">
            <p className="text-neutral-700 mb-3 leading-relaxed break-words whitespace-pre-wrap">{comment.content}</p>
            {comment.image_path && (
              <div className="mb-2">
                <img 
                  src={`http://localhost:8080${comment.image_path}`} 
                  alt="Comment" 
                  className="max-w-xs rounded-xl border shadow-soft hover:shadow-glow transition-all duration-300" 
                />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
