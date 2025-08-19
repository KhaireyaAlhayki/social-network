"use client";

import { Home, ArrowLeft, Users } from "lucide-react";
import { useRouter } from "next/navigation";

interface BackButtonProps {
  groupId: string | null;
}

export default function BackButton({ groupId }: BackButtonProps) {
  const router = useRouter();
  return (
    <button
      className="mb-6 flex items-center space-x-3 text-primary-600 hover:text-primary-700 transition-all duration-300 group hover:bg-gradient-to-r hover:from-primary-50/50 hover:to-secondary-50/50 px-4 py-2 rounded-xl hover:shadow-soft"
      onClick={() => {
        if (groupId) {
          router.push(`/dashboard?group=${groupId}`);
        } else {
          router.push("/dashboard");
        }
      }}
      title={groupId ? "Back to Group" : "Back to Home"}
    >
      {groupId ? (
        <ArrowLeft className="h-5 w-5 group-hover:-translate-x-1 transition-transform duration-300" />
      ) : (
        <Home className="h-5 w-5 group-hover:scale-110 transition-transform duration-300" />
      )}
      <span className="font-medium group-hover:scale-105 transition-transform duration-300">
        {groupId ? "Back to Group" : "Home"}
      </span>
      {groupId && (
        <Users className="h-4 w-4 text-secondary-500 group-hover:scale-110 transition-transform duration-300" />
      )}
    </button>
  );
}
