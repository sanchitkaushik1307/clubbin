import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api } from '../lib/api';

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-3xl mx-auto px-4 py-12 space-y-6">
        <Badge variant="neutral">Draft for Legal Review · DPDP-Aligned Architecture</Badge>
        <h1 className="font-display text-3xl font-semibold">Privacy Policy</h1>
        <div className="space-y-4 text-sm text-[#92969F] leading-relaxed">
          <p>
            CLUBBIN collects only the minimum personal data required to coordinate nightlife plans
            safely across supported Indian cities.
          </p>
          <h2 className="text-base font-medium text-[#F5F5F3]">1. Data Minimisation</h2>
          <p>
            Public profiles display only your chosen nickname, computed age (if enabled), broad
            city/neighbourhood, music genres, nightlife styles, and selected interests. Email,
            date of birth, trusted contact numbers, and approximate location coordinates are never
            exposed on public discovery endpoints. CLUBBIN does not collect Aadhaar numbers or
            raw government identity documents directly.
          </p>
          <h2 className="text-base font-medium text-[#F5F5F3]">2. Consent &amp; Control</h2>
          <p>
            Location proximity and email notifications are strictly opt-in. You may export your
            account data or permanently delete and anonymize your account at any time from Settings.
          </p>
          <h2 className="text-base font-medium text-[#F5F5F3]">3. Retention</h2>
          <p>
            Clubbing plans and trusted-contact safety share links automatically expire after the
            event window. Deleted accounts are anonymized immediately and active sessions revoked.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-3xl mx-auto px-4 py-12 space-y-6">
        <Badge variant="neutral">Draft for Legal Review</Badge>
        <h1 className="font-display text-3xl font-semibold">Terms of Service</h1>
        <div className="space-y-4 text-sm text-[#92969F] leading-relaxed">
          <p>
            CLUBBIN is a nightlife social coordination platform for adults aged 21 and above.
            Users must comply with local state legal drinking and venue entry ages (such as 25+ in
            Delhi NCR and specific Maharashtra venues).
          </p>
          <h2 className="text-base font-medium text-[#F5F5F3]">Venue Admission Disclaimer</h2>
          <p>
            CLUBBIN never guarantees free entry, guest-list confirmation, table allocation, or club
            admission. All entry policies, cover charges, stag/couple ratios, and age checks are
            controlled exclusively by individual venues.
          </p>
          <h2 className="text-base font-medium text-[#F5F5F3]">Community Conduct</h2>
          <p>
            Harassment, impersonation, spam, solicitation, or underage use result in immediate
            account suspension.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function SafetySharePage() {
  const { token } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ['safety-share', token],
    queryFn: () =>
      api.get<{
        contactName: string;
        ownerNickname: string;
        plan: {
          title: string;
          city: string;
          area?: string;
          venue?: string;
          venueAddress?: string;
          planDate: string;
          startTime: string;
          endTime?: string;
          status: string;
        };
      }>(`/plans/shared/${token}`),
    enabled: Boolean(token),
  });

  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-lg mx-auto px-4 py-16 w-full">
        <div className="rounded-lg bg-[#111317] border-hairline p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#D7FF64]">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-medium uppercase tracking-wider">
              Trusted-Contact Plan Share
            </span>
          </div>

          {isLoading ? (
            <p className="text-sm text-[#92969F]">Loading plan status...</p>
          ) : error || !data ? (
            <p className="text-sm text-rose-300">
              This safety share link has expired or is no longer valid.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <p className="text-[#92969F]">
                Shared with <strong className="text-[#F5F5F3]">{data.contactName}</strong> by{' '}
                <strong className="text-[#F5F5F3]">{data.ownerNickname}</strong>
              </p>
              <div className="p-4 rounded-md bg-[#171A1F] border-hairline space-y-2">
                <p className="font-medium text-[#F5F5F3]">{data.plan.title}</p>
                <p className="text-xs text-[#92969F]">
                  Location: {data.plan.city}
                  {data.plan.area ? `, ${data.plan.area}` : ''}
                  {data.plan.venue ? ` · ${data.plan.venue}` : ''}
                </p>
                {data.plan.venueAddress && (
                  <p className="text-xs text-[#626873]">{data.plan.venueAddress}</p>
                )}
                <p className="text-xs text-[#92969F]">
                  Schedule: {data.plan.planDate.slice(0, 10)} · {data.plan.startTime}
                  {data.plan.endTime ? ` – ${data.plan.endTime}` : ''} IST
                </p>
                <p className="text-xs text-[#D7FF64]">Status: {data.plan.status}</p>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#090A0C] text-[#F5F5F3] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex flex-col items-center justify-center px-4 text-center space-y-4">
        <p className="text-xs uppercase tracking-widest text-[#D7FF64]">404</p>
        <h1 className="font-display text-3xl font-semibold">Page not found</h1>
        <p className="text-sm text-[#92969F] max-w-sm">
          The page you are looking for does not exist or has expired.
        </p>
        <Link to="/">
          <Button variant="outline">Back to home</Button>
        </Link>
      </main>
    </div>
  );
}
