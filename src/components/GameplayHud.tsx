import React, { useRef, useState } from 'react';
import type { NearestTarget } from '../engine/RecyrcleRenderer';
import { MAPS_DATA } from '../game/mapsData';
import type { CameraMode, MapId } from '../game/types';

interface GameplayHudProps {
  mapId: MapId;
  roomId: string;
  torchOn: boolean;
  muted: boolean;
  cameraMode: CameraMode;
  nearestTarget: NearestTarget | null;
  showTouchControls: boolean;
  highContrast: boolean;
  activeRoomCode: string | null;
  peerCount: number;
  onToggleTorch: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onOpenInventory: () => void;
  onPause: () => void;
  onInteract: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onTouchLookDelta: (dx: number, dy: number) => void;
}

export const GameplayHud: React.FC<GameplayHudProps> = ({
  mapId,
  roomId,
  torchOn,
  muted,
  cameraMode,
  nearestTarget,
  showTouchControls,
  highContrast,
  activeRoomCode,
  peerCount,
  onToggleTorch,
  onToggleMute,
  onToggleCamera,
  onOpenInventory,
  onPause,
  onInteract,
  onJoystickMove,
  onTouchLookDelta,
}) => {
  const mapDef = MAPS_DATA[mapId];
  const roomName = mapDef.rooms.find((r) => r.id === roomId)?.name || mapDef.title;

  const joyCenter = useRef<{ x: number; y: number } | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const lookTouchRef = useRef<{ x: number; y: number } | null>(null);

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(t.clientX, t.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!joyCenter.current) return;
    const t = e.touches[0];
    updateJoy(t.clientX, t.clientY);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    if (!joyCenter.current) return;
    const maxR = 32;
    let dx = clientX - joyCenter.current.x;
    let dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const handleJoyEnd = () => {
    joyCenter.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Touch-drag camera look zone on right side when touch enabled */}
      {showTouchControls && (
        <div
          className="absolute top-14 right-0 bottom-28 left-1/3 pointer-events-auto"
          onTouchStart={(e) => {
            const t = e.touches[0];
            lookTouchRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            if (!lookTouchRef.current) return;
            const t = e.touches[0];
            onTouchLookDelta(
              (t.clientX - lookTouchRef.current.x) * 1.4,
              (t.clientY - lookTouchRef.current.y) * 1.4
            );
            lookTouchRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={() => {
            lookTouchRef.current = null;
          }}
        />
      )}

      {/* Subtle center crosshair dot */}
      <div
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-[#e6e1d6]/55"
        aria-hidden="true"
      />

      {/* Minimal Top-Left Location */}
      <div className="absolute top-4 left-5 flex flex-col gap-1">
        <span className="font-display text-sm tracking-wide text-[#e6e1d6]/85 drop-shadow">
          {mapDef.title}
        </span>
        <span className="text-[11px] text-[#9aa09b]/85 tracking-wider">
          {roomName}
          {activeRoomCode ? ` · Co-op ${activeRoomCode} (${peerCount})` : ''}
        </span>
      </div>

      {/* Minimal Top-Right Compact Icon Controls */}
      <div className="absolute top-4 right-5 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle Torch"
          title="Torch (F)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleTorch();
          }}
          className={`w-9 h-9 flex items-center justify-center border transition-colors ${
            torchOn
              ? 'border-[#e6e1d6]/45 bg-[#121716]/90 text-[#f5d08a]'
              : 'border-[#e6e1d6]/15 bg-[#0b0e0d]/85 text-[#9aa09b]'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M9 18h6M10 22h4M12 2v3M5 7l2 2M19 7l-2 2M8 14l1-5h6l1 5z" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Switch Camera Perspective"
          title={`Camera: ${cameraMode} (V)`}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCamera();
          }}
          className="w-9 h-9 flex items-center justify-center border border-[#e6e1d6]/20 bg-[#0b0e0d]/85 text-[#e6e1d6]/85 hover:border-[#e6e1d6]/50"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Open Inventory"
          title="Inventory (I)"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenInventory();
          }}
          className="w-9 h-9 flex items-center justify-center border border-[#e6e1d6]/20 bg-[#0b0e0d]/85 text-[#e6e1d6]/85 hover:border-[#e6e1d6]/50"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M5 8h14l-1 12H6L5 8zM9 8V5a3 3 0 0 1 6 0v3" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          title="Mute (M)"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-9 h-9 flex items-center justify-center border border-[#e6e1d6]/20 bg-[#0b0e0d]/85 text-[#e6e1d6]/85 hover:border-[#e6e1d6]/50"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            {muted ? (
              <path d="M16 9l5 6M21 9l-5 6" />
            ) : (
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            )}
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause Game"
          title="Pause (Esc)"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-9 h-9 flex items-center justify-center border border-[#e6e1d6]/20 bg-[#0b0e0d]/85 text-[#e6e1d6]/85 hover:border-[#8c1d1d]"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path d="M9 6v12M15 6v12" />
          </svg>
        </button>
      </div>

      {/* Minimal Interaction Prompt ONLY when directly beside an object or door */}
      {nearestTarget && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onInteract}
            className={`px-4 py-1.5 text-xs tracking-wider border ${
              highContrast
                ? 'bg-[#0b0e0d] border-[#e6e1d6] text-[#ffffff]'
                : 'bg-[#0b0e0d]/90 border-[#e6e1d6]/30 text-[#e6e1d6]'
            }`}
          >
            <span className="font-mono-tabular text-[#f5d08a] mr-2">[E]</span>
            {nearestTarget.label}
          </button>
        </div>
      )}

      {/* Compact Landscape Mobile Controls (Joystick + Action + Torch + Inventory) */}
      {showTouchControls && (
        <>
          <div
            className="absolute bottom-5 left-5 w-24 h-24 rounded-full border border-[#e6e1d6]/20 bg-[#0b0e0d]/55 pointer-events-auto flex items-center justify-center touch-none"
            onTouchStart={handleJoyStart}
            onTouchMove={handleJoyMove}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
            aria-label="Movement Joystick"
          >
            <div
              className="w-9 h-9 rounded-full border border-[#e6e1d6]/55 bg-[#1a201e]/90"
              style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
            />
          </div>

          <div className="absolute bottom-5 right-5 flex items-center gap-2.5 pointer-events-auto">
            <button
              type="button"
              onClick={onOpenInventory}
              aria-label="Mobile Inventory"
              className="w-11 h-11 rounded-full border border-[#e6e1d6]/25 bg-[#0b0e0d]/80 flex items-center justify-center text-[11px]"
            >
              Bag
            </button>
            <button
              type="button"
              onClick={onToggleTorch}
              aria-label="Mobile Torch"
              className="w-11 h-11 rounded-full border border-[#e6e1d6]/25 bg-[#0b0e0d]/80 flex items-center justify-center text-[11px]"
            >
              Light
            </button>
            <button
              type="button"
              onClick={onInteract}
              aria-label="Interact"
              className="w-12 h-12 rounded-full border border-[#8c1d1d] bg-[#8c1d1d]/45 flex items-center justify-center text-xs font-medium"
            >
              Use
            </button>
          </div>
        </>
      )}
    </div>
  );
};
