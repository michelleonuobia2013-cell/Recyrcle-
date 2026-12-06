import React, { useState } from 'react';
import type { LoreFragment } from '../game/itemsAndLore';
import type { DialogueChoice, DialogueNode } from '../game/npcSystem';
import { evaluateChemicalMix, type EndingOutcome, type ReagentId } from '../game/puzzlesAndEndings';
import type { GameSaveState, NpcId } from '../game/types';

export type ActiveWorldModal =
  | { type: 'dialogue'; npcId: NpcId; node: DialogueNode; lastReply?: string }
  | { type: 'lore'; fragment: LoreFragment }
  | { type: 'chem_bench' }
  | { type: 'elevator_dial' }
  | { type: 'activity'; kind: 'stove' | 'wash_tub' | 'cleaning_spot'; message: string }
  | null;

interface WorldModalsProps {
  modal: ActiveWorldModal;
  save: GameSaveState;
  onClose: () => void;
  onSelectDialogue: (npcId: NpcId, choice: DialogueChoice) => void;
  onChemicalResult: (success: boolean, message: string, effect: string) => void;
  onSelectChangerUniverse: (dest: number) => void;
}

const REAGENT_OPTIONS: { id: ReagentId; label: string }[] = [
  { id: 'reagent_aether', label: 'Aether Salt' },
  { id: 'reagent_rain', label: 'Distilled Rain' },
  { id: 'reagent_cinnabar', label: 'Cinnabar Tincture' },
  { id: 'reagent_phosphor', label: 'Phosphor Ash' },
];

const UNIVERSE_DESTINATIONS = [
  { num: 1945, label: '1945 · Archive Echo' },
  { num: 1, label: '01 · Inverted Stairwell' },
  { num: 7, label: '07 · Ash Garden' },
  { num: 13, label: '13 · Red Mist Rooftop' },
  { num: 45, label: '45 · Frozen Dining Hall' },
  { num: 0, label: '00 · Silent Dawn' },
];

