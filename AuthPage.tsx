import React, { useState } from 'react';
import {
  ShieldAlert,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Radio,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface AuthPageProps {
  onDemoEnter: (email: string) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onDemoEnter }) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg(
        'Supabase URL/Anon Key is not configured in .env. Use Demo Access below or configure Supabase first.'
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });
      if (error) {
        setErrorMsg(
          `Google Sign-In error: ${error.message}. Ensure Google provider is enabled in Supabase Dashboard → Authentication → Providers.`
        );
        setGoogleLoading(false);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Google verification.');
      setGoogleLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setErrorMsg('Supabase is not configured. Use Demo Operator Access below.');
      return;
    }

    setLoading(true);
    try {
      if (authMode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          setErrorMsg(error.message);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: fullName.trim() || 'Command Operator',
              clearance: 'COMMAND_OPS',
            },
          },
        });
        if (error) {
          setErrorMsg(error.message);
        } else if (data.user && !data.session) {
          setInfoMsg(
            'Verification email sent! Please check your inbox and click the confirmation link to activate your account.'
          );
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#090D16] text-slate-100 flex flex-col lg:flex-row overflow-y-auto bg-tactical-grid">
      {/* Left Tactical Briefing Panel */}
      <div className="lg:w-1/2 p-6 sm:p-10 lg:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#1F2937] bg-[#090D16]/90">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center shadow-[0_0_24px_rgba(6,182,212,0.22)]">
            <ShieldAlert className="w-6 h-6 text-cyan-400" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#090D16] animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-bold text-xl tracking-tight text-white">
                AegisRelief AI
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono-tech font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/35">
                CMD v4.2
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Autonomous Disaster Logistics & Multi-Agent Command
            </p>
          </div>
        </div>

        <div className="my-8 lg:my-0 space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono-tech">
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            OPERATOR IDENTITY & CLEARANCE GATE
          </div>

          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
            Mission-Critical Supply Chain Coordination.
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Authenticate to access live disaster telemetry, hazard-avoiding fleet routing,
            regional supplier inventories, and real-time multi-agent dispatch orchestration.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <FeatureTile
              icon={<ShieldCheck className="w-4 h-4 text-emerald-400" />}
              title="Google OAuth Verification"
              desc="Verified operator session via Supabase Auth."
            />
            <FeatureTile
              icon={<Terminal className="w-4 h-4 text-cyan-400" />}
              title="4-Agent AI Network"
              desc="WEATHER, SUPPLY, ROUTE & COMMAND agents synced."
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-slate-500 pt-4 border-t border-[#1F2937]">
          <span>SUPABASE AUTH · TLS 1.3 ENCRYPTED</span>
          <span className={isSupabaseConfigured ? 'text-emerald-400' : 'text-amber-400'}>
            {isSupabaseConfigured ? '● SUPABASE CONNECTED' : '● LOCAL DEMO MODE'}
          </span>
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="lg:w-1/2 p-6 sm:p-10 flex items-center justify-center">
        <div className="w-full max-w-md bg-[#111827]/95 border border-[#1F2937] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-5">
          {/* Tabs: Sign In / Create Account */}
          <div className="flex items-center justify-between border-b border-[#1F2937] pb-3">
            <div>
              <h3 className="text-lg font-display font-bold text-white">
                {authMode === 'signin' ? 'Operator Sign In' : 'Register Operator'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {authMode === 'signin'
                  ? 'Verify with Google or your command credentials'
                  : 'Create an authenticated command center account'}
              </p>
            </div>
            <div className="flex bg-[#090D16] p-0.5 rounded-lg border border-[#1F2937] text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  authMode === 'signin'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                  authMode === 'signup'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          {/* Alerts */}
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/35 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* Google OAuth Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm shadow-md transition-all cursor-pointer disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
            ) : (
              <GoogleLogo />
            )}
            <span>
              {googleLoading ? 'Redirecting to Google...' : 'Continue with Google Verification'}
            </span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#1F2937]" />
            <span className="shrink mx-3 text-[10px] font-mono-tech uppercase tracking-wider text-slate-500">
              or with email credentials
            </span>
            <div className="flex-grow border-t border-[#1F2937]" />
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleEmailAuth} className="space-y-3.5 text-xs">
            {authMode === 'signup' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Operator Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Cmdr. Priya Sharma"
                  className="w-full bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded-lg px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@aegisrelief.org"
                  className="w-full bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded-lg pl-9 pr-3 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-300 mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded-lg pl-9 pr-9 py-2 text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs shadow-[0_0_18px_rgba(6,182,212,0.3)] transition-all cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>
                    {authMode === 'signin' ? 'Authenticate & Enter Command' : 'Create Operator Account'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Local Demo Access */}
          <div className="pt-3 border-t border-[#1F2937] flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onDemoEnter('demo.operator@aegisrelief.ai')}
              className="w-full py-2 px-3 rounded-lg bg-[#090D16] hover:bg-[#161F30] text-slate-300 hover:text-cyan-300 border border-[#1F2937] hover:border-cyan-500/40 text-xs font-medium transition-colors cursor-pointer"
            >
              Bypass to Guest Operator Mode (Instant Preview)
            </button>
            <p className="text-[10px] text-slate-500 text-center leading-relaxed">
              For Google Sign-In, enable <span className="text-slate-300">Google</span> under
              Supabase Dashboard → Authentication → Providers and add{' '}
              <span className="font-mono-tech text-cyan-400">http://localhost:5173</span> to Redirect URLs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const FeatureTile: React.FC<{ icon: React.ReactNode; title: string; desc: string }> = ({
  icon,
  title,
  desc,
}) => (
  <div className="bg-[#111827] border border-[#1F2937] rounded-lg p-3 space-y-1">
    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
      {icon}
      <span>{title}</span>
    </div>
    <p className="text-[11px] text-slate-400 leading-snug">{desc}</p>
  </div>
);

const GoogleLogo: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);
