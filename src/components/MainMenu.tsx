import React from 'react';
import type { UserProfile } from '../game/types';
import type { MenuPanelType } from './MenuModals';
import { RecyrcleLogo } from './RecyrcleLogo';

interface MainMenuProps {
  hasSave: boolean;
  user: UserProfile | null;
  offlineMode: boolean;
  activeRoomCode: string | null;
  onContinue: () => void;
  onNewGame: () => void;
  onSolo: () => void;
  onOpenPanel: (panel: MenuPanelType) => void;
  onOpenAuth: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  hasSave,
  user,
  offlineMode,
  activeRoomCode,
  onContinue,
  onNewGame,
  onSolo,
  onOpenPanel,
  onOpenAuth,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-12 pointer-events-none"
      data-testid="main-menu"
    >
      {/* Left-weighted atmospheric gradient scrim for crisp contrast over the live 3D staircase tour */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(11,14,13,0.92) 0%, rgba(11,14,13,0.68) 44%, rgba(11,14,13,0.18) 100%)',
        }}
      />

      {/* Top row: minimal profile / mode status & account trigger */}
      <div className="relative z-10 flex items-center justify-between gap-4 pointer-events-auto">
        <div className="text-xs tracking-[0.18em] uppercase text-[#9aa09b]">
          <span>Est. 1945</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>
            {user
              ? `Signed in: ${user.username}`
              : offlineMode
                ? 'Offline Solo Mode'
                : 'Unregistered Visitor'}
          </span>
          {activeRoomCode && (
            <>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="text-[#e6e1d6]">Co-op Room {activeRoomCode}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenAuth}
          className="px-3.5 py-1.5 text-xs uppercase tracking-[0.14em] border border-[#e6e1d6]/20 hover:border-[#8c1d1d] bg-[#0b0e0d]/70 text-[#e6e1d6] whitespace-nowrap"
        >
          {user ? 'Switch Account' : 'Account / Login'}
        </button>
      </div>

      {/* Left-third Title Lockup & Menu Actions */}
      <div className="relative z-10 max-w-md space-y-8 pointer-events-auto my-auto">
        <div className="space-y-4">
          <RecyrcleLogo />
          <p className="text-sm md:text-base text-[#9aa09b] leading-relaxed max-w-sm">
            Every exit leads somewhere else. Search the 1945 mansion for your sister Mary—before the house rearranges your way back.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 max-w-xs">
          {hasSave ? (
            <>
              <button
                type="button"
                data-start="true"
                onClick={onContinue}
                className="w-full py-3 px-5 text-left text-xs uppercase tracking-[0.2em] border border-[#8c1d1d] bg-[#8c1d1d]/35 hover:bg-[#8c1d1d]/65 text-[#e6e1d6] transition-colors flex items-center justify-between"
              >
                <span>Continue</span>
                <span className="text-[#9aa09b]">Enter</span>
              </button>
              <button
                type="button"
                onClick={onNewGame}
                className="w-full py-2.5 px-5 text-left text-xs uppercase tracking-[0.18em] border border-[#e6e1d6]/20 bg-[#101413]/85 hover:border-[#e6e1d6]/55 text-[#e6e1d6] transition-colors"
              >
                New Game
              </button>
            </>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onNewGame}
              className="w-full py-3 px-5 text-left text-xs uppercase tracking-[0.2em] border border-[#8c1d1d] bg-[#8c1d1d]/35 hover:bg-[#8c1d1d]/65 text-[#e6e1d6] transition-colors flex items-center justify-between"
            >
              <span>New Game</span>
              <span className="text-[#9aa09b]">Enter</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onSolo}
              className="py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#e6e1d6]/50 text-left"
            >
              Solo
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('multiplayer')}
              className="py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#8c1d1d] text-left"
            >
              Multiplayer
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('maps')}
              className="py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#e6e1d6]/50 text-left"
            >
              Maps
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('character')}
              className="py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#e6e1d6]/50 text-left"
            >
              Character
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('inventory')}
              className="py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#e6e1d6]/50 text-left"
            >
              Inventory
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('achievements')}
              className="py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#e6e1d6]/50 text-left"
            >
              Achievements
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenPanel('settings')}
            className="w-full py-2 px-3 text-xs uppercase tracking-wider border border-[#e6e1d6]/18 bg-[#101413]/80 hover:border-[#e6e1d6]/50 text-left"
          >
            Settings
          </button>
        </div>
      </div>

      {/* Bottom flat control hint line */}
      <div className="relative z-10 text-xs text-[#9aa09b] tracking-wider">
        WASD Move · Drag / Mouse Look · E Interact · F Torch · V Camera · Esc Pause
      </div>
    </div>
  );
};
