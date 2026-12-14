import { useState, type FormEvent } from 'react';
import { Compass, Eye, EyeOff, Lock, ArrowRight } from 'lucide-react';

interface LockScreenProps {
  onUnlock: (passphrase: string) => Promise<void>;
  error: string | null;
  loading: boolean;
}

export function LockScreen({ onUnlock, error, loading }: LockScreenProps) {
  const [passphrase, setPassphrase] = useState('');
  const [show, setShow] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim() || loading) return;
    await onUnlock(passphrase.trim());
  };

  return (
    <div className="min-h-[100dvh] topo-bg text-[#FAF7F0] flex flex-col justify-between p-5 sm:p-8 relative overflow-hidden">
      {/* Top NatGeo signature gold bar */}
      <div className="fixed top-0 left-0 right-0 h-1.5 bg-[#FFCC00] z-20" />

      <header className="max-w-lg mx-auto w-full pt-4 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-[#FAF7F0]/70">
        <span className="flex items-center gap-2 font-semibold">
          <Compass className="w-4 h-4 text-[#FFCC00]" />
          Field Dispatch
        </span>
        <span className="font-mono-tabular">18.47° N · 66.12° W</span>
      </header>

      <main className="max-w-md mx-auto w-full my-auto py-8">
        <div
          className={`border-[4px] border-[#FFCC00] bg-[#142C21]/95 backdrop-blur-sm p-6 sm:p-8 shadow-2xl ${
            error ? 'animate-shake' : ''
          }`}
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FFCC00] mb-3">
            Caribbean Expedition · Dec 15–21, 2026
          </p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold leading-tight text-[#FAF7F0] mb-2">
            Puerto Rico
            <span className="block font-normal italic text-[#FAF7F0]/85 text-2xl sm:text-3xl mt-0.5">
              City &amp; Forest Guide
            </span>
          </h1>
          <p className="text-sm text-[#FAF7F0]/75 leading-relaxed mb-6">
            Private itinerary, offline trail &amp; street maps, booking vault, and expedition budget. Encrypted locally with AES-256-GCM.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="trip-passphrase"
                className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#FAF7F0]/70 mb-2"
              >
                Passphrase
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#FFCC00]/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="trip-passphrase"
                  type={show ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Enter expedition passphrase"
                  autoComplete="current-password"
                  autoFocus
                  className="w-full bg-[#0E2018] border border-[#2D6A4F] focus:border-[#FFCC00] focus:outline-none rounded-md py-3 pl-10 pr-11 text-[#FAF7F0] placeholder:text-[#FAF7F0]/40 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'Hide passphrase' : 'Show passphrase'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#FAF7F0]/60 hover:text-[#FFCC00] transition-colors"
                >
                  {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-[#FFB4A2] bg-[#C85A32]/20 border border-[#C85A32]/40 rounded px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !passphrase.trim()}
              className="w-full flex items-center justify-center gap-2 bg-[#FFCC00] hover:bg-[#FFD633] disabled:opacity-50 text-[#141E1A] font-semibold text-sm tracking-wide uppercase py-3.5 px-4 rounded-md transition-colors cursor-pointer"
            >
              {loading ? (
                <span>Decrypting Field Guide…</span>
              ) : (
                <>
                  <span>Unlock Field Guide</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      <footer className="max-w-lg mx-auto w-full text-center text-[11px] text-[#FAF7F0]/55 pb-2">
        Unlocks once per device · Works offline after unlock
      </footer>
    </div>
  );
}
