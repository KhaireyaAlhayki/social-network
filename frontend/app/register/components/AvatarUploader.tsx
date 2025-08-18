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
        <div className="relative">
          <input
            id="avatar"
            type="file"
            accept="image/*"
            className="input cursor-pointer"
            {...register('avatar')}
            ref={avatarInputRef}
            onChange={handleChange}
          />
          <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
            <Camera className="h-5 w-5 text-neutral-400" />
          </div>
        </div>

        {preview && (
          <div className="flex items-center gap-4 p-4 bg-neutral-50 rounded-xl border-2 border-dashed border-neutral-200">
            <img
              src={preview}
              alt="Avatar preview"
              className="w-20 h-20 object-cover rounded-full border-2 border-white shadow-soft"
            />
            <div className="flex-1">
              <p className="text-sm font-medium text-neutral-700">Profile picture selected</p>
              <p className="text-xs text-neutral-500">Click remove to change</p>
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
