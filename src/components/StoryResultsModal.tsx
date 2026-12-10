import React from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Coins,
  Crown,
  Home,
  MapPin,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { StoryResult } from '../types/game';

interface StoryResultsModalProps {
  result: StoryResult;
  hasNextChapter: boolean;
  onNextChapter: () => void;
  onReplay: () => void;
  onReturnToMenu: () => void;
}

export const StoryResultsModal: React.FC<StoryResultsModalProps> = ({
  result,
  hasNextChapter,
  onNextChapter,
  onReplay,
  onReturnToMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/92 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-result-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-5 shadow-2xl text-slate-100">
        <div className="text-center space-y-1.5">
          <div
            className={`text-xs font-extrabold uppercase tracking-widest ${
              result.completed ? 'text-amber-400' : 'text-rose-400'
            }`}
          >
            {result.completed
              ? `Chapter 0${result.chapterNumber} · Mission Passed`
              : `Chapter 0${result.chapterNumber} · Mission Failed`}
          </div>
          <h2
            id="story-result-title"
            className="font-display text-3xl font-extrabold text-white"
          >
            {result.chapterTitle}
          </h2>
          {!result.completed && result.failReason && (
            <p className="text-xs text-rose-300">{result.failReason}</p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
            <Clock className="w-4 h-4 text-sky-400 mx-auto mb-1" />
            <div className="font-tabular text-base font-extrabold text-white">
              {Math.round(result.timeTakenSec)}s
            </div>
            <div className="text-[11px] text-slate-400">Elapsed</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
            <MapPin className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="font-tabular text-base font-extrabold text-white">
              {result.distanceMeters} m
            </div>
            <div className="text-[11px] text-slate-400">Distance</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
            <ShieldAlert className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <div className="font-tabular text-base font-extrabold text-white">
              {result.collisionsCount}
            </div>
            <div className="text-[11px] text-slate-400">Impacts</div>
          </div>
        </div>

        {result.completed && (
          <div className="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-2.5 text-sm">
            <div className="flex items-center justify-between font-extrabold">
              <span className="flex items-center gap-1.5 text-amber-300">
                <Coins className="w-4 h-4" />
                Syndicate Payout
              </span>
              <span className="font-tabular text-amber-400">
                +₹{result.rewardCoins.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-bold text-sky-300">
              <span className="flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                Experience Gained
              </span>
              <span className="font-tabular">+{result.rewardXp} XP</span>
            </div>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-300 pt-2 border-t border-slate-800">
              <span className="flex items-center gap-1.5">
                <Crown className="w-4 h-4" />
                Empire Rank
              </span>
              <span>{result.newRank}</span>
            </div>
            <p className="text-xs text-slate-300 pt-1">
              {result.unlockedRewardText}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          {result.completed && hasNextChapter ? (
            <button
              type="button"
              onClick={onNextChapter}
              className="arcade-btn flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>NEXT CHAPTER</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplay}
              className="arcade-btn flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{result.completed ? 'REPLAY CHAPTER' : 'RETRY MISSION'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReturnToMenu}
            className="arcade-btn flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border-b-[4px] border-slate-950 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>RETURN TO CITY</span>
          </button>
        </div>
      </div>
    </div>
  );
};
