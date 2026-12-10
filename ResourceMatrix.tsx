import React, { useState } from 'react';
import {
  Warehouse,
  BarChart3,
  Truck,
  Search,
  CheckCircle2,
  MapPin,
  Plus,
  Navigation,
  AlertTriangle,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { FleetVehicle, MapNode } from '../types';

export type MatrixTab = 'suppliers' | 'gaps' | 'fleet';

interface ResourceMatrixProps {
  nodes: MapNode[];
  fleet: FleetVehicle[];
  activeTab: MatrixTab;
  onTabChange: (tab: MatrixTab) => void;
  onFocusNode: (nodeId: string) => void;
  onFocusVehicle: (vehicleId: string) => void;
  onReserveSupplier: (supplierId: string) => void;
  onPrefillGapRequest: (campId: string) => void;
  onOpenRequestModal: () => void;
  onForceRerouteVehicle: (vehicleId: string) => void;
}

export const ResourceMatrix: React.FC<ResourceMatrixProps> = ({
  nodes,
  fleet,
  activeTab,
  onTabChange,
  onFocusNode,
  onFocusVehicle,
  onReserveSupplier,
  onPrefillGapRequest,
  onOpenRequestModal,
  onForceRerouteVehicle,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const suppliers = nodes
    .filter((n) => n.kind === 'SUPPLIER')
    .filter(
      (n) =>
        n.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.region.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.code.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const camps = nodes.filter((n) => n.kind === 'CAMP' || n.kind === 'SHELTER');

  const chartData = camps.map((c) => {
    const demandMed = c.demand?.medicalKits ?? 0;
    const stockPlusInboundMed = c.stock.medicalKits + (c.inbound?.medicalKits ?? 0);
    const demandWaterK = Math.round((c.demand?.waterLiters ?? 0) / 10);
    const stockWaterK = Math.round(
      (c.stock.waterLiters + (c.inbound?.waterLiters ?? 0)) / 10
    );
    return {
      name: c.code,
      fullName: c.name,
      'Med Demand': demandMed,
      'Med Covered': stockPlusInboundMed,
      'Water (x10L) Req': demandWaterK,
      'Water (x10L) Cov': stockWaterK,
    };
  });

  return (
    <div className="h-full bg-[#111827]/75 border border-[#1F2937] rounded-lg flex flex-col overflow-hidden">
      {/* Tab Header */}
      <div className="px-3 py-1.5 bg-[#111827] border-b border-[#1F2937] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <TabBtn
            active={activeTab === 'suppliers'}
            onClick={() => onTabChange('suppliers')}
            icon={<Warehouse className="w-3.5 h-3.5" />}
            label={`Regional Suppliers (${nodes.filter((n) => n.kind === 'SUPPLIER').length})`}
          />
          <TabBtn
            active={activeTab === 'gaps'}
            onClick={() => onTabChange('gaps')}
            icon={<BarChart3 className="w-3.5 h-3.5" />}
            label={`Demand vs. Supply Gap (${camps.length})`}
          />
          <TabBtn
            active={activeTab === 'fleet'}
            onClick={() => onTabChange('fleet')}
            icon={<Truck className="w-3.5 h-3.5" />}
            label={`Active Fleet Telemetry (${fleet.length})`}
          />
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'suppliers' && (
            <div className="relative">
              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter suppliers..."
                className="bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded pl-6 pr-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none w-36 sm:w-44"
              />
            </div>
          )}
          <button
            onClick={onOpenRequestModal}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Submit Request</span>
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-auto p-2.5 bg-[#090D16]/50">
        {activeTab === 'suppliers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1F2937] text-[10px] font-mono-tech uppercase text-slate-400">
                  <th className="py-1.5 px-2">Supplier Hub</th>
                  <th className="py-1.5 px-2">Dist.</th>
                  <th className="py-1.5 px-2">Reliability</th>
                  <th className="py-1.5 px-2">Medical</th>
                  <th className="py-1.5 px-2">Water (L)</th>
                  <th className="py-1.5 px-2">MREs</th>
                  <th className="py-1.5 px-2">Tarps</th>
                  <th className="py-1.5 px-2">Gen</th>
                  <th className="py-1.5 px-2">Procurement</th>
                  <th className="py-1.5 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70">
                {suppliers.map((sup) => {
                  const statusBadge =
                    sup.procurementStatus === 'DISPATCHING'
                      ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                      : sup.procurementStatus === 'RESERVED'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                        : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';

                  return (
                    <tr
                      key={sup.id}
                      className="hover:bg-[#111827]/90 transition-colors"
                    >
                      <td className="py-2 px-2">
                        <div className="font-medium text-slate-100">{sup.name}</div>
                        <div className="font-mono-tech text-[10px] text-slate-400">
                          {sup.code} · {sup.region}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono-tech text-slate-300">
                        {sup.distanceKm} km
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1.5 font-mono-tech">
                          <div className="w-12 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-400"
                              style={{ width: `${sup.reliabilityScore}%` }}
                            />
                          </div>
                          <span className="text-emerald-300">{sup.reliabilityScore}%</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono-tech text-slate-200">
                        {sup.stock.medicalKits.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 font-mono-tech text-cyan-300">
                        {sup.stock.waterLiters.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 font-mono-tech text-slate-200">
                        {sup.stock.mres.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 font-mono-tech text-slate-200">
                        {sup.stock.tarps.toLocaleString()}
                      </td>
                      <td className="py-2 px-2 font-mono-tech text-slate-200">
                        {sup.stock.generators}
                      </td>
                      <td className="py-2 px-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold border ${statusBadge}`}
                        >
                          {sup.procurementStatus}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => onReserveSupplier(sup.id)}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[10px] font-semibold cursor-pointer"
                        >
                          Reserve Lot
                        </button>
                        <button
                          onClick={() => onFocusNode(sup.id)}
                          className="p-1 rounded bg-[#111827] hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-[#1F2937] cursor-pointer inline-flex align-middle"
                          title="Locate on Map"
                        >
                          <MapPin className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'gaps' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-full">
            {/* Left: Camp Urgency & Deficit Cards */}
            <div className="lg:col-span-7 space-y-2 overflow-y-auto pr-1">
              {camps.map((camp) => {
                const demandMed = camp.demand?.medicalKits ?? 1;
                const coveredMed = camp.stock.medicalKits + (camp.inbound?.medicalKits ?? 0);
                const medPct = Math.min(100, Math.round((coveredMed / demandMed) * 100));

                const demandWater = camp.demand?.waterLiters ?? 1;
                const coveredWater = camp.stock.waterLiters + (camp.inbound?.waterLiters ?? 0);
                const waterPct = Math.min(100, Math.round((coveredWater / demandWater) * 100));

                const urgency = camp.urgencyScore ?? 0;
                const hasGap = medPct < 90 || waterPct < 90;

                return (
                  <div
                    key={camp.id}
                    className="bg-[#111827] border border-[#1F2937] rounded-md p-2.5 flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-bold border ${
                            urgency >= 90
                              ? 'bg-red-500/15 text-red-300 border-red-500/35'
                              : urgency >= 75
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          }`}
                        >
                          URGENCY {urgency}
                        </span>
                        <div>
                          <button
                            onClick={() => onFocusNode(camp.id)}
                            className="text-xs font-semibold text-white hover:text-cyan-300 transition-colors cursor-pointer text-left"
                          >
                            {camp.name}
                          </button>
                          <div className="font-mono-tech text-[10px] text-slate-400">
                            {camp.code} · Pop {camp.population?.toLocaleString()} · {camp.region}
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => onPrefillGapRequest(camp.id)}
                        className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                          hasGap
                            ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        }`}
                      >
                        {hasGap ? (
                          <>
                            <AlertTriangle className="w-3 h-3" /> Close Gap
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3" /> Balanced
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono-tech">
                      <div>
                        <div className="flex justify-between text-[10px] mb-0.5">
                          <span className="text-slate-400">Med Kits (Stock+Inbound)</span>
                          <span className={medPct < 80 ? 'text-red-300' : 'text-emerald-300'}>
                            {coveredMed} / {demandMed} ({medPct}%)
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#090D16] rounded-full overflow-hidden border border-[#1F2937]">
                          <div
                            className={`h-full transition-all ${
                              medPct < 70
                                ? 'bg-red-500'
                                : medPct < 90
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                            }`}
                            style={{ width: `${medPct}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[10px] mb-0.5">
                          <span className="text-slate-400">Potable Water (L)</span>
                          <span className={waterPct < 80 ? 'text-amber-300' : 'text-cyan-300'}>
                            {coveredWater} / {demandWater} ({waterPct}%)
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#090D16] rounded-full overflow-hidden border border-[#1F2937]">
                          <div
                            className={`h-full transition-all ${
                              waterPct < 70
                                ? 'bg-red-500'
                                : waterPct < 90
                                  ? 'bg-amber-400'
                                  : 'bg-cyan-400'
                            }`}
                            style={{ width: `${waterPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Recharts Demand vs Coverage Chart */}
            <div className="lg:col-span-5 bg-[#111827] border border-[#1F2937] rounded-md p-2.5 flex flex-col min-h-[200px]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-slate-200">
                  Camp Demand vs. Covered Supply
                </span>
                <span className="font-mono-tech text-[10px] text-cyan-400">LIVE SYNC</span>
              </div>
              <div className="flex-1 min-h-[165px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
                    <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#090D16',
                        borderColor: '#1F2937',
                        fontSize: '11px',
                        color: '#F1F5F9',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                    <Bar dataKey="Med Demand" fill="#EF4444" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="Med Covered" fill="#10B981" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="Water (x10L) Cov" fill="#06B6D4" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'fleet' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1F2937] text-[10px] font-mono-tech uppercase text-slate-400">
                  <th className="py-1.5 px-2">Unit Callsign</th>
                  <th className="py-1.5 px-2">Route</th>
                  <th className="py-1.5 px-2">Cargo Manifest</th>
                  <th className="py-1.5 px-2">Progress</th>
                  <th className="py-1.5 px-2">Fuel/Bat</th>
                  <th className="py-1.5 px-2">ETA</th>
                  <th className="py-1.5 px-2">Status</th>
                  <th className="py-1.5 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]/70">
                {fleet.map((v) => (
                  <tr key={v.id} className="hover:bg-[#111827]/90 transition-colors">
                    <td className="py-2 px-2">
                      <div className="font-mono-tech font-semibold text-white">{v.callsign}</div>
                      <div className="text-[10px] text-slate-400">{v.type}</div>
                    </td>
                    <td className="py-2 px-2 text-[11px] text-slate-300">
                      {v.originName.split(' ')[0]} → {v.destinationName.split('·')[0]}
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-[11px] text-slate-200">
                      {v.cargoSummary}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1.5 font-mono-tech text-[11px]">
                        <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-cyan-400 transition-all"
                            style={{ width: `${v.progress}%` }}
                          />
                        </div>
                        <span className="text-cyan-300">{Math.round(v.progress)}%</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-emerald-300">
                      {Math.round(v.fuelOrBattery)}%
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-slate-200">
                      {v.etaMinutes}m{' '}
                      <span className="text-[10px] text-emerald-400">(-{v.timeSavedMinutes}m)</span>
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold border ${
                          v.status === 'SAFE_DETOUR'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : v.status === 'AWAITING_APPROVAL'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                              : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
                        }`}
                      >
                        {v.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right space-x-1 whitespace-nowrap">
                      <button
                        onClick={() => onFocusVehicle(v.id)}
                        className="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-[10px] font-semibold cursor-pointer"
                      >
                        Track
                      </button>
                      <button
                        onClick={() => onForceRerouteVehicle(v.id)}
                        className="p-1 rounded bg-[#111827] hover:bg-emerald-500/20 text-slate-300 hover:text-emerald-300 border border-[#1F2937] cursor-pointer inline-flex align-middle"
                        title="Re-Optimize Detour"
                      >
                        <Navigation className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const TabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
        : 'text-slate-400 hover:text-slate-200 hover:bg-[#161F30] border border-transparent'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
