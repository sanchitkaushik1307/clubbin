import { zodResolver } from '@hookform/resolvers/zod';
import { MINIMUM_USER_AGE, registerSchema } from '@clubbin/shared';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, ApiError } from '../lib/api';

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const { toast } = useToast();
  const [devToken, setDevToken] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterForm) => {
    try {
      const resp = await api.post<{ devVerificationToken?: string }>('/auth/register', values);
      await refreshMe();
      if (resp.devVerificationToken) {
        setDevToken(resp.devVerificationToken);
        toast({
          kind: 'info',
          title: 'Account created',
          description: 'Email provider is in dev mode. Use the verification link below or continue to onboarding.',
        });
      } else {
        toast({
          kind: 'success',
          title: 'Account created',
          description: 'Check your email for the verification link, then complete your profile.',
        });
        navigate('/onboarding');
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Registration failed';
      setError('root', { message: msg });
    }
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12 bg-[#101014] clubbin-ambient">
        <div className="w-full max-w-md rounded-2xl bg-[#17171F] border border-white/10 p-6 sm:p-8 space-y-6 shadow-2xl">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#F5F5F3]">
              Create your account
            </h1>
            <p className="text-sm text-[#92969F] mt-1">
              Adults {MINIMUM_USER_AGE}+ only. Some venues enforce 25+ by state law.
            </p>
          </div>

          {devToken ? (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-[#171A1F] border border-[#D7FF64]/30 text-xs text-[#F5F5F3] space-y-2">
                <p className="font-medium text-[#D7FF64]">
                  Email verification link (Dev Mode — Resend unconfigured)
                </p>
                <p className="text-[#92969F] leading-relaxed">
                  Verify your email now or proceed directly to profile onboarding:
                </p>
                <Link
                  to={`/verify-email?token=${devToken}`}
                  className="inline-block text-[#D7FF64] underline break-all"
                >
                  Verify email address
                </Link>
              </div>
              <Button onClick={() => navigate('/onboarding')} className="w-full">
                Continue to profile setup
              </Button>
            </div>
          ) : (
            <>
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

                <Input
                  label="Date of birth"
                  type="date"
                  hint="Your date of birth is private and never shown publicly."
                  error={errors.dateOfBirth?.message}
                  {...register('dateOfBirth')}
                />

                <Input
                  label="Password"
                  type="password"
                  placeholder="Min 8 chars, 1 uppercase, 1 number"
                  autoComplete="new-password"
                  error={errors.password?.message}
                  {...register('password')}
                />

                <Input
                  label="Confirm password"
                  type="password"
                  placeholder="Repeat password"
                  autoComplete="new-password"
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />

                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-white/20 bg-[#111317] text-[#D7FF64] focus:ring-[#D7FF64]"
                    {...register('acceptedTerms')}
                  />
                  <span className="text-xs text-[#92969F] leading-relaxed">
                    I confirm I am at least {MINIMUM_USER_AGE} years old and accept the{' '}
                    <Link to="/terms" className="text-[#F5F5F3] underline">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="text-[#F5F5F3] underline">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                </label>
                {errors.acceptedTerms && (
                  <p className="text-xs text-rose-400">{errors.acceptedTerms.message}</p>
                )}

                <Button type="submit" loading={isSubmitting} className="w-full">
                  Create account
                </Button>
              </form>
            </>
          )}

          <p className="text-xs text-[#92969F] text-center">
            Already have an account?{' '}
            <Link to="/login" className="text-[#D7FF64] hover:underline font-medium">
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
