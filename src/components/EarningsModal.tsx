import React from 'react';
import { Award, Coins, Crown, TrendingUp, X } from 'lucide-react';
import { STORY_CHAPTERS } from '../data/storyData';
import { PlayerProfile } from '../types/game';

interface EarningsModalProps {
  profile: PlayerProfile;
  onClose: () => void;
}

export const EarningsModal: React.FC<EarningsModalProps> = ({
  profile,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="earnings-title"
    >
      <div className="w-full max-w-lg bg-slate-900 text-slate-100 rounded-3xl border border-slate-700 shadow-2xl p-6 space-y-5 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2
            id="earnings-title"
            className="font-display text-2xl font-extrabold text-emerald-400"
          >
            EMPIRE LEDGER
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close earnings"
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              Available Balance
            </div>
            <div className="font-tabular text-2xl font-extrabold text-amber-400 mt-1">
              ₹{profile.coins.toLocaleString()}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Total Career Pay
            </div>
            <div className="font-tabular text-2xl font-extrabold text-emerald-400 mt-1">
              ₹{profile.totalEarnings.toLocaleString()}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-sky-400" />
              Chapters Cleared
            </div>
            <div className="font-tabular text-xl font-extrabold text-white mt-1">
              {profile.storyProgress.completedChapters.length} /{' '}
              {STORY_CHAPTERS.length}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800">
            <div className="text-xs text-slate-400 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              Empire Rank
            </div>
            <div className="text-lg font-extrabold text-white mt-1 truncate">
              {profile.storyProgress.unlockedRank}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-display text-sm font-bold text-slate-300">
            Recent Payouts
          </h3>
          {profile.recentEarnings.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center bg-slate-950/50 rounded-xl border border-slate-800">
              Complete story chapters to log syndicate payouts here!
            </p>
          ) : (
            <div className="space-y-2">
              {profile.recentEarnings.map((rec) => (
                <div
                  key={rec.id}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{rec.title}</div>
                    <div className="text-slate-400 font-tabular">
                      {rec.category.replace('_', ' ')} · ★ {rec.rating.toFixed(1)}
                    </div>
                  </div>
                  <span className="font-tabular font-extrabold text-emerald-400">
                    +₹{rec.coins}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
