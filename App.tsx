import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AgentId,
  AgentLogEntry,
  AgentProfile,
  AutonomousMode,
  FleetVehicle,
  GeoPoint,
  HazardZone,
  MapNode,
  NavSection,
  PendingApproval,
  ReliefRequestInput,
  ScenarioId,
  WeatherTelemetry,
} from './types';
import { SCENARIOS } from './data/scenarios';
import {
  buildSafeDetourPath,
  createHazardPolygonAround,
  formatSimClock,
  interpolateAlongPath,
} from './utils/geometry';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { LeftNavRail } from './components/LeftNavRail';
import { TacticalMap } from './components/TacticalMap';
import { MultiAgentPanel } from './components/MultiAgentPanel';
import { MatrixTab, ResourceMatrix } from './components/ResourceMatrix';
import { ReliefRequestModal } from './components/ReliefRequestModal';
import { HazardsAlertsView } from './components/HazardsAlertsView';
import { AuthPage } from './components/AuthPage';
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  dbClearSimulatedHazards,
  dbInsertHazard,
  dbInsertLog,
  dbInsertPendingApproval,
  dbInsertReliefRequest,
  dbUpdateAgent,
  dbUpdateApprovalStatus,
  dbUpdateNodeStock,
  dbUpsertVehicle,
  fetchScenarioFromSupabase,
} from './services/supabaseSync';

