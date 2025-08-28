"use client";

import React, { useRef, useState } from "react";
import api from "../../lib/axios";
import { Camera, X } from 'lucide-react';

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
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showVisibilityConfirm, setShowVisibilityConfirm] = useState(false);
  const [pendingIsPublic, setPendingIsPublic] = useState<boolean | null>(null);

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files && e.target.files[0];
    setAvatar(file || null);
    if (preview) URL.revokeObjectURL(preview);
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
    } else {
      setPreview(null);
    }
  }

  function clearAvatar() {
    setAvatar(null);
    if (avatarInputRef.current) avatarInputRef.current.value = '';
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    // Client-side validations mirroring RegisterForm
    const cleanFirst = (firstName || "").replace(/[\s-]+/g, "").replace(/[^A-Za-z]/g, "");
    const cleanLast = (lastName || "").replace(/[\s-]+/g, "").replace(/[^A-Za-z]/g, "");
    const cleanNick = (nickname || "").replace(/[^A-Za-z0-9]/g, "");

    if (!cleanFirst) {
      setLoading(false);
      return setError("First name is required");
    }
    if (cleanFirst.length > 10) {
      setLoading(false);
      return setError("First name must be at most 10 characters");
    }
    if (!cleanLast) {
      setLoading(false);
      return setError("Last name is required");
    }
    if (cleanLast.length > 10) {
      setLoading(false);
      return setError("Last name must be at most 10 characters");
    }
    if (cleanNick && (cleanNick.length < 5 || cleanNick.length > 20)) {
      setLoading(false);
      return setError("Nickname must be 5-20 characters and alphanumeric");
    }

    // Use cleaned values
    const fn = cleanFirst;
    const ln = cleanLast;
    const nn = cleanNick;
    const am = (aboutMe || "").slice(0, 1000);

    const formData = new FormData();
    formData.append("first_name", fn);
    formData.append("last_name", ln);
    formData.append("nickname", nn);
    formData.append("about_me", am);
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
    <form onSubmit={handleSubmit} encType="multipart/form-data" className="bg-white p-4 rounded shadow flex flex-col max-h-[80vh]">
      <div className="space-y-4 overflow-y-auto pr-1">
        <div>
          <label className="block font-semibold">First Name:</label>
          <input
            className="border rounded p-2 w-full"
            value={firstName}
            placeholder="First Name"
            maxLength={10}
            onKeyDown={(e) => { if (e.key === ' ' || e.key === '-') e.preventDefault(); }}
            onChange={e => {
              const v = e.target.value;
              // remove spaces/dashes and non-letters
              const clean = v.replace(/[\s-]+/g, '').replace(/[^A-Za-z]/g, '');
              setFirstName(clean);
            }}
            required
          />
          <div className="mt-1 flex justify-end text-xs text-neutral-500">{firstName.length}/10</div>
        </div>
        <div>
          <label className="block font-semibold">Last Name:</label>
          <input
            className="border rounded p-2 w-full"
            value={lastName}
            maxLength={10}
            onKeyDown={(e) => { if (e.key === ' ' || e.key === '-') e.preventDefault(); }}
            onChange={e => {
              const v = e.target.value;
              const clean = v.replace(/[\s-]+/g, '').replace(/[^A-Za-z]/g, '');
              setLastName(clean);
            }}
            required
            placeholder="Last Name"
          />
          <div className="mt-1 flex justify-end text-xs text-neutral-500">{lastName.length}/10</div>
        </div>
        <div>
          <label className="block font-semibold">Nickname:</label>
          <input
            className="border rounded p-2 w-full"
            value={nickname}
            maxLength={20}
            onChange={e => {
              const v = e.target.value;
              const clean = v.replace(/[^A-Za-z0-9]/g, '');
              setNickname(clean);
            }}
            placeholder="Nickname"
          />
          <div className="mt-1 flex justify-end text-xs text-neutral-500">{nickname.length}/20</div>
        </div>
        <div>
          <label className="block font-semibold">About Me:</label>
          <textarea
            className="border rounded p-2 w-full"
            value={aboutMe}
            maxLength={1000}
            onChange={e => setAboutMe(e.target.value)}
            placeholder="About Me"
          />
          <div className="mt-1 flex justify-end text-xs text-neutral-500">{aboutMe.length}/1000</div>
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
          <label htmlFor="avatar" className="block font-semibold">Avatar:</label>
          <div className="space-y-4">
            {/* Hidden native input */}
            <input
              id="avatar"
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handleAvatarChange}
            />

            {/* Styled trigger */}
            <label
              htmlFor="avatar"
              className="w-full cursor-pointer flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 hover:border-neutral-300 hover:bg-neutral-50 transition-colors group"
            >
              <span className="flex items-center gap-3 text-sm text-neutral-700">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 group-hover:bg-neutral-200">
                  <Camera className="h-5 w-5" />
                </span>
                <span className="flex flex-col">
                  <span className="font-medium">
                    {preview ? 'Change profile picture' : 'Upload profile picture'}
                  </span>
                  <span className="text-xs text-neutral-500">PNG, JPG up to 5MB</span>
                </span>
              </span>
              <span className="text-xs text-neutral-500 truncate max-w-[45%]">
                {preview ? 'Selected' : 'No file chosen'}
              </span>
            </label>

            {preview && (
              <div className="flex items-center gap-4 p-4 bg-neutral-50 rounded-xl border border-neutral-200">
                <img
                  src={preview}
                  alt="Avatar preview"
                  className="w-16 h-16 object-cover rounded-full border-2 border-white shadow-sm"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-neutral-700">Profile picture selected</p>
                  <p className="text-xs text-neutral-500">Click change above to choose a different image</p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm p-2 hover:bg-red-50 hover:text-red-600"
                  onClick={clearAvatar}
                  aria-label="Remove profile picture"
                  title="Remove profile picture"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
        {error && <div className="text-red-600">{error}</div>}
      </div>
      <div className="mt-4 flex gap-2 sticky bottom-0 bg-white pt-3">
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