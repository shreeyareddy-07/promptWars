import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  AgentId,
  AgentLogEntry,
  AgentProfile,
  FleetVehicle,
  HazardZone,
  InventoryStock,
  MapNode,
  PendingApproval,
  ReliefRequestInput,
  ScenarioId,
  WeatherTelemetry,
} from '../types';

export interface HydratedScenarioPayload {
  weather: WeatherTelemetry;
  nodes: MapNode[];
  hazards: HazardZone[];
  fleet: FleetVehicle[];
  agents: Record<AgentId, AgentProfile>;
  logs: AgentLogEntry[];
  pendingApprovals: PendingApproval[];
}

export async function fetchScenarioFromSupabase(
  scenarioId: ScenarioId
): Promise<HydratedScenarioPayload | null> {
  if (!supabase || !isSupabaseConfigured) return null;

  const [
    scenarioRes,
    nodesRes,
    hazardsRes,
    fleetRes,
    agentsRes,
    logsRes,
    approvalsRes,
  ] = await Promise.all([
    supabase.from('scenarios').select('*').eq('id', scenarioId).single(),
    supabase.from('map_nodes').select('*').eq('scenario_id', scenarioId),
    supabase.from('hazard_zones').select('*').eq('scenario_id', scenarioId),
    supabase.from('fleet_vehicles').select('*').eq('scenario_id', scenarioId),
    supabase.from('ai_agents').select('*').eq('scenario_id', scenarioId),
    supabase
      .from('agent_logs')
      .select('*')
      .eq('scenario_id', scenarioId)
      .order('created_at', { ascending: false })
      .limit(60),
    supabase
      .from('pending_approvals')
      .select('*')
      .eq('scenario_id', scenarioId)
      .eq('status', 'PENDING')
      .order('created_at', { ascending: false }),
  ]);

  if (
    scenarioRes.error ||
    !scenarioRes.data ||
    nodesRes.error ||
    !nodesRes.data ||
    nodesRes.data.length === 0
  ) {
    return null;
  }

  const sc = scenarioRes.data;
  const weather: WeatherTelemetry = {
    condition: sc.weather_condition,
    rainfallMmHr: sc.rainfall_mm_hr,
    windKmh: sc.wind_kmh,
    waterLevelM: Number(sc.water_level_m),
    activeAlerts: sc.active_alerts,
    barometerHpa: sc.barometer_hpa,
    riverOrFaultLabel: sc.river_or_fault_label,
    riverOrFaultValue: sc.river_or_fault_value,
  };

  const nodes: MapNode[] = nodesRes.data.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    kind: row.kind,
    pos: { x: row.pos_x, y: row.pos_y },
    latLon: row.lat_lon,
    region: row.region,
    distanceKm: row.distance_km ?? undefined,
    reliabilityScore: row.reliability_score ?? undefined,
    procurementStatus: row.procurement_status ?? undefined,
    population: row.population ?? undefined,
    urgencyScore: row.urgency_score ?? undefined,
    stock: {
      medicalKits: row.stock_medical_kits,
      waterLiters: row.stock_water_liters,
      mres: row.stock_mres,
      tarps: row.stock_tarps,
      generators: row.stock_generators,
    },
    demand: row.demand_json ?? undefined,
    inbound: row.inbound_json ?? undefined,
    statusNote: row.status_note,
  }));

  const nodeNameById = new Map(nodes.map((n) => [n.id, n.name]));

  const hazards: HazardZone[] = (hazardsRes.data ?? []).map((h) => ({
    id: h.id,
    name: h.name,
    type: h.type,
    severity: h.severity,
    polygon: h.polygon_points,
    center: { x: h.center_x, y: h.center_y },
    latLon: h.lat_lon,
    metrics: h.metrics ?? {},
    affectedCorridor: h.affected_corridor,
    detectedAt: h.detected_at,
    isSimulated: Boolean(h.is_simulated),
  }));

  const fleet: FleetVehicle[] = (fleetRes.data ?? []).map((v) => ({
    id: v.id,
    callsign: v.callsign,
    type: v.vehicle_type,
    originId: v.origin_id,
    destinationId: v.destination_id,
    originName: nodeNameById.get(v.origin_id) ?? v.origin_id,
    destinationName: nodeNameById.get(v.destination_id) ?? v.destination_id,
    cargo: v.cargo_json,
    cargoSummary: v.cargo_summary,
    progress: v.progress,
    speedFactor: v.speed_factor,
    fuelOrBattery: v.fuel_or_battery,
    etaMinutes: v.eta_minutes,
    timeSavedMinutes: v.time_saved_minutes,
    status: v.status,
    blockedPath: v.blocked_path ?? undefined,
    safePath: v.safe_path,
    assignedBy: v.assigned_by,
    isPaused: Boolean(v.is_paused),
  }));

  const agents = {} as Record<AgentId, AgentProfile>;
  (agentsRes.data ?? []).forEach((a) => {
    const code = a.agent_code as AgentId;
    agents[code] = {
      id: code,
      name: a.name,
      role: a.role,
      status: a.status,
      confidence: a.confidence,
      currentObjective: a.current_objective,
      lastDirective: a.last_directive ?? undefined,
      decisionTree: a.decision_tree ?? [],
      metricsLabel: a.metrics_label,
      metricsValue: a.metrics_value,
    };
  });

  if (Object.keys(agents).length < 4) return null;

  const logs: AgentLogEntry[] = (logsRes.data ?? []).map((l) => ({
    id: l.id,
    timestamp: l.logged_at,
    agent: l.agent_code,
    targetAgent: l.target_agent ?? undefined,
    severity: l.severity,
    action: l.action,
    message: l.message,
    telemetryTag: l.telemetry_tag ?? undefined,
    relatedNodeId: l.related_node_id ?? undefined,
    relatedVehicleId: l.related_vehicle_id ?? undefined,
  }));

  const pendingApprovals: PendingApproval[] = (approvalsRes.data ?? []).map((p) => ({
    id: p.id,
    createdAt: new Date(p.created_at).toTimeString().slice(0, 8),
    title: p.title,
    description: p.description,
    proposedBy: p.proposed_by,
    urgency: p.urgency,
    etaImpact: p.eta_impact,
    payload: p.payload,
  }));

  return { weather, nodes, hazards, fleet, agents, logs, pendingApprovals };
}

