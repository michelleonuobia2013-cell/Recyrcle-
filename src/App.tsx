import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthPanel } from './components/AuthPanel';
import { GameplayHud } from './components/GameplayHud';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu } from './components/MainMenu';
import { MenuModals, type MenuPanelType } from './components/MenuModals';
import {
  PauseAndEndingModal,
  WorldModals,
  type ActiveWorldModal,
} from './components/WorldModals';
import { RecyrcleAudioEngine } from './engine/audioEngine';
import { RecyrcleRenderer, type NearestTarget } from './engine/RecyrcleRenderer';
import {
  createInitialSaveState,
  ITEMS_CATALOG,
  LORE_FRAGMENTS,
} from './game/itemsAndLore';
import {
  advanceLivingMansion,
  findRoomAtPosition,
  resolveDoorDestination,
} from './game/mansionEngine';
import { MAPS_DATA } from './game/mapsData';
import {
  buildNpcDialogue,
  createInitialNpcs,
  tickNpcs,
  type DialogueChoice,
} from './game/npcSystem';
import {
  grantAchievements,
  resolveEnding,
  type EndingOutcome,
} from './game/puzzlesAndEndings';
import {
  DEFAULT_CUSTOMIZATION,
  DEFAULT_SETTINGS,
  type CharacterCustomization,
  type GameSaveState,
  type GameSettings,
  type MapId,
  type NpcId,
  type NpcRuntimeState,
  type RemotePlayerState,
  type UserProfile,
  type Vec3,
} from './game/types';
import { MultiplayerClient } from './utils/multiplayerClient';

