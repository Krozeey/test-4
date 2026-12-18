import React, { useEffect, useState } from 'react';
import { Coins, GripHorizontal, Landmark, Sparkles, Timer, X } from 'lucide-react';
import {
  BANK_INTEREST_INTERVAL_MS,
  BANK_INTEREST_RATE,
  computeBankStatus,
} from '../firebase';
import { useDraggablePanel } from '../hooks/useDraggablePanel';

interface BankModalProps {
  isOpen: boolean;
  onClose: () => void;
  gold: number;
  bankGold: number;
  bankDepositedAtMs: number;
  onDeposit: (amount: number) => Promise<void>;
  onWithdraw: (amount: number) => Promise<void>;
  onClaimInterest: () => Promise<void>;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export const BankModal: React.FC<BankModalProps> = ({
  isOpen,
  onClose,
  gold,
  bankGold,
  bankDepositedAtMs,
  onDeposit,
  onWithdraw,
  onClaimInterest,
}) => {
  const [amountInput, setAmountInput] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const { panelRef, containerStyle, onHeaderMouseDown } = useDraggablePanel(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setAmountInput('');
    setNotice(null);
    setBusy(false);
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const status = computeBankStatus(bankGold, bankDepositedAtMs, nowMs);
  const projectedInterest = Math.floor(Math.max(0, bankGold) * BANK_INTEREST_RATE);
  const parsedAmount = Math.max(0, Math.floor(Number(amountInput) || 0));

  const runAction = async (fn: () => Promise<void>, okMsg: string) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      setNotice({ kind: 'ok', text: okMsg });
      setAmountInput('');
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Bank transaction failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 pointer-events-auto">
      <div
        ref={panelRef}
        style={containerStyle}
        className="w-full max-w-md bg-[#121622] border border-amber-500/60 shadow-2xl text-slate-100 select-none"
      >
        <div
          onMouseDown={onHeaderMouseDown}
          className="flex items-center justify-between px-4 py-3 bg-[#191f30] border-b border-amber-500/40 cursor-move"
        >
          <div className="flex items-center gap-2">
            <GripHorizontal className="w-4 h-4 text-amber-400/70" />
            <Landmark className="w-4 h-4 text-amber-300" />
            <div>
              <div className="text-sm font-bold text-amber-200 tracking-wide">
                NEXUS ROYAL BANK
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                Earn {Math.round(BANK_INTEREST_RATE * 100)}% interest after 4 hours deposited
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Balances */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-[#0d1018] border border-[#2a3144] p-2.5">
              <div className="text-[10px] font-mono text-slate-400 uppercase">Wallet Gold</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-base font-mono font-bold text-amber-300 tabular-nums">
                <Coins className="w-4 h-4 text-amber-400" />
                {gold.toLocaleString()}g
              </div>
            </div>
            <div className="bg-[#0d1018] border border-amber-500/40 p-2.5">
              <div className="text-[10px] font-mono text-amber-300/80 uppercase">Banked Gold</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-base font-mono font-bold text-emerald-300 tabular-nums">
                <Landmark className="w-4 h-4 text-emerald-400" />
                {bankGold.toLocaleString()}g
              </div>
            </div>
          </div>

          {/* 4-Hour 5% Interest Tracker */}
          <div className="bg-[#0c0f17] border border-[#262d42] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                <Timer className="w-3.5 h-3.5 text-sky-400" />
                {bankGold <= 0
                  ? 'Deposit gold to start 4h timer'
                  : status.readyToClaim
                  ? '5% Interest Ready!'
                  : 'Interest matures in'}
              </span>
              <span
                className={`font-bold tabular-nums ${
                  status.readyToClaim ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {bankGold <= 0
                  ? '4h 00m 00s'
                  : status.readyToClaim
                  ? `+${status.claimableInterest.toLocaleString()}g`
                  : formatDuration(status.msUntilInterest)}
              </span>
            </div>

            <div className="relative h-3 bg-[#151a26] border border-[#2a3144] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  status.readyToClaim ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${status.progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>
                Est. payout (5%):{' '}
                <strong className="text-emerald-300">
                  +{projectedInterest.toLocaleString()}g
                </strong>
              </span>
              <span>Hold time: {BANK_INTEREST_INTERVAL_MS / 3600000} hours</span>
            </div>

            {status.readyToClaim && status.claimableInterest > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    onClaimInterest,
                    `Claimed +${status.claimableInterest.toLocaleString()}g interest into your bank!`
                  )
                }
                className="w-full py-1.5 text-xs font-mono font-bold bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Claim +{status.claimableInterest.toLocaleString()}g Interest (5%)
              </button>
            )}
          </div>

          {/* Amount Input & Quick Presets */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="Enter gold amount..."
                className="flex-1 px-3 py-2 text-sm font-mono bg-[#0b0e16] border border-[#2f374f] focus:border-amber-400 focus:outline-none text-white tabular-nums"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setAmountInput(String(Math.floor(gold * 0.25)))}
                className="py-1 bg-[#181e2d] hover:bg-[#232b40] border border-[#2d354d] text-amber-200 cursor-pointer"
              >
                25% Wal
              </button>
              <button
                type="button"
                onClick={() => setAmountInput(String(Math.floor(gold * 0.5)))}
                className="py-1 bg-[#181e2d] hover:bg-[#232b40] border border-[#2d354d] text-amber-200 cursor-pointer"
              >
                50% Wal
              </button>
              <button
                type="button"
                onClick={() => setAmountInput(String(gold))}
                className="py-1 bg-[#181e2d] hover:bg-[#232b40] border border-[#2d354d] text-amber-300 font-bold cursor-pointer"
              >
                Max Wal
              </button>
              <button
                type="button"
                onClick={() => setAmountInput(String(bankGold + status.claimableInterest))}
                className="py-1 bg-[#181e2d] hover:bg-[#232b40] border border-emerald-700/60 text-emerald-300 font-bold cursor-pointer"
              >
                Max Bank
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={busy || parsedAmount <= 0 || parsedAmount > gold}
                onClick={() =>
                  void runAction(
                    () => onDeposit(parsedAmount),
                    `Deposited ${parsedAmount.toLocaleString()}g. 4h timer reset.`
                  )
                }
                className="py-2 text-xs font-mono font-bold bg-amber-600 hover:bg-amber-500 text-white border border-amber-400 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Deposit Gold
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  parsedAmount <= 0 ||
                  parsedAmount > bankGold + status.claimableInterest
                }
                onClick={() =>
                  void runAction(
                    () => onWithdraw(parsedAmount),
                    `Withdrew ${parsedAmount.toLocaleString()}g to your wallet.`
                  )
                }
                className="py-2 text-xs font-mono font-bold bg-sky-700 hover:bg-sky-600 text-white border border-sky-400 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                Withdraw Gold
              </button>
            </div>

            <div className="text-[10px] font-mono text-slate-400 leading-snug">
              Note: Depositing more gold starts a fresh 4-hour hold (any matured 5% interest is
              automatically credited first). Withdrawing early cancels interest on the withdrawn
              gold.
            </div>
          </div>

          {notice && (
            <div
              className={`px-3 py-1.5 text-[11px] font-mono border ${
                notice.kind === 'ok'
                  ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200'
                  : 'bg-rose-950/80 border-rose-500/60 text-rose-200'
              }`}
            >
              {notice.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