export async function dbInsertLog(scenarioId: ScenarioId, log: AgentLogEntry): Promise<void> {
  if (!supabase) return;
  await supabase.from('agent_logs').upsert({
    id: log.id,
    scenario_id: scenarioId,
    logged_at: log.timestamp,
    agent_code: log.agent,
    target_agent: log.targetAgent ?? null,
    severity: log.severity,
    action: log.action,
    message: log.message,
    telemetry_tag: log.telemetryTag ?? null,
    related_node_id: log.relatedNodeId ?? null,
    related_vehicle_id: log.relatedVehicleId ?? null,
  });
}

export async function dbInsertHazard(scenarioId: ScenarioId, hazard: HazardZone): Promise<void> {
  if (!supabase) return;
  await supabase.from('hazard_zones').upsert({
    id: hazard.id,
    scenario_id: scenarioId,
    name: hazard.name,
    type: hazard.type,
    severity: hazard.severity,
    polygon_points: hazard.polygon,
    center_x: hazard.center.x,
    center_y: hazard.center.y,
    lat_lon: hazard.latLon,
    metrics: hazard.metrics,
    affected_corridor: hazard.affectedCorridor,
    detected_at: hazard.detectedAt,
    is_simulated: Boolean(hazard.isSimulated),
  });
}

export async function dbClearSimulatedHazards(scenarioId: ScenarioId): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('hazard_zones')
    .delete()
    .eq('scenario_id', scenarioId)
    .eq('is_simulated', true);
}

export async function dbUpsertVehicle(
  scenarioId: ScenarioId,
  v: FleetVehicle
): Promise<void> {
  if (!supabase) return;
  await supabase.from('fleet_vehicles').upsert({
    id: v.id,
    scenario_id: scenarioId,
    callsign: v.callsign,
    vehicle_type: v.type,
    origin_id: v.originId,
    destination_id: v.destinationId,
    cargo_json: v.cargo,
    cargo_summary: v.cargoSummary,
    progress: v.progress,
    speed_factor: v.speedFactor,
    fuel_or_battery: v.fuelOrBattery,
    eta_minutes: v.etaMinutes,
    time_saved_minutes: v.timeSavedMinutes,
    status: v.status,
    blocked_path: v.blockedPath ?? null,
    safe_path: v.safePath,
    assigned_by: v.assignedBy,
    is_paused: Boolean(v.isPaused),
    updated_at: new Date().toISOString(),
  });
}

export async function dbUpdateNodeStock(
  nodeId: string,
  updates: {
    procurementStatus?: string;
    stock?: InventoryStock;
    inbound?: InventoryStock;
  }
): Promise<void> {
  if (!supabase) return;
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (updates.procurementStatus) patch.procurement_status = updates.procurementStatus;
  if (updates.stock) {
    patch.stock_medical_kits = updates.stock.medicalKits;
    patch.stock_water_liters = updates.stock.waterLiters;
    patch.stock_mres = updates.stock.mres;
    patch.stock_tarps = updates.stock.tarps;
    patch.stock_generators = updates.stock.generators;
  }
  if (updates.inbound) {
    patch.inbound_json = updates.inbound;
  }
  await supabase.from('map_nodes').update(patch).eq('id', nodeId);
}

export async function dbUpdateAgent(
  scenarioId: ScenarioId,
  agent: AgentProfile
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('ai_agents')
    .update({
      status: agent.status,
      current_objective: agent.currentObjective,
      last_directive: agent.lastDirective ?? null,
      decision_tree: agent.decisionTree,
    })
    .eq('scenario_id', scenarioId)
    .eq('agent_code', agent.id);
}

export async function dbInsertReliefRequest(
  scenarioId: ScenarioId,
  req: ReliefRequestInput,
  assignedVehicleId: string,
  approvalStatus: 'APPROVED' | 'PENDING'
): Promise<void> {
  if (!supabase) return;
  await supabase.from('relief_requests').insert({
    id: `REQ-${Date.now().toString().slice(-6)}`,
    scenario_id: scenarioId,
    target_node_id: req.targetNodeId,
    priority: req.priority,
    medical_kits: req.medicalKits,
    water_liters: req.waterLiters,
    mres: req.mres,
    tarps: req.tarps,
    generators: req.generators,
    notes: req.notes,
    approval_status: approvalStatus,
    assigned_vehicle_id: assignedVehicleId,
  });
}

export async function dbInsertPendingApproval(
  scenarioId: ScenarioId,
  approval: PendingApproval
): Promise<void> {
  if (!supabase) return;
  await supabase.from('pending_approvals').upsert({
    id: approval.id,
    scenario_id: scenarioId,
    title: approval.title,
    description: approval.description,
    proposed_by: approval.proposedBy,
    urgency: approval.urgency,
    eta_impact: approval.etaImpact,
    payload: approval.payload,
    status: 'PENDING',
  });
}

export async function dbUpdateApprovalStatus(
  approvalId: string,
  status: 'APPROVED' | 'REJECTED'
): Promise<void> {
  if (!supabase) return;
  await supabase.from('pending_approvals').update({ status }).eq('id', approvalId);
}