export const WorldModals: React.FC<WorldModalsProps> = ({
  modal,
  save,
  onClose,
  onSelectDialogue,
  onChemicalResult,
  onSelectChangerUniverse,
}) => {
  const [selectedReagents, setSelectedReagents] = useState<ReagentId[]>([]);
  const [chemMessage, setChemMessage] = useState('');

  if (!modal) return null;

  const toggleReagent = (id: ReagentId) => {
    setChemMessage('');
    setSelectedReagents((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg border border-[#e6e1d6]/25 bg-[#0e1312] text-[#e6e1d6] p-6 space-y-4">
        {modal.type === 'dialogue' && (
          <>
            <div className="border-b border-[#e6e1d6]/12 pb-3 flex items-start justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-[#8c1d1d]">
                  {modal.node.npcRole}
                </p>
                <h3 className="font-display text-2xl mt-0.5">{modal.node.npcName}</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 text-xs border border-[#e6e1d6]/20"
              >
                Leave
              </button>
            </div>

            <p className="text-sm leading-relaxed text-[#e6e1d6]/90">
              “{modal.lastReply || modal.node.greeting}”
            </p>

            <div className="space-y-2 pt-2">
              {modal.node.choices.map((c, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectDialogue(modal.npcId, c)}
                  className="w-full text-left px-3.5 py-2.5 text-xs border border-[#e6e1d6]/18 hover:border-[#8c1d1d] bg-[#121716] transition-colors"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </>
        )}

        {modal.type === 'lore' && (
          <>
            <div className="border-b border-[#e6e1d6]/12 pb-3 flex items-start justify-between">
              <div>
                <p className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#f5d08a]">
                  {modal.fragment.year} · {modal.fragment.source}
                </p>
                <h3 className="font-display text-2xl mt-1">{modal.fragment.title}</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 text-xs border border-[#e6e1d6]/20"
              >
                Close
              </button>
            </div>
            <p className="text-sm leading-relaxed italic text-[#e6e1d6]/90">
              {modal.fragment.text}
            </p>
          </>
        )}

        {modal.type === 'activity' && (
          <>
            <h3 className="font-display text-2xl">
              {modal.kind === 'stove'
                ? '1945 Cast-Iron Hearth'
                : modal.kind === 'wash_tub'
                  ? 'Copper Laundry Tub'
                  : 'Gothic Dining Hall'}
            </h3>
            <p className="text-sm leading-relaxed text-[#e6e1d6]/90">{modal.message}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs uppercase tracking-wider border border-[#8c1d1d] bg-[#8c1d1d]/30"
            >
              Continue
            </button>
          </>
        )}

        {modal.type === 'chem_bench' && (
          <>
            <div className="flex items-start justify-between border-b border-[#e6e1d6]/12 pb-3">
              <div>
                <p className="text-[11px] font-mono-tabular uppercase text-[#9aa09b]">
                  Map 2: The Underground · 1945 Condenser
                </p>
                <h3 className="font-display text-2xl mt-0.5">Reagent Calibration</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 text-xs border border-[#e6e1d6]/20"
              >
                Step Back
              </button>
            </div>

            <p className="text-xs text-[#9aa09b]">
              Select exactly 3 reagents to stabilize the 1945 condenser. Incorrect mixes cause containment effects.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {REAGENT_OPTIONS.map((r) => {
                const picked = selectedReagents.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleReagent(r.id)}
                    className={`py-2.5 px-3 text-xs border text-left ${
                      picked
                        ? 'border-[#8c1d1d] bg-[#8c1d1d]/30 text-[#e6e1d6]'
                        : 'border-[#e6e1d6]/18 bg-[#121716] text-[#9aa09b]'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            {chemMessage && (
              <p className="text-xs border border-[#e6e1d6]/20 bg-[#121716] p-3">{chemMessage}</p>
            )}

            <button
              type="button"
              onClick={() => {
                const res = evaluateChemicalMix(selectedReagents);
                setChemMessage(res.message);
                onChemicalResult(res.success, res.message, res.effect);
              }}
              className="w-full py-2.5 text-xs uppercase tracking-wider border border-[#8c1d1d] bg-[#8c1d1d]/35 hover:bg-[#8c1d1d]/65"
            >
              Distill Solution ({selectedReagents.length}/3)
            </button>
          </>
        )}

        {modal.type === 'elevator_dial' && (
          <>
            <div className="flex items-start justify-between border-b border-[#e6e1d6]/12 pb-3">
              <div>
                <p className="text-[11px] font-mono-tabular uppercase text-[#8c1d1d]">
                  Map 4: The Changer · Rooftop Lift
                </p>
                <h3 className="font-display text-2xl mt-0.5">Select Destination Frequency</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 text-xs border border-[#e6e1d6]/20"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-[#9aa09b]">
              Current frequency: <span className="font-mono-tabular text-[#e6e1d6]">{String(save.changerDestination).padStart(2, '0')}</span>. Watch the clocktower hands above to recognize your original universe.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {UNIVERSE_DESTINATIONS.map((u) => (
                <button
                  key={u.num}
                  type="button"
                  onClick={() => {
                    onSelectChangerUniverse(u.num);
                    onClose();
                  }}
                  className={`py-2.5 px-3 text-xs border text-left font-mono-tabular ${
                    save.changerDestination === u.num
                      ? 'border-[#8c1d1d] bg-[#8c1d1d]/35'
                      : 'border-[#e6e1d6]/18 bg-[#121716]'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

interface PauseAndEndingModalProps {
  mode: 'paused' | 'gameover';
  ending: EndingOutcome | null;
  save: GameSaveState;
  onResume: () => void;
  onSaveNow: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onOpenSettings: () => void;
}

export const PauseAndEndingModal: React.FC<PauseAndEndingModalProps> = ({
  mode,
  ending,
  save,
  onResume,
  onSaveNow,
  onRestart,
  onReturnToTitle,
  onOpenSettings,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-4">
      <div className="w-full max-w-md border border-[#e6e1d6]/22 bg-[#0e1312] text-[#e6e1d6] p-7 space-y-5">
        {mode === 'paused' ? (
          <>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8c1d1d]">Suspended</p>
              <h2 className="font-display text-3xl mt-1">Inside the Mansion</h2>
            </div>

            <div className="grid grid-cols-3 gap-2 border-y border-[#e6e1d6]/12 py-3 text-center">
              <div>
                <span className="block text-[10px] uppercase text-[#9aa09b]">Rooms</span>
                <span className="font-mono-tabular text-lg">{save.visitedRooms.length}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#9aa09b]">1945 Lore</span>
                <span className="font-mono-tabular text-lg">{save.discoveredLoreIds.length}/6</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#9aa09b]">Items</span>
                <span className="font-mono-tabular text-lg">{save.inventory.length}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 text-xs uppercase tracking-[0.16em] border border-[#8c1d1d] bg-[#8c1d1d]/35 hover:bg-[#8c1d1d]/65"
              >
                Resume Exploration
              </button>
              <button
                type="button"
                onClick={onSaveNow}
                className="w-full py-2 text-xs uppercase tracking-wider border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60"
              >
                Save Checkpoint
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full py-2 text-xs uppercase tracking-wider border border-[#e6e1d6]/25 hover:border-[#e6e1d6]/60"
              >
                Settings & POV
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="w-full py-2 text-xs uppercase tracking-wider border border-[#e6e1d6]/15 text-[#9aa09b] hover:text-[#e6e1d6]"
              >
                Return to Main Menu
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#8c1d1d]">
                Consequence Resolved
              </p>
              <h2 className="font-display text-3xl mt-1">{ending?.title || 'Cycle Complete'}</h2>
            </div>
            <p className="text-sm leading-relaxed text-[#e6e1d6]/90">{ending?.epilogue}</p>
            <div className="grid grid-cols-3 gap-2 border-y border-[#e6e1d6]/12 py-3 text-center">
              <div>
                <span className="block text-[10px] uppercase text-[#9aa09b]">1945 Records</span>
                <span className="font-mono-tabular text-lg">{save.discoveredLoreIds.length}/6</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#9aa09b]">Achievements</span>
                <span className="font-mono-tabular text-lg">{save.unlockedAchievements.length}</span>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-[#9aa09b]">Minutes</span>
                <span className="font-mono-tabular text-lg">
                  {Math.max(1, Math.round(save.playTimeSeconds / 60))}
                </span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="flex-1 py-2.5 text-xs uppercase tracking-[0.16em] border border-[#8c1d1d] bg-[#8c1d1d]/35 hover:bg-[#8c1d1d]/65"
              >
                New Cycle
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="flex-1 py-2.5 text-xs uppercase tracking-wider border border-[#e6e1d6]/25"
              >
                Main Menu
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
