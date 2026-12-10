import React, { useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  MapPin,
  Play,
  Target,
  UserCheck,
  X,
} from 'lucide-react';
import { EMPIRE_RANKS, STORY_CHAPTERS } from '../data/storyData';
import { PlayerProfile, StoryChapterSpec } from '../types/game';

interface StoryCampaignModalProps {
  profile: PlayerProfile;
  onLaunchChapter: (chapter: StoryChapterSpec) => void;
  onClose: () => void;
}

export const StoryCampaignModal: React.FC<StoryCampaignModalProps> = ({
  profile,
  onLaunchChapter,
  onClose,
}) => {
  const completedIds = profile.storyProgress.completedChapters;
  const nextPending =
    STORY_CHAPTERS.find((c) => !completedIds.includes(c.id)) ??
    STORY_CHAPTERS[0];
  const [selectedId, setSelectedId] = useState(nextPending.id);

  const selectedChapter =
    STORY_CHAPTERS.find((c) => c.id === selectedId) ?? STORY_CHAPTERS[0];
  const isCompleted = completedIds.includes(selectedChapter.id);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-campaign-title"
    >
      <div className="w-full max-w-5xl bg-slate-900 text-slate-100 rounded-3xl border border-slate-700 shadow-2xl p-6 flex flex-col gap-5 max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <Crown className="w-4 h-4" />
              <span>Empire Story Campaign</span>
              <span aria-hidden="true">·</span>
              <span className="text-sky-300">
                Rank: {profile.storyProgress.unlockedRank}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-tabular">
                {completedIds.length}/{STORY_CHAPTERS.length} Chapters
              </span>
            </div>
            <h2
              id="story-campaign-title"
              className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5"
            >
              Street Rise: From Courier to Kingpin
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-tabular text-sm font-bold text-amber-400 flex items-center gap-1.5">
              <Coins className="w-4 h-4" />₹{profile.coins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Story Campaign"
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Empire Rank Progress Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 shrink-0">
          {EMPIRE_RANKS.map((item) => {
            const achieved =
              completedIds.length >= item.chapterReq ||
              profile.storyProgress.unlockedRank === item.rank;
            return (
              <div
                key={item.rank}
                className={`px-3 py-2 rounded-xl border text-center ${
                  achieved
                    ? 'bg-amber-500/12 border-amber-400/50 text-amber-300'
                    : 'bg-slate-950/60 border-slate-800 text-slate-500'
                }`}
              >
                <div className="text-[11px] font-extrabold truncate">
                  {item.rank}
                </div>
              </div>
            );
          })}
        </div>

        {/* Two-Column Chapter Selector + Mission Briefing */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto pr-1 flex-1">
          {/* Left: Chapter List */}
          <div className="lg:col-span-5 space-y-2.5">
            {STORY_CHAPTERS.map((ch) => {
              const active = ch.id === selectedChapter.id;
              const cleared = completedIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedId(ch.id)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-950/75 border-slate-800 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-400 font-tabular">
                      0{ch.chapterNumber}. {ch.rewardRank}
                    </span>
                    {cleared ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Cleared
                      </span>
                    ) : (
                      <span className="text-slate-400 font-tabular">
                        +₹{ch.rewardCoins.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="font-display text-base font-extrabold mt-0.5">
                    {ch.title}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {ch.tagline}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Chapter Briefing Dossier */}
          <div className="lg:col-span-7 rounded-2xl bg-slate-950/85 border border-slate-800 p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-sky-300 flex items-center gap-2">
                  <span>Chapter 0{selectedChapter.chapterNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedChapter.districtName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedChapter.weather.replace('_', ' ')}</span>
                </div>
                {isCompleted && (
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Completed
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-display text-2xl font-extrabold text-white">
                  {selectedChapter.title}
                </h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  {selectedChapter.briefing}
                </p>
              </div>

              {/* Contact & Stakes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-slate-400">Primary Contact</div>
                    <div className="font-bold text-white truncate">
                      {selectedChapter.contactName}
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="text-slate-400">Operation Window</div>
                    <div className="font-bold text-white font-tabular">
                      {selectedChapter.timeLimitSec} seconds
                    </div>
                  </div>
                </div>
              </div>

              {/* Sequential Objectives */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-amber-400" />
                  <span>Mission Objectives</span>
                </div>
                <div className="space-y-2">
                  {selectedChapter.objectives.map((obj, idx) => (
                    <div
                      key={obj.id}
                      className="flex items-start gap-2.5 text-xs text-slate-200 p-2.5 rounded-xl bg-slate-900/75 border border-slate-800/80"
                    >
                      <span className="font-tabular font-extrabold text-amber-400 shrink-0">
                        0{idx + 1}.
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-white">
                          {obj.label}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
                          <span className="truncate">{obj.locationName}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Completion Rewards */}
              <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/30 space-y-1.5">
                <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  <span>Completion Rewards</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-tabular font-bold text-white">
                  <span className="text-amber-300">
                    +₹{selectedChapter.rewardCoins.toLocaleString()} Cash
                  </span>
                  <span className="text-sky-300">
                    +{selectedChapter.rewardXp} XP
                  </span>
                  <span className="text-emerald-300">
                    Rank: {selectedChapter.rewardRank}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {selectedChapter.rewardUnlockText}
                </p>
              </div>

              {profile.storyProgress.ownedBusinesses.length > 0 && (
                <div className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    Controlled Fronts:{' '}
                    {profile.storyProgress.ownedBusinesses.join(' · ')}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onLaunchChapter(selectedChapter)}
              className="arcade-btn w-full py-3.5 px-6 rounded-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 hover:brightness-105 border-b-[4px] border-amber-700 text-slate-950 font-display font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>
                {isCompleted ? 'REPLAY CHAPTER' : 'START STORY MISSION'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
