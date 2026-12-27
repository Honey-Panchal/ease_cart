import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { evaluatePassword, STRONG_PASSWORD_HINT } from '../lib/password';
import { AuthShell } from '../layout/AuthShell';
import { PasswordInput } from '../components/PasswordInput';
import { PasswordStrength } from '../components/PasswordStrength';
import { Spinner } from '../components/Spinner';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const evaluation = useMemo(() => evaluatePassword(password), [password]);
  const confirmError = touched && confirm.length > 0 && confirm !== password ? 'Passwords do not match.' : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setTouched(true);
    if (!evaluation.valid) {
      setError('Please choose a stronger password that meets every requirement.');
      return;
    }
    if (password !== confirm) return;

    setSubmitting(true);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <AuthShell
        title="Reset link missing"
        subtitle="This page needs a valid reset link."
        footer={
          <Link to="/login" className="link inline-flex items-center gap-1.5">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to log in
          </Link>
        }
      >
        <div className="alert-error">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>No reset token was found in the link. Request a fresh reset link and try again.</span>
        </div>
        <Link to="/forgot-password" className="btn btn-primary mt-4 w-full">
          Request a new reset link
        </Link>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell
        title="Password updated"
        subtitle="Your password has been changed and all other sessions were signed out."
      >
        <div className="alert-success">
          <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0" />
          <span>You can now log in with your new password.</span>
        </div>
        <button type="button" onClick={() => navigate('/login', { replace: true })} className="btn btn-primary btn-lg mt-5 w-full">
          <KeyRound className="h-4.5 w-4.5" /> Go to log in
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick something strong that you haven't used before."
      footer={
        <Link to="/login" className="link inline-flex items-center gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to log in
        </Link>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div className="alert-error" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p>{error}</p>
              {/expired|invalid/i.test(error) && (
                <Link to="/forgot-password" className="font-semibold underline">
                  Request a new reset link
                </Link>
              )}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="new-password" className="label">
            New password
          </label>
          <PasswordInput
            id="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="Create a strong password"
            required
          />
          <p className="field-hint">{STRONG_PASSWORD_HINT}</p>
        </div>

        <PasswordStrength password={password} className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70" />

        <div>
          <label htmlFor="reset-confirm" className="label">
            Confirm new password
          </label>
          <PasswordInput
            id="reset-confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            onBlur={() => setTouched(true)}
            autoComplete="new-password"
            placeholder="Type your new password again"
            className={confirmError ? 'input-error' : ''}
            required
          />
          {confirmError && <p className="field-error">{confirmError}</p>}
        </div>

        <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
          {submitting ? <Spinner className="h-4.5 w-4.5" /> : <ShieldCheck className="h-4.5 w-4.5" />}
          {submitting ? 'Updating password…' : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}
