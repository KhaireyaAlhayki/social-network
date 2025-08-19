"use client";
import React from "react";

interface MemberUser {
  id: string;
  first_name: string;
  last_name: string;
  avatar_path?: string | null;
}
interface Member {
  id: string;
  user_id: string;
  created_at: string;
  user?: MemberUser | null;
}

export default function MembersSection({
  members,
  groupCreatorId,
  onUserClick,
  getAvatarUrl,
}: {
  members: Member[];
  groupCreatorId: string;
  onUserClick: (userId: string) => void;
  getAvatarUrl: (path?: string | null) => string | undefined;
}) {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200">
      <div className="p-6 border-b border-gray-200">
        <h3 className="text-lg font-medium text-gray-900">Group Members</h3>
      </div>
      <div className="divide-y divide-gray-200">
        {members.map((member) => (
          <div key={member.id} className="p-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center overflow-hidden">
                {member.user?.avatar_path ? (
                  <img
                    src={getAvatarUrl(member.user.avatar_path)}
                    alt={member.user.first_name}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <span className="text-gray-400 font-bold text-xl">
                    {member.user ? member.user.first_name[0] : '?'}
                  </span>
                )}
              </div>
              <div>
                <button
                  onClick={() => member.user && onUserClick(member.user.id)}
                  className="font-medium text-blue-600 hover:text-blue-800 hover:underline cursor-pointer text-left"
                  disabled={!member.user}
                >
                  {member.user ? `${member.user.first_name} ${member.user.last_name}` : 'Unknown User'}
                </button>
                <p className="text-sm text-gray-500">
                  Joined {new Date(member.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>
            {member.user_id === groupCreatorId && (
              <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                Creator
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
