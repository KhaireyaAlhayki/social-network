"use client";

import React, { useState } from "react";
import api from "../../lib/axios";

interface EditProfileProps {
  user: any;
  onClose: () => void;
  onProfileUpdated?: () => void;
}

export default function EditProfile({ user, onClose, onProfileUpdated }: EditProfileProps) {
  const [firstName, setFirstName] = useState(user.first_name || "");
  const [lastName, setLastName] = useState(user.last_name || "");
  const [nickname, setNickname] = useState(user.nickname || "");
  const [aboutMe, setAboutMe] = useState(user.about_me || "");
  const [isPublic, setIsPublic] = useState(user.is_public || false);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showVisibilityConfirm, setShowVisibilityConfirm] = useState(false);
  const [pendingIsPublic, setPendingIsPublic] = useState<boolean | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const formData = new FormData();
    formData.append("first_name", firstName);
    formData.append("last_name", lastName);
    formData.append("nickname", nickname);
    formData.append("about_me", aboutMe);
    formData.append("is_public", isPublic ? "true" : "false");
    if (avatar) {
      formData.append("avatar", avatar);
    }
    try {
      console.log(user.id);
      await api.put(`/api/users/${user.id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (onProfileUpdated) onProfileUpdated();
      onClose();
    } catch (err: any) {
      setError("Failed to update profile.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-4 bg-white p-4 rounded shadow">
      <div>
        <label className="block font-semibold">First Name:</label>
        <input
          className="border rounded p-2 w-full"
          value={firstName}
          placeholder="First Name"
          onChange={e => setFirstName(e.target.value)}
          required
        />
      </div>
      <div>
        <label className="block font-semibold">Last Name:</label>
        <input
          className="border rounded p-2 w-full"
          value={lastName}
          onChange={e => setLastName(e.target.value)}
          required
          placeholder="Last Name"
        />
      </div>
      <div>
        <label className="block font-semibold">Nickname:</label>
        <input
          className="border rounded p-2 w-full"
          value={nickname}
          onChange={e => setNickname(e.target.value)}
          placeholder="Nickname"
        />
      </div>
      <div>
        <label className="block font-semibold">About Me:</label>
        <textarea
          className="border rounded p-2 w-full"
          value={aboutMe}
          onChange={e => setAboutMe(e.target.value)}
          placeholder="About Me"
        />
      </div>
      <div>
        <label className="block font-semibold">Public Profile:</label>
        <input
          type="checkbox"
          checked={isPublic}
          onChange={e => {
            const next = e.target.checked;
            if (next !== isPublic) {
              setPendingIsPublic(next);
              setShowVisibilityConfirm(true);
            }
          }}
          title="Public Profile"
        />
      </div>
      <div>
        <label className="block font-semibold">Avatar:</label>
        <input
          type="file"
          accept="image/*"
          onChange={e => setAvatar(e.target.files ? e.target.files[0] : null)}
          title="Avatar Upload"
        />
      </div>
      {error && <div className="text-red-600">{error}</div>}
      <div className="flex gap-2">
        <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded" disabled={loading}>
          {loading ? "Saving..." : "Save"}
        </button>
        <button type="button" className="bg-gray-300 px-4 py-2 rounded" onClick={onClose} disabled={loading}>
          Cancel
        </button>
      </div>
      {showVisibilityConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Confirm Visibility Change</h3>
            <p className="text-gray-600 mb-6">
              {pendingIsPublic
                ? "Make your profile public? Your profile and posts may be visible to everyone."
                : "Make your profile private? Only approved followers will be able to see your profile and posts."}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowVisibilityConfirm(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingIsPublic !== null) setIsPublic(pendingIsPublic);
                  setShowVisibilityConfirm(false);
                }}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}