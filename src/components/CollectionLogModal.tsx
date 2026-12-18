import React, { useMemo, useState } from 'react';
import { BookOpen, GripHorizontal, HelpCircle, Sparkles, X } from 'lucide-react';
import { getRareGlowClass } from '../game/items';
import {
  OwnedPetEntry,
  PET_LIST,
  PetCollectionState,
  PetDefinition,
} from '../game/pets';
import { getSpriteBank } from '../game/sprites';
import { useDraggablePanel } from '../hooks/useDraggablePanel';

interface CollectionLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  petCollection: PetCollectionState;
  ownedPets: OwnedPetEntry[];
}

export const CollectionLogModal: React.FC<CollectionLogModalProps> = ({
  isOpen,
  onClose,
  petCollection,
  ownedPets,
}) => {
  const sprites = useMemo(() => getSpriteBank(), []);
  const [selectedPetId, setSelectedPetId] = useState<string>(PET_LIST[0]?.id ?? 'copper_pup');
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  const ownedPetIds = useMemo(() => new Set(ownedPets.map((p) => p.petId)), [ownedPets]);

  const { eggsFoundCount, hatchedCount } = useMemo(() => {
    let eggs = 0;
    let hatched = 0;
    for (const pet of PET_LIST) {
      const entry = petCollection[pet.id];
      const isHatched = Boolean(entry?.hatchedAtMs) || ownedPetIds.has(pet.id);
      const isFound = isHatched || Boolean(entry?.eggFoundAtMs);
      if (isFound) eggs++;
      if (isHatched) hatched++;
    }
    return { eggsFoundCount: eggs, hatchedCount: hatched };
  }, [petCollection, ownedPetIds]);

  if (!isOpen) return null;

  const selectedPet: PetDefinition =
    PET_LIST.find((p) => p.id === selectedPetId) ?? PET_LIST[0];
  const selectedEntry = petCollection[selectedPet.id];
  const selectedHatched =
    Boolean(selectedEntry?.hatchedAtMs) || ownedPetIds.has(selectedPet.id);
  const selectedFound = selectedHatched || Boolean(selectedEntry?.eggFoundAtMs);

  return (
    <div
      ref={panelRef}
      style={{ ...containerStyle, contain: 'layout paint style', transform: `${containerStyle.transform ?? ''} translateZ(0)` }}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-40 w-[640px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] bg-[#0c1014] border border-emerald-500/60 shadow-2xl flex flex-col overflow-hidden text-slate-100 select-none"
    >
      {/* Header */}
      <div
        onMouseDown={onHeaderMouseDown}
        title="Click and drag to move window"
        className="flex items-center justify-between px-4 py-2.5 border-b border-emerald-500/35 bg-[#0a1410] cursor-move"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <GripHorizontal className="w-4 h-4 text-emerald-500/70 shrink-0" />
          <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
          <h2 className="text-sm font-mono font-bold tracking-wide text-emerald-300 uppercase">
            Collection Log
          </h2>
          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 tabular-nums">
            {hatchedCount}/{PET_LIST.length} Hatched
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white bg-[#131d19] border border-emerald-900 hover:border-emerald-400 cursor-pointer"
          aria-label="Close Collection Log"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#090e0c] border-b border-[#1c2a24]">
        <div className="flex items-center gap-1.5">
          <div className="px-3 py-1 text-[11px] font-mono font-bold bg-emerald-950/80 border border-emerald-400 text-emerald-200 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-emerald-300" />
            Pets ({eggsFoundCount}/{PET_LIST.length} Eggs)
          </div>
        </div>
        <div className="text-[10px] font-mono text-slate-400">
          Grey = Locked · Egg = Found · Pet = Hatched
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {/* 4x3 Grid of all 12 Pet Tiers */}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {PET_LIST.map((pet) => {
            const entry = petCollection[pet.id];
            const isHatched = Boolean(entry?.hatchedAtMs) || ownedPetIds.has(pet.id);
            const isFound = isHatched || Boolean(entry?.eggFoundAtMs);
            const isSelected = selectedPet.id === pet.id;

            const spriteSrc = isHatched
              ? sprites.dataUrls[pet.spriteId]
              : sprites.dataUrls[pet.eggSpriteId];

            const labelText = isHatched
              ? pet.name
              : isFound
              ? pet.eggName
              : `Mystery (${pet.tierLabel})`;

            return (
              <button
                key={pet.id}
                type="button"
                onClick={() => setSelectedPetId(pet.id)}
                className={`p-2.5 border text-left flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-emerald-950/50 border-emerald-400 ring-1 ring-emerald-400/50'
                    : isHatched
                    ? `bg-[#0e1513] border-[#264237] hover:border-emerald-400/70 ${getRareGlowClass(
                        pet.tier
                      )}`
                    : isFound
                    ? 'bg-[#101419] border-amber-500/45 hover:border-amber-300'
                    : 'bg-[#090c0e] border-[#1c2329] hover:border-slate-600'
                }`}
              >
                <div className="w-full flex items-center justify-between text-[9px] font-mono">
                  <span
                    className={`px-1 border ${
                      isHatched
                        ? 'border-emerald-500/50 text-emerald-300 bg-emerald-950/60'
                        : isFound
                        ? 'border-amber-500/50 text-amber-300 bg-amber-950/50'
                        : 'border-slate-700 text-slate-500 bg-slate-900/60'
                    }`}
                  >
                    {pet.tierLabel}
                  </span>
                  <span
                    className={`font-bold ${
                      isHatched
                        ? 'text-emerald-400'
                        : isFound
                        ? 'text-amber-300'
                        : 'text-slate-600'
                    }`}
                  >
                    {isHatched ? 'HATCHED' : isFound ? 'EGG' : 'LOCKED'}
                  </span>
                </div>

                <div className="w-12 h-12 flex items-center justify-center bg-[#070a0b] border border-white/10">
                  {spriteSrc ? (
                    <img
                      src={spriteSrc}
                      alt={labelText}
                      draggable={false}
                      decoding="async"
                      className={`w-9 h-9 pixelated ${
                        isFound ? '' : 'grayscale opacity-30 brightness-50'
                      }`}
                    />
                  ) : (
                    <HelpCircle className="w-6 h-6 text-slate-600" />
                  )}
                </div>

                <div
                  className={`text-[10px] font-mono font-bold text-center truncate w-full ${
                    isHatched
                      ? 'text-slate-100'
                      : isFound
                      ? 'text-amber-200'
                      : 'text-slate-500'
                  }`}
                >
                  {labelText}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Slot Detail Card */}
        <div
          className={`p-3 border flex items-start gap-3 ${
            selectedHatched
              ? 'bg-[#0b1512] border-emerald-500/45'
              : selectedFound
              ? 'bg-[#12110b] border-amber-500/45'
              : 'bg-[#090b0d] border-[#1f262e]'
          }`}
        >
          <div className="w-14 h-14 bg-[#07090b] border border-white/15 flex items-center justify-center shrink-0">
            <img
              src={
                sprites.dataUrls[
                  selectedHatched ? selectedPet.spriteId : selectedPet.eggSpriteId
                ]
              }
              alt={selectedHatched ? selectedPet.name : selectedPet.eggName}
              draggable={false}
              className={`w-10 h-10 pixelated ${
                selectedFound ? '' : 'grayscale opacity-30 brightness-50'
              }`}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-sm font-mono font-bold"
                style={{
                  color: selectedHatched
                    ? selectedPet.accentColor
                    : selectedFound
                    ? '#fde68a'
                    : '#64748b',
                }}
              >
                {selectedHatched
                  ? selectedPet.name
                  : selectedFound
                  ? selectedPet.eggName
                  : `Undiscovered ${selectedPet.tierLabel} Pet Egg`}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#070a0d] border border-white/15 text-slate-300">
                Tier {selectedPet.tierLabel} · {selectedPet.incubateLabel} Hatch
              </span>
            </div>

            {selectedHatched ? (
              <>
                <p className="text-xs text-slate-300">{selectedPet.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {selectedPet.perkLines.map((line) => (
                    <span
                      key={line}
                      className="text-[10px] font-mono px-1.5 py-0.5 bg-emerald-950/70 border border-emerald-500/40 text-emerald-200"
                    >
                      {line}
                    </span>
                  ))}
                </div>
              </>
            ) : selectedFound ? (
              <p className="text-xs font-mono text-amber-200/90">
                You have obtained this egg! Incubate and hatch it in your Homestead Pet Sanctuary to reveal its identity, appearance, and perks.
              </p>
            ) : (
              <p className="text-xs font-mono text-slate-400">
                {selectedPet.rarityHint}. Loot the egg to unlock this slot, then hatch it to reveal what lives inside!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
