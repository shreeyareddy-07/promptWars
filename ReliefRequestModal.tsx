import React, { useState, useEffect } from 'react';
import {
  X,
  AlertOctagon,
  PackageCheck,
  CloudRain,
  Route,
  Cpu,
  CheckCircle2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { AutonomousMode, MapNode, ReliefRequestInput } from '../types';

interface ReliefRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  camps: MapNode[];
  prefillCampId?: string | null;
  mode: AutonomousMode;
  onSubmitRequest: (req: ReliefRequestInput) => void;
}

export const ReliefRequestModal: React.FC<ReliefRequestModalProps> = ({
  isOpen,
  onClose,
  camps,
  prefillCampId,
  mode,
  onSubmitRequest,
}) => {
  const [targetNodeId, setTargetNodeId] = useState<string>('');
  const [priority, setPriority] = useState<'CRITICAL' | 'HIGH' | 'ELEVATED'>('CRITICAL');
  const [medicalKits, setMedicalKits] = useState(500);
  const [waterLiters, setWaterLiters] = useState(2000);
  const [mres, setMres] = useState(800);
  const [tarps, setTarps] = useState(200);
  const [generators, setGenerators] = useState(4);
  const [notes, setNotes] = useState('Urgent trauma & potable water replenishment');
  const [pipelineStep, setPipelineStep] = useState<number>(0); // 0=form, 1..4=animating

  useEffect(() => {
    if (!isOpen) {
      setPipelineStep(0);
      return;
    }
    const chosen = camps.find((c) => c.id === prefillCampId) || camps[0];
    if (chosen) {
      setTargetNodeId(chosen.id);
      if (prefillCampId && chosen.demand) {
        const medGap = Math.max(
          100,
          chosen.demand.medicalKits - (chosen.stock.medicalKits + (chosen.inbound?.medicalKits ?? 0))
        );
        const waterGap = Math.max(
          500,
          chosen.demand.waterLiters - (chosen.stock.waterLiters + (chosen.inbound?.waterLiters ?? 0))
        );
        setMedicalKits(medGap);
        setWaterLiters(waterGap);
      }
    }
  }, [isOpen, prefillCampId, camps]);

  if (!isOpen) return null;

  const handleApplyAlphaPreset = () => {
    if (camps[0]) setTargetNodeId(camps[0].id);
    setPriority('CRITICAL');
    setMedicalKits(500);
    setWaterLiters(2000);
    setMres(600);
    setTarps(150);
    setGenerators(4);
    setNotes('500 Medical Kits & 2,000L Water urgent dispatch');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetNodeId) return;

    setPipelineStep(1);
    setTimeout(() => setPipelineStep(2), 450);
    setTimeout(() => setPipelineStep(3), 900);
    setTimeout(() => setPipelineStep(4), 1350);
    setTimeout(() => {
      onSubmitRequest({
        targetNodeId,
        priority,
        medicalKits,
        waterLiters,
        mres,
        tarps,
        generators,
        notes,
      });
      onClose();
    }, 1850);
  };

  const stages = [
    {
      agent: 'SUPPLY-AI',
      title: 'Scanning Regional Depots & Reserving SKUs',
      icon: <PackageCheck className="w-4 h-4 text-emerald-400" />,
    },
    {
      agent: 'WEATHER-AI',
      title: 'Validating Corridor Weather & Flood Margins',
      icon: <CloudRain className="w-4 h-4 text-red-400" />,
    },
    {
      agent: 'ROUTE-AI',
      title: 'Computing Safe Detour & Assigning Fleet Unit',
      icon: <Route className="w-4 h-4 text-cyan-400" />,
    },
    {
      agent: 'COMMAND-AI',
      title:
        mode === 'FULL_AUTONOMOUS'
          ? 'Executing Autonomous Dispatch Order'
          : 'Queuing Dispatch Plan for Operator Approval',
      icon: <Cpu className="w-4 h-4 text-amber-400" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-[#111827] border border-[#1F2937] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 bg-[#090D16] border-b border-[#1F2937] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              Create Emergency Relief Request
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={pipelineStep > 0}
            className="text-slate-400 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pipelineStep === 0 ? (
          <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between bg-cyan-500/10 border border-cyan-500/25 rounded-md px-3 py-2">
              <span className="text-[11px] text-cyan-200">
                Quick-fill tactical preset for immediate simulation
              </span>
              <button
                type="button"
                onClick={handleApplyAlphaPreset}
                className="flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 font-semibold text-[11px] border border-cyan-500/40 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                500 Med + 2,000L Water
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Target Relief Camp / Shelter
                </label>
                <select
                  value={targetNodeId}
                  onChange={(e) => setTargetNodeId(e.target.value)}
                  className="w-full bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none"
                >
                  {camps.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.name} (Urgency {c.urgencyScore})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Triage Priority Level
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['CRITICAL', 'HIGH', 'ELEVATED'] as const).map((lvl) => (
                    <button
                      type="button"
                      key={lvl}
                      onClick={() => setPriority(lvl)}
                      className={`py-1.5 rounded font-mono-tech text-[10px] font-bold border cursor-pointer ${
                        priority === lvl
                          ? lvl === 'CRITICAL'
                            ? 'bg-red-500/20 text-red-300 border-red-500/50'
                            : lvl === 'HIGH'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                              : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                          : 'bg-[#090D16] text-slate-400 border-[#1F2937]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <NumberInput label="Medical Kits" value={medicalKits} onChange={setMedicalKits} step={50} />
              <NumberInput label="Potable Water (L)" value={waterLiters} onChange={setWaterLiters} step={250} />
              <NumberInput label="MRE Ration Packs" value={mres} onChange={setMres} step={100} />
              <NumberInput label="Shelter Tarps" value={tarps} onChange={setTarps} step={50} />
              <NumberInput label="Generators" value={generators} onChange={setGenerators} step={1} />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Operational Directive / Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded px-2.5 py-1.5 text-slate-100 focus:outline-none"
              />
            </div>

            <div className="pt-2 border-t border-[#1F2937] flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400 font-mono-tech">
                Mode:{' '}
                <span className={mode === 'FULL_AUTONOMOUS' ? 'text-cyan-300' : 'text-amber-300'}>
                  {mode === 'FULL_AUTONOMOUS' ? 'AUTO-DISPATCH' : 'OPERATOR APPROVAL'}
                </span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold cursor-pointer shadow-[0_0_16px_rgba(6,182,212,0.3)]"
                >
                  Trigger AI Orchestration
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="p-5 space-y-3">
            <div className="text-xs font-mono-tech text-cyan-300 uppercase tracking-wider">
              Live Multi-Agent Dispatch Pipeline
            </div>
            <div className="space-y-2.5">
              {stages.map((st, idx) => {
                const stepNum = idx + 1;
                const isDone = pipelineStep > stepNum;
                const isCurrent = pipelineStep === stepNum;
                return (
                  <div
                    key={st.agent}
                    className={`flex items-center justify-between p-2.5 rounded-md border transition-all ${
                      isDone
                        ? 'bg-emerald-500/10 border-emerald-500/35'
                        : isCurrent
                          ? 'bg-cyan-500/10 border-cyan-500/45'
                          : 'bg-[#090D16] border-[#1F2937] opacity-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {st.icon}
                      <div>
                        <div className="font-mono-tech text-[10px] font-bold text-slate-300">
                          [{st.agent}]
                        </div>
                        <div className="text-xs text-white">{st.title}</div>
                      </div>
                    </div>
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : isCurrent ? (
                      <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const NumberInput: React.FC<{
  label: string;
  value: number;
  onChange: (n: number) => void;
  step: number;
}> = ({ label, value, onChange, step }) => (
  <div>
    <label className="block text-[10px] font-mono-tech text-slate-400 mb-1">{label}</label>
    <input
      type="number"
      min={0}
      step={step}
      value={value}
      onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
      className="w-full bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded px-2 py-1 font-mono-tech text-xs text-slate-100 focus:outline-none"
    />
  </div>
);
