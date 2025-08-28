import { useState } from 'react';
import { Eye, EyeOff, Lock, CheckCircle2, Circle } from 'lucide-react';
import type { UseFormRegister, FieldErrors } from 'react-hook-form';
import type { RegisterForm as RegisterFormValues } from '../types';

interface Props {
  register: UseFormRegister<RegisterFormValues>;
  errors: FieldErrors<RegisterFormValues>;
  passwordValue: string;
}

export default function PasswordFields({ register, errors, passwordValue }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const computePasswordStrength = (pw: string) => {
    const hasUpper = /[A-Z]/.test(pw);
    const hasNumber = /\d/.test(pw);
    const hasSpecial = /[^A-Za-z0-9]/.test(pw);
    const long12 = pw.length >= 12;
    let score = 0;
    if (hasUpper) score++;
    if (hasNumber) score++;
    if (hasSpecial) score++;
    if (long12) score++;
    const level = score <= 1 ? 'weak' : score === 2 ? 'medium' : 'strong';
    const suggestions: string[] = [];
    if (!hasUpper) suggestions.push('an uppercase letter');
    if (!hasNumber) suggestions.push('a number');
    if (!hasSpecial) suggestions.push('a special character');
    if (!long12) suggestions.push('more length (12+)');
    const color = level === 'weak' ? 'text-red-600' : level === 'medium' ? 'text-orange-600' : 'text-green-600';
    const bar = level === 'weak' ? 'bg-red-500' : level === 'medium' ? 'bg-orange-500' : 'bg-green-600';
    const barGrad =
      level === 'weak'
        ? 'bg-gradient-to-r from-red-500 to-red-600'
        : level === 'medium'
        ? 'bg-gradient-to-r from-orange-500 to-orange-600'
        : 'bg-gradient-to-r from-green-500 to-green-600';
    const ring = level === 'weak' ? 'ring-1 ring-red-300 focus:ring-red-400' : level === 'medium' ? 'ring-1 ring-orange-300 focus:ring-orange-400' : 'ring-1 ring-green-300 focus:ring-green-400';
    const filledAnim = level === 'strong' ? '' : 'animate-pulse';
    const segClasses = [
      // four segments from left to right: upper, number, special, length
      score >= 1 ? `${barGrad} ${filledAnim}` : 'bg-neutral-200',
      score >= 2 ? `${barGrad} ${filledAnim}` : 'bg-neutral-200',
      score >= 3 ? `${barGrad} ${filledAnim}` : 'bg-neutral-200',
      score >= 4 ? `${barGrad}` : 'bg-neutral-200',
    ];
    const pill = level === 'weak' ? 'bg-red-50 text-red-700' : level === 'medium' ? 'bg-orange-50 text-orange-700' : 'bg-green-50 text-green-700';
    const emoji = level === 'weak' ? '😬' : level === 'medium' ? '🙂' : '💪';
    return { level, suggestions, color, bar, barGrad, ring, segClasses, pill, emoji, hasUpper, hasNumber, hasSpecial, long12 } as const;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="form-group">
        <label htmlFor="password" className="form-label">
          Password
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
            <Lock className="h-5 w-5 text-neutral-400" />
          </div>
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className={`input pl-12 pr-12 ${errors.password ? 'input-error' : ''} ${passwordValue ? computePasswordStrength(passwordValue).ring : ''}`}
            placeholder="Enter your password"
            {...register('password', {
              required: 'Password is required',
              minLength: {
                value: 8,
                message: 'Password must be at least 8 characters',
              },
              validate: {
                hasUpper: (v) => /[A-Z]/.test(v) || 'Include at least one uppercase letter',
                hasNumber: (v) => /\d/.test(v) || 'Include at least one number',
                hasSpecial: (v) => /[^A-Za-z0-9]/.test(v) || 'Include at least one special character',
              },
            })}
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 pr-4 flex items-center hover:text-neutral-600 transition-colors"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="h-5 w-5" />
            ) : (
              <Eye className="h-5 w-5" />
            )}
          </button>
        </div>
        {errors.password ? (
          <p className="form-error">{errors.password.message as string}</p>
        ) : (
          <p className="mt-1 text-xs text-neutral-500">
            At least 8 characters, and include an uppercase letter, a number, and a special character.
          </p>
        )}

        {passwordValue && (
          <div className="mt-2 space-y-2">
            {(() => {
              const info = computePasswordStrength(passwordValue);
              return (
                <>
                  {/* Segmented strength bar (4 segments) */}
                  <div className="grid grid-cols-4 gap-1">
                    {info.segClasses.map((cls, i) => (
                      <div key={i} className={`h-1.5 rounded transition-colors ${cls}`} />
                    ))}
                  </div>
                  {/* Strength pill + suggestions */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${info.pill} flex items-center gap-1`}>
                      <span>{info.emoji}</span>
                      <span>{info.level.charAt(0).toUpperCase() + info.level.slice(1)} password</span>
                    </span>
                    {info.suggestions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        {info.suggestions.map((s) => (
                          <span key={s} className="text-[11px] px-2 py-0.5 rounded-full border border-neutral-300 text-neutral-600 bg-white/60">
                            Add {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {/* Checklist */}
                  <ul className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <li className="flex items-center gap-1">
                      {info.hasUpper ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-neutral-400" />
                      )}
                      Uppercase letter
                    </li>
                    <li className="flex items-center gap-1">
                      {info.hasNumber ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-neutral-400" />
                      )}
                      Number
                    </li>
                    <li className="flex items-center gap-1">
                      {info.hasSpecial ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-neutral-400" />
                      )}
                      Special character
                    </li>
                    <li className="flex items-center gap-1">
                      {info.long12 ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-neutral-400" />
                      )}
                      12+ characters
                    </li>
                  </ul>
                  {/* ARIA live region for screen readers */}
                  <span className="sr-only" aria-live="polite">
                    Password strength: {info.level}
                  </span>
                </>
              );
            })()}
          </div>
        )}
      </div>

      <div className="form-group">
        <label htmlFor="confirmPassword" className="form-label">
          Confirm password
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
            <Lock className="h-5 w-5 text-neutral-400" />
          </div>
          <input
            id="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            className={`input pl-12 pr-12 ${errors.confirmPassword ? 'input-error' : ''}`}
            placeholder="Confirm your password"
            {...register('confirmPassword', {
              required: 'Please confirm your password',
              validate: (value) => value === passwordValue || 'Passwords do not match',
            })}
          />
          <button
            type="button"
            className="absolute inset-y-0 right-0 pr-4 flex items-center hover:text-neutral-600 transition-colors"
            onClick={() => setShowConfirm(!showConfirm)}
            aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
          >
            {showConfirm ? (
              <EyeOff className="h-5 w-5" />
            ) : (
              <Eye className="h-5 w-5" />
            )}
          </button>
        </div>
        {errors.confirmPassword && (
          <p className="form-error">{errors.confirmPassword.message as string}</p>
        )}
      </div>
    </div>
  );
}
