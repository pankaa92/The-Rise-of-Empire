import React from 'react';
import {
  Check,
  Crosshair,
  Shield,
  ShoppingBag,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { ARMOR_VEST_PRICE, WEAPONS_CATALOG } from '../data/worldData';
import { PlayerProfile, WeaponId, WeaponSpec } from '../types/game';

interface WeaponShopModalProps {
  shopName: string;
  profile: PlayerProfile;
  onBuyWeapon: (weapon: WeaponSpec) => void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onBuyAmmo: (weapon: WeaponSpec) => void;
  onBuyArmor: () => void;
  onClose: () => void;
}

export const WeaponShopModal: React.FC<WeaponShopModalProps> = ({
  shopName,
  profile,
  onBuyWeapon,
  onEquipWeapon,
  onBuyAmmo,
  onBuyArmor,
  onClose,
}) => {
  const shopWeapons = WEAPONS_CATALOG.filter((w) => w.id !== 'unarmed');
  const armorFull = profile.armorPct >= 99;
  const canAffordArmor = profile.coins >= ARMOR_VEST_PRICE;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weapon-shop-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-slate-900 border border-rose-500/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
              <Crosshair className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="weapon-shop-title"
                className="font-display text-lg sm:text-xl font-extrabold text-white tracking-tight"
              >
                {shopName}
              </h2>
              <p className="text-xs text-slate-400">
                Fictional Street Arms, Ballistic Vests &amp; Ammunition Counter
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-tabular font-extrabold text-sm">
              ₹{profile.coins.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close weapon shop"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Body Armor Vest Card */}
          <div className="rounded-2xl bg-sky-950/50 border border-sky-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display font-extrabold text-white text-base">
                    Tactical Kevlar Vest
                  </h3>
                  <span className="text-[11px] font-tabular font-bold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                    ARMOR {Math.round(profile.armorPct)}%
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Absorbs gunfire and baton damage before your health drops.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={armorFull || !canAffordArmor}
              onClick={onBuyArmor}
              className={`arcade-btn px-4 py-2.5 rounded-xl font-extrabold text-xs shrink-0 border-b-[3px] flex items-center justify-center gap-1.5 ${
                armorFull
                  ? 'bg-slate-800 border-slate-950 text-emerald-400 cursor-default'
                  : canAffordArmor
                  ? 'bg-sky-400 hover:bg-sky-300 border-sky-700 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 border-slate-950 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>
                {armorFull
                  ? 'ARMOR FULL'
                  : `REFILL ARMOR · ₹${ARMOR_VEST_PRICE}`}
              </span>
            </button>
          </div>

          {/* Weapons Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {shopWeapons.map((w) => {
              const owned = profile.ownedWeapons.includes(w.id);
              const equipped = profile.equippedWeaponId === w.id;
              const ammo = profile.weaponAmmo[w.id] ?? {
                mag: w.magSize,
                reserve: 0,
              };
              const canBuyWeapon = profile.coins >= w.price;
              const ammoPackAmount = w.ammoPackCount || Math.max(w.magSize * 2, 12);
              const atMaxAmmo = ammo.reserve >= w.maxReserve;
              const canBuyAmmo =
                owned &&
                !w.isMelee &&
                !atMaxAmmo &&
                profile.coins >= w.ammoPackPrice;

              return (
                <div
                  key={w.id}
                  className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                    equipped
                      ? 'bg-amber-950/35 border-amber-400/70'
                      : 'bg-slate-950/70 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-400">
                          {w.isMelee ? 'CLOSE COMBAT' : w.category.toUpperCase()}
                        </span>
                        <h3 className="font-display font-extrabold text-white text-base">
                          {w.name}
                        </h3>
                      </div>
                      {equipped ? (
                        <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          EQUIPPED
                        </span>
                      ) : owned ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          OWNED
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 font-tabular text-xs font-extrabold">
                          ₹{w.price}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {w.description}
                    </p>

                    <div className="grid grid-cols-3 gap-2 mt-3 text-[11px] bg-slate-900/90 rounded-xl p-2 border border-slate-800/80">
                      <div>
                        <div className="text-slate-500 font-bold">DAMAGE</div>
                        <div className="text-white font-tabular font-extrabold">
                          {w.damage}
                          {(w.pellets ?? 1) > 1 ? ` ×${w.pellets}` : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 font-bold">RANGE</div>
                        <div className="text-white font-tabular font-extrabold">
                          {w.range} m
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 font-bold">
                          {w.isMelee ? 'TYPE' : 'AMMO'}
                        </div>
                        <div className="text-amber-300 font-tabular font-extrabold">
                          {w.isMelee
                            ? 'MELEE'
                            : `${ammo.mag}/${ammo.reserve}`}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!owned ? (
                      <button
                        type="button"
                        disabled={!canBuyWeapon}
                        onClick={() => onBuyWeapon(w)}
                        className={`arcade-btn flex-1 py-2.5 rounded-xl font-extrabold text-xs border-b-[3px] flex items-center justify-center gap-1.5 ${
                          canBuyWeapon
                            ? 'bg-amber-400 hover:bg-amber-300 border-amber-700 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 border-slate-950 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>BUY · ₹{w.price}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={equipped}
                          onClick={() => onEquipWeapon(w.id)}
                          className={`arcade-btn flex-1 py-2 rounded-xl font-extrabold text-xs border-b-[3px] flex items-center justify-center gap-1.5 ${
                            equipped
                              ? 'bg-slate-800 border-slate-950 text-amber-300 cursor-default'
                              : 'bg-emerald-400 hover:bg-emerald-300 border-emerald-700 text-slate-950 cursor-pointer'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>{equipped ? 'ACTIVE' : 'EQUIP'}</span>
                        </button>
                        {!w.isMelee && (
                          <button
                            type="button"
                            disabled={!canBuyAmmo}
                            onClick={() => onBuyAmmo(w)}
                            className={`arcade-btn px-3 py-2 rounded-xl font-extrabold text-xs border-b-[3px] flex items-center justify-center gap-1 ${
                              atMaxAmmo
                                ? 'bg-slate-800 border-slate-950 text-slate-500 cursor-default'
                                : canBuyAmmo
                                ? 'bg-rose-500 hover:bg-rose-400 border-rose-800 text-white cursor-pointer'
                                : 'bg-slate-800 border-slate-950 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>
                              {atMaxAmmo
                                ? 'FULL'
                                : `+${ammoPackAmount} · ₹${w.ammoPackPrice}`}
                            </span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Keys 1–6 or Tab switch weapons anytime · Press R to reload</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
          >
            Back to Street
          </button>
        </div>
      </div>
    </div>
  );
};
