import React, { useMemo, useState } from 'react';
import { Lock, LogIn, ShieldAlert, User as UserIcon, UserPlus } from 'lucide-react';
import { firebaseProjectId, loginWithUsername, registerWithUsername } from '../firebase';
import { CLASS_LIST } from '../game/classes';
import { getSpriteBank } from '../game/sprites';

function formatAuthError(err: unknown): { message: string; needsProviderEnable: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return {
      message:
        'Username & Password sign-in requires the Email/Password provider to be enabled in Firebase Console (Authentication → Sign-in method).',
      needsProviderEnable: true,
    };
  }
  if (code === 'auth/email-already-in-use') {
    return {
      message: 'That username is already taken. Switch to Sign In or choose another username.',
      needsProviderEnable: false,
    };
  }
  if (code === 'auth/invalid-email') {
    return {
      message: 'Username must be 3–16 characters using only letters, numbers, _ or -.',
      needsProviderEnable: false,
    };
  }
  if (code === 'auth/weak-password') {
    return { message: 'Password must be at least 6 characters long.', needsProviderEnable: false };
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/user-not-found' ||
    code === 'auth/wrong-password'
  ) {
    return {
      message: 'Invalid username or password. Please check your credentials.',
      needsProviderEnable: false,
    };
  }
  if (code === 'auth/too-many-requests') {
    return { message: 'Too many attempts. Please wait a moment and try again.', needsProviderEnable: false };
  }
  return { message: msg || 'Authentication failed. Please try again.', needsProviderEnable: false };
}

// Paste your Discord server invite URL below when ready (e.g. 'https://discord.gg/yourcode')
export const DISCORD_INVITE_URL = '';

export const AuthScreen: React.FC = () => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsEnableHelp, setNeedsEnableHelp] = useState(false);
  const [discordNotice, setDiscordNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsEnableHelp(false);

    const cleanUsername = username.trim();
    if (!/^[a-zA-Z0-9_-]{3,16}$/.test(cleanUsername)) {
      setErrorMsg('Username must be 3–16 characters (letters, numbers, _ or - only).');
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    if (mode === 'REGISTER') {
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'REGISTER') {
        await registerWithUsername(cleanUsername, password);
      } else {
        await loginWithUsername(cleanUsername, password);
      }
    } catch (err) {
      const formatted = formatAuthError(err);
      setErrorMsg(formatted.message);
      setNeedsEnableHelp(formatted.needsProviderEnable);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#07090e]/60 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto">
      {/* Top-Left Alpha Build Label */}
      <div className="fixed top-3 left-3 z-40 px-2.5 py-1 bg-[#141722]/90 border border-[#3a425c] text-[11px] font-mono font-semibold tracking-wide text-amber-300 shadow-lg select-none">
        Alpha test 1.0.0
      </div>

      <div className="relative w-full max-w-md bg-[#141722]/95 border border-[#3a425c] p-6 sm:p-7 shadow-2xl space-y-5">
        {/* Top-Right Discord Button */}
        <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-1">
          {DISCORD_INVITE_URL ? (
            <a
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Join our Discord community"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold bg-[#5865F2] hover:bg-[#4752C4] text-white border border-[#7983F5] transition-colors shadow"
            >
              <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              Discord
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setDiscordNotice((v) => !v)}
              title="Join our Discord (Invite link coming soon)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-semibold bg-[#5865F2] hover:bg-[#4752C4] text-white border border-[#7983F5] transition-colors shadow cursor-pointer"
            >
              <svg className="w-3.5 h-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              Discord
            </button>
          )}
          {discordNotice && !DISCORD_INVITE_URL && (
            <div className="px-2 py-1 bg-[#0b0d14] border border-[#5865F2]/70 text-[10px] font-mono text-indigo-200 shadow-lg">
              Discord invite link coming soon!
            </div>
          )}
        </div>

        {/* Branding & Class Sprite Strip */}
        <div className="text-center space-y-3 border-b border-[#252b3d] pb-5 pt-2">
          <div className="flex items-center justify-center gap-2">
            {CLASS_LIST.map((cls) => (
              <div
                key={cls.id}
                className="w-9 h-9 bg-[#0b0d14] border border-[#262c3f] flex items-center justify-center"
              >
                <img
                  src={sprites.dataUrls[`${cls.spritePrefix}_down_0`]}
                  alt={cls.name}
                  className="w-7 h-7 pixelated"
                />
              </div>
            ))}
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Realm of Pixelmancers
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              Sign in or create an account to save your heroes and loot.
            </p>
          </div>
        </div>



        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-[#0c0e15] border border-[#262c3f] p-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('LOGIN');
              setErrorMsg(null);
              setNeedsEnableHelp(false);
            }}
            className={`py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'LOGIN'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode('REGISTER');
              setErrorMsg(null);
              setNeedsEnableHelp(false);
            }}
            className={`py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'REGISTER'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Create Account
          </button>
        </div>

        {/* Error Message */}
        {errorMsg && (
          <div className="bg-red-950/70 border border-red-600/80 p-3 text-xs text-red-100 space-y-1.5">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span className="leading-snug">{errorMsg}</span>
            </div>
            {needsEnableHelp && (
              <div className="text-[11px] font-mono text-amber-200 pl-6">
                Project: {firebaseProjectId} → Authentication → Sign-in method → Email/Password → Enable.
              </div>
            )}
          </div>
        )}

        {/* Username & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="auth-username"
              className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1"
            >
              Username
            </label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                required
                minLength={3}
                maxLength={16}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ShadowKnight"
                className="w-full pl-9 pr-3 py-2 text-sm font-mono text-white bg-[#0b0d14] border border-[#3a425c] focus:border-amber-400 focus:outline-none placeholder:text-slate-600"
              />
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-1">
              3–16 characters (letters, numbers, _ or -)
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'REGISTER' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full pl-9 pr-3 py-2 text-sm font-mono text-white bg-[#0b0d14] border border-[#3a425c] focus:border-amber-400 focus:outline-none placeholder:text-slate-600"
              />
            </div>
          </div>

          {mode === 'REGISTER' && (
            <div>
              <label
                htmlFor="auth-confirm"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full pl-9 pr-3 py-2 text-sm font-mono text-white bg-[#0b0d14] border border-[#3a425c] focus:border-amber-400 focus:outline-none placeholder:text-slate-600"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 text-sm font-semibold bg-amber-500 hover:bg-amber-400 disabled:bg-amber-800 disabled:text-slate-300 text-slate-950 transition-colors cursor-pointer"
          >
            {busy
              ? 'Connecting...'
              : mode === 'REGISTER'
              ? 'Create Account & Enter'
              : 'Sign In to Realm'}
          </button>
        </form>
      </div>
    </div>
  );
};
