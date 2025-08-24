"use client";

import { User as UserIcon, Calendar, Shield, Eye, Users, Lock } from "lucide-react";
import { getAvatarUrl } from "@/lib/utils/avatar";

interface PostHeaderProps {
  post: any;
}

export default function PostHeader({ post }: PostHeaderProps) {
  const getPrivacyIcon = (privacy: string) => {
    switch (privacy) {
      case 'public':
        return <Eye className="w-4 h-4 text-success-500" />;
      case 'almost_private':
        return <Users className="w-4 h-4 text-warning-500" />;
      case 'private':
        return <Lock className="w-4 h-4 text-error-500" />;
      default:
        return <Shield className="w-4 h-4 text-neutral-500" />;
    }
  };

  const getPrivacyText = (privacy: string) => {
    switch (privacy) {
      case 'public':
        return 'Public';
      case 'almost_private':
        return 'Followers Only';
      case 'private':
        return 'Private';
      default:
        return privacy;
    }
  };

  return (
    <div className="card card-creative p-6 mb-6 relative overflow-hidden">
      {/* Background pattern inside the card */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-primary-100/20 to-secondary-100/20 rounded-full blur-xl"></div>
      <div className="absolute bottom-0 left-0 w-20 h-20 bg-gradient-to-tr from-secondary-100/20 to-primary-100/20 rounded-full blur-xl"></div>
      
      <div className="relative z-10">
        <div className="flex items-center space-x-4 mb-4">
          <div className="h-12 w-12 rounded-full bg-gradient-to-br from-neutral-300 to-neutral-400 flex items-center justify-center overflow-hidden shadow-soft hover:shadow-glow transition-all duration-300 hover:scale-105">
            {post.user && post.user.avatar_path ? (
              <img src={getAvatarUrl(post.user.avatar_path)} alt={post.user.first_name} className="object-cover w-full h-full" />
            ) : (
              <UserIcon className="h-6 w-6 text-neutral-600" />
            )}
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-neutral-900 text-lg hover:text-primary-600 transition-colors duration-300">
              {post.user ? `${post.user.first_name} ${post.user.last_name}` : 'Unknown'}
            </h4>
            <div className="flex items-center gap-2 text-sm text-neutral-500">
              <Calendar className="w-4 h-4" />
              {new Date(post.created_at).toLocaleString()}
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-gradient-to-r from-neutral-50 to-neutral-100 rounded-full border border-neutral-200/50 shadow-soft">
            {getPrivacyIcon(post.privacy)}
            <span className="text-xs font-medium text-neutral-600">{getPrivacyText(post.privacy)}</span>
          </div>
        </div>
        
        <p className="text-neutral-800 mb-4 text-base leading-relaxed break-words whitespace-pre-wrap">{post.content}</p>
        
        {post.image_path && (
          <div className="mb-4">
            <img 
              src={`http://localhost:8080${post.image_path}`} 
              alt="Post" 
              className="max-w-full rounded-xl border shadow-soft hover:shadow-glow transition-all duration-300" 
            />
          </div>
        )}
      </div>
    </div>
  );
}
