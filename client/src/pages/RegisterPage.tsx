import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../lib/api';
import { evaluatePassword, STRONG_PASSWORD_HINT } from '../lib/password';
import { AuthShell } from '../layout/AuthShell';
import { PasswordInput } from '../components/PasswordInput';
import { PasswordStrength } from '../components/PasswordStrength';
import { Spinner } from '../components/Spinner';
import { safeNext } from '../components/ProtectedRoute';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState({ name: false, email: false, password: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const evaluation = useMemo(() => evaluatePassword(password), [password]);
  const nameError = touched.name && name.trim().length < 2 ? 'Enter your full name (at least 2 characters).' : null;
  const emailError = touched.email && !EMAIL_RE.test(email.trim()) ? 'Enter a valid email address.' : null;
  const passwordError = touched.password && password.length > 0 && !evaluation.valid ? 'Password does not meet all the requirements yet.' : null;
  const confirmError =
    touched.confirm && confirm.length > 0 && confirm !== password ? 'Passwords do not match.' : null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setTouched({ name: true, email: true, password: true, confirm: true });

    if (name.trim().length < 2) return;
    if (!EMAIL_RE.test(email.trim())) return;
    if (!evaluation.valid) {
      setError('Please choose a stronger password that meets every requirement below.');
      return;
    }
    if (password !== confirm) return;

    setSubmitting(true);
    try {
      const user = await register(name.trim(), email.trim(), password);
      toast.success(`Welcome to EaseCart, ${user.name.split(' ')[0]}! Your account is ready.`);
      navigate(next ?? '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  const nextSuffix = next ? `?next=${encodeURIComponent(next)}` : '';
  const passwordsMatch = confirm.length > 0 && confirm === password;

  return (
    <AuthShell
      title="Create your account"
      subtitle="Save favourites, check out faster and track every order."
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login${nextSuffix}`} className="link">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div className="alert-error" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label htmlFor="name" className="label">
            Full name
          </label>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
            autoComplete="name"
            placeholder="Aarav Mehta"
            className={`input ${nameError ? 'input-error' : ''}`}
            required
          />
          {nameError && <p className="field-error">{nameError}</p>}
        </div>

        <div>
          <label htmlFor="email" className="label">
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            autoComplete="email"
            placeholder="you@example.com"
            className={`input ${emailError ? 'input-error' : ''}`}
            required
          />
          {emailError && <p className="field-error">{emailError}</p>}
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, password: true }))}
            autoComplete="new-password"
            placeholder="Create a strong password"
            className={passwordError ? 'input-error' : ''}
            aria-describedby="password-hint"
            required
          />
          <p id="password-hint" className="field-hint">
            {STRONG_PASSWORD_HINT}
          </p>
          {passwordError && <p className="field-error">{passwordError}</p>}
        </div>

        <PasswordStrength password={password} className="rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70" />

        <div>
          <label htmlFor="confirm" className="label">
            Confirm password
          </label>
          <PasswordInput
            id="confirm"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
            autoComplete="new-password"
            placeholder="Type your password again"
            className={`${confirmError ? 'input-error' : ''} ${passwordsMatch ? 'ring-emerald-400 focus:ring-emerald-500' : ''}`}
            required
          />
          {confirmError && <p className="field-error">{confirmError}</p>}
          {passwordsMatch && (
            <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" /> Passwords match
            </p>
          )}
        </div>

        <button type="submit" disabled={submitting} className="btn btn-primary btn-lg w-full">
          {submitting ? <Spinner className="h-4.5 w-4.5" /> : <UserPlus className="h-4.5 w-4.5" />}
          {submitting ? 'Creating your account…' : 'Create account'}
        </button>

        <p className="text-center text-xs leading-relaxed text-slate-500">
          By creating an account you agree to EaseCart's Terms of Service and Privacy Policy.
        </p>
      </form>
    </AuthShell>
  );
}