const LS_SAVE_KEY = 'recyrcle_offline_save_v1';
const LS_SETTINGS_KEY = 'recyrcle_settings_v1';
const LS_CUST_KEY = 'recyrcle_customization_v1';

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [bootDone, setBootDone] = useState(autostart);
  const [gameState, setGameState] = useState<'title' | 'playing' | 'paused' | 'gameover'>(
    autostart ? 'playing' : 'title'
  );
  const [showAuth, setShowAuth] = useState(false);
  const [offlineMode, setOfflineMode] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  // Bearer token kept strictly in React memory (never persisted to localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [settings, setSettings] = useState<GameSettings>(() =>
    loadLocal(LS_SETTINGS_KEY, DEFAULT_SETTINGS)
  );
  const [customization, setCustomization] = useState<CharacterCustomization>(() =>
    loadLocal(LS_CUST_KEY, DEFAULT_CUSTOMIZATION)
  );
  const [save, setSave] = useState<GameSaveState>(() => {
    try {
      const raw = localStorage.getItem(LS_SAVE_KEY);
      if (raw) return JSON.parse(raw) as GameSaveState;
    } catch {
      // ignore
    }
    return createInitialSaveState();
  });
  const [hasSavedCheckpoint, setHasSavedCheckpoint] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(LS_SAVE_KEY));
    } catch {
      return false;
    }
  });

  const [activeMenuPanel, setActiveMenuPanel] = useState<MenuPanelType>(null);
  const [worldModal, setWorldModal] = useState<ActiveWorldModal>(null);
  const [nearestTarget, setNearestTarget] = useState<NearestTarget | null>(null);
  const [endingOutcome, setEndingOutcome] = useState<EndingOutcome | null>(null);
  const [muted, setMuted] = useState(false);
  const [blackoutActive, setBlackoutActive] = useState(false);
  const [flashbackTone, setFlashbackTone] = useState<'none' | 'sepia' | 'crimson' | 'cold'>('none');
  const [toastText, setToastText] = useState<string | null>(null);
  const [micTestLevel, setMicTestLevel] = useState(0);

  // Multiplayer state
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [mpStatus, setMpStatus] = useState('disconnected');
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const [reflectionSeed, setReflectionSeed] = useState(777);

  // Touch detection
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  useEffect(() => {
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(hasTouch);
  }, []);

  // Refs for stable WebGL & audio lifecycle
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<RecyrcleRenderer | null>(null);
  const audioRef = useRef<RecyrcleAudioEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);
  const npcsRef = useRef<Record<NpcId, NpcRuntimeState>>(createInitialNpcs());
  const saveRef = useRef(save);
  const gameStateRef = useRef(gameState);
  const customizationRef = useRef(customization);
  const settingsRef = useRef(settings);

  saveRef.current = save;
  gameStateRef.current = gameState;
  customizationRef.current = customization;
  settingsRef.current = settings;

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gameState;
    rendererRef.current?.setMode(gameState === 'gameover' ? 'paused' : gameState);
  }, [gameState]);

  useEffect(() => {
    document.body.dataset.pov = settings.cameraMode;
    rendererRef.current?.updateSettings(settings, customization);
  }, [settings, customization]);

  const showSubtleEvent = useCallback((text: string) => {
    setToastText(text);
    window.setTimeout(() => {
      setToastText((prev) => (prev === text ? null : prev));
    }, 3600);
  }, []);

  const persistCheckpoint = useCallback(
    async (nextSave: GameSaveState) => {
      const stamped: GameSaveState = {
        ...nextSave,
        unlockedAchievements: grantAchievements(nextSave),
        updatedAt: new Date().toISOString(),
      };
      setSave(stamped);
      setHasSavedCheckpoint(true);
      try {
        localStorage.setItem(LS_SAVE_KEY, JSON.stringify(stamped));
      } catch {
        // ignore quota
      }
      if (authToken) {
        try {
          await fetch('/api/save', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({ save: stamped }),
          });
        } catch {
          // Offline resilience
        }
      }
    },
    [authToken]
  );

  // Interaction handler called by [E] or mobile Use button
  const handleInteract = useCallback(
    (targetArg?: NearestTarget | null) => {
      const target = targetArg || nearestTarget;
      if (!target || gameStateRef.current !== 'playing') return;

      const audio = audioRef.current;
      audio?.init();
      const cur = saveRef.current;

      if (target.kind === 'door' && target.door) {
        const door = target.door;
        if (
          door.requiresItemId &&
          !cur.inventory.some((i) => i.id === door.requiresItemId)
        ) {
          const needed = ITEMS_CATALOG[door.requiresItemId]?.name || 'a key';
          showSubtleEvent(`Locked. Requires ${needed}.`);
          return;
        }

        const destMap = resolveDoorDestination(cur, door.id, door.targetMap);
        const destDef = MAPS_DATA[destMap];
        const spawn = door.targetSpawn || destDef.spawn;
        audio?.playDoorCreak();

        let nextFlags = { ...cur.consequenceFlags };
        if (cur.currentMap === 'maze' && door.isTrueExit) nextFlags.mazeEscaped = true;
        if (cur.currentMap === 'room316' && door.isTrueExit) nextFlags.room316Escaped = true;

        const nextSave: GameSaveState = {
          ...cur,
          currentMap: destMap,
          currentRoomId: findRoomAtPosition(destMap, spawn),
          playerPos: { ...spawn },
          playerYaw: destDef.spawnYaw,
          consequenceFlags: nextFlags,
        };
        mpRef.current?.sendInteract('change_map', door.id, { mapId: destMap });
        void persistCheckpoint(nextSave);
        return;
      }

      if (target.kind === 'npc' && target.npcId) {
        const npcId = target.npcId;
        const node = buildNpcDialogue(npcId, cur, customizationRef.current.displayName);
        setWorldModal({ type: 'dialogue', npcId, node });
        return;
      }

      if (target.kind === 'prop' && target.prop) {
        const prop = target.prop;

        if (prop.kind === 'chair') {
          rendererRef.current?.toggleSit();
          return;
        }

        if (prop.kind === 'switch') {
          setBlackoutActive((b) => !b);
          audio?.playChimeOrExplosion('pickup');
          return;
        }

        if (prop.kind === 'chem_bench') {
          setWorldModal({ type: 'chem_bench' });
          return;
        }

        if (prop.kind === 'elevator_dial') {
          setWorldModal({ type: 'elevator_dial' });
          return;
        }

        if (prop.loreId && LORE_FRAGMENTS[prop.loreId]) {
          const frag = LORE_FRAGMENTS[prop.loreId];
          audio?.playChimeOrExplosion('chime');
          setFlashbackTone(frag.flashbackTone);
          window.setTimeout(() => setFlashbackTone('none'), 5000);
          const nextLore = Array.from(new Set([...cur.discoveredLoreIds, frag.id]));
          const nextSave = { ...cur, discoveredLoreIds: nextLore };
          void persistCheckpoint(nextSave);
          setWorldModal({ type: 'lore', fragment: frag });
          return;
        }

        if (prop.kind === 'stove' || prop.kind === 'cleaning_spot' || prop.kind === 'wash_tub') {
          audio?.playChimeOrExplosion('pickup');
          let nextInv = [...cur.inventory];
          let nextFlags = { ...cur.consequenceFlags };
          let msg = '';

          if (prop.kind === 'stove') {
            nextFlags.helpedEmilyCook = true;
            if (!nextInv.some((i) => i.id === 'herb_broth_bowl')) {
              nextInv.push(ITEMS_CATALOG.herb_broth_bowl);
            }
            msg = 'You simmered thyme broth on the 1945 cast-iron range. Maid Emily will remember this.';
          } else if (prop.kind === 'cleaning_spot') {
            nextFlags.helpedEmilyClean = true;
            msg = 'You swept decades of dust from the Gothic dining table and straightened the candlesticks.';
          } else {
            nextFlags.washed1945Linens = true;
            if (!nextInv.some((i) => i.id === 'laundry_ledger_1945')) {
              nextInv.push(ITEMS_CATALOG.laundry_ledger_1945);
            }
            msg = 'Cold wash water reveals faded 1945 ink on the linen: "Aether Salt · Distilled Rain · Cinnabar".';
          }

          const emilyMem = {
            ...cur.npcMemories.emily,
            trust: cur.npcMemories.emily.trust + 1,
          };
          const nextSave: GameSaveState = {
            ...cur,
            inventory: nextInv,
            consequenceFlags: nextFlags,
            npcMemories: { ...cur.npcMemories, emily: emilyMem },
          };
          void persistCheckpoint(nextSave);
          setWorldModal({ type: 'activity', kind: prop.kind, message: msg });
          return;
        }

        // Cupboards & Pickups
        if (prop.itemId && ITEMS_CATALOG[prop.itemId]) {
          if (cur.collectedItemIds.includes(prop.itemId)) {
            showSubtleEvent('The drawer is empty.');
            return;
          }
          const item = ITEMS_CATALOG[prop.itemId];
          audio?.playChimeOrExplosion('pickup');
          const nextFlags = { ...cur.consequenceFlags };
          if (prop.kind === 'cupboard') {
            nextFlags.itemsTakenFromEmily += 1;
          }
          const nextSave: GameSaveState = {
            ...cur,
            inventory: [...cur.inventory, item],
            collectedItemIds: [...cur.collectedItemIds, item.id],
            consequenceFlags: nextFlags,
          };
          mpRef.current?.sendInteract('collect_item', item.id);
          void persistCheckpoint(nextSave);
          showSubtleEvent(`Recovered: ${item.name}`);
        }
      }
    },
    [nearestTarget, persistCheckpoint, showSubtleEvent]
  );

  // Initialize Three.js Renderer + Audio Engine once!
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const audio = new RecyrcleAudioEngine();
    audioRef.current = audio;

    const renderer = new RecyrcleRenderer(
      mount,
      settingsRef.current,
      customizationRef.current,
      {
        onNearestTarget: (t) => setNearestTarget(t),
        onFootstep: (heavy) => audio.playFootstep(heavy),
        onInteract: (t) => handleInteract(t),
        onPlayerMove: (pos, yaw, stamina) => {
          const cur = saveRef.current;
          const newRoom = findRoomAtPosition(cur.currentMap, pos);
          mpRef.current?.sendMove(cur.currentMap, pos, yaw, cur.torchOn);

          if (newRoom !== cur.currentRoomId) {
            const shift = advanceLivingMansion(
              { ...cur, playerPos: pos, playerYaw: yaw, stamina },
              newRoom,
              Math.floor(cur.playTimeSeconds + pos.x * 7 + pos.z * 13)
            );
            setSave(shift.nextState);
            if (shift.blackoutTriggered) {
              setBlackoutActive(true);
              audio.triggerSilenceDrop(2.4);
              window.setTimeout(() => {
                setBlackoutActive(false);
                setSave((s) => ({
                  ...s,
                  consequenceFlags: {
                    ...s.consequenceFlags,
                    blackoutsSurvived: s.consequenceFlags.blackoutsSurvived + 1,
                  },
                }));
              }, 6500);
            }
          } else {
            saveRef.current = { ...cur, playerPos: pos, playerYaw: yaw, stamina };
          }
        },
      }
    );
    rendererRef.current = renderer;
    renderer.setMode(gameStateRef.current === 'gameover' ? 'paused' : gameStateRef.current);
    renderer.syncState({
      mapId: saveRef.current.currentMap,
      pos: saveRef.current.playerPos,
      yaw: saveRef.current.playerYaw,
      torchOn: saveRef.current.torchOn,
      blackout: false,
      flashbackTone: 'none',
      disorientation: 0,
      changerDestination: saveRef.current.changerDestination,
      hiddenRooms: saveRef.current.hiddenRoomIds,
      collectedIds: saveRef.current.collectedItemIds,
      inventory: saveRef.current.inventory,
      npcs: npcsRef.current,
      remotePlayers: [],
      reflectionSeed: 777,
    });

    return () => {
      renderer.dispose();
      audio.dispose();
      rendererRef.current = null;
      audioRef.current = null;
    };
  }, [handleInteract]);

  // Sync Three.js state & autonomous NPC simulation loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      const cur = saveRef.current;
      const playing = gameStateRef.current === 'playing' && !worldModal && !activeMenuPanel;

      if (playing) {
        const nextTime = cur.playTimeSeconds + 0.25;
        npcsRef.current = tickNpcs(
          npcsRef.current,
          nextTime,
          0.25,
          cur.mansionMood,
          cur.currentMap
        );
        saveRef.current = { ...cur, playTimeSeconds: nextTime };

        // Occasional Living Mansion Name Caller & Banshee Audio
        if (Math.floor(nextTime * 4) % 140 === 95) {
          audioRef.current?.callPlayerName(customizationRef.current.displayName);
        } else if (Math.floor(nextTime * 4) % 110 === 48) {
          audioRef.current?.playBansheeCry((Math.random() - 0.5) * 1.4);
        }
      }

      if (settingsRef.current.microphoneEnabled && audioRef.current) {
        setMicTestLevel(audioRef.current.getMicLevel());
      }

      rendererRef.current?.syncState({
        mapId: cur.currentMap,
        pos: cur.playerPos,
        yaw: cur.playerYaw,
        torchOn: cur.torchOn,
        blackout: blackoutActive,
        flashbackTone,
        disorientation: 0,
        changerDestination: cur.changerDestination,
        hiddenRooms: cur.hiddenRoomIds,
        collectedIds: cur.collectedItemIds,
        inventory: cur.inventory,
        npcs: npcsRef.current,
        remotePlayers,
        reflectionSeed,
      });
    }, 250);

    return () => clearInterval(timer);
  }, [activeMenuPanel, blackoutActive, flashbackTone, reflectionSeed, remotePlayers, worldModal]);

  // Look-away / tab-switch Living Mansion reaction (matching Hollow Ward's signature!)
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && gameStateRef.current === 'playing') {
        document.title = `${customizationRef.current.displayName} — Don't look away`;
      } else {
        document.title = 'RECYRCLE — Nothing is where it belongs';
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Global keyboard shortcuts (Start on Enter/Space, Pause on Esc/P, Torch F, Camera V, Bag I, Mute M)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!bootDone) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }

      if (gameStateRef.current === 'title' && !showAuth && !activeMenuPanel) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          audioRef.current?.init();
          setGameState('playing');
          return;
        }
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (worldModal) {
          setWorldModal(null);
          return;
        }
        if (activeMenuPanel) {
          setActiveMenuPanel(null);
          return;
        }
        if (gameStateRef.current === 'playing') {
          setGameState('paused');
        } else if (gameStateRef.current === 'paused') {
          setGameState('playing');
        }
        return;
      }

      if (gameStateRef.current !== 'playing') return;
      if (e.code === 'KeyF') {
        setSave((s) => ({ ...s, torchOn: !s.torchOn }));
      } else if (e.code === 'KeyV') {
        setSettings((prev) => ({
          ...prev,
          cameraMode: prev.cameraMode === 'first-person' ? 'omniscient' : 'first-person',
        }));
      } else if (e.code === 'KeyI') {
        setActiveMenuPanel((p) => (p === 'inventory' ? null : 'inventory'));
      } else if (e.code === 'KeyM') {
        setMuted((m) => {
          const nm = !m;
          audioRef.current?.setVolumes(
            settingsRef.current.masterVolume,
            settingsRef.current.musicEffectsVolume,
            settingsRef.current.voiceVolume,
            nm,
            settingsRef.current.safeMode
          );
          return nm;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMenuPanel, bootDone, showAuth, worldModal]);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    rendererRef.current?.updateSettings(next, customization);
    audioRef.current?.setVolumes(
      next.masterVolume,
      next.musicEffectsVolume,
      next.voiceVolume,
      muted,
      next.safeMode
    );
  };

  const handleUpdateCustomization = async (next: CharacterCustomization) => {
    setCustomization(next);
    try {
      localStorage.setItem(LS_CUST_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    rendererRef.current?.updateSettings(settings, next);
    if (authToken) {
      try {
        await fetch('/api/profile/customize', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(next),
        });
      } catch {
        // ignore
      }
    }
  };

  const handleJoinRoom = (code: string) => {
    if (!authToken) return;
    mpRef.current?.disconnect();
    setActiveRoomCode(code);
    const client = new MultiplayerClient(authToken, code, {
      onStatus: (st) => setMpStatus(st),
      onSync: (payload) => {
        setRemotePlayers(payload.peers.filter((p) => p.userId !== user?.id));
        setBlackoutActive(payload.blackoutActive);
        setReflectionSeed(payload.reflectionSeed);
      },
      onPeerUpdate: (peer) => {
        if (peer.userId === user?.id) return;
        setRemotePlayers((prev) => {
          const idx = prev.findIndex((p) => p.userId === peer.userId);
          if (idx === -1) return [...prev, peer];
          const copy = [...prev];
          copy[idx] = peer;
          return copy;
        });
      },
      onPeerLeft: (uid) => setRemotePlayers((prev) => prev.filter((p) => p.userId !== uid)),
      onWorldEvent: (ev) => {
        if (ev.byUserId !== user?.id) {
          showSubtleEvent(`${ev.byUsername} interacted with ${ev.targetId}`);
        }
      },
      onBlackout: (active) => setBlackoutActive(active),
      onChat: (m) => showSubtleEvent(`${m.username}: ${m.text}`),
    });
    mpRef.current = client;
  };

  const startNewGame = () => {
    audioRef.current?.init();
    const fresh = createInitialSaveState();
    setEndingOutcome(null);
    setWorldModal(null);
    setActiveMenuPanel(null);
    void persistCheckpoint(fresh);
    setGameState('playing');
  };

  const continueGame = () => {
    audioRef.current?.init();
    setActiveMenuPanel(null);
    setGameState('playing');
  };

  const travelToMap = (mapId: MapId) => {
    audioRef.current?.init();
    const def = MAPS_DATA[mapId];
    const next: GameSaveState = {
      ...save,
      currentMap: mapId,
      currentRoomId: def.rooms[0]?.id || 'foyer',
      playerPos: { ...def.spawn },
      playerYaw: def.spawnYaw,
    };
    void persistCheckpoint(next);
    setGameState('playing');
  };

  const handleSelectDialogue = (npcId: NpcId, choice: DialogueChoice) => {
    const cur = saveRef.current;
    const prevMem = cur.npcMemories[npcId];
    const nextMem = {
      ...prevMem,
      trust: Math.max(-10, Math.min(10, prevMem.trust + choice.trustDelta)),
      conversations: prevMem.conversations + 1,
      promisesMade: choice.promiseTag
        ? Array.from(new Set([...prevMem.promisesMade, choice.promiseTag]))
        : prevMem.promisesMade,
      rememberedEvents: choice.eventTag
        ? Array.from(new Set([...prevMem.rememberedEvents, choice.eventTag]))
        : prevMem.rememberedEvents,
    };

    const nextFlags = { ...cur.consequenceFlags };
    if (choice.setFlag && typeof nextFlags[choice.setFlag] === 'boolean') {
      (nextFlags[choice.setFlag] as boolean) = true;
    }

    const nextInv = [...cur.inventory];
    if (
      choice.grantItemId &&
      ITEMS_CATALOG[choice.grantItemId] &&
      !nextInv.some((i) => i.id === choice.grantItemId)
    ) {
      nextInv.push(ITEMS_CATALOG[choice.grantItemId]);
      audioRef.current?.playChimeOrExplosion('pickup');
    }

    const nextSave: GameSaveState = {
      ...cur,
      inventory: nextInv,
      consequenceFlags: nextFlags,
      npcMemories: { ...cur.npcMemories, [npcId]: nextMem },
    };
    void persistCheckpoint(nextSave);

    // If player promised Mary to return home in Map 5, resolve ending!
    if (choice.setFlag === 'promisedMaryReturn') {
      const outcome = resolveEnding(nextSave.consequenceFlags, nextSave.inventory, nextSave.npcMemories);
      setWorldModal(null);
      setEndingOutcome(outcome);
      setGameState('gameover');
      return;
    }

    const updatedNode = buildNpcDialogue(npcId, nextSave, customization.displayName);
    setWorldModal({ type: 'dialogue', npcId, node: updatedNode, lastReply: choice.reply });
  };

  const showTouchControls =
    settings.touchControlsMode === 'always' ||
    (settings.touchControlsMode === 'auto' && isTouchDevice);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0e0d]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0"
        data-testid="recyrcle-canvas-mount"
      />

      {/* Atmospheric Film Grain & Theme Overlays */}
      <div className="film-grain fixed inset-0 z-10" />
      {settings.theme === 'red-light' && (
        <div className="theme-red-light-overlay fixed inset-0 z-10" />
      )}
      {(settings.theme === 'complete-darkness' || blackoutActive) && (
        <div className="theme-darkness-overlay fixed inset-0 z-10" />
      )}
      {flashbackTone === 'sepia' && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{ backgroundColor: 'rgba(180, 130, 62, 0.16)' }}
        />
      )}

      {/* Boot Logo & 1-100% Loader */}
      {!bootDone && <LoadingScreen onComplete={() => setBootDone(true)} />}

      {/* Main Menu */}
      {bootDone && gameState === 'title' && (
        <MainMenu
          hasSave={hasSavedCheckpoint}
          user={user}
          offlineMode={offlineMode}
          activeRoomCode={activeRoomCode}
          onContinue={continueGame}
          onNewGame={startNewGame}
          onSolo={() => {
            setOfflineMode(true);
            continueGame();
          }}
          onOpenPanel={(p) => setActiveMenuPanel(p)}
          onOpenAuth={() => setShowAuth(true)}
        />
      )}

      {/* Active Gameplay Minimal HUD */}
      {bootDone && gameState === 'playing' && (
        <GameplayHud
          mapId={save.currentMap}
          roomId={save.currentRoomId}
          torchOn={save.torchOn}
          muted={muted}
          cameraMode={settings.cameraMode}
          nearestTarget={nearestTarget}
          showTouchControls={showTouchControls}
          highContrast={settings.highContrastPrompts}
          activeRoomCode={activeRoomCode}
          peerCount={remotePlayers.length + 1}
          onToggleTorch={() => setSave((s) => ({ ...s, torchOn: !s.torchOn }))}
          onToggleMute={() => {
            const nm = !muted;
            setMuted(nm);
            audioRef.current?.setVolumes(
              settings.masterVolume,
              settings.musicEffectsVolume,
              settings.voiceVolume,
              nm,
              settings.safeMode
            );
          }}
          onToggleCamera={() =>
            handleUpdateSettings({
              ...settings,
              cameraMode:
                settings.cameraMode === 'first-person' ? 'omniscient' : 'first-person',
            })
          }
          onOpenInventory={() => setActiveMenuPanel('inventory')}
          onPause={() => setGameState('paused')}
          onInteract={() => handleInteract(nearestTarget)}
          onJoystickMove={(x, y) => rendererRef.current?.setVirtualJoystick(x, y)}
          onTouchLookDelta={(dx, dy) => rendererRef.current?.addLookDelta(dx, dy)}
        />
      )}

      {/* Subtle World Event Notice */}
      {toastText && gameState === 'playing' && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 bg-[#0b0e0d]/90 border border-[#e6e1d6]/25 text-xs text-[#e6e1d6] pointer-events-none">
          {toastText}
        </div>
      )}

      {/* Interactive World Modals (Dialogue, 1945 Flashbacks, Chemistry, Universe Dial) */}
      <WorldModals
        modal={worldModal}
        save={save}
        onClose={() => setWorldModal(null)}
        onSelectDialogue={handleSelectDialogue}
        onChemicalResult={(success, message, effect) => {
          if (success) {
            audioRef.current?.playChimeOrExplosion('chime');
            const token = ITEMS_CATALOG.elevator_token_316;
            const nextInv = save.inventory.some((i) => i.id === token.id)
              ? save.inventory
              : [...save.inventory, token];
            void persistCheckpoint({
              ...save,
              inventory: nextInv,
              consequenceFlags: { ...save.consequenceFlags, chemicalPuzzleSolved: true },
            });
          } else {
            audioRef.current?.playChimeOrExplosion('explosion');
            if (!settings.safeMode) {
              rendererRef.current?.triggerDisorientation(4.0);
            }
            if (effect === 'containment_blast') {
              setBlackoutActive(true);
              window.setTimeout(() => setBlackoutActive(false), 3200);
            }
            void persistCheckpoint({
              ...save,
              moodIntensity: Math.min(100, save.moodIntensity + 14),
              consequenceFlags: {
                ...save.consequenceFlags,
                chemicalBackfires: save.consequenceFlags.chemicalBackfires + 1,
              },
            });
            showSubtleEvent(message);
          }
        }}
        onSelectChangerUniverse={(dest) => {
          audioRef.current?.playChimeOrExplosion('chime');
          const foundOriginal = dest === 0;
          void persistCheckpoint({
            ...save,
            changerDestination: dest,
            consequenceFlags: {
              ...save.consequenceFlags,
              changerOriginalFound: save.consequenceFlags.changerOriginalFound || foundOriginal,
            },
          });
          showSubtleEvent(
            foundOriginal
              ? 'Frequency 00 locked. The clocktower hands tick forward.'
              : `Shifted to Universe ${String(dest).padStart(2, '0')}.`
          );
        }}
      />

      {/* Pause & Ending Modals */}
      {(gameState === 'paused' || gameState === 'gameover') && !activeMenuPanel && (
        <PauseAndEndingModal
          mode={gameState}
          ending={endingOutcome}
          save={save}
          onResume={() => setGameState('playing')}
          onSaveNow={() => {
            void persistCheckpoint(saveRef.current);
            showSubtleEvent('Checkpoint saved.');
          }}
          onRestart={startNewGame}
          onReturnToTitle={() => {
            setEndingOutcome(null);
            setGameState('title');
          }}
          onOpenSettings={() => setActiveMenuPanel('settings')}
        />
      )}

      {/* Main Menu Sub-Panels */}
      <MenuModals
        activePanel={activeMenuPanel}
        onClose={() => setActiveMenuPanel(null)}
        save={save}
        settings={settings}
        customization={customization}
        authToken={authToken}
        activeRoomCode={activeRoomCode}
        mpStatus={mpStatus}
        micTestLevel={micTestLevel}
        onUpdateSettings={handleUpdateSettings}
        onRequestMicToggle={async (enable) => {
          if (!audioRef.current) return false;
          return audioRef.current.setMicrophoneEnabled(enable);
        }}
        onUpdateCustomization={(next) => void handleUpdateCustomization(next)}
        onTravelToMap={travelToMap}
        onDropItem={(itemId) => {
          const item = save.inventory.find((i) => i.id === itemId);
          if (!item) return;
          const next: GameSaveState = {
            ...save,
            inventory: save.inventory.filter((i) => i.id !== itemId),
            droppedItems: [
              ...save.droppedItems,
              { item, mapId: save.currentMap, pos: { ...save.playerPos } },
            ],
          };
          void persistCheckpoint(next);
        }}
        onJoinRoom={handleJoinRoom}
        onOpenAuth={() => setShowAuth(true)}
      />

      {/* Auth / Profile Modal */}
      {showAuth && (
        <AuthPanel
          onAuthenticated={async (u, tok) => {
            setUser(u);
            setAuthToken(tok);
            setOfflineMode(false);
            setCustomization(u.customization);
            setShowAuth(false);
            try {
              const res = await fetch('/api/save', {
                headers: { Authorization: `Bearer ${tok}` },
              });
              if (res.ok) {
                const data = (await res.json()) as { save: GameSaveState | null };
                if (data.save) {
                  setSave(data.save);
                  setHasSavedCheckpoint(true);
                }
              }
            } catch {
              // ignore
            }
          }}
          onOfflineSolo={(cust) => {
            setOfflineMode(true);
            void handleUpdateCustomization(cust);
            setShowAuth(false);
          }}
          onClose={() => setShowAuth(false)}
        />
      )}
    </main>
  );
}
