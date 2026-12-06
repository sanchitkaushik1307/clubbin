import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, resetPasswordSchema } from '@clubbin/shared';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../lib/api';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { refreshMe } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }
    api
      .post('/auth/verify-email', { token })
      .then(async () => {
        await refreshMe();
        setStatus('success');
        setMessage('Your email has been verified.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(err instanceof ApiError ? err.message : 'Verification failed.');
      });
  }, [token, refreshMe]);

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-lg bg-[#111317] border-hairline p-8 text-center space-y-4">
          {status === 'success' && <CheckCircle2 className="w-10 h-10 text-[#D7FF64] mx-auto" />}
          {status === 'error' && <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />}
          <h1 className="font-display text-xl font-semibold">Email Verification</h1>
          <p className="text-sm text-[#92969F]">{message}</p>
          <div className="pt-2">
            <Link to="/onboarding">
              <Button className="w-full">Continue</Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [done, setDone] = useState(false);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: z.infer<typeof forgotPasswordSchema>) => {
    const res = await api.post<{ devResetToken?: string }>('/auth/forgot-password', values);
    setDevResetToken(res.devResetToken ?? null);
    setDone(true);
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-lg bg-[#111317] border-hairline p-8 space-y-5">
          <h1 className="font-display text-2xl font-semibold">Reset password</h1>
          {done ? (
            <div className="space-y-4 text-sm text-[#92969F]">
              <p>If an account exists for that email, a password reset link has been issued.</p>
              {devResetToken && (
                <Link
                  to={`/reset-password?token=${devResetToken}`}
                  className="block text-xs text-[#D7FF64] underline"
                >
                  Dev Mode Reset Link
                </Link>
              )}
              <Link to="/login">
                <Button variant="outline" className="w-full">
                  Back to login
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input
                label="Email"
                type="email"
                placeholder="you@example.com"
                error={errors.email?.message}
                {...register('email')}
              />
              <Button type="submit" loading={isSubmitting} className="w-full">
                Send reset link
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  });

  const onSubmit = async (values: z.infer<typeof resetPasswordSchema>) => {
    try {
      await api.post('/auth/reset-password', values);
      setDone(true);
    } catch (err) {
      setError('root', {
        message: err instanceof ApiError ? err.message : 'Unable to reset password',
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-lg bg-[#111317] border-hairline p-8 space-y-5">
          <h1 className="font-display text-2xl font-semibold">Set new password</h1>
          {done ? (
            <div className="space-y-4">
              <p className="text-sm text-[#92969F]">Your password has been updated.</p>
              <Link to="/login">
                <Button className="w-full">Log in</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {errors.root && (
                <p className="text-xs text-rose-400">{errors.root.message}</p>
              )}
              <input type="hidden" {...register('token')} />
              <Input
                label="New password"
                type="password"
                error={errors.password?.message}
                {...register('password')}
              />
              <Input
                label="Confirm new password"
                type="password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />
              <Button type="submit" loading={isSubmitting} className="w-full">
                Update password
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
