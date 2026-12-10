import React, { useState } from 'react';
import { Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { PlayerProfile, WeatherMode } from '../types/game';

interface SettingsModal3DProps {
  profile: PlayerProfile;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
  onResetProfile: () => void;
  onClose: () => void;
}

export const SettingsModal3D: React.FC<SettingsModal3DProps> = ({
  profile,
  onUpdateProfile,
  onResetProfile,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings3d-title"
    >
      <div className="w-full max-w-lg bg-slate-900 text-slate-100 rounded-3xl border border-slate-700 shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2
            id="settings3d-title"
            className="font-display text-2xl font-extrabold text-amber-400"
          >
            SETTINGS &amp; CONTROLS
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Desktop & Mobile Controls */}
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs text-slate-300">
          <div className="font-bold text-white text-sm">
            Motorcycle Controls
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            <span>W / Up Arrow: Accelerate</span>
            <span>S / Down Arrow: Brake / Reverse</span>
            <span>A / D or Left / Right: Steer</span>
            <span>Spacebar: Handbrake Drift</span>
            <span>E: Collect / Deliver / Refuel</span>
            <span>H: Honk Horn</span>
            <span>M: Full City Map</span>
            <span>ESC: Pause Game</span>
          </div>
        </div>

        {/* Audio */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-white">
              Engine &amp; City Audio
            </div>
            <div className="text-xs text-slate-400">
              Motorcycle RPM, horns, ambience &amp; chimes
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateProfile((p) => ({
                ...p,
                soundEnabled: !p.soundEnabled,
              }))
            }
            className={`arcade-btn px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border-b-[3px] cursor-pointer ${
              profile.soundEnabled
                ? 'bg-emerald-500 border-emerald-800 text-slate-950'
                : 'bg-slate-700 border-slate-950 text-slate-300'
            }`}
          >
            {profile.soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4" />
                <span>ON</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4" />
                <span>OFF</span>
              </>
            )}
          </button>
        </div>

        {/* Weather / Day-Night Override */}
        <div className="space-y-2">
          <div className="text-sm font-bold text-white">
            Free Ride Weather &amp; Time of Day
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['AUTO', 'Dynamic Cycle'],
                ['SUNNY', 'Sunny Noon'],
                ['GOLDEN_HOUR', 'Sunset'],
                ['RAINY', 'Monsoon Rain'],
                ['NIGHT', 'City Night'],
              ] as [WeatherMode | 'AUTO', string][]
            ).map(([w, label]) => (
              <button
                key={w}
                type="button"
                onClick={() =>
                  onUpdateProfile((p) => ({ ...p, weatherPref: w }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  profile.weatherPref === w
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Touch Controls Visibility */}
        <div className="space-y-2">
          <div className="text-sm font-bold text-white">
            On-Screen Touch Controls
          </div>
          <div className="flex gap-1.5">
            {(
              [
                ['AUTO', 'Auto (Touch)'],
                ['ALWAYS', 'Always Show'],
                ['OFF', 'Hidden'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() =>
                  onUpdateProfile((p) => ({
                    ...p,
                    showMobileControls: mode,
                  }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  profile.showMobileControls === mode
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Reset */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Career Save</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetProfile();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="arcade-btn px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[3px] border-amber-700 text-slate-950 text-sm font-extrabold cursor-pointer"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
