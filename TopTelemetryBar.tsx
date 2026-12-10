import React from 'react';
import {
  ShieldAlert,
  ChevronDown,
  Truck,
  PackageCheck,
  Clock,
  CloudLightning,
  ClipboardList,
  Play,
  Pause,
  Cpu,
  UserCheck,
  Plus,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { AutonomousMode, ScenarioId } from '../types';
import { SCENARIOS } from '../data/scenarios';
import { formatSimClock } from '../utils/geometry';

interface TopTelemetryBarProps {
  scenarioId: ScenarioId;
  onScenarioChange: (id: ScenarioId) => void;
  mode: AutonomousMode;
  onModeChange: (mode: AutonomousMode) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  simSpeed: 1 | 2 | 5;
  onSpeedChange: (speed: 1 | 2 | 5) => void;
  simSeconds: number;
  kpis: {
    activeOrders: number;
    vehiclesEnRoute: number;
    fulfillmentPct: number;
    avgRerouteSaved: number;
    activeAlerts: number;
  };
  pendingApprovalsCount: number;
  dbStatus: 'connecting' | 'connected' | 'local';
  operatorEmail: string;
  isGoogleVerified: boolean;
  onSignOut: () => void;
  onOpenRequestModal: () => void;
  onOpenAlertsOrPending: () => void;
}

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  scenarioId,
  onScenarioChange,
  mode,
  onModeChange,
  isPlaying,
  onTogglePlay,
  simSpeed,
  onSpeedChange,
  simSeconds,
  kpis,
  pendingApprovalsCount,
  dbStatus,
  operatorEmail,
  isGoogleVerified,
  onSignOut,
  onOpenRequestModal,
  onOpenAlertsOrPending,
}) => {
  return (
    <header className="w-full bg-[#090D16]/95 border-b border-[#1F2937] px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 z-30 shrink-0">
      {/* Left: Platform Identity + Scenario Switcher */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/40 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.18)]">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#090D16] animate-pulse" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-sm tracking-tight text-white">
                AegisRelief AI
              </span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                CMD v4.2
              </span>
              <span
                className={`hidden xl:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono-tech font-semibold border ${
                  dbStatus === 'connected'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : dbStatus === 'connecting'
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                      : 'bg-slate-800 text-slate-400 border-[#1F2937]'
                }`}
                title={
                  dbStatus === 'connected'
                    ? 'Connected to live Supabase PostgreSQL database'
                    : dbStatus === 'connecting'
                      ? 'Connecting to Supabase...'
                      : 'Running on local simulation cache'
                }
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    dbStatus === 'connected'
                      ? 'bg-emerald-400'
                      : dbStatus === 'connecting'
                        ? 'bg-cyan-400 animate-pulse'
                        : 'bg-slate-500'
                  }`}
                />
                {dbStatus === 'connected'
                  ? 'SUPABASE LIVE'
                  : dbStatus === 'connecting'
                    ? 'DB SYNC...'
                    : 'LOCAL SIM'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden md:block">
              Autonomous Disaster Logistics Command
            </p>
          </div>
        </div>

        <div className="h-7 w-px bg-[#1F2937] hidden lg:block" />

        {/* Scenario Simulator Dropdown */}
        <div className="relative group">
          <label className="sr-only" htmlFor="scenario-select">
            Active Disaster Scenario
          </label>
          <div className="flex items-center">
            <select
              id="scenario-select"
              value={scenarioId}
              onChange={(e) => onScenarioChange(e.target.value as ScenarioId)}
              className="appearance-none bg-[#111827] hover:bg-[#161F30] text-slate-100 text-xs font-medium pl-3 pr-8 py-1.5 rounded-md border border-[#1F2937] hover:border-cyan-500/40 focus:outline-none focus:border-cyan-400 transition-colors cursor-pointer max-w-[270px] sm:max-w-[330px] truncate"
            >
              {(Object.keys(SCENARIOS) as ScenarioId[]).map((id) => (
                <option key={id} value={id} className="bg-[#111827] text-slate-100">
                  {SCENARIOS[id].label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-cyan-400 absolute right-2.5 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Center: Live KPI Tickers */}
      <div className="flex items-center gap-2 overflow-x-auto py-0.5">
        <KpiPill
          icon={<ClipboardList className="w-3.5 h-3.5 text-cyan-400" />}
          label="Active Orders"
          value={String(kpis.activeOrders)}
          accent="cyan"
        />
        <KpiPill
          icon={<Truck className="w-3.5 h-3.5 text-cyan-400" />}
          label="Fleet En Route"
          value={String(kpis.vehiclesEnRoute)}
          accent="cyan"
        />
        <KpiPill
          icon={<PackageCheck className="w-3.5 h-3.5 text-emerald-400" />}
          label="Supply Fulfillment"
          value={`${kpis.fulfillmentPct}%`}
          accent={kpis.fulfillmentPct >= 75 ? 'emerald' : 'amber'}
        />
        <KpiPill
          icon={<Clock className="w-3.5 h-3.5 text-emerald-400" />}
          label="Avg Reroute Saved"
          value={`${kpis.avgRerouteSaved}m`}
          accent="emerald"
        />
        <button
          onClick={onOpenAlertsOrPending}
          className="text-left focus:outline-none"
          title="Inspect active weather & hazard alerts"
        >
          <KpiPill
            icon={<CloudLightning className="w-3.5 h-3.5 text-red-400" />}
            label="Weather Alerts"
            value={String(kpis.activeAlerts)}
            accent="red"
            pulse
          />
        </button>
      </div>

      {/* Right: Simulation Controls, Autonomous Mode & Request CTA */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Simulation Clock + Speed */}
        <div className="flex items-center bg-[#111827] border border-[#1F2937] rounded-md px-2 py-1 gap-2">
          <button
            onClick={onTogglePlay}
            className={`flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
            }`}
            title={isPlaying ? 'Pause Live Simulation' : 'Resume Live Simulation'}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? 'LIVE' : 'PAUSED'}</span>
          </button>

          <span className="font-mono-tech text-[11px] text-slate-300 hidden sm:inline">
            {formatSimClock(simSeconds)}
          </span>

          <div className="flex items-center border-l border-[#1F2937] pl-1.5 gap-0.5">
            {([1, 2, 5] as const).map((spd) => (
              <button
                key={spd}
                onClick={() => onSpeedChange(spd)}
                className={`px-1.5 py-0.5 text-[10px] font-mono-tech rounded transition-colors cursor-pointer ${
                  simSpeed === spd
                    ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Autonomous Mode Toggle */}
        <div className="flex items-center bg-[#111827] border border-[#1F2937] rounded-md p-0.5">
          <button
            onClick={() => onModeChange('FULL_AUTONOMOUS')}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer ${
              mode === 'FULL_AUTONOMOUS'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Agents auto-execute dispatches & reroutes immediately"
          >
            <Cpu className="w-3 h-3" />
            <span className="hidden xl:inline">FULL AUTONOMOUS</span>
            <span className="xl:hidden">AUTO</span>
          </button>
          <button
            onClick={() => onModeChange('HUMAN_IN_THE_LOOP')}
            className={`relative flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer ${
              mode === 'HUMAN_IN_THE_LOOP'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.15)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Agents propose plans requiring operator approval"
          >
            <UserCheck className="w-3 h-3" />
            <span className="hidden xl:inline">HUMAN-IN-LOOP</span>
            <span className="xl:hidden">HITL</span>
            {pendingApprovalsCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono-tech bg-amber-500 text-slate-950 font-bold">
                {pendingApprovalsCount}
              </span>
            )}
          </button>
        </div>

        {/* Emergency Relief Request CTA */}
        <button
          onClick={onOpenRequestModal}
          className="flex items-center gap-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs px-3 py-1.5 rounded-md shadow-[0_0_16px_rgba(6,182,212,0.3)] transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span className="hidden sm:inline">New Relief Request</span>
          <span className="sm:hidden">Request</span>
        </button>

        {/* Operator Session & Sign Out */}
        <div className="flex items-center gap-1.5 bg-[#111827] border border-[#1F2937] rounded-md pl-2 pr-1 py-1">
          {isGoogleVerified && (
            <span title="Google Verified Session">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </span>
          )}
          <span
            className="hidden 2xl:inline font-mono-tech text-[10px] text-slate-300 max-w-[130px] truncate"
            title={operatorEmail}
          >
            {operatorEmail}
          </span>
          <button
            onClick={onSignOut}
            className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-300 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer"
            title={`Sign out (${operatorEmail})`}
          >
            <LogOut className="w-3 h-3" />
            <span className="hidden md:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
};

interface KpiPillProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: 'cyan' | 'emerald' | 'amber' | 'red';
  pulse?: boolean;
}

const KpiPill: React.FC<KpiPillProps> = ({ icon, label, value, accent, pulse }) => {
  const accentStyles = {
    cyan: 'border-[#1F2937] bg-[#111827] text-cyan-300',
    emerald: 'border-[#1F2937] bg-[#111827] text-emerald-300',
    amber: 'border-amber-500/30 bg-amber-500/5 text-amber-300',
    red: 'border-red-500/35 bg-red-500/10 text-red-300',
  }[accent];

  return (
    <div
      className={`flex items-center gap-2 px-2.5 py-1 rounded-md border shrink-0 ${accentStyles}`}
    >
      <div className="relative flex items-center justify-center">
        {icon}
        {pulse && (
          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
        )}
      </div>
      <div className="leading-none">
        <div className="text-[10px] uppercase tracking-wider text-slate-400">{label}</div>
        <div className="font-mono-tech text-xs font-bold mt-0.5">{value}</div>
      </div>
    </div>
  );
};
