import React from 'react';
import {
  CloudLightning,
  AlertOctagon,
  Wind,
  Droplets,
  Gauge,
  MapPin,
  Zap,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { HazardZone, PendingApproval, WeatherTelemetry } from '../types';

interface HazardsAlertsViewProps {
  weather: WeatherTelemetry;
  hazards: HazardZone[];
  pendingApprovals: PendingApproval[];
  onFocusHazard: (hazardId: string) => void;
  onTriggerFlashFlood: () => void;
  onApprovePending: (id: string) => void;
  onRejectPending: (id: string) => void;
}

export const HazardsAlertsView: React.FC<HazardsAlertsViewProps> = ({
  weather,
  hazards,
  pendingApprovals,
  onFocusHazard,
  onTriggerFlashFlood,
  onApprovePending,
  onRejectPending,
}) => {
  return (
    <div className="h-full overflow-y-auto p-3 space-y-3 bg-[#090D16]/60 border border-[#1F2937] rounded-lg">
      {/* Weather Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1F2937]">
        <div>
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <CloudLightning className="w-4 h-4 text-red-400" />
            Live Meteorological & Hazard Telemetry
          </h2>
          <p className="text-xs text-slate-400">{weather.condition}</p>
        </div>
        <button
          onClick={onTriggerFlashFlood}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/40 text-xs font-semibold cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5" />
          Simulate Flash Flood / Roadblock
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <MetricCard
          icon={<Droplets className="w-4 h-4 text-cyan-400" />}
          label="Rainfall Intensity"
          value={`${weather.rainfallMmHr} mm/hr`}
        />
        <MetricCard
          icon={<Wind className="w-4 h-4 text-amber-400" />}
          label="Peak Wind Velocity"
          value={`${weather.windKmh} km/h`}
        />
        <MetricCard
          icon={<Gauge className="w-4 h-4 text-emerald-400" />}
          label="Barometric Pressure"
          value={`${weather.barometerHpa} hPa`}
        />
        <MetricCard
          icon={<AlertOctagon className="w-4 h-4 text-red-400" />}
          label={weather.riverOrFaultLabel}
          value={weather.riverOrFaultValue}
        />
      </div>

      {/* Pending Approvals */}
      {pendingApprovals.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-mono-tech uppercase text-amber-300 font-bold">
            Human-in-the-Loop Pending Queue ({pendingApprovals.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pendingApprovals.map((item) => (
              <div
                key={item.id}
                className="bg-[#111827] border border-amber-500/40 rounded-lg p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">{item.title}</div>
                    <p className="text-[11px] text-slate-300 mt-0.5">{item.description}</p>
                  </div>
                  <span className="font-mono-tech text-[11px] text-emerald-300 shrink-0">
                    {item.etaImpact}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono-tech text-[10px] text-slate-400">
                    [{item.proposedBy}] · {item.createdAt}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onRejectPending(item.id)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/35 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                    <button
                      onClick={() => onApprovePending(item.id)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Execute
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Hazard Polygons */}
      <div className="space-y-2">
        <h3 className="text-xs font-mono-tech uppercase text-slate-400 font-semibold">
          Active Geo-Fenced Hazard Polygons ({hazards.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {hazards.map((h) => (
            <div
              key={h.id}
              className="bg-[#111827] border border-[#1F2937] hover:border-red-500/40 rounded-lg p-3 space-y-2 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-mono-tech font-bold border mb-1 ${
                      h.severity === 'CRITICAL'
                        ? 'bg-red-500/15 text-red-300 border-red-500/35'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                    }`}
                  >
                    {h.severity} · {h.type}
                  </span>
                  <div className="text-xs font-semibold text-white">{h.name}</div>
                  <div className="text-[11px] text-slate-400">{h.affectedCorridor}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[10px] bg-[#090D16] p-2 rounded border border-[#1F2937]">
                <div>
                  <span className="text-slate-500 block">Coords</span>
                  <span className="text-slate-200">{h.latLon}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Detected</span>
                  <span className="text-slate-200">{h.detectedAt}</span>
                </div>
              </div>

              <button
                onClick={() => onFocusHazard(h.id)}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#090D16] hover:bg-cyan-500/15 text-cyan-300 border border-[#1F2937] hover:border-cyan-500/40 text-[11px] font-semibold cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                Inspect on Tactical Map
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const MetricCard: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="bg-[#111827] border border-[#1F2937] rounded-lg p-3">
    <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
      {icon}
      <span>{label}</span>
    </div>
    <div className="font-mono-tech text-sm font-bold text-white">{value}</div>
  </div>
);
