import React from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Coins,
  Home,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { DeliveryResult } from '../types/game';

interface ResultsScreen3DProps {
  result: DeliveryResult;
  onNextDelivery: () => void;
  onRetry: () => void;
  onReturnToMenu: () => void;
}

export const ResultsScreen3D: React.FC<ResultsScreen3DProps> = ({
  result,
  onNextDelivery,
  onRetry,
  onReturnToMenu,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="results3d-title"
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-5 shadow-2xl text-slate-100">
        <div className="text-center space-y-1.5">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
              result.completed
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
            }`}
          >
            {result.completed ? 'Delivery Completed' : 'Time Expired'}
          </div>
          <h2
            id="results3d-title"
            className="font-display text-2xl sm:text-3xl font-extrabold text-white"
          >
            {result.missionTitle}
          </h2>
          <div className="flex items-center justify-center gap-1 text-amber-400">
            {[1, 2, 3, 4, 5].map((idx) => (
              <Star
                key={idx}
                className={`w-5 h-5 ${
                  idx <= Math.round(result.customerRating)
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-700'
                }`}
              />
            ))}
            <span className="font-tabular font-bold text-sm ml-1.5 text-white">
              {result.customerRating.toFixed(1)} / 5.0
            </span>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
            <Clock className="w-4 h-4 text-sky-400 mx-auto mb-1" />
            <div className="font-tabular text-base font-extrabold text-white">
              {Math.round(result.timeTakenSec)}s
            </div>
            <div className="text-[11px] text-slate-400">Delivery Time</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
            <MapPin className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <div className="font-tabular text-base font-extrabold text-white">
              {result.distanceMeters} m
            </div>
            <div className="text-[11px] text-slate-400">Distance</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <div className="font-tabular text-base font-extrabold text-white">
              {result.collisionsCount}
            </div>
            <div className="text-[11px] text-slate-400">Collisions</div>
          </div>
        </div>

        {/* Payout Breakdown */}
        <div className="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-2 text-xs sm:text-sm">
          <div className="flex justify-between text-slate-300">
            <span>Base Delivery Fare</span>
            <span className="font-tabular font-bold">
              ₹{result.basePayment}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>On-Time Speed Bonus</span>
            <span className="font-tabular font-bold text-sky-400">
              +₹{result.timeBonus}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Safe Driving Bonus</span>
            <span className="font-tabular font-bold text-emerald-400">
              +₹{result.safeDrivingBonus}
            </span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Perfect Parking Bonus</span>
            <span className="font-tabular font-bold text-amber-400">
              +₹{result.perfectParkingBonus}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-base font-extrabold">
            <span className="flex items-center gap-1.5 text-white">
              <Coins className="w-5 h-5 text-amber-400" />
              Total Earned
            </span>
            <span className="font-tabular text-amber-400">
              +₹{result.totalCoinsEarned}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
            <span className="flex items-center gap-1">
              <Award className="w-3.5 h-3.5" />
              Rider XP Gained
            </span>
            <span className="font-tabular">+{result.xpGained} XP</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          {result.completed ? (
            <button
              type="button"
              onClick={onNextDelivery}
              className="arcade-btn flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>NEXT DELIVERY</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="arcade-btn flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 border-b-[4px] border-amber-700 text-slate-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>RETRY SHIFT</span>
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
