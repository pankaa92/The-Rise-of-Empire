import React from 'react';
import {
  CheckCircle2,
  CloudRain,
  Clock,
  Coins,
  Lock,
  MapPin,
  Play,
  X,
} from 'lucide-react';
import {
  MISSION_CATALOG,
  MissionCatalogEntry,
  NEIGHBORHOOD_META,
} from '../data/worldData';
import { NeighborhoodId, PlayerProfile } from '../types/game';

interface MissionsModalProps {
  profile: PlayerProfile;
  onLaunchMission: (entry: MissionCatalogEntry) => void;
  onUnlockNeighborhood: (id: NeighborhoodId, cost: number) => void;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  profile,
  onLaunchMission,
  onUnlockNeighborhood,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="missions-title"
    >
      <div className="w-full max-w-4xl bg-slate-900 text-slate-100 rounded-3xl border border-slate-700 shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2
              id="missions-title"
              className="font-display text-2xl font-extrabold text-amber-400"
            >
              DELIVERY DISPATCH &amp; DISTRICTS
            </h2>
            <p className="text-xs text-slate-400">
              Choose a delivery challenge or unlock new Indian city neighborhoods
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-tabular text-sm font-bold text-amber-400 flex items-center gap-1">
              <Coins className="w-4 h-4" />₹{profile.coins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close missions"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mission Types Grid */}
        <section className="space-y-3">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-slate-300">
            Active Delivery Contracts
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {MISSION_CATALOG.map((m) => {
              const done = profile.dailyMissionsDone.includes(m.id);
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-tabular font-bold">
                      <span className="text-amber-400">
                        {m.category.replace('_', ' ')} · {m.difficulty}
                      </span>
                      {done && (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Cleared
                        </span>
                      )}
                    </div>
                    <div className="font-display text-base font-extrabold text-white">
                      {m.title}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {m.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-slate-800">
                    <div className="flex items-center gap-3 text-xs font-tabular font-bold text-slate-300">
                      <span className="text-emerald-400">₹{m.basePay}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {m.timeLimitSec}s
                      </span>
                      {m.weather === 'RAINY' && (
                        <span className="flex items-center gap-1 text-sky-400">
                          <CloudRain className="w-3.5 h-3.5" />
                          Rain
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchMission(m)}
                      className="arcade-btn px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[3px] border-amber-700 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                      <span>ACCEPT</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Neighborhood Unlocks */}
        <section className="space-y-3 pt-2 border-t border-slate-800">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-slate-300">
            City Neighborhoods
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Object.keys(NEIGHBORHOOD_META) as NeighborhoodId[]).map((id) => {
              const meta = NEIGHBORHOOD_META[id];
              const unlocked = profile.unlockedNeighborhoods.includes(id);
              return (
                <div
                  key={id}
                  className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <MapPin
                        className="w-4 h-4 shrink-0"
                        style={{ color: meta.color }}
                      />
                      <span className="truncate">{meta.name}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      {meta.vibe}
                    </p>
                  </div>

                  {unlocked ? (
                    <span className="text-xs font-bold text-emerald-400 shrink-0">
                      Unlocked
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={profile.coins < meta.unlockCost}
                      onClick={() => onUnlockNeighborhood(id, meta.unlockCost)}
                      className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-extrabold flex items-center gap-1 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Lock className="w-3 h-3" />
                      <span>₹{meta.unlockCost}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
