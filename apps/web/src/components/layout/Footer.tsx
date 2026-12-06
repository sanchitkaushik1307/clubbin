import { Link } from 'react-router-dom';
import { BrandWordmark } from '../ui/BrandWordmark';

export function Footer() {
  return (
    <footer className="bg-[#101014] border-hairline-t">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-hairline-b">
          <div className="md:col-span-5">
            <BrandWordmark to="/" size="lg" />
            <p className="text-sm text-[#A7A5B5] mt-3 max-w-sm leading-relaxed">
              Find your people. Own the night. India&apos;s nightlife matchmaking platform for
              finding clubbing partners and open crews.
            </p>
            <p className="text-xs text-[#737186] mt-4">
              Pune (Launch) · Mumbai · Delhi · Gurgaon · Bangalore
            </p>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[#737186] mb-3">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A7A5B5]">
              <li>
                <Link to="/explore" className="hover:text-[#FAF8FF]">
                  Explore plans
                </Link>
              </li>
              <li>
                <Link to="/tonight" className="hover:text-[#FAF8FF]">
                  Tonight
                </Link>
              </li>
              <li>
                <Link to="/venues" className="hover:text-[#FAF8FF]">
                  Featured places
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[#737186] mb-3">
              Account
            </h4>
            <ul className="space-y-2.5 text-sm text-[#A7A5B5]">
              <li>
                <Link to="/register" className="hover:text-[#FAF8FF]">
                  Create account
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#FAF8FF]">
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#FAF8FF]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#FAF8FF]">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-xs font-medium uppercase tracking-wider text-[#737186] mb-3">
              Venue &amp; Entry Policy
            </h4>
            <p className="text-xs text-[#737186] leading-relaxed">
              Clubbin connects people; the venue controls entry. We never promise free entry or
              guaranteed admission. Door policies, gender ratios, guest-list approval, and age
              checks belong solely to individual venues.
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#737186]">
          <p>&copy; {new Date().getFullYear()} CLUBBIN. Adults 21+ only (25+ where state law applies).</p>
          <p>Built for Indian nightlife culture.</p>
        </div>
      </div>
    </footer>
  );
}
