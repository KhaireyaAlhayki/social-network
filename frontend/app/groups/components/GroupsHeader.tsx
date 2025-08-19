"use client";
import Link from "next/link";
import { Plus } from "lucide-react";

export default function GroupsHeader() {
  return (
    <div className="flex justify-between items-center mb-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Groups</h1>
        <p className="text-gray-600 mt-2">Connect with communities that share your interests</p>
      </div>
      <Link
        href="/groups/create"
        className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
      >
        <Plus className="w-5 h-5" />
        Create Group
      </Link>
    </div>
  );
}
