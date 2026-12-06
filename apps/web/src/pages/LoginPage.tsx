import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@clubbin/shared';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, refreshMe } = useAuth();
  const { toast } = useToast();
  const [googleLoading, setGoogleLoading] = useState(false);

  const { data: integrations, isLoading: integrationsLoading } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => api.get<{ googleOAuth: boolean }>('/auth/integrations'),
    staleTime: 60 * 1000,
  });

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (user) {
      if (!user.onboardingCompleted) navigate('/onboarding', { replace: true });
      else if (user.role === 'ADMIN') navigate('/admin', { replace: true });
      else navigate('/discover', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const oauthErr = searchParams.get('oauth');
    if (!oauthErr) return;

    const errorMap: Record<string, { kind: 'info' | 'error'; title: string; description: string }> = {
      unconfigured: {
        kind: 'info',
        title: 'Google OAuth is not configured',
        description: 'Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET or sign in with email.',
      },
      suspended: {
        kind: 'error',
        title: 'Account suspended',
        description: 'This account has been suspended by moderation.',
      },
      cancelled: {
        kind: 'info',
        title: 'Google sign-in cancelled',
        description: 'You cancelled Google consent. Try again or log in with email.',
      },
      invalid_state: {
        kind: 'error',
        title: 'Security verification expired',
        description: 'Your Google sign-in session expired or failed CSRF validation. Please try again.',
      },
      unverified_email: {
        kind: 'error',
        title: 'Unverified Google email',
        description: 'Please use a Google account with a verified email address.',
      },
      failed: {
        kind: 'error',
        title: 'Google sign-in failed',
        description: 'Could not complete authentication with Google. Please try again.',
      },
    };

    const mapped = errorMap[oauthErr] ?? errorMap.failed;
    setError('root', { message: mapped.description });
    toast(mapped);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, setError, toast]);

  const onSubmit = async (values: LoginForm) => {
    try {
      await api.post('/auth/login', values);
      const me = await refreshMe();
      toast({ kind: 'success', title: 'Welcome back to CLUBBIN' });
      if (me && !me.onboardingCompleted) {
        navigate('/onboarding');
      } else if (me?.role === 'ADMIN') {
        navigate('/admin');
      } else {
        navigate('/discover');
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Unable to sign in';
      setError('root', { message: msg });
    }
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12 bg-[#101014] clubbin-ambient">
        <div className="w-full max-w-md rounded-2xl bg-[#17171F] border border-white/10 p-6 sm:p-8 space-y-6 shadow-2xl">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#F5F5F3]">Log in</h1>
            <p className="text-sm text-[#92969F] mt-1">
              Sign in to coordinate tonight&apos;s plans and messages.
            </p>
          </div>

          {errors.root && (
            <div className="p-3 rounded-md bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errors.root.message}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />

            <div>
              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                error={errors.password?.message}
                {...register('password')}
              />
              <div className="mt-1.5 text-right">
                <Link
                  to="/forgot-password"
                  className="text-xs text-[#92969F] hover:text-[#D7FF64]"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full">
              Log in
            </Button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-hairline-t" />
            <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-[#626873]">
              or
            </span>
            <div className="flex-grow border-hairline-t" />
          </div>

          {integrationsLoading ? (
            <div className="w-full h-10 rounded-md bg-[#171A1F] border border-white/10 animate-pulse" />
          ) : integrations?.googleOAuth ? (
            <Button
              type="button"
              variant="secondary"
              loading={googleLoading}
              onClick={() => {
                setGoogleLoading(true);
                window.location.assign(`${import.meta.env.VITE_API_URL || ''}/api/v1/auth/google`);
              }}
              className="w-full border border-white/15 bg-[#171A1F] hover:bg-[#1D2128]"
            >
              {!googleLoading && (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
              )}
              <span>{googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
            </Button>
          ) : (
            <div className="p-3 rounded-md bg-[#171A1F] border-hairline text-xs text-[#626873] text-center">
              Google OAuth is currently unconfigured in this environment. Use email login above.
            </div>
          )}

          {/* Subtle demo quick-fill for seeded evaluation */}
          <div className="pt-2 border-hairline-t">
            <p className="text-[11px] text-[#626873] mb-2">Seeded demo accounts (local evaluation):</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setValue('email', 'aarav.demo@clubbin.in');
                  setValue('password', 'Clubbin@123');
                }}
                className="text-[11px] px-2.5 py-1 rounded bg-[#171A1F] border border-white/10 text-[#92969F] hover:text-[#F5F5F3]"
              >
                Fill Demo Member
              </button>
              <button
                type="button"
                onClick={() => {
                  setValue('email', 'admin@clubbin.in');
                  setValue('password', 'Admin@1234');
                }}
                className="text-[11px] px-2.5 py-1 rounded bg-[#171A1F] border border-white/10 text-[#92969F] hover:text-[#F5F5F3]"
              >
                Fill Demo Admin
              </button>
            </div>
          </div>

          <p className="text-xs text-[#92969F] text-center">
            New to CLUBBIN?{' '}
            <Link to="/register" className="text-[#D7FF64] hover:underline font-medium">
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
