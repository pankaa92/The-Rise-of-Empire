import React from 'react';
import { ChevronRight, SkipForward } from 'lucide-react';
import { CutsceneBeat, StoryCutscene } from '../types/game';

interface CutsceneOverlayProps {
  cutscene: StoryCutscene;
  beatIndex: number;
  onAdvanceBeat: () => void;
  onSkip: () => void;
}

export const CutsceneOverlay: React.FC<CutsceneOverlayProps> = ({
  cutscene,
  beatIndex,
  onAdvanceBeat,
  onSkip,
}) => {
  const beat: CutsceneBeat | undefined =
    cutscene.beats[beatIndex] ?? cutscene.beats[0];

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
      {/* Top Cinematic Letterbox Bar */}
      <div className="bg-slate-950 border-b border-white/10 px-5 sm:px-8 py-4 flex items-center justify-between gap-4 pointer-events-auto">
        <div>
          <div className="font-display text-sm sm:text-base font-extrabold tracking-wider text-amber-400">
            {cutscene.title}
          </div>
          <div className="text-xs text-slate-400">{cutscene.subtitle}</div>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Skip Cutscene</span>
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom Cinematic Letterbox Bar + Dialogue Subtitle */}
      <div className="bg-slate-950 border-t border-white/10 px-5 sm:px-8 py-5 pointer-events-auto">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="text-amber-400">{beat?.speaker}</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-sky-300">{beat?.role}</span>
            </div>
            <p className="text-base sm:text-lg font-semibold text-white leading-snug">
              "{beat?.line}"
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1">
              {cutscene.beats.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full ${
                    idx === beatIndex
                      ? 'w-5 bg-amber-400'
                      : 'w-2 bg-slate-700'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={onAdvanceBeat}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {beatIndex + 1 >= cutscene.beats.length ? 'Begin' : 'Next'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
