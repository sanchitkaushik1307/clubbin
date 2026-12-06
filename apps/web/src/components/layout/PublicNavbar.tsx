import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { BrandWordmark } from '../ui/BrandWordmark';
import { Button } from '../ui/Button';

export function PublicNavbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { label: 'Explore plans', to: '/explore' },
    { label: 'How it works', to: '/#how-it-works' },
    { label: 'Featured places', to: '/venues' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#101014]/90 backdrop-blur-md border-hairline-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-8">
          <BrandWordmark to="/" size="md" />
        </div>

        <nav className="hidden md:flex items-center gap-8" aria-label="Main navigation">
          {navLinks.map((link) => {
            const active = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`text-sm transition-colors ${
                  active ? 'text-[#FAF8FF] font-medium' : 'text-[#A7A5B5] hover:text-[#FAF8FF]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <Link to={user.onboardingCompleted ? '/discover' : '/onboarding'}>
              <Button size="sm" variant="primary">
                {user.onboardingCompleted ? 'Open discovery' : 'Finish setup'}
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/login">
                <Button size="sm" variant="ghost">
                  Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm" variant="primary">
                  Get started
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((o) => !o)}
          className="md:hidden p-2 text-[#A7A5B5] hover:text-[#FAF8FF]"
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-hairline-t bg-[#17171F] px-4 py-4 space-y-3">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm text-[#A7A5B5] hover:text-[#FAF8FF]"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 border-hairline-t flex flex-col gap-2">
            {user ? (
              <Link to="/discover" onClick={() => setOpen(false)}>
                <Button className="w-full">Open discovery</Button>
              </Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)}>
                  <Button variant="secondary" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setOpen(false)}>
                  <Button className="w-full">Get started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
