import React, { useMemo } from 'react';
import { getSpriteBank } from '../game/sprites';
import { DeathSummary } from '../game/types';

interface DeathModalProps {
  summary: DeathSummary;
  onPlayAgain: () => void;
  onChangeCharacter: () => void;
}

export const DeathModal: React.FC<DeathModalProps> = ({
  summary,
  onPlayAgain,
  onChangeCharacter,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const mins = Math.floor(summary.timeAliveSec / 60);
  const secs = summary.timeAliveSec % 60;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-[2px] p-6">
      <div className="w-full max-w-md bg-[#141722] border border-red-900/80 p-7 shadow-2xl space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-[#0b0d14] border border-[#343b52] flex items-center justify-center shrink-0">
            <img
              src={sprites.dataUrls['prop_grave']}
              alt="Character Grave"
              className="w-12 h-12 pixelated"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-2xl font-bold text-red-400 truncate">
              {summary.username} Has Fallen
            </h2>
            <p className="text-sm text-slate-300 mt-0.5">
              Lv {summary.level} {summary.className} · Slain by{' '}
              <span className="font-semibold text-white">{summary.killedBy}</span> in {summary.zone}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 bg-[#0c0e15] border border-[#262c3d] p-4 text-xs font-mono tabular-nums">
          <div className="flex justify-between">
            <span className="text-slate-400">Level Reached</span>
            <span className="text-white font-semibold">{summary.level}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Enemies Slain</span>
            <span className="text-white font-semibold">{summary.kills}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Gods Defeated</span>
            <span className="text-purple-300 font-semibold">{summary.godKills}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Time Survived</span>
            <span className="text-white font-semibold">
              {mins}m {secs}s
            </span>
          </div>
        </div>

        <div className="bg-[#0e111a] border border-amber-700/60 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400">Remaining Fame (-10% Penalty)</div>
            <div className="text-2xl font-bold font-mono text-amber-400 tabular-nums">
              {summary.fame.toLocaleString()}
            </div>
            {summary.fameLost > 0 && (
              <div className="text-[11px] font-mono text-red-400 tabular-nums">
                -{summary.fameLost.toLocaleString()} Fame lost on death
              </div>
            )}
          </div>
          <div className="text-right font-mono text-xs tabular-nums space-y-1">
            {summary.isNewRecord ? (
              <div className="text-emerald-400 font-semibold">New Fame Record!</div>
            ) : (
              <div className="text-slate-400">Best: {summary.bestFame.toLocaleString()}</div>
            )}
            <div className="text-rose-300 text-[11px]">
              {summary.itemsLostCount} Equipped &amp; Bag Items Lost
            </div>
          </div>
        </div>

        {summary.lostPrestige && (
          <div className="px-3.5 py-2.5 bg-orange-950/60 border border-orange-500/70 text-xs font-mono text-orange-200">
            Fame fell below 10,000 — Prestige temporarily removed until you reach 10,000 Fame again.
          </div>
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onChangeCharacter}
            className="flex-1 py-2.5 text-sm font-medium bg-[#1c2030] hover:bg-[#252b40] text-slate-200 border border-[#343b52] transition-colors cursor-pointer whitespace-nowrap"
          >
            Character Roster
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
          >
            {summary.tutorialCleared ? 'Respawn in Nexus' : 'Respawn in Tutorial'}
          </button>
        </div>
      </div>
    </div>
  );
};
