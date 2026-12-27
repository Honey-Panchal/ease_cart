import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, KeyRound, MailCheck, Send } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { AuthShell } from '../layout/AuthShell';
import { Spinner } from '../components/Spinner';

interface ForgotResponse {
  ok: boolean;
  message: string;
  devResetUrl?: string;
  devNote?: string;
}

/** Dev reset links are absolute (http://host/reset-password?token=…) — keep only the in-app path. */
function toInternalPath(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ForgotResponse | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api<ForgotResponse>('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim() },
      });
      setResult(res);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter the email on your account and we'll send you a reset link."
      footer={
        <Link to="/login" className="link inline-flex items-center gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to log in
        </Link>
      }
    >
      {result ? (
        <div className="space-y-4">
          <div className="alert-success">
            <MailCheck className="mt-0.5 h-4.5 w-4.5 shrink-0" />
            <span>{result.message}</span>
          </div>

          {result.devResetUrl ? (
            <div className="alert-info flex-col gap-2">
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="font-semibold">Your reset link is ready</span>
              </div>
              <p className="text-xs leading-relaxed text-indigo-800/90">
                Open the secure link below to choose a new password. It expires in 30 minutes and can only be used once.
              </p>
              <Link to={toInternalPath(result.devResetUrl)} className="btn btn-primary w-full">
                Reset password
              </Link>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-slate-500">
              Check your inbox (and spam folder) for the reset link. It expires in 30 minutes.
            </p>
          )}

          <button
            type="button"
            className="btn btn-secondary w-full"
            onClick={() => {
              setResult(null);
              setEmail('');
            }}
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && (
            <div className="alert-error" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="label">
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              className="input"
              required
            />
          </div>

          <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
            {submitting ? <Spinner className="h-4.5 w-4.5" /> : <Send className="h-4.5 w-4.5" />}
            {submitting ? 'Sending reset link…' : 'Send reset link'}
          </button>

          <p className="text-center text-xs leading-relaxed text-slate-500">
            For your security, password reset links expire after 30 minutes.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
