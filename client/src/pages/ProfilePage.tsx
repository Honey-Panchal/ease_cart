import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage } from '../lib/api';
import { formatDate, initials } from '../lib/format';
import { evaluatePassword, STRONG_PASSWORD_HINT } from '../lib/password';
import type { User } from '../lib/types';
import { PasswordInput } from '../components/PasswordInput';
import { PasswordStrength } from '../components/PasswordStrength';
import { Spinner } from '../components/Spinner';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  // Profile form
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [touchedConfirm, setTouchedConfirm] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ?? '');
  }, [user]);

  const evaluation = useMemo(() => evaluatePassword(newPassword), [newPassword]);
  const dirty = !!user && (name.trim() !== user.name || (phone.trim() || '') !== (user.phone ?? ''));

  if (!user) return null;

  const handleProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    if (name.trim().length < 2) {
      setProfileError('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api<{ user: User }>('/auth/account', {
        method: 'PATCH',
        body: { name: name.trim(), phone: phone.trim() },
      });
      await refreshUser();
      setName(res.user.name);
      setPhone(res.user.phone ?? '');
      setProfileSaved(true);
      toast.success('Your profile has been updated.');
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    setTouchedConfirm(true);

    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (!evaluation.valid) {
      setPasswordError('Your new password does not meet all the requirements yet.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Choose a new password that is different from your current one.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api<{ message: string }>('/auth/account/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      toast.success(res.message);
      setPasswordSaved(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTouchedConfirm(false);
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const confirmMismatch = touchedConfirm && confirmPassword.length > 0 && confirmPassword !== newPassword;

  return (
    <div className="space-y-6">
      {/* Identity card */}
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xl font-bold text-white shadow-sm shadow-indigo-600/25">
          {initials(user.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-slate-900">{user.name}</h2>
          <p className="truncate text-sm text-slate-500">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="badge bg-indigo-50 text-indigo-700">
              {user.role === 'admin' ? 'Store administrator' : 'Customer'}
            </span>
            <span className="badge bg-slate-100 text-slate-600">
              <CalendarDays className="h-3 w-3" /> Member since {formatDate(user.createdAt)}
            </span>
          </div>
        </div>
      </section>

      {/* Profile details */}
      <section className="card p-5 sm:p-6" aria-labelledby="profile-heading">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <UserIcon className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 id="profile-heading" className="text-base font-semibold text-slate-900">
              Profile details
            </h2>
            <p className="text-xs text-slate-500">Used to pre-fill checkout and personalise your account.</p>
          </div>
        </div>

        <form onSubmit={handleProfile} className="mt-5 space-y-4" noValidate>
          {profileError && (
            <div className="alert-error" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}
          {profileSaved && !dirty && (
            <div className="alert-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Profile saved.</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="label">
                Full name
              </label>
              <input
                id="profile-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setProfileSaved(false);
                }}
                autoComplete="name"
                className="input"
                required
              />
            </div>
            <div>
              <label htmlFor="profile-phone" className="label">
                Phone <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="profile-phone"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setProfileSaved(false);
                }}
                autoComplete="tel"
                placeholder="+91 98765 43210"
                className="input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="profile-email" className="label">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input id="profile-email" value={user.email} disabled className="input pl-10" />
              </div>
              <p className="field-hint">Your email is used to sign in and can't be changed here.</p>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={savingProfile || !dirty} className="btn btn-primary">
              {savingProfile ? <Spinner className="h-4 w-4" /> : null}
              Save changes
            </button>
          </div>
        </form>
      </section>

      {/* Change password */}
      <section className="card p-5 sm:p-6" aria-labelledby="password-heading">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 id="password-heading" className="text-base font-semibold text-slate-900">
              Change password
            </h2>
            <p className="text-xs text-slate-500">Changing your password signs out every other device.</p>
          </div>
        </div>

        <form onSubmit={handlePassword} className="mt-5 space-y-4" noValidate>
          {passwordError && (
            <div className="alert-error" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}
          {passwordSaved && (
            <div className="alert-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Password updated. Other devices have been signed out.</span>
            </div>
          )}

          <div>
            <label htmlFor="current-password" className="label">
              Current password
            </label>
            <PasswordInput
              id="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Your current password"
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-password" className="label">
                New password
              </label>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="New strong password"
                required
              />
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="label">
                Confirm new password
              </label>
              <PasswordInput
                id="confirm-new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() => setTouchedConfirm(true)}
                autoComplete="new-password"
                placeholder="Repeat new password"
                className={confirmMismatch ? 'input-error' : ''}
                required
              />
              {confirmMismatch && <p className="field-error">Passwords do not match.</p>}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-500">{STRONG_PASSWORD_HINT}</p>
          <PasswordStrength password={newPassword} className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70" />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              className="btn btn-primary"
            >
              {savingPassword ? <Spinner className="h-4 w-4" /> : null}
              Update password
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
