import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  isQuestReadyToTurnIn,
  MAX_ACTIVE_QUESTS,
  QUEST_REGISTRY,
} from '../game/quests';
import { CharacterQuestState } from '../game/types';

interface QuestLogProps {
  questState: CharacterQuestState;
}

const QUESTIE_TEXT_SHADOW =
  '[text-shadow:0_1px_2px_rgba(0,0,0,0.98),0_0_5px_rgba(0,0,0,0.92),1px_0_1px_rgba(0,0,0,0.85),-1px_0_1px_rgba(0,0,0,0.85)]';

export const QuestLog: React.FC<QuestLogProps> = ({ questState }) => {
  const [minimized, setMinimized] = useState(false);
  const activeCount = questState.active.length;

  return (
    <div className="absolute right-3 top-24 z-20 flex flex-col items-end select-none pointer-events-none max-w-[235px]">
      {/* Header Row — only the toggle arrow button intercepts pointer events */}
      <div className="flex items-center gap-1.5">
        <span
          className={`font-mono text-[12px] font-bold tracking-wide text-amber-300 whitespace-nowrap tabular-nums ${QUESTIE_TEXT_SHADOW}`}
        >
          Quest Log ({activeCount}/{MAX_ACTIVE_QUESTS})
        </span>
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setMinimized((m) => !m);
          }}
          title={minimized ? 'Expand Quest Log' : 'Minimise Quest Log'}
          aria-label={minimized ? 'Expand Quest Log' : 'Minimise Quest Log'}
          className="pointer-events-auto flex items-center justify-center w-5 h-5 text-amber-300 hover:text-amber-100 bg-black/35 hover:bg-black/60 border border-amber-400/50 transition-colors duration-150 cursor-pointer"
        >
          {minimized ? (
            <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
        </button>
      </div>

      {/* Floating WoW Questie-style Objectives (100% click-through & transparent) */}
      {!minimized && (
        <div className="mt-1.5 w-full space-y-2.5 text-right">
          {activeCount === 0 ? (
            <p
              className={`font-mono text-[10.5px] text-slate-200/85 leading-snug ${QUESTIE_TEXT_SHADOW}`}
            >
              No active quests. Look for <span className="text-amber-300 font-bold">!</span> markers.
            </p>
          ) : (
            questState.active.map((rec) => {
              const def = QUEST_REGISTRY[rec.questId];
              if (!def) return null;
              const ready = isQuestReadyToTurnIn(questState, rec.questId);
              return (
                <div key={rec.questId} className="space-y-0.5">
                  <div
                    className={`font-mono text-[11.5px] font-bold leading-tight text-amber-300 ${QUESTIE_TEXT_SHADOW}`}
                  >
                    {def.difficulty !== 'tutorial' && (
                      <span
                        className={`mr-1 text-[9.5px] uppercase ${
                          def.difficulty === 'hard'
                            ? 'text-rose-300'
                            : def.difficulty === 'medium'
                            ? 'text-amber-200'
                            : 'text-emerald-300'
                        }`}
                      >
                        [{def.difficulty}]
                      </span>
                    )}
                    {def.title}
                  </div>
                  <div className="space-y-0.5">
                    {def.objectives.map((obj) => {
                      const current = Math.min(obj.target, rec.progress[obj.id] ?? 0);
                      const done = current >= obj.target;
                      return (
                        <div
                          key={obj.id}
                          className={`font-mono text-[10.5px] leading-snug ${QUESTIE_TEXT_SHADOW} ${
                            done ? 'text-emerald-300/95' : 'text-slate-100'
                          }`}
                        >
                          <span className="tabular-nums font-bold">
                            {current}/{obj.target}
                          </span>{' '}
                          <span className={done ? 'line-through opacity-80' : ''}>
                            {obj.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {ready && (
                    <div
                      className={`font-mono text-[10px] font-bold text-amber-200 pt-0.5 ${QUESTIE_TEXT_SHADOW}`}
                    >
                      ? Return to {def.turnInName}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
