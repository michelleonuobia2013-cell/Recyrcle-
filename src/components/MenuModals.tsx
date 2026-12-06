import React, { useEffect, useState } from 'react';
import {
  ACHIEVEMENTS_CATALOG,
  type CharacterCustomization,
  type GameSaveState,
  type GameSettings,
  type MapId,
  type RoomSummary,
} from '../game/types';
import { MAPS_DATA } from '../game/mapsData';
import { computeInventoryWeight } from '../game/puzzlesAndEndings';

export type MenuPanelType =
  | 'maps'
  | 'character'
  | 'inventory'
  | 'achievements'
  | 'settings'
  | 'multiplayer'
  | null;

const MAP_ARTWORK: Record<MapId, string> = {
  mansion: '/assets/aistudio/1796556651274_9f14647b.jpg',
  maze: '/assets/aistudio/1796556651598_2578ce6c.jpg',
  underground: '/assets/aistudio/1796555601264_0bdb62a4.jpg',
  room316: '/assets/aistudio/1796556663971_9e910156.jpg',
  changer: '/assets/aistudio/1796556666744_1515f769.jpg',
  unknown: '/assets/aistudio/1796556668748_beb64e08.jpg',
};

interface MenuModalsProps {
  activePanel: MenuPanelType;
  onClose: () => void;
  save: GameSaveState;
  settings: GameSettings;
  customization: CharacterCustomization;
  authToken: string | null;
  activeRoomCode: string | null;
  mpStatus: string;
  micTestLevel: number;
  onUpdateSettings: (next: GameSettings) => void;
  onRequestMicToggle: (enable: boolean) => Promise<boolean>;
  onUpdateCustomization: (next: CharacterCustomization) => void;
  onTravelToMap: (mapId: MapId) => void;
  onDropItem: (itemId: string) => void;
  onJoinRoom: (code: string) => void;
  onOpenAuth: () => void;
}

