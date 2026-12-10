import React from 'react';
import {
  LayoutDashboard,
  Map,
  Truck,
  Boxes,
  Bot,
  AlertTriangle,
  Radio,
  PlusCircle,
} from 'lucide-react';
import { NavSection, WeatherTelemetry } from '../types';

interface LeftNavRailProps {
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  weather: WeatherTelemetry;
  pendingCount: number;
  hazardCount: number;
  onOpenRequestModal: () => void;
}

export const LeftNavRail: React.FC<LeftNavRailProps> = ({
  activeNav,
  onSelectNav,
  weather,
  pendingCount,
  hazardCount,
  onOpenRequestModal,
}) => {
  const navItems: {
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeColor?: string;
  }[] = [
    { id: 'overview', label: 'Command', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'map', label: 'Tactical Map', icon: <Map className="w-4 h-4" /> },
    { id: 'fleet', label: 'Fleet Ops', icon: <Truck className="w-4 h-4" /> },
    { id: 'matrix', label: 'Supply Matrix', icon: <Boxes className="w-4 h-4" /> },
    { id: 'agents', label: 'AI Network', icon: <Bot className="w-4 h-4" /> },
    {
      id: 'alerts',
      label: 'Hazards',
      icon: <AlertTriangle className="w-4 h-4" />,
      badge: hazardCount + pendingCount,
      badgeColor: pendingCount > 0 ? 'bg-amber-500 text-slate-950' : 'bg-red-500 text-white',
    },
  ];

  return (
    <aside className="w-16 lg:w-44 bg-[#090D16] border-r border-[#1F2937] flex flex-col justify-between py-3 px-2 shrink-0 select-none z-20">
      <div className="space-y-1">
        <div className="px-2 pb-1.5 hidden lg:block">
          <span className="text-[10px] font-mono-tech uppercase tracking-widest text-slate-500">
            Command Modules
          </span>
        </div>

        {navItems.map((item) => {
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectNav(item.id)}
              className={`w-full flex items-center justify-center lg:justify-between px-2.5 py-2 rounded-md text-xs font-medium transition-all cursor-pointer group ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 shadow-[inset_2px_0_0_#06B6D4]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-[#111827] border border-transparent'
              }`}
              title={item.label}
            >
              <div className="flex items-center gap-2.5">
                <span className={isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-200'}>
                  {item.icon}
                </span>
                <span className="hidden lg:inline">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`hidden lg:inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono-tech font-bold ${item.badgeColor}`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <div className="pt-3 mt-3 border-t border-[#1F2937]">
          <button
            onClick={onOpenRequestModal}
            className="w-full flex items-center justify-center lg:justify-start gap-2 px-2.5 py-2 rounded-md text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition-colors cursor-pointer"
            title="Create Emergency Relief Request"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline truncate">Dispatch Aid</span>
          </button>
        </div>
      </div>

      {/* Bottom Live Telemetry Summary */}
      <div className="space-y-2">
        <div className="hidden lg:block bg-[#111827] border border-[#1F2937] rounded-md p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-400">
            <span className="flex items-center gap-1 text-cyan-400">
              <Radio className="w-3 h-3 animate-pulse" />
              SAT-LINK
            </span>
            <span className="text-emerald-400">99.8%</span>
          </div>
          <div className="text-[11px] font-medium text-slate-200 truncate" title={weather.condition}>
            {weather.condition}
          </div>
          <div className="grid grid-cols-2 gap-1 text-[10px] font-mono-tech text-slate-400 pt-1 border-t border-[#1F2937]">
            <div>
              <span className="block text-slate-500">RAIN</span>
              <span className="text-cyan-300">{weather.rainfallMmHr} mm/h</span>
            </div>
            <div>
              <span className="block text-slate-500">WIND</span>
              <span className={weather.windKmh > 90 ? 'text-red-400' : 'text-amber-300'}>
                {weather.windKmh} km/h
              </span>
            </div>
          </div>
          <div className="text-[10px] font-mono-tech pt-1 border-t border-[#1F2937]">
            <span className="text-slate-500 block">{weather.riverOrFaultLabel}</span>
            <span className="text-amber-300">{weather.riverOrFaultValue}</span>
          </div>
        </div>

        <div className="lg:hidden flex flex-col items-center gap-1 text-[9px] font-mono-tech text-emerald-400">
          <Radio className="w-3.5 h-3.5 animate-pulse text-cyan-400" />
          <span>SAT</span>
        </div>
      </div>
    </aside>
  );
};