function cloneScenarioState(id: ScenarioId) {
  const s = SCENARIOS[id];
  return {
    nodes: JSON.parse(JSON.stringify(s.nodes)) as MapNode[],
    hazards: JSON.parse(JSON.stringify(s.hazards)) as HazardZone[],
    fleet: JSON.parse(JSON.stringify(s.fleet)) as FleetVehicle[],
    agents: JSON.parse(JSON.stringify(s.agents)) as Record<AgentId, AgentProfile>,
    logs: JSON.parse(JSON.stringify(s.initialLogs)) as AgentLogEntry[],
    weather: JSON.parse(JSON.stringify(s.weather)) as WeatherTelemetry,
  };
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [demoEmail, setDemoEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState<boolean>(!isSupabaseConfigured);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setAuthChecked(true);
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session ?? null);
        setAuthChecked(true);
      })
      .catch(() => {
        setAuthChecked(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthChecked(true);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = useCallback(async () => {
    setDemoEmail(null);
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
  }, []);

  const [scenarioId, setScenarioId] = useState<ScenarioId>('monsoon');
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mode, setMode] = useState<AutonomousMode>('FULL_AUTONOMOUS');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [simSpeed, setSimSpeed] = useState<1 | 2 | 5>(1);
  const [simSeconds, setSimSeconds] = useState<number>(0);

  const initial = useMemo(() => cloneScenarioState('monsoon'), []);
  const [nodes, setNodes] = useState<MapNode[]>(initial.nodes);
  const [hazards, setHazards] = useState<HazardZone[]>(initial.hazards);
  const [fleet, setFleet] = useState<FleetVehicle[]>(initial.fleet);
  const [agents, setAgents] = useState<Record<AgentId, AgentProfile>>(initial.agents);
  const [logs, setLogs] = useState<AgentLogEntry[]>(initial.logs);
  const [weather, setWeather] = useState<WeatherTelemetry>(initial.weather);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);

  // Selections & UI Modals
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [selectedHazardId, setSelectedHazardId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId | null>(null);
  const [matrixTab, setMatrixTab] = useState<MatrixTab>('suppliers');
  const [isMatrixCollapsed, setIsMatrixCollapsed] = useState<boolean>(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState<boolean>(false);
  const [prefillCampId, setPrefillCampId] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<'connecting' | 'connected' | 'local'>(
    isSupabaseConfigured ? 'connecting' : 'local'
  );

  const simTickCounterRef = useRef(0);
  const simSecondsRef = useRef(0);
  const scenarioIdRef = useRef<ScenarioId>(scenarioId);
  simSecondsRef.current = simSeconds;
  scenarioIdRef.current = scenarioId;

  const hydrateFromSupabase = useCallback(async (id: ScenarioId) => {
    if (!isSupabaseConfigured) {
      setDbStatus('local');
      return;
    }
    setDbStatus('connecting');
    try {
      const remote = await fetchScenarioFromSupabase(id);
      if (remote && scenarioIdRef.current === id) {
        setNodes(remote.nodes);
        setHazards(remote.hazards);
        setFleet(remote.fleet);
        setAgents(remote.agents);
        if (remote.logs.length > 0) setLogs(remote.logs);
        setWeather(remote.weather);
        setPendingApprovals(remote.pendingApprovals);
        setDbStatus('connected');
      } else {
        setDbStatus('local');
      }
    } catch {
      setDbStatus('local');
    }
  }, []);

  useEffect(() => {
    void hydrateFromSupabase('monsoon');
  }, [hydrateFromSupabase]);

  const appendLog = useCallback(
    (entry: Omit<AgentLogEntry, 'id' | 'timestamp'>, persist = true) => {
      const newEntry: AgentLogEntry = {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatSimClock(simSecondsRef.current),
      };
      setLogs((prev) => [newEntry, ...prev].slice(0, 80));
      if (persist) {
        void dbInsertLog(scenarioIdRef.current, newEntry);
      }
    },
    []
  );

  // Switch Scenario Handler
  const handleScenarioChange = useCallback(
    (id: ScenarioId) => {
      const fresh = cloneScenarioState(id);
      setScenarioId(id);
      scenarioIdRef.current = id;
      setNodes(fresh.nodes);
      setHazards(fresh.hazards);
      setFleet(fresh.fleet);
      setAgents(fresh.agents);
      setLogs(fresh.logs);
      setWeather(fresh.weather);
      setPendingApprovals([]);
      setSelectedNodeId(null);
      setSelectedVehicleId(null);
      setSelectedHazardId(null);
      setSelectedAgentId(null);
      setSimSeconds(0);
      simTickCounterRef.current = 0;
      void hydrateFromSupabase(id);
    },
    [hydrateFromSupabase]
  );

  // Mode toggle handler
  const handleModeChange = useCallback(
    (newMode: AutonomousMode) => {
      setMode(newMode);
      appendLog({
        agent: 'COMMAND-AI',
        targetAgent: 'ALL',
        severity: newMode === 'FULL_AUTONOMOUS' ? 'INFO' : 'WARN',
        action: 'MODE_SWITCH',
        message:
          newMode === 'FULL_AUTONOMOUS'
            ? 'Switched to FULL AUTONOMOUS mode. Agents authorized for zero-latency dispatch & rerouting.'
            : 'Switched to HUMAN-IN-THE-LOOP mode. High-impact dispatches and reroutes require operator approval.',
        telemetryTag: newMode,
      });
    },
    [appendLog]
  );

  // Live Simulation Loop
  useEffect(() => {
    if (!isPlaying) return;

    const intervalMs = 1000;
    const timer = setInterval(() => {
      simTickCounterRef.current += 1;
      const tick = simTickCounterRef.current;
      setSimSeconds((s) => s + simSpeed);

      // Move fleet vehicles along their safe routes
      setFleet((prevFleet) =>
        prevFleet.map((v) => {
          if (v.isPaused || v.status === 'AWAITING_APPROVAL') return v;
          const nextProg = v.progress + v.speedFactor * simSpeed * 0.65;
          if (nextProg >= 100) {
            // Delivered! Cycle convoy back to 4% for continuous live telemetry
            return {
              ...v,
              progress: 4,
              etaMinutes: Math.max(12, Math.round(28 / v.speedFactor)),
              fuelOrBattery: Math.min(98, v.fuelOrBattery + 18),
            };
          }
          const remainingRatio = (100 - nextProg) / 100;
          const approxEta = Math.max(1, Math.round(remainingRatio * (34 / v.speedFactor)));
          const drain = v.type === 'DRONE' ? 0.32 : 0.16;
          return {
            ...v,
            progress: nextProg,
            etaMinutes: approxEta,
            fuelOrBattery: Math.max(22, v.fuelOrBattery - drain * simSpeed),
          };
        })
      );

      // Subtle live weather fluctuations
      if (tick % 3 === 0) {
        setWeather((w) => {
          const rainDelta = Math.round((Math.random() - 0.48) * 4);
          const windDelta = Math.round((Math.random() - 0.48) * 3);
          return {
            ...w,
            rainfallMmHr: Math.max(0, w.rainfallMmHr + rainDelta),
            windKmh: Math.max(8, w.windKmh + windDelta),
          };
        });
      }

      // Periodic AI Agent collaboration logs
      if (tick % 5 === 0) {
        setFleet((currFleet) => {
          const sampleVehicle = currFleet[tick % currFleet.length];
          setNodes((currNodes) => {
            const camps = currNodes.filter((n) => n.kind !== 'SUPPLIER');
            const sampleCamp = camps[tick % camps.length];

            const cycle = (tick / 5) % 4;
            if (cycle === 1 && sampleCamp) {
              appendLog(
                {
                  agent: 'WEATHER-AI',
                  targetAgent: 'ROUTE-AI',
                  severity: 'INFO',
                  action: 'TELEMETRY_SYNC',
                  message: `Doppler sweep updated near ${sampleCamp.name.split('·')[0].trim()}; corridor visibility nominal.`,
                  telemetryTag: sampleCamp.code,
                  relatedNodeId: sampleCamp.id,
                },
                false
              );
            } else if (cycle === 2 && sampleCamp) {
              appendLog(
                {
                  agent: 'SUPPLY-AI',
                  targetAgent: 'COMMAND-AI',
                  severity: 'INFO',
                  action: 'INVENTORY_AUDIT',
                  message: `Verified stock burn-rate at ${sampleCamp.code}; inbound buffer tracking ${sampleCamp.urgencyScore}% urgency.`,
                  telemetryTag: `URGENCY ${sampleCamp.urgencyScore}`,
                  relatedNodeId: sampleCamp.id,
                },
                false
              );
            } else if (cycle === 3 && sampleVehicle) {
              appendLog(
                {
                  agent: 'ROUTE-AI',
                  targetAgent: 'ALL',
                  severity: 'SUCCESS',
                  action: 'WAYPOINT_CHECK',
                  message: `${sampleVehicle.callsign} cleared checkpoint at ${Math.round(sampleVehicle.progress)}% transit (ETA ${sampleVehicle.etaMinutes}m).`,
                  telemetryTag: `-${sampleVehicle.timeSavedMinutes}m SAVED`,
                  relatedVehicleId: sampleVehicle.id,
                },
                false
              );
            } else if (sampleVehicle) {
              appendLog(
                {
                  agent: 'COMMAND-AI',
                  targetAgent: 'SUPPLY-AI',
                  severity: 'INFO',
                  action: 'DISPATCH_SYNC',
                  message: `Confirmed continuous telemetry lock with ${sampleVehicle.destinationName.split('·')[0].trim()} staging team.`,
                  telemetryTag: 'SYNC OK',
                  relatedVehicleId: sampleVehicle.id,
                },
                false
              );
            }
            return currNodes;
          });
          return currFleet;
        });
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isPlaying, simSpeed, appendLog]);

  // Trigger Flash Flood / Roadblock simulation
  const handleTriggerFlashFlood = useCallback(
    (customPoint?: GeoPoint) => {
      // Pick an active vehicle to block & reroute
      const targetVehicle =
        fleet.find((v) => v.status !== 'AWAITING_APPROVAL' && v.progress < 85) || fleet[0];
      if (!targetVehicle) return;

      const { point: currPos } = interpolateAlongPath(
        targetVehicle.safePath,
        targetVehicle.progress
      );
      const aheadProgress = Math.min(82, Math.max(targetVehicle.progress + 18, 52));
      const { point: aheadPt } = interpolateAlongPath(targetVehicle.safePath, aheadProgress);
      const hazardCenter = customPoint || aheadPt;

      const newHazardId = `HAZ-SIM-${Date.now().toString().slice(-4)}`;
      const newHazard: HazardZone = {
        id: newHazardId,
        name:
          scenarioId === 'seismic'
            ? 'Aftershock Rubble Blockade'
            : scenarioId === 'cyclone'
              ? 'Downed Pylon & Surge Block'
              : 'Flash Flood Culvert Washout',
        type: scenarioId === 'seismic' ? 'ROADBLOCK' : 'FLOOD',
        severity: 'CRITICAL',
        polygon: createHazardPolygonAround(hazardCenter, 54, 40),
        center: hazardCenter,
        latLon: `${(16.9 + hazardCenter.y / 800).toFixed(3)}° N, ${(81.4 + hazardCenter.x / 800).toFixed(3)}° E`,
        metrics: {
          rainfallMmHr: scenarioId === 'seismic' ? 0 : 138,
          waterLevelM: scenarioId === 'seismic' ? undefined : 19.9,
          windKmh: weather.windKmh + 14,
          seismicPga: scenarioId === 'seismic' ? '0.49g' : undefined,
        },
        affectedCorridor: `${targetVehicle.callsign.split('·')[0].trim()} Active Corridor`,
        detectedAt: formatSimClock(simSecondsRef.current),
        isSimulated: true,
      };

      const destinationPt = targetVehicle.safePath[targetVehicle.safePath.length - 1];
      const newSafeDetour = buildSafeDetourPath(
        currPos,
        destinationPt,
        hazardCenter,
        hazards
      );

      setHazards((prev) => [...prev, newHazard]);
      setWeather((w) => ({ ...w, activeAlerts: w.activeAlerts + 1 }));
      setSelectedHazardId(newHazardId);
      void dbInsertHazard(scenarioId, newHazard);

      appendLog({
        agent: 'WEATHER-AI',
        targetAgent: 'ROUTE-AI',
        severity: 'CRITICAL',
        action: 'NEW_BLOCKAGE_DETECTED',
        message: `Flash hazard detected on ${targetVehicle.callsign} path (${newHazard.name}). Corridor closed immediately!`,
        telemetryTag: 'CORRIDOR BLOCKED',
        relatedVehicleId: targetVehicle.id,
      });

      if (mode === 'FULL_AUTONOMOUS') {
        const extraSaved = 21;
        const updatedVehicle: FleetVehicle = {
          ...targetVehicle,
          blockedPath: targetVehicle.safePath,
          safePath: newSafeDetour,
          progress: 5,
          status: 'SAFE_DETOUR',
          etaMinutes: targetVehicle.etaMinutes + 4,
          timeSavedMinutes: targetVehicle.timeSavedMinutes + extraSaved,
        };
        setFleet((prev) =>
          prev.map((v) => (v.id === targetVehicle.id ? updatedVehicle : v))
        );
        void dbUpsertVehicle(scenarioId, updatedVehicle);

        setAgents((prev) => ({
          ...prev,
          'WEATHER-AI': {
            ...prev['WEATHER-AI'],
            status: 'MONITORING',
            currentObjective: `Locked new hazard polygon: ${newHazard.name}`,
          },
          'ROUTE-AI': {
            ...prev['ROUTE-AI'],
            status: 'EXECUTING',
            currentObjective: `Diverted ${targetVehicle.callsign} onto computed safe bypass.`,
          },
          'COMMAND-AI': {
            ...prev['COMMAND-AI'],
            status: 'EXECUTING',
            currentObjective: `Autonomous detour approved for ${targetVehicle.destinationName}.`,
          },
        }));

        appendLog({
          agent: 'ROUTE-AI',
          targetAgent: 'COMMAND-AI',
          severity: 'WARN',
          action: 'DYNAMIC_DETOUR_LOCKED',
          message: `Recalculated ${targetVehicle.callsign} onto elevated safe detour around ${newHazard.name}. Saved ${extraSaved}m vs halt.`,
          telemetryTag: `-${extraSaved}m SAVED`,
          relatedVehicleId: targetVehicle.id,
        });

        appendLog({
          agent: 'COMMAND-AI',
          targetAgent: 'ALL',
          severity: 'SUCCESS',
          action: 'REROUTE_EXECUTED',
          message: `Autonomous override executed: ${targetVehicle.callsign} proceeding to ${targetVehicle.destinationName.split('·')[0].trim()}.`,
          telemetryTag: 'SAFE DETOUR',
          relatedVehicleId: targetVehicle.id,
        });
      } else {
        // HUMAN-IN-THE-LOOP: Hold vehicle & create approval request
        const heldVehicle: FleetVehicle = {
          ...targetVehicle,
          blockedPath: targetVehicle.safePath,
          safePath: newSafeDetour,
          progress: 5,
          status: 'AWAITING_APPROVAL',
        };
        setFleet((prev) =>
          prev.map((v) => (v.id === targetVehicle.id ? heldVehicle : v))
        );
        void dbUpsertVehicle(scenarioId, heldVehicle);

        setAgents((prev) => ({
          ...prev,
          'COMMAND-AI': {
            ...prev['COMMAND-AI'],
            status: 'AWAITING_APPROVAL',
            currentObjective: `Awaiting operator sign-off to reroute ${targetVehicle.callsign}.`,
          },
        }));

        const approval: PendingApproval = {
          id: `apr-${Date.now()}`,
          createdAt: formatSimClock(simSecondsRef.current),
          title: `Approve Safe Detour: ${targetVehicle.callsign}`,
          description: `Corridor blocked by ${newHazard.name}. ROUTE-AI proposes elevated bypass to ${targetVehicle.destinationName.split('·')[0].trim()}.`,
          proposedBy: 'ROUTE-AI',
          urgency: 'CRITICAL',
          etaImpact: '+4m detour (vs halt)',
          payload: {
            type: 'REROUTE',
            vehicleId: targetVehicle.id,
          },
        };
        setPendingApprovals((prev) => [approval, ...prev]);
        void dbInsertPendingApproval(scenarioId, approval);

        appendLog({
          agent: 'COMMAND-AI',
          targetAgent: 'OPERATOR',
          severity: 'WARN',
          action: 'APPROVAL_REQUESTED',
          message: `HITL Gate: Proposed safe detour for ${targetVehicle.callsign} awaiting operator confirmation.`,
          telemetryTag: 'HITL HOLD',
          relatedVehicleId: targetVehicle.id,
        });
      }
    },
    [fleet, hazards, mode, scenarioId, weather.windKmh, appendLog]
  );

  const handleClearSimulatedHazards = useCallback(() => {
    const removedCount = hazards.filter((h) => h.isSimulated).length;
    if (removedCount === 0) return;
    setHazards((prev) => prev.filter((h) => !h.isSimulated));
    setWeather((w) => ({
      ...w,
      activeAlerts: Math.max(SCENARIOS[scenarioId].weather.activeAlerts, w.activeAlerts - removedCount),
    }));
    setSelectedHazardId(null);
    void dbClearSimulatedHazards(scenarioId);
    appendLog({
      agent: 'WEATHER-AI',
      targetAgent: 'ALL',
      severity: 'INFO',
      action: 'HAZARDS_CLEARED',
      message: `Cleared ${removedCount} simulated roadblock polygon(s); grid restored to baseline hazards.`,
      telemetryTag: 'GRID RESET',
    });
  }, [hazards, scenarioId, appendLog]);

  // Approve / Reject HITL Pending Actions
  const handleApprovePending = useCallback(
    (approvalId: string) => {
      const target = pendingApprovals.find((a) => a.id === approvalId);
      if (!target) return;

      setPendingApprovals((prev) => prev.filter((a) => a.id !== approvalId));
      void dbUpdateApprovalStatus(approvalId, 'APPROVED');

      if (target.payload.type === 'REROUTE' && target.payload.vehicleId) {
        const vObj = fleet.find((v) => v.id === target.payload.vehicleId);
        if (vObj) {
          const updated: FleetVehicle = {
            ...vObj,
            status: 'SAFE_DETOUR',
            timeSavedMinutes: vObj.timeSavedMinutes + 21,
          };
          setFleet((prev) => prev.map((v) => (v.id === vObj.id ? updated : v)));
          void dbUpsertVehicle(scenarioId, updated);
        }
      } else if (target.payload.type === 'DISPATCH' && target.payload.vehicleId) {
        const vObj = fleet.find((v) => v.id === target.payload.vehicleId);
        if (vObj) {
          const updated: FleetVehicle = { ...vObj, status: 'SAFE_DETOUR' };
          setFleet((prev) => prev.map((v) => (v.id === vObj.id ? updated : v)));
          void dbUpsertVehicle(scenarioId, updated);
        }
      }

      setAgents((prev) => ({
        ...prev,
        'COMMAND-AI': {
          ...prev['COMMAND-AI'],
          status: 'EXECUTING',
          currentObjective: `Operator approved: ${target.title}`,
        },
      }));

      appendLog({
        agent: 'COMMAND-AI',
        targetAgent: 'ALL',
        severity: 'SUCCESS',
        action: 'OPERATOR_APPROVED',
        message: `Operator approved "${target.title}". Unit cleared for immediate transit.`,
        telemetryTag: 'APPROVED',
        relatedVehicleId: target.payload.vehicleId,
      });
    },
    [pendingApprovals, appendLog]
  );

  const handleRejectPending = useCallback(
    (approvalId: string) => {
      const target = pendingApprovals.find((a) => a.id === approvalId);
      if (!target) return;
      setPendingApprovals((prev) => prev.filter((a) => a.id !== approvalId));
      void dbUpdateApprovalStatus(approvalId, 'REJECTED');
      if (target.payload.vehicleId) {
        const vObj = fleet.find((v) => v.id === target.payload.vehicleId);
        if (vObj) {
          const updated: FleetVehicle = { ...vObj, status: 'ON_SCHEDULE', isPaused: true };
          setFleet((prev) => prev.map((v) => (v.id === vObj.id ? updated : v)));
          void dbUpsertVehicle(scenarioId, updated);
        }
      }
      appendLog({
        agent: 'COMMAND-AI',
        targetAgent: 'OPERATOR',
        severity: 'WARN',
        action: 'OPERATOR_REJECTED',
        message: `Operator rejected "${target.title}". Unit placed on standby hold.`,
        telemetryTag: 'HELD',
      });
    },
    [pendingApprovals, appendLog]
  );

  // Inject Manual Directive to an Agent
  const handleInjectDirective = useCallback(
    (agentId: AgentId, directive: string) => {
      const updatedAgent: AgentProfile = {
        ...agents[agentId],
        status: 'EXECUTING',
        lastDirective: directive,
        currentObjective: `Operator Override: ${directive}`,
        decisionTree: [
          { step: 'Operator Directive Ingested', detail: directive, status: 'COMPLETE' },
          ...agents[agentId].decisionTree.slice(0, 2),
        ],
      };
      setAgents((prev) => ({
        ...prev,
        [agentId]: updatedAgent,
      }));
      void dbUpdateAgent(scenarioId, updatedAgent);

      appendLog({
        agent: agentId,
        targetAgent: 'COMMAND-AI',
        severity: 'WARN',
        action: 'OPERATOR_DIRECTIVE',
        message: `Executing operator directive: "${directive}". Recalibrating multi-agent weights.`,
        telemetryTag: 'OVERRIDE',
      });
    },
    [agents, scenarioId, appendLog]
  );

  // Reserve Supplier Lot
  const handleReserveSupplier = useCallback(
    (supplierId: string) => {
      const sup = nodes.find((n) => n.id === supplierId);
      if (!sup) return;
      setNodes((prev) =>
        prev.map((n) =>
          n.id === supplierId ? { ...n, procurementStatus: 'RESERVED' } : n
        )
      );
      void dbUpdateNodeStock(supplierId, { procurementStatus: 'RESERVED' });
      appendLog({
        agent: 'SUPPLY-AI',
        targetAgent: 'COMMAND-AI',
        severity: 'SUCCESS',
        action: 'LOT_RESERVED',
        message: `Operator reserved emergency buffer lot at ${sup.name} (${sup.code}). Ready for convoy pickup.`,
        telemetryTag: `${sup.code} LOCKED`,
        relatedNodeId: sup.id,
      });
    },
    [nodes, appendLog]
  );

  // Force Re-Optimize Vehicle Path
  const handleForceRerouteVehicle = useCallback(
    (vehicleId: string) => {
      const v = fleet.find((item) => item.id === vehicleId);
      if (!v) return;
      const { point: currPos } = interpolateAlongPath(v.safePath, v.progress);
      const dest = v.safePath[v.safePath.length - 1];
      const nearestHazard = hazards[0]?.center || { x: 500, y: 300 };
      const reoptPath = buildSafeDetourPath(currPos, dest, nearestHazard, hazards);

      const updatedVehicle: FleetVehicle = {
        ...v,
        safePath: reoptPath,
        progress: 6,
        status: 'SAFE_DETOUR',
        timeSavedMinutes: v.timeSavedMinutes + 9,
        etaMinutes: Math.max(5, v.etaMinutes - 3),
      };

      setFleet((prev) =>
        prev.map((item) => (item.id === vehicleId ? updatedVehicle : item))
      );
      void dbUpsertVehicle(scenarioId, updatedVehicle);

      appendLog({
        agent: 'ROUTE-AI',
        targetAgent: 'ALL',
        severity: 'SUCCESS',
        action: 'PATH_REOPTIMIZED',
        message: `Re-optimized trajectory for ${v.callsign}; shaved 3 min off ETA with wider hazard clearance.`,
        telemetryTag: '-3m ETA',
        relatedVehicleId: v.id,
      });
    },
    [fleet, hazards, scenarioId, appendLog]
  );

  const handleToggleVehiclePause = useCallback(
    (vehicleId: string) => {
      const target = fleet.find((v) => v.id === vehicleId);
      if (!target) return;
      const updated: FleetVehicle = { ...target, isPaused: !target.isPaused };
      setFleet((prev) => prev.map((v) => (v.id === vehicleId ? updated : v)));
      void dbUpsertVehicle(scenarioId, updated);
    },
    [fleet, scenarioId]
  );

  // Submit Emergency Relief Request Modal
  const handleSubmitReliefRequest = useCallback(
    (req: ReliefRequestInput) => {
      const targetCamp = nodes.find((n) => n.id === req.targetNodeId);
      if (!targetCamp) return;

      // Choose best supplier with highest stock + reliability
      const suppliers = nodes.filter((n) => n.kind === 'SUPPLIER');
      const bestSupplier =
        suppliers.sort(
          (a, b) =>
            b.stock.medicalKits +
            b.stock.waterLiters / 10 -
            (a.stock.medicalKits + a.stock.waterLiters / 10)
        )[0] || suppliers[0];

      if (!bestSupplier) return;

      const useDrone = req.medicalKits >= 300 && req.waterLiters <= 1500 && weather.windKmh < 95;
      const useAmphib = scenarioId === 'monsoon' && req.waterLiters >= 2000;
      const vehicleType = useDrone ? 'DRONE' : useAmphib ? 'AMPHIBIOUS' : 'TRUCK';
      const numTag = Math.floor(30 + Math.random() * 69);
      const newVehicleId = `FLT-REQ-${Date.now().toString().slice(-4)}`;
      const callsign =
        vehicleType === 'DRONE'
          ? `DRONE-R${numTag} · PHOENIX`
          : vehicleType === 'AMPHIBIOUS'
            ? `AMPHIB-R${numTag} · HYDRA`
            : `TRUCK-R${numTag} · VALKYRIE`;

      const midHazard = hazards[0]?.center || { x: 480, y: 290 };
      const safePath = buildSafeDetourPath(
        bestSupplier.pos,
        targetCamp.pos,
        midHazard,
        hazards
      );

      const newVehicle: FleetVehicle = {
        id: newVehicleId,
        callsign,
        type: vehicleType,
        originId: bestSupplier.id,
        originName: bestSupplier.name,
        destinationId: targetCamp.id,
        destinationName: targetCamp.name,
        cargo: {
          medicalKits: req.medicalKits,
          waterLiters: req.waterLiters,
          mres: req.mres,
          tarps: req.tarps,
          generators: req.generators,
        },
        cargoSummary: `${req.medicalKits} Med · ${req.waterLiters.toLocaleString()}L Water · ${req.generators} Gen`,
        progress: 4,
        speedFactor: vehicleType === 'DRONE' ? 2.4 : 1.5,
        fuelOrBattery: 96,
        etaMinutes: vehicleType === 'DRONE' ? 12 : 21,
        timeSavedMinutes: 32,
        status: mode === 'FULL_AUTONOMOUS' ? 'SAFE_DETOUR' : 'AWAITING_APPROVAL',
        safePath,
        assignedBy: 'COMMAND-AI',
      };

      // Update supplier stock & camp inbound
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id === bestSupplier.id) {
            return {
              ...n,
              procurementStatus: 'DISPATCHING',
              stock: {
                medicalKits: Math.max(0, n.stock.medicalKits - req.medicalKits),
                waterLiters: Math.max(0, n.stock.waterLiters - req.waterLiters),
                mres: Math.max(0, n.stock.mres - req.mres),
                tarps: Math.max(0, n.stock.tarps - req.tarps),
                generators: Math.max(0, n.stock.generators - req.generators),
              },
            };
          }
          if (n.id === targetCamp.id) {
            return {
              ...n,
              inbound: {
                medicalKits: (n.inbound?.medicalKits ?? 0) + req.medicalKits,
                waterLiters: (n.inbound?.waterLiters ?? 0) + req.waterLiters,
                mres: (n.inbound?.mres ?? 0) + req.mres,
                tarps: (n.inbound?.tarps ?? 0) + req.tarps,
                generators: (n.inbound?.generators ?? 0) + req.generators,
              },
            };
          }
          return n;
        })
      );

      setFleet((prev) => [newVehicle, ...prev]);
      setSelectedVehicleId(newVehicleId);
      void dbUpsertVehicle(scenarioId, newVehicle);
      void dbInsertReliefRequest(
        scenarioId,
        req,
        newVehicleId,
        mode === 'FULL_AUTONOMOUS' ? 'APPROVED' : 'PENDING'
      );
      void dbUpdateNodeStock(bestSupplier.id, {
        procurementStatus: 'DISPATCHING',
        stock: {
          medicalKits: Math.max(0, bestSupplier.stock.medicalKits - req.medicalKits),
          waterLiters: Math.max(0, bestSupplier.stock.waterLiters - req.waterLiters),
          mres: Math.max(0, bestSupplier.stock.mres - req.mres),
          tarps: Math.max(0, bestSupplier.stock.tarps - req.tarps),
          generators: Math.max(0, bestSupplier.stock.generators - req.generators),
        },
      });
      void dbUpdateNodeStock(targetCamp.id, {
        inbound: {
          medicalKits: (targetCamp.inbound?.medicalKits ?? 0) + req.medicalKits,
          waterLiters: (targetCamp.inbound?.waterLiters ?? 0) + req.waterLiters,
          mres: (targetCamp.inbound?.mres ?? 0) + req.mres,
          tarps: (targetCamp.inbound?.tarps ?? 0) + req.tarps,
          generators: (targetCamp.inbound?.generators ?? 0) + req.generators,
        },
      });

      appendLog({
        agent: 'SUPPLY-AI',
        targetAgent: 'ROUTE-AI',
        severity: 'INFO',
        action: 'REQUEST_MATCHED',
        message: `Matched ${req.priority} request (${newVehicle.cargoSummary}) from ${bestSupplier.code} for ${targetCamp.code}.`,
        telemetryTag: `${bestSupplier.code} -> ${targetCamp.code}`,
        relatedNodeId: targetCamp.id,
      });

      if (mode === 'FULL_AUTONOMOUS') {
        appendLog({
          agent: 'COMMAND-AI',
          targetAgent: 'ALL',
          severity: 'SUCCESS',
          action: 'AUTONOMOUS_DISPATCH',
          message: `Dispatched ${callsign} via hazard-free route to ${targetCamp.name}. ETA ${newVehicle.etaMinutes} min.`,
          telemetryTag: `ETA ${newVehicle.etaMinutes}M`,
          relatedVehicleId: newVehicleId,
        });
      } else {
        const approval: PendingApproval = {
          id: `apr-req-${Date.now()}`,
          createdAt: formatSimClock(simSecondsRef.current),
          title: `Approve Dispatch: ${callsign} → ${targetCamp.code}`,
          description: `${newVehicle.cargoSummary} sourced from ${bestSupplier.name}.`,
          proposedBy: 'COMMAND-AI',
          urgency: req.priority === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
          etaImpact: `ETA ${newVehicle.etaMinutes}m`,
          payload: {
            type: 'DISPATCH',
            vehicleId: newVehicleId,
          },
        };
        setPendingApprovals((prev) => [approval, ...prev]);
        void dbInsertPendingApproval(scenarioId, approval);
        appendLog({
          agent: 'COMMAND-AI',
          targetAgent: 'OPERATOR',
          severity: 'WARN',
          action: 'DISPATCH_HELD_HITL',
          message: `Prepared ${callsign} dispatch plan for ${targetCamp.code}; awaiting operator confirmation.`,
          telemetryTag: 'HITL GATE',
          relatedVehicleId: newVehicleId,
        });
      }
    },
    [nodes, hazards, mode, scenarioId, weather.windKmh, appendLog]
  );

  // Derived KPIs
  const kpis = useMemo(() => {
    const camps = nodes.filter((n) => n.kind !== 'SUPPLIER');
    let totalDemand = 0;
    let totalCovered = 0;
    camps.forEach((c) => {
      const d = (c.demand?.medicalKits ?? 0) + (c.demand?.waterLiters ?? 0) / 10;
      const cov =
        c.stock.medicalKits +
        (c.inbound?.medicalKits ?? 0) +
        (c.stock.waterLiters + (c.inbound?.waterLiters ?? 0)) / 10;
      totalDemand += d;
      totalCovered += Math.min(d, cov);
    });
    const fulfillmentPct = totalDemand > 0 ? Math.round((totalCovered / totalDemand) * 100) : 100;
    const avgRerouteSaved =
      fleet.length > 0
        ? Math.round(fleet.reduce((acc, v) => acc + v.timeSavedMinutes, 0) / fleet.length)
        : SCENARIOS[scenarioId].baseMetrics.avgRerouteSavedMin;

    return {
      activeOrders: fleet.length + camps.length,
      vehiclesEnRoute: fleet.filter((v) => !v.isPaused).length,
      fulfillmentPct,
      avgRerouteSaved,
      activeAlerts: weather.activeAlerts,
    };
  }, [nodes, fleet, weather.activeAlerts, scenarioId]);

  const campsOnly = useMemo(
    () => nodes.filter((n) => n.kind === 'CAMP' || n.kind === 'SHELTER'),
    [nodes]
  );

  const focusNodeOnMap = (nodeId: string) => {
    setSelectedVehicleId(null);
    setSelectedHazardId(null);
    setSelectedNodeId(nodeId);
    if (activeNav !== 'overview' && activeNav !== 'map') {
      setActiveNav('overview');
    }
  };

  const focusVehicleOnMap = (vehicleId: string) => {
    setSelectedNodeId(null);
    setSelectedHazardId(null);
    setSelectedVehicleId(vehicleId);
    if (activeNav !== 'overview' && activeNav !== 'map' && activeNav !== 'fleet') {
      setActiveNav('overview');
    }
  };

  const focusHazardOnMap = (hazardId: string) => {
    setSelectedNodeId(null);
    setSelectedVehicleId(null);
    setSelectedHazardId(hazardId);
    setActiveNav('map');
  };

  const openModalForCamp = (campId: string) => {
    setPrefillCampId(campId);
    setIsRequestModalOpen(true);
  };

  const currentScenario = SCENARIOS[scenarioId];

  if (!authChecked) {
    return (
      <div className="h-screen w-screen bg-[#090D16] text-slate-200 flex items-center justify-center gap-2 font-mono-tech text-xs">
        <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
        <span>VERIFYING OPERATOR CLEARANCE...</span>
      </div>
    );
  }

  if (!session && !demoEmail) {
    return <AuthPage onDemoEnter={(email) => setDemoEmail(email)} />;
  }

  const operatorEmail = session?.user?.email || demoEmail || 'operator@aegisrelief.ai';
  const isGoogleVerified = session?.user?.app_metadata?.provider === 'google';

  return (
    <div className="h-screen w-screen bg-[#090D16] text-slate-100 flex flex-col overflow-hidden">
      {/* 1. Top Global Telemetry Bar */}
      <TopTelemetryBar
        scenarioId={scenarioId}
        onScenarioChange={handleScenarioChange}
        mode={mode}
        onModeChange={handleModeChange}
        isPlaying={isPlaying}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        simSpeed={simSpeed}
        onSpeedChange={setSimSpeed}
        simSeconds={simSeconds}
        kpis={kpis}
        pendingApprovalsCount={pendingApprovals.length}
        dbStatus={dbStatus}
        operatorEmail={operatorEmail}
        isGoogleVerified={isGoogleVerified}
        onSignOut={() => void handleSignOut()}
        onOpenRequestModal={() => {
          setPrefillCampId(null);
          setIsRequestModalOpen(true);
        }}
        onOpenAlertsOrPending={() => setActiveNav('alerts')}
      />

      {/* Main Workspace Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Rail */}
        <LeftNavRail
          activeNav={activeNav}
          onSelectNav={(nav) => {
            setActiveNav(nav);
            if (nav === 'fleet') setMatrixTab('fleet');
            if (nav === 'matrix') setMatrixTab('suppliers');
          }}
          weather={weather}
          pendingCount={pendingApprovals.length}
          hazardCount={hazards.length}
          onOpenRequestModal={() => {
            setPrefillCampId(null);
            setIsRequestModalOpen(true);
          }}
        />

        {/* Center + Right Workspace */}
        <main className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 p-2.5 gap-2.5 overflow-hidden">
          {/* Center Column */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 gap-2.5">
            {activeNav === 'alerts' ? (
              <HazardsAlertsView
                weather={weather}
                hazards={hazards}
                pendingApprovals={pendingApprovals}
                onFocusHazard={focusHazardOnMap}
                onTriggerFlashFlood={() => handleTriggerFlashFlood()}
                onApprovePending={handleApprovePending}
                onRejectPending={handleRejectPending}
              />
            ) : activeNav === 'matrix' ? (
              <div className="flex-1 min-h-0">
                <ResourceMatrix
                  nodes={nodes}
                  fleet={fleet}
                  activeTab={matrixTab}
                  onTabChange={setMatrixTab}
                  onFocusNode={focusNodeOnMap}
                  onFocusVehicle={focusVehicleOnMap}
                  onReserveSupplier={handleReserveSupplier}
                  onPrefillGapRequest={openModalForCamp}
                  onOpenRequestModal={() => {
                    setPrefillCampId(null);
                    setIsRequestModalOpen(true);
                  }}
                  onForceRerouteVehicle={handleForceRerouteVehicle}
                />
              </div>
            ) : activeNav === 'agents' ? (
              <div className="flex-1 min-h-0">
                <MultiAgentPanel
                  agents={agents}
                  logs={logs}
                  mode={mode}
                  pendingApprovals={pendingApprovals}
                  selectedAgentId={selectedAgentId ?? 'COMMAND-AI'}
                  onSelectAgent={setSelectedAgentId}
                  onInjectDirective={handleInjectDirective}
                  onApprovePending={handleApprovePending}
                  onRejectPending={handleRejectPending}
                  onFocusNode={focusNodeOnMap}
                  onFocusVehicle={focusVehicleOnMap}
                />
              </div>
            ) : (
              <>
                {/* Central Interactive Tactical Map */}
                <div className="flex-1 min-h-[290px]">
                  <TacticalMap
                    scenario={currentScenario}
                    nodes={nodes}
                    hazards={hazards}
                    fleet={fleet}
                    selectedNodeId={selectedNodeId}
                    selectedVehicleId={selectedVehicleId}
                    selectedHazardId={selectedHazardId}
                    onSelectNode={setSelectedNodeId}
                    onSelectVehicle={setSelectedVehicleId}
                    onSelectHazard={setSelectedHazardId}
                    onTriggerFlashFlood={handleTriggerFlashFlood}
                    onClearSimulatedHazards={handleClearSimulatedHazards}
                    onQuickDispatchToNode={openModalForCamp}
                    onToggleVehiclePause={handleToggleVehiclePause}
                    onForceRerouteVehicle={handleForceRerouteVehicle}
                  />
                </div>

                {/* Bottom Tabbed Resource Optimization & Supplier Matrix (hidden in pure 'map' mode) */}
                {activeNav !== 'map' && (
                  <div
                    className={`flex flex-col transition-all duration-200 shrink-0 ${
                      isMatrixCollapsed ? 'h-9' : 'h-[245px] xl:h-[265px]'
                    }`}
                  >
                    <div className="flex items-center justify-end px-1 pb-0.5">
                      <button
                        onClick={() => setIsMatrixCollapsed((c) => !c)}
                        className="flex items-center gap-1 text-[10px] font-mono-tech text-slate-400 hover:text-cyan-300 cursor-pointer"
                      >
                        {isMatrixCollapsed ? (
                          <>
                            <ChevronUp className="w-3 h-3" /> Expand Supply & Fleet Matrix
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3 h-3" /> Minimize Matrix
                          </>
                        )}
                      </button>
                    </div>
                    {!isMatrixCollapsed && (
                      <div className="flex-1 min-h-0">
                        <ResourceMatrix
                          nodes={nodes}
                          fleet={fleet}
                          activeTab={matrixTab}
                          onTabChange={setMatrixTab}
                          onFocusNode={focusNodeOnMap}
                          onFocusVehicle={focusVehicleOnMap}
                          onReserveSupplier={handleReserveSupplier}
                          onPrefillGapRequest={openModalForCamp}
                          onOpenRequestModal={() => {
                            setPrefillCampId(null);
                            setIsRequestModalOpen(true);
                          }}
                          onForceRerouteVehicle={handleForceRerouteVehicle}
                        />
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right-Hand Live Multi-Agent Collaboration Feed */}
          {activeNav !== 'agents' && (
            <div className="w-full lg:w-[340px] xl:w-[380px] h-[300px] lg:h-auto shrink-0 min-h-0">
              <MultiAgentPanel
                agents={agents}
                logs={logs}
                mode={mode}
                pendingApprovals={pendingApprovals}
                selectedAgentId={selectedAgentId}
                onSelectAgent={setSelectedAgentId}
                onInjectDirective={handleInjectDirective}
                onApprovePending={handleApprovePending}
                onRejectPending={handleRejectPending}
                onFocusNode={focusNodeOnMap}
                onFocusVehicle={focusVehicleOnMap}
              />
            </div>
          )}
        </main>
      </div>

      {/* Create Emergency Relief Request Modal */}
      <ReliefRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        camps={campsOnly}
        prefillCampId={prefillCampId}
        mode={mode}
        onSubmitRequest={handleSubmitReliefRequest}
      />
    </div>
  );
}

export default App;
