import React, { useState } from 'react';
import type { CharacterCustomization, UserProfile } from '../game/types';
import { DEFAULT_CUSTOMIZATION } from '../game/types';

interface AuthPanelProps {
  onAuthenticated: (user: UserProfile, token: string) => void;
  onOfflineSolo: (customization: CharacterCustomization) => void;
  onClose?: () => void;
}

const COAT_SWATCHES = [
  { label: 'Obsidian Wool', hex: '#2c302e' },
  { label: 'Crimson Velvet', hex: '#4a1c1c' },
  { label: 'Slate Trench', hex: '#253238' },
  { label: '1945 Sepia', hex: '#3e3328' },
];

const LANTERN_SWATCHES = [
  { label: 'Amber Candle', hex: '#f5d08a' },
  { label: 'Cold Cyan', hex: '#99d9d4' },
  { label: 'Crimson Glass', hex: '#e05348' },
];

export const AuthPanel: React.FC<AuthPanelProps> = ({
  onAuthenticated,
  onOfflineSolo,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('Evelyn');
  const [coatColor, setCoatColor] = useState(DEFAULT_CUSTOMIZATION.coatColor);
  const [lanternTint, setLanternTint] = useState(DEFAULT_CUSTOMIZATION.lanternTint);
  const [archetype, setArchetype] = useState<CharacterCustomization['archetype']>('sibling');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? {
              username,
              email,
              password,
              customization: { displayName: displayName || username, coatColor, lanternTint, archetype },
            }
          : { identifier: email || username, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
      } else {
        onAuthenticated(data.user, data.token);
      }
    } catch {
      setError('Server unreachable. You can continue immediately in Offline Solo mode.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl border border-[#e6e1d6]/20 bg-[#101413] p-6 md:p-8 text-[#e6e1d6] max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[#e6e1d6]/10 pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#8c1d1d]">1945 Estate Registry</p>
            <h2 className="font-display text-2xl mt-1">
              {mode === 'login' ? 'Sign In to Cloud Save & Co-op' : 'Create Estate Profile'}
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs border border-[#e6e1d6]/20 hover:border-[#e6e1d6]/50 text-[#9aa09b] hover:text-[#e6e1d6]"
            >
              Close
            </button>
          )}
        </div>

        <div className="flex gap-2 mt-4 border-b border-[#e6e1d6]/10 pb-3">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`px-4 py-1.5 text-xs uppercase tracking-wider border ${
              mode === 'login'
                ? 'border-[#8c1d1d] bg-[#8c1d1d]/25 text-[#e6e1d6]'
                : 'border-[#e6e1d6]/15 text-[#9aa09b]'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`px-4 py-1.5 text-xs uppercase tracking-wider border ${
              mode === 'register'
                ? 'border-[#8c1d1d] bg-[#8c1d1d]/25 text-[#e6e1d6]'
                : 'border-[#e6e1d6]/15 text-[#9aa09b]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="auth-username">
                Account Username
              </label>
              <input
                id="auth-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. michelle"
                className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm text-[#e6e1d6] focus:outline-none focus:border-[#8c1d1d]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="auth-email">
              {mode === 'login' ? 'Email or Username' : 'Email Address'}
            </label>
            <input
              id="auth-email"
              type={mode === 'register' ? 'email' : 'text'}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm text-[#e6e1d6] focus:outline-none focus:border-[#8c1d1d]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm text-[#e6e1d6] focus:outline-none focus:border-[#8c1d1d]"
            />
          </div>

          <div className="pt-2 border-t border-[#e6e1d6]/10 space-y-3">
            <p className="text-xs uppercase tracking-wider text-[#9aa09b]">
              Character Identity (Called in-world by the Mansion)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="char-name">
                  Character First Name
                </label>
                <input
                  id="char-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={20}
                  className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm text-[#e6e1d6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="char-role">
                  Background
                </label>
                <select
                  id="char-role"
                  value={archetype}
                  onChange={(e) => setArchetype(e.target.value as CharacterCustomization['archetype'])}
                  className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm text-[#e6e1d6]"
                >
                  <option value="sibling">Mary’s Sister</option>
                  <option value="investigator">Estate Investigator</option>
                  <option value="archivist">1945 Archivist</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <div>
                <span className="block text-[#9aa09b] mb-1">Coat</span>
                <div className="flex gap-1.5">
                  {COAT_SWATCHES.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      aria-label={c.label}
                      onClick={() => setCoatColor(c.hex)}
                      className={`w-7 h-7 border ${
                        coatColor === c.hex ? 'border-[#e6e1d6]' : 'border-[#e6e1d6]/20'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-[#9aa09b] mb-1">Lantern Glass</span>
                <div className="flex gap-1.5">
                  {LANTERN_SWATCHES.map((l) => (
                    <button
                      key={l.hex}
                      type="button"
                      title={l.label}
                      aria-label={l.label}
                      onClick={() => setLanternTint(l.hex)}
                      className={`w-7 h-7 border ${
                        lanternTint === l.hex ? 'border-[#e6e1d6]' : 'border-[#e6e1d6]/20'
                      }`}
                      style={{ backgroundColor: l.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#ef4444] border border-[#8c1d1d] bg-[#8c1d1d]/15 px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 text-xs uppercase tracking-[0.16em] bg-[#8c1d1d]/40 hover:bg-[#8c1d1d]/70 border border-[#b91c1c] text-[#e6e1d6] disabled:opacity-50"
            >
              {busy ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Register & Enter'}
            </button>

            <button
              type="button"
              onClick={() =>
                onOfflineSolo({
                  displayName: displayName.trim() || 'Evelyn',
                  coatColor,
                  lanternTint,
                  archetype,
                })
              }
              className="px-4 py-2.5 text-xs uppercase tracking-[0.14em] border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60 text-[#e6e1d6]"
            >
              Play Offline Solo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
