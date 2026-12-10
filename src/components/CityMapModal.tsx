import React from 'react';
import {
  Crosshair,
  Fuel,
  MapPin,
  Navigation,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import {
  CITY_HALF_SIZE,
  CITY_POIS,
  ROAD_LINES,
} from '../data/worldData';
import { CityPOI } from '../types/game';
import { NavPoint } from '../utils/navigation';

interface CityMapModalProps {
  playerX: number;
  playerZ: number;
  playerHeadingRad: number;
  targetPoiId: string | null;
  waypoints: NavPoint[];
  isFreeRide: boolean;
  onSelectFreeRidePin: (poi: CityPOI) => void;
  onClose: () => void;
}

const SIZE = 420;
const toMapCoord = (worldVal: number) =>
  ((worldVal + CITY_HALF_SIZE) / (CITY_HALF_SIZE * 2)) * SIZE;

export const CityMapModal: React.FC<CityMapModalProps> = ({
  playerX,
  playerZ,
  playerHeadingRad,
  targetPoiId,
  waypoints,
  isFreeRide,
  onSelectFreeRidePin,
  onClose,
}) => {
  const px = toMapCoord(playerX);
  const pz = toMapCoord(playerZ);
  // Rotate arrow so +Z forward matches map orientation
  const headingDeg = (-playerHeadingRad * 180) / Math.PI;

  const polylinePoints = waypoints
    .map((pt) => `${toMapCoord(pt.x).toFixed(1)},${toMapCoord(pt.z).toFixed(1)}`)
    .join(' ');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/88 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="citymap-title"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-slate-700 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2
              id="citymap-title"
              className="font-display text-xl font-extrabold text-sky-400"
            >
              CITY NAVIGATION MAP
            </h2>
            <p className="text-xs text-slate-400">
              {isFreeRide
                ? 'Tap any landmark pin to set a custom GPS destination'
                : 'Follow the glowing route to your active story objective'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close city map"
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 shrink-0">
            <svg
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              className="w-[300px] h-[300px] sm:w-[360px] sm:h-[360px] block"
            >
              {/* District Zones Backdrop */}
              <rect
                x={0}
                y={0}
                width={toMapCoord(-80)}
                height={toMapCoord(0)}
                fill="#78350f"
                opacity={0.28}
              />
              <rect
                x={toMapCoord(-80)}
                y={0}
                width={toMapCoord(160) - toMapCoord(-80)}
                height={toMapCoord(0)}
                fill="#0c4a6e"
                opacity={0.34}
              />
              <rect
                x={0}
                y={toMapCoord(0)}
                width={toMapCoord(-80)}
                height={toMapCoord(160) - toMapCoord(0)}
                fill="#334155"
                opacity={0.35}
              />
              <rect
                x={toMapCoord(-80)}
                y={toMapCoord(0)}
                width={toMapCoord(160) - toMapCoord(-80)}
                height={toMapCoord(160) - toMapCoord(0)}
                fill="#4c1d95"
                opacity={0.26}
              />
              <rect
                x={0}
                y={toMapCoord(160)}
                width={toMapCoord(180)}
                height={SIZE - toMapCoord(160)}
                fill="#7f1d1d"
                opacity={0.3}
              />
              <rect
                x={toMapCoord(220)}
                y={0}
                width={SIZE - toMapCoord(220)}
                height={SIZE}
                fill="#064e3b"
                opacity={0.32}
              />

              {/* East River Canal */}
              <rect
                x={toMapCoord(181)}
                y={0}
                width={toMapCoord(219) - toMapCoord(181)}
                height={SIZE}
                fill="#0284c7"
                opacity={0.55}
              />

              {/* Road Grid (including River Bridges) */}
              {ROAD_LINES.map((line) => {
                const c = toMapCoord(line);
                return (
                  <g key={line}>
                    <line
                      x1={c}
                      y1={0}
                      x2={c}
                      y2={SIZE}
                      stroke="#334155"
                      strokeWidth={10}
                    />
                    <line
                      x1={0}
                      y1={c}
                      x2={SIZE}
                      y2={c}
                      stroke="#334155"
                      strokeWidth={10}
                    />
                  </g>
                );
              })}

              {/* Midtown Express Skyway Highlight */}
              <line
                x1={toMapCoord(-230)}
                y1={toMapCoord(-80)}
                x2={toMapCoord(180)}
                y2={toMapCoord(-80)}
                stroke="#F59E0B"
                strokeWidth={4}
                opacity={0.8}
              />

              {/* District Labels */}
              <text x={10} y={18} fill="#FCD34D" fontSize={8.5} fontWeight="bold">
                SLUMS &amp; GULLIES
              </text>
              <text
                x={toMapCoord(40)}
                y={18}
                textAnchor="middle"
                fill="#7DD3FC"
                fontSize={8.5}
                fontWeight="bold"
              >
                DOWNTOWN · POLICE · HOSPITAL
              </text>
              <text
                x={toMapCoord(200)}
                y={24}
                textAnchor="middle"
                fill="#BAE6FD"
                fontSize={8}
                fontWeight="bold"
              >
                BRIDGES
              </text>
              <text
                x={10}
                y={toMapCoord(120)}
                fill="#CBD5E1"
                fontSize={8.5}
                fontWeight="bold"
              >
                INDUSTRIAL
              </text>
              <text
                x={toMapCoord(40)}
                y={toMapCoord(44)}
                textAnchor="middle"
                fill="#F9A8D4"
                fontSize={8.5}
                fontWeight="bold"
              >
                MALL &amp; NIGHTCLUBS
              </text>
              <text
                x={toMapCoord(120)}
                y={toMapCoord(120)}
                textAnchor="middle"
                fill="#6EE7B7"
                fontSize={8.5}
                fontWeight="bold"
              >
                LUXURY VILLAS
              </text>
              <text
                x={10}
                y={SIZE - 10}
                fill="#FCA5A5"
                fontSize={8.5}
                fontWeight="bold"
              >
                REDLINE GANG TURF
              </text>
              <text
                x={SIZE - 8}
                y={SIZE - 10}
                textAnchor="end"
                fill="#A7F3D0"
                fontSize={8.5}
                fontWeight="bold"
              >
                EAST BANK
              </text>

              {/* Active GPS Route */}
              {polylinePoints && (
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={4}
                  strokeDasharray="7 4"
                  strokeLinecap="round"
                />
              )}

              {/* City POIs */}
              {CITY_POIS.map((poi) => {
                const mx = toMapCoord(poi.x);
                const mz = toMapCoord(poi.z);
                const isTarget = poi.id === targetPoiId;
                const fill =
                  poi.type === 'PICKUP'
                    ? '#F59E0B'
                    : poi.type === 'DROPOFF'
                    ? '#10B981'
                    : poi.type === 'GARAGE'
                    ? '#A855F7'
                    : poi.type === 'WEAPON_SHOP'
                    ? '#F43F5E'
                    : '#38BDF8';
                return (
                  <g
                    key={poi.id}
                    onClick={() => {
                      if (isFreeRide) {
                        onSelectFreeRidePin(poi);
                        onClose();
                      }
                    }}
                    className={isFreeRide ? 'cursor-pointer' : undefined}
                  >
                    {isTarget && (
                      <circle
                        cx={mx}
                        cy={mz}
                        r={12}
                        fill="none"
                        stroke="#FACC15"
                        strokeWidth={2.5}
                      />
                    )}
                    <circle
                      cx={mx}
                      cy={mz}
                      r={isTarget ? 7 : 5}
                      fill={fill}
                      stroke="#0F172A"
                      strokeWidth={1.5}
                    />
                    <title>{poi.name}</title>
                  </g>
                );
              })}

              {/* Player Motorcycle Arrow */}
              <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
                <polygon
                  points="0,9 -6,-6 0,-3 6,-6"
                  fill="#FFFFFF"
                  stroke="#0F172A"
                  strokeWidth={1.5}
                />
              </g>
            </svg>
          </div>

          {/* Legend & POI Quick List */}
          <div className="flex-1 w-full space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                <Utensils className="w-3.5 h-3.5" />
                <span>Spots</span>
              </div>
              <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                <MapPin className="w-3.5 h-3.5" />
                <span>Dropoffs</span>
              </div>
              <div className="flex items-center gap-1.5 text-rose-400 font-bold">
                <Crosshair className="w-3.5 h-3.5" />
                <span>Weapons</span>
              </div>
              <div className="flex items-center gap-1.5 text-sky-400 font-bold">
                <Fuel className="w-3.5 h-3.5" />
                <span>Petrol</span>
              </div>
              <div className="flex items-center gap-1.5 text-purple-400 font-bold">
                <Wrench className="w-3.5 h-3.5" />
                <span>Garages</span>
              </div>
            </div>

            <div className="max-h-[250px] overflow-y-auto space-y-1.5 pr-1">
              {CITY_POIS.map((poi) => {
                const isTarget = poi.id === targetPoiId;
                return (
                  <button
                    key={poi.id}
                    type="button"
                    disabled={!isFreeRide}
                    onClick={() => {
                      if (isFreeRide) {
                        onSelectFreeRidePin(poi);
                        onClose();
                      }
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                      isTarget
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300'
                    } ${isFreeRide ? 'hover:border-sky-400 cursor-pointer' : ''}`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{poi.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {poi.districtLabel}
                      </div>
                    </div>
                    {isTarget ? (
                      <Navigation className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          poi.type === 'PICKUP'
                            ? 'bg-amber-500/20 text-amber-300'
                            : poi.type === 'DROPOFF'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : poi.type === 'GARAGE'
                            ? 'bg-purple-500/20 text-purple-300'
                            : poi.type === 'WEAPON_SHOP'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {poi.type === 'WEAPON_SHOP' ? 'ARMS' : poi.type}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
