import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import type { UseFormRegister } from 'react-hook-form';
import type { RegisterForm as RegisterFormValues } from '../types';

interface Props {
  register: UseFormRegister<RegisterFormValues>;
  onChangeFile: (file: File | null) => void;
}

export default function AvatarUploader({ register, onChangeFile }: Props) {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files && e.target.files[0];
    onChangeFile(file || null);
    if (file) {
      const url = URL.createObjectURL(file);
      setPreview(url);
    } else {
      setPreview(null);
    }
  }

  function clear() {
    onChangeFile(null);
    if (avatarInputRef.current) avatarInputRef.current.value = '';
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
  }

  return (
    <div className="form-group">
      <label htmlFor="avatar" className="form-label">
        Profile picture <span className="text-neutral-400">(optional)</span>
      </label>
      <div className="space-y-4">
        {/* Hidden native input */}
        <input
          id="avatar"
          type="file"
          accept="image/*"
          className="sr-only"
          {...register('avatar')}
          ref={avatarInputRef}
          onChange={handleChange}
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
              <span className="text-xs text-neutral-500">
                PNG, JPG up to 5MB
              </span>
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
              className="btn btn-ghost btn-sm p-2 hover:bg-error-50 hover:text-error-600"
              onClick={clear}
              aria-label="Remove profile picture"
              title="Remove profile picture"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