export const MenuModals: React.FC<MenuModalsProps> = ({
  activePanel,
  onClose,
  save,
  settings,
  customization,
  authToken,
  activeRoomCode,
  mpStatus,
  micTestLevel,
  onUpdateSettings,
  onRequestMicToggle,
  onUpdateCustomization,
  onTravelToMap,
  onDropItem,
  onJoinRoom,
  onOpenAuth,
}) => {
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [inviteCode, setInviteCode] = useState('');
  const [mpError, setMpError] = useState('');
  const [localCust, setLocalCust] = useState(customization);
  const [micBusy, setMicBusy] = useState(false);

  useEffect(() => {
    setLocalCust(customization);
  }, [customization]);

  useEffect(() => {
    if (activePanel === 'multiplayer') {
      fetch('/api/rooms')
        .then((r) => r.json())
        .then((d) => setRooms(d.rooms || []))
        .catch(() => setRooms([]));
    }
  }, [activePanel]);

  if (!activePanel) return null;

  const createRoom = async (isPrivate: boolean) => {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setMpError('');
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isPrivate, mapId: save.currentMap }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMpError(data.error || 'Could not create room.');
        return;
      }
      onJoinRoom(data.room.code);
      onClose();
    } catch {
      setMpError('Server connection failed.');
    }
  };

  const joinByCode = async (mode: 'private' | 'public', codeArg?: string) => {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setMpError('');
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ mode, code: codeArg || inviteCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMpError(data.error || 'Could not join room.');
        return;
      }
      onJoinRoom(data.room.code);
      onClose();
    } catch {
      setMpError('Server connection failed.');
    }
  };

  const totalWeight = computeInventoryWeight(save.inventory);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] overflow-y-auto border border-[#e6e1d6]/20 bg-[#0e1312] text-[#e6e1d6] p-6 md:p-8">
        <div className="flex items-center justify-between border-b border-[#e6e1d6]/12 pb-4 mb-6">
          <h2 className="font-display text-2xl md:text-3xl tracking-wide capitalize">
            {activePanel === 'multiplayer'
              ? 'Cooperative Exploration & Matchmaking'
              : activePanel === 'maps'
                ? 'Worlds & Dimensions'
                : activePanel === 'character'
                  ? 'Character Profile'
                  : activePanel === 'inventory'
                    ? 'Satchel & Artifacts'
                    : activePanel === 'achievements'
                      ? 'Estate Achievements'
                      : 'Settings & Accessibility'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs uppercase tracking-wider border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60"
          >
            Close
          </button>
        </div>

        {/* MAPS PANEL */}
        {activePanel === 'maps' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(Object.keys(MAPS_DATA) as MapId[]).map((mid) => {
              const m = MAPS_DATA[mid];
              return (
                <div
                  key={mid}
                  className="border border-[#e6e1d6]/15 bg-[#121716] flex flex-col overflow-hidden"
                >
                  <div className="relative h-36 bg-[#090c0b] overflow-hidden">
                    <img
                      src={MAP_ARTWORK[mid]}
                      alt={m.title}
                      className="w-full h-full object-cover opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121716] via-transparent to-transparent" />
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-[#9aa09b]">
                        {m.yearTag} · {m.subtitle}
                      </p>
                      <h3 className="font-display text-xl mt-1">{m.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onTravelToMap(mid);
                        onClose();
                      }}
                      className="w-full py-2 text-xs uppercase tracking-[0.14em] border border-[#8c1d1d] bg-[#8c1d1d]/25 hover:bg-[#8c1d1d]/55 text-[#e6e1d6]"
                    >
                      Enter {mid === 'mansion' ? 'Mansion' : m.title.replace(/^Map \d:\s*/, '')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* MULTIPLAYER PANEL */}
        {activePanel === 'multiplayer' && (
          <div className="space-y-6">
            {!authToken && (
              <div className="border border-[#8c1d1d] bg-[#8c1d1d]/15 p-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  Online cooperative rooms require an Estate Account so friends and room states stay synchronized.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-4 py-2 text-xs uppercase tracking-wider border border-[#b91c1c] bg-[#8c1d1d]/40 hover:bg-[#8c1d1d]/70"
                >
                  Sign In / Register
                </button>
              </div>
            )}

            {activeRoomCode && (
              <div className="border border-[#e6e1d6]/25 bg-[#121716] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-[#9aa09b] uppercase tracking-wider">Active Co-op Session</p>
                  <p className="font-mono-tabular text-lg text-[#e6e1d6] mt-0.5">
                    Room Code: {activeRoomCode} · {mpStatus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(activeRoomCode)}
                  className="px-3 py-1.5 text-xs border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60"
                >
                  Copy Invite Code
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-[#e6e1d6]/15 bg-[#121716] p-5 space-y-3">
                <h3 className="font-display text-xl">Host Cooperative Room</h3>
                <p className="text-xs text-[#9aa09b]">
                  Synchronizes doors, NPC locations, blackouts, and divergent mirror reflections across players.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => createRoom(true)}
                    className="px-4 py-2 text-xs uppercase tracking-wider border border-[#8c1d1d] bg-[#8c1d1d]/30 hover:bg-[#8c1d1d]/60"
                  >
                    Create Private Room
                  </button>
                  <button
                    type="button"
                    onClick={() => createRoom(false)}
                    className="px-4 py-2 text-xs uppercase tracking-wider border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60"
                  >
                    Create Public Room
                  </button>
                </div>
              </div>

              <div className="border border-[#e6e1d6]/15 bg-[#121716] p-5 space-y-3">
                <h3 className="font-display text-xl">Join or Matchmake</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="6-CHAR CODE"
                    maxLength={8}
                    className="flex-1 bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm font-mono-tabular uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => joinByCode('private')}
                    className="px-4 py-2 text-xs uppercase tracking-wider border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60"
                  >
                    Join Code
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => joinByCode('public')}
                  className="w-full py-2 text-xs uppercase tracking-wider border border-[#8c1d1d] bg-[#8c1d1d]/25 hover:bg-[#8c1d1d]/55"
                >
                  Quick Public Matchmaking
                </button>
              </div>
            </div>

            {mpError && (
              <p className="text-xs text-[#ef4444] border border-[#8c1d1d] bg-[#8c1d1d]/15 px-3 py-2">
                {mpError}
              </p>
            )}

            <div className="border-t border-[#e6e1d6]/10 pt-4">
              <h4 className="text-xs uppercase tracking-wider text-[#9aa09b] mb-3">
                Open Public Rooms ({rooms.length})
              </h4>
              {rooms.length === 0 ? (
                <p className="text-sm text-[#9aa09b]">No public rooms open yet. Create one or click Quick Public Matchmaking.</p>
              ) : (
                <div className="space-y-2">
                  {rooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between border border-[#e6e1d6]/15 bg-[#121716] px-4 py-2.5"
                    >
                      <div className="text-sm">
                        <span className="font-mono-tabular">{r.code}</span>
                        <span className="mx-2 text-[#9aa09b]">·</span>
                        <span>Host: {r.hostUsername}</span>
                        <span className="mx-2 text-[#9aa09b]">·</span>
                        <span className="text-[#9aa09b]">{r.playerCount}/{r.maxPlayers} players</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => joinByCode('private', r.code)}
                        className="px-3 py-1 text-xs uppercase border border-[#8c1d1d] hover:bg-[#8c1d1d]/40"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CHARACTER PANEL */}
        {activePanel === 'character' && (
          <div className="space-y-4 max-w-lg">
            <div>
              <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="cust-name">
                Spoken Name (Used by the Mansion’s Name Caller)
              </label>
              <input
                id="cust-name"
                type="text"
                value={localCust.displayName}
                onChange={(e) => setLocalCust({ ...localCust, displayName: e.target.value })}
                className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="cust-arch">
                Role
              </label>
              <select
                id="cust-arch"
                value={localCust.archetype}
                onChange={(e) =>
                  setLocalCust({
                    ...localCust,
                    archetype: e.target.value as CharacterCustomization['archetype'],
                  })
                }
                className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-3 py-2 text-sm"
              >
                <option value="sibling">Mary’s Sister</option>
                <option value="investigator">Estate Investigator</option>
                <option value="archivist">1945 Archivist</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="cust-coat">
                  Coat Color
                </label>
                <input
                  id="cust-coat"
                  type="color"
                  value={localCust.coatColor}
                  onChange={(e) => setLocalCust({ ...localCust, coatColor: e.target.value })}
                  className="w-full h-10 bg-[#0b0e0d] border border-[#e6e1d6]/20 p-1"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="cust-lantern">
                  Torch Glass Tint
                </label>
                <input
                  id="cust-lantern"
                  type="color"
                  value={localCust.lanternTint}
                  onChange={(e) => setLocalCust({ ...localCust, lanternTint: e.target.value })}
                  className="w-full h-10 bg-[#0b0e0d] border border-[#e6e1d6]/20 p-1"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateCustomization(localCust);
                onClose();
              }}
              className="px-5 py-2.5 text-xs uppercase tracking-wider border border-[#8c1d1d] bg-[#8c1d1d]/35 hover:bg-[#8c1d1d]/65"
            >
              Save Character Appearance
            </button>
          </div>
        )}

        {/* INVENTORY PANEL */}
        {activePanel === 'inventory' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#9aa09b] border-b border-[#e6e1d6]/10 pb-3">
              <span>Carried Weight: <strong className="font-mono-tabular text-[#e6e1d6]">{totalWeight} kg</strong></span>
              <span>{totalWeight > 6 ? 'Heavy load slows stride' : 'Stride unencumbered'}</span>
            </div>
            {save.inventory.length === 0 ? (
              <p className="text-sm text-[#9aa09b] py-6">
                Your satchel is empty. Search cupboards, wash-tubs, stoves, and chambers to recover 1945 objects.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {save.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="border border-[#e6e1d6]/15 bg-[#121716] p-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono-tabular text-[#9aa09b]">
                        {item.category} · {item.weight} kg {item.year ? `· ${item.year}` : ''}
                      </p>
                      <h4 className="font-display text-lg mt-0.5">{item.name}</h4>
                      <p className="text-xs text-[#9aa09b] mt-1">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDropItem(item.id)}
                      className="px-2.5 py-1 text-[11px] uppercase border border-[#e6e1d6]/20 hover:border-[#8c1d1d]"
                    >
                      Drop
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ACHIEVEMENTS PANEL */}
        {activePanel === 'achievements' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ACHIEVEMENTS_CATALOG.map((ach) => {
              const unlocked = save.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`border p-4 ${
                    unlocked
                      ? 'border-[#8c1d1d] bg-[#8c1d1d]/15'
                      : 'border-[#e6e1d6]/12 bg-[#121716] opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-lg">{ach.title}</h4>
                    <span className="text-[11px] font-mono-tabular uppercase">
                      {unlocked ? 'Unlocked' : 'Sealed'}
                    </span>
                  </div>
                  <p className="text-xs text-[#9aa09b] mt-1">{ach.description}</p>
                </div>
              );
            })}
          </div>
        )}

        {/* SETTINGS PANEL */}
        {activePanel === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-4">
              <h3 className="font-display text-xl border-b border-[#e6e1d6]/10 pb-2">Audio & Voice</h3>
              <label className="block">
                <span className="flex justify-between text-xs text-[#9aa09b] mb-1">
                  <span>Master Volume</span>
                  <span className="font-mono-tabular">{Math.round(settings.masterVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, masterVolume: Number(e.target.value) })
                  }
                  className="w-full accent-[#8c1d1d]"
                />
              </label>

              <label className="block">
                <span className="flex justify-between text-xs text-[#9aa09b] mb-1">
                  <span>Music & Banshee Effects</span>
                  <span className="font-mono-tabular">{Math.round(settings.musicEffectsVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.musicEffectsVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, musicEffectsVolume: Number(e.target.value) })
                  }
                  className="w-full accent-[#8c1d1d]"
                />
              </label>

              <label className="block">
                <span className="flex justify-between text-xs text-[#9aa09b] mb-1">
                  <span>Voice & Name Caller Volume</span>
                  <span className="font-mono-tabular">{Math.round(settings.voiceVolume * 100)}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.voiceVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, voiceVolume: Number(e.target.value) })
                  }
                  className="w-full accent-[#8c1d1d]"
                />
              </label>

              <div className="border border-[#e6e1d6]/15 bg-[#121716] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium">Microphone Permission (Optional)</p>
                    <p className="text-[11px] text-[#9aa09b]">
                      Strictly off unless enabled here. Used for proximity voice chat & whisper detection.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={micBusy}
                    onClick={async () => {
                      setMicBusy(true);
                      const granted = await onRequestMicToggle(!settings.microphoneEnabled);
                      onUpdateSettings({ ...settings, microphoneEnabled: granted });
                      setMicBusy(false);
                    }}
                    className={`px-3 py-1.5 text-xs uppercase border ${
                      settings.microphoneEnabled
                        ? 'border-[#8c1d1d] bg-[#8c1d1d]/35'
                        : 'border-[#e6e1d6]/25'
                    }`}
                  >
                    {settings.microphoneEnabled ? 'Revoke Mic' : 'Enable Mic'}
                  </button>
                </div>
                {settings.microphoneEnabled && (
                  <div className="h-1.5 w-full bg-[#0b0e0d] border border-[#e6e1d6]/10">
                    <div
                      className="h-full bg-[#8c1d1d] transition-all duration-75"
                      style={{ width: `${Math.min(100, Math.round(micTestLevel * 350))}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-display text-xl border-b border-[#e6e1d6]/10 pb-2">
                Camera, Atmosphere & Controls
              </h3>

              <div>
                <span className="block text-xs text-[#9aa09b] mb-1">Camera Perspective</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['first-person', 'omniscient'] as const).map((cam) => (
                    <button
                      key={cam}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, cameraMode: cam })}
                      className={`py-2 text-xs uppercase border ${
                        settings.cameraMode === cam
                          ? 'border-[#8c1d1d] bg-[#8c1d1d]/30'
                          : 'border-[#e6e1d6]/15 text-[#9aa09b]'
                      }`}
                    >
                      {cam === 'first-person' ? 'First-Person' : 'Omniscient POV'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs text-[#9aa09b] mb-1">Atmospheric Theme</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['dark-shade', 'Dark Shade'],
                      ['complete-darkness', 'Darkness'],
                      ['red-light', 'Red Light'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, theme: val })}
                      className={`py-2 text-xs border ${
                        settings.theme === val
                          ? 'border-[#8c1d1d] bg-[#8c1d1d]/30'
                          : 'border-[#e6e1d6]/15 text-[#9aa09b]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="set-gfx">
                    Graphics Quality
                  </label>
                  <select
                    id="set-gfx"
                    value={settings.graphicsQuality}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphicsQuality: e.target.value as GameSettings['graphicsQuality'],
                      })
                    }
                    className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-2.5 py-2 text-xs"
                  >
                    <option value="low">Low (Battery)</option>
                    <option value="medium">Medium</option>
                    <option value="high">High (Shadows & PBR)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#9aa09b] mb-1" htmlFor="set-touch">
                    Landscape Touch Pad
                  </label>
                  <select
                    id="set-touch"
                    value={settings.touchControlsMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        touchControlsMode: e.target.value as GameSettings['touchControlsMode'],
                      })
                    }
                    className="w-full bg-[#0b0e0d] border border-[#e6e1d6]/20 px-2.5 py-2 text-xs"
                  >
                    <option value="auto">Auto (Touch Devices)</option>
                    <option value="always">Always Show</option>
                    <option value="off">Off (Keyboard/Mouse)</option>
                  </select>
                </div>
              </div>

              <label className="block">
                <span className="flex justify-between text-xs text-[#9aa09b] mb-1">
                  <span>Camera Sensitivity</span>
                  <span className="font-mono-tabular">{settings.cameraSensitivity.toFixed(1)}x</span>
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.cameraSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-[#8c1d1d]"
                />
              </label>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.safeMode}
                    onChange={(e) => onUpdateSettings({ ...settings, safeMode: e.target.checked })}
                    className="accent-[#8c1d1d]"
                  />
                  <span>Safe Mode (Soften sudden scares)</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.highContrastPrompts}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, highContrastPrompts: e.target.checked })
                    }
                    className="accent-[#8c1d1d]"
                  />
                  <span>High-Contrast Prompts</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
