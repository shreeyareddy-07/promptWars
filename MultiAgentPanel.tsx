import React, { useState } from 'react';
import {
  Bot,
  CloudRain,
  PackageSearch,
  Route,
  Cpu,
  Send,
  CheckCircle2,
  XCircle,
  Sparkles,
  ChevronRight,
  Filter,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import {
  AgentId,
  AgentLogEntry,
  AgentProfile,
  AutonomousMode,
  PendingApproval,
} from '../types';

interface MultiAgentPanelProps {
  agents: Record<AgentId, AgentProfile>;
  logs: AgentLogEntry[];
  mode: AutonomousMode;
  pendingApprovals: PendingApproval[];
  selectedAgentId: AgentId | null;
  onSelectAgent: (id: AgentId | null) => void;
  onInjectDirective: (agentId: AgentId, directive: string) => void;
  onApprovePending: (approvalId: string) => void;
  onRejectPending: (approvalId: string) => void;
  onFocusNode: (nodeId: string) => void;
  onFocusVehicle: (vehicleId: string) => void;
}

const AGENT_META: Record<
  AgentId,
  { colorClass: string; badgeClass: string; borderClass: string; icon: React.ReactNode }
> = {
  'WEATHER-AI': {
    colorClass: 'text-red-300',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/35',
    borderClass: 'border-red-500/40',
    icon: <CloudRain className="w-3.5 h-3.5 text-red-400" />,
  },
  'SUPPLY-AI': {
    colorClass: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    borderClass: 'border-emerald-500/40',
    icon: <PackageSearch className="w-3.5 h-3.5 text-emerald-400" />,
  },
  'ROUTE-AI': {
    colorClass: 'text-cyan-300',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
    borderClass: 'border-cyan-500/40',
    icon: <Route className="w-3.5 h-3.5 text-cyan-400" />,
  },
  'COMMAND-AI': {
    colorClass: 'text-amber-300',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    borderClass: 'border-amber-500/40',
    icon: <Cpu className="w-3.5 h-3.5 text-amber-400" />,
  },
};

const QUICK_DIRECTIVES: Record<AgentId, string[]> = {
  'WEATHER-AI': ['Increase flood polling to 15s', 'Enforce 500m hazard buffer'],
  'SUPPLY-AI': ['Prioritize Medical Kits & Water', 'Reserve backup generators'],
  'ROUTE-AI': ['Prefer UAV airlift corridors', 'Avoid all low-elevation bridges'],
  'COMMAND-AI': ['Prioritize highest-urgency camp', 'Accelerate convoy dispatch'],
};

export const MultiAgentPanel: React.FC<MultiAgentPanelProps> = ({
  agents,
  logs,
  mode,
  pendingApprovals,
  selectedAgentId,
  onSelectAgent,
  onInjectDirective,
  onApprovePending,
  onRejectPending,
  onFocusNode,
  onFocusVehicle,
}) => {
  const [agentFilter, setAgentFilter] = useState<AgentId | 'ALL'>('ALL');
  const [directiveText, setDirectiveText] = useState('');

  const activeAgent = selectedAgentId ? agents[selectedAgentId] : null;
  const filteredLogs =
    agentFilter === 'ALL' ? logs : logs.filter((l) => l.agent === agentFilter);

  const handleDirectiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgentId || !directiveText.trim()) return;
    onInjectDirective(selectedAgentId, directiveText.trim());
    setDirectiveText('');
  };

  return (
    <div className="h-full bg-[#111827]/70 border border-[#1F2937] rounded-lg flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2 bg-[#111827] border-b border-[#1F2937] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-semibold text-white tracking-tight">
            Multi-Agent Orchestration Network
          </h2>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold border ${
            mode === 'FULL_AUTONOMOUS'
              ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
          }`}
        >
          {mode === 'FULL_AUTONOMOUS' ? 'AUTONOMOUS' : 'HITL GATE'}
        </span>
      </div>

      {/* 4 Agent Cards Grid */}
      <div className="p-2 grid grid-cols-2 gap-1.5 border-b border-[#1F2937] bg-[#090D16]/60 shrink-0">
        {(Object.keys(agents) as AgentId[]).map((id) => {
          const agent = agents[id];
          const meta = AGENT_META[id];
          const isSelected = selectedAgentId === id;

          return (
            <button
              key={id}
              onClick={() => onSelectAgent(isSelected ? null : id)}
              className={`text-left p-2 rounded-md border transition-all cursor-pointer ${
                isSelected
                  ? `bg-[#161F30] ${meta.borderClass} shadow-[0_0_12px_rgba(6,182,212,0.12)]`
                  : 'bg-[#111827] border-[#1F2937] hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  {meta.icon}
                  <span className={`font-mono-tech text-[10px] font-bold truncate ${meta.colorClass}`}>
                    [{id}]
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  {agent.confidence}%
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-1">
                <span className="text-[10px] text-slate-300 truncate">{agent.metricsValue}</span>
                <span
                  className={`px-1 py-0.2 rounded text-[9px] font-mono-tech border ${
                    agent.status === 'AWAITING_APPROVAL'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-[#090D16] text-slate-300 border-[#1F2937]'
                  }`}
                >
                  {agent.status === 'AWAITING_APPROVAL' ? 'HOLD' : agent.status}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Human-in-the-Loop Pending Approvals Queue */}
      {pendingApprovals.length > 0 && (
        <div className="p-2 bg-amber-500/10 border-b border-amber-500/35 space-y-1.5 shrink-0 max-h-44 overflow-y-auto">
          <div className="flex items-center justify-between text-[10px] font-mono-tech font-bold text-amber-300 uppercase">
            <span className="flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              Operator Approval Required ({pendingApprovals.length})
            </span>
          </div>
          {pendingApprovals.map((item) => (
            <div
              key={item.id}
              className="bg-[#090D16] border border-amber-500/40 rounded p-2 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-white">{item.title}</div>
                  <div className="text-[10px] text-slate-300 leading-snug mt-0.5">
                    {item.description}
                  </div>
                </div>
                <span className="font-mono-tech text-[10px] text-emerald-300 shrink-0">
                  {item.etaImpact}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="font-mono-tech text-[9px] text-slate-400">
                  Proposed by [{item.proposedBy}] · {item.createdAt}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onRejectPending(item.id)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/35 cursor-pointer"
                  >
                    <XCircle className="w-3 h-3" /> Reject
                  </button>
                  <button
                    onClick={() => onApprovePending(item.id)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" /> Approve
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Agent Inspector Drawer */}
      {activeAgent && (
        <div className="p-2.5 bg-[#0F1624] border-b border-[#1F2937] space-y-2 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                {AGENT_META[activeAgent.id].icon}
                <span className="text-xs font-semibold text-white">{activeAgent.name}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">{activeAgent.currentObjective}</p>
            </div>
            <button
              onClick={() => onSelectAgent(null)}
              className="text-[10px] font-mono-tech text-slate-400 hover:text-white px-1.5 py-0.5 rounded border border-[#1F2937] cursor-pointer"
            >
              Close
            </button>
          </div>

          {/* Decision Tree */}
          <div className="bg-[#090D16] border border-[#1F2937] rounded p-2 space-y-1.5">
            <div className="text-[10px] font-mono-tech uppercase text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-cyan-400" /> Active Reasoning Chain
            </div>
            {activeAgent.decisionTree.map((node, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                <span
                  className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${
                    node.status === 'COMPLETE'
                      ? 'bg-emerald-400'
                      : node.status === 'ACTIVE'
                        ? 'bg-cyan-400 animate-pulse'
                        : 'bg-slate-600'
                  }`}
                />
                <div className="min-w-0">
                  <span className="font-medium text-slate-200">{node.step}: </span>
                  <span className="text-slate-400">{node.detail}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Manual Directive Override */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1">
              {QUICK_DIRECTIVES[activeAgent.id].map((preset) => (
                <button
                  key={preset}
                  onClick={() => onInjectDirective(activeAgent.id, preset)}
                  className="text-[10px] px-2 py-0.5 rounded bg-[#111827] hover:bg-cyan-500/15 text-cyan-300 border border-[#1F2937] hover:border-cyan-500/40 transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <form onSubmit={handleDirectiveSubmit} className="flex gap-1.5">
              <input
                type="text"
                value={directiveText}
                onChange={(e) => setDirectiveText(e.target.value)}
                placeholder={`Inject directive to ${activeAgent.id}...`}
                className="flex-1 bg-[#090D16] border border-[#1F2937] focus:border-cyan-400 rounded px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3 h-3" />
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Filter Bar for Live Collaboration Stream */}
      <div className="px-2.5 py-1.5 bg-[#090D16] border-b border-[#1F2937] flex items-center justify-between gap-1 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1 text-[10px] text-slate-400">
          <Filter className="w-3 h-3" />
          {(['ALL', 'WEATHER-AI', 'SUPPLY-AI', 'ROUTE-AI', 'COMMAND-AI'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setAgentFilter(f)}
              className={`px-1.5 py-0.5 rounded font-mono-tech transition-colors cursor-pointer ${
                agentFilter === f
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {f === 'ALL' ? 'ALL' : f.replace('-AI', '')}
            </button>
          ))}
        </div>
        <span className="font-mono-tech text-[10px] text-slate-500 shrink-0">
          {filteredLogs.length} events
        </span>
      </div>

      {/* Live Collaboration Message Stream */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 bg-[#090D16]/40">
        {filteredLogs.map((log) => {
          const meta = AGENT_META[log.agent];
          const sevBorder =
            log.severity === 'CRITICAL'
              ? 'border-l-red-500'
              : log.severity === 'WARN'
                ? 'border-l-amber-400'
                : log.severity === 'SUCCESS'
                  ? 'border-l-emerald-400'
                  : 'border-l-cyan-500';

          return (
            <div
              key={log.id}
              className={`bg-[#111827]/90 border border-[#1F2937] border-l-2 ${sevBorder} rounded p-2 text-[11px] hover:bg-[#161F30] transition-colors`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <div className="flex items-center gap-1 min-w-0">
                  <button
                    onClick={() => onSelectAgent(log.agent)}
                    className={`px-1.5 py-0.2 rounded text-[9px] font-mono-tech font-bold border cursor-pointer ${meta.badgeClass}`}
                  >
                    [{log.agent}]
                  </button>
                  {log.targetAgent && (
                    <span className="flex items-center gap-0.5 text-[9px] font-mono-tech text-slate-400">
                      <ArrowRight className="w-2.5 h-2.5" />
                      {log.targetAgent}
                    </span>
                  )}
                </div>
                <span className="font-mono-tech text-[9px] text-slate-500 shrink-0">
                  {log.timestamp}
                </span>
              </div>

              <p className="text-slate-200 leading-snug">{log.message}</p>

              {(log.telemetryTag || log.relatedNodeId || log.relatedVehicleId) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {log.telemetryTag && (
                    <span className="px-1.5 py-0.2 rounded bg-[#090D16] border border-[#1F2937] font-mono-tech text-[9px] text-cyan-300">
                      {log.telemetryTag}
                    </span>
                  )}
                  {log.relatedNodeId && (
                    <button
                      onClick={() => onFocusNode(log.relatedNodeId!)}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-slate-800 hover:bg-cyan-500/20 text-[9px] font-mono-tech text-slate-200 hover:text-cyan-200 cursor-pointer"
                    >
                      Locate Node <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                  {log.relatedVehicleId && (
                    <button
                      onClick={() => onFocusVehicle(log.relatedVehicleId!)}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-slate-800 hover:bg-emerald-500/20 text-[9px] font-mono-tech text-slate-200 hover:text-emerald-200 cursor-pointer"
                    >
                      Track Unit <ChevronRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
