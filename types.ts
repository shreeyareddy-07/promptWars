export type ScenarioId = 'monsoon' | 'cyclone' | 'seismic';

export type AutonomousMode = 'FULL_AUTONOMOUS' | 'HUMAN_IN_THE_LOOP';

export type NavSection =
  | 'overview'
  | 'map'
  | 'fleet'
  | 'matrix'
  | 'agents'
  | 'alerts';

export type AgentId = 'WEATHER-AI' | 'SUPPLY-AI' | 'ROUTE-AI' | 'COMMAND-AI';

export type AgentStatus =
  | 'MONITORING'
  | 'SCANNING'
  | 'COMPUTING'
  | 'NEGOTIATING'
  | 'EXECUTING'
  | 'AWAITING_APPROVAL';

export interface GeoPoint {
  x: number; // SVG 0..1000
  y: number; // SVG 0..600
}

export interface InventoryStock {
  medicalKits: number;
  waterLiters: number;
  mres: number;
  tarps: number;
  generators: number;
}

export type NodeKind = 'SUPPLIER' | 'CAMP' | 'SHELTER';

export type ProcurementStatus = 'VERIFIED' | 'RESERVED' | 'DISPATCHING' | 'DEPLETED';

export interface MapNode {
  id: string;
  name: string;
  code: string;
  kind: NodeKind;
  pos: GeoPoint;
  latLon: string;
  region: string;
  // Supplier-specific
  distanceKm?: number;
  reliabilityScore?: number;
  procurementStatus?: ProcurementStatus;
  stock: InventoryStock;
  // Camp/Shelter-specific
  population?: number;
  urgencyScore?: number; // 0..100
  demand?: InventoryStock;
  inbound?: InventoryStock;
  statusNote: string;
}

export type HazardSeverity = 'CRITICAL' | 'SEVERE' | 'ELEVATED';

export interface HazardZone {
  id: string;
  name: string;
  type: 'FLOOD' | 'WASHOUT' | 'WIND_CORRIDOR' | 'SEISMIC_RUPTURE' | 'ROADBLOCK';
  severity: HazardSeverity;
  polygon: GeoPoint[];
  center: GeoPoint;
  latLon: string;
  metrics: {
    rainfallMmHr?: number;
    windKmh?: number;
    waterLevelM?: number;
    seismicPga?: string;
    visibilityKm?: number;
  };
  affectedCorridor: string;
  detectedAt: string;
  isSimulated?: boolean;
}

export type VehicleType = 'TRUCK' | 'DRONE' | 'AMPHIBIOUS';

export type RouteStatus = 'SAFE_DETOUR' | 'ON_SCHEDULE' | 'BLOCKED_REROUTING' | 'AWAITING_APPROVAL';

export interface FleetVehicle {
  id: string;
  callsign: string;
  type: VehicleType;
  originId: string;
  destinationId: string;
  destinationName: string;
  originName: string;
  cargo: InventoryStock;
  cargoSummary: string;
  progress: number; // 0..100
  speedFactor: number; // % per tick
  fuelOrBattery: number; // 0..100
  etaMinutes: number;
  timeSavedMinutes: number;
  status: RouteStatus;
  blockedPath?: GeoPoint[]; // dashed crimson
  safePath: GeoPoint[]; // glowing emerald or active cyan
  assignedBy: string;
  isPaused?: boolean;
}

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  agent: AgentId;
  targetAgent?: AgentId | 'ALL' | 'OPERATOR';
  severity: 'INFO' | 'WARN' | 'CRITICAL' | 'SUCCESS';
  action: string;
  message: string;
  telemetryTag?: string;
  relatedNodeId?: string;
  relatedVehicleId?: string;
}

export interface DecisionStep {
  step: string;
  detail: string;
  status: 'COMPLETE' | 'ACTIVE' | 'PENDING';
}

export interface AgentProfile {
  id: AgentId;
  name: string;
  role: string;
  status: AgentStatus;
  confidence: number;
  currentObjective: string;
  lastDirective?: string;
  decisionTree: DecisionStep[];
  metricsLabel: string;
  metricsValue: string;
}

export interface PendingApproval {
  id: string;
  createdAt: string;
  title: string;
  description: string;
  proposedBy: AgentId;
  urgency: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  etaImpact: string;
  payload: {
    type: 'REROUTE' | 'DISPATCH' | 'PROCUREMENT';
    vehicleId?: string;
    newVehicle?: FleetVehicle;
    targetNodeId?: string;
    cargo?: InventoryStock;
  };
}

export interface WeatherTelemetry {
  condition: string;
  rainfallMmHr: number;
  windKmh: number;
  waterLevelM: number;
  activeAlerts: number;
  barometerHpa: number;
  riverOrFaultLabel: string;
  riverOrFaultValue: string;
}

export interface ScenarioData {
  id: ScenarioId;
  label: string;
  shortLabel: string;
  regionName: string;
  centerLatLon: string;
  mapWatermark: string;
  riverOrCoastPath: GeoPoint[][];
  roadNetwork: GeoPoint[][];
  weather: WeatherTelemetry;
  nodes: MapNode[];
  hazards: HazardZone[];
  fleet: FleetVehicle[];
  agents: Record<AgentId, AgentProfile>;
  initialLogs: AgentLogEntry[];
  baseMetrics: {
    avgRerouteSavedMin: number;
  };
}

export interface ReliefRequestInput {
  targetNodeId: string;
  priority: 'CRITICAL' | 'HIGH' | 'ELEVATED';
  medicalKits: number;
  waterLiters: number;
  mres: number;
  tarps: number;
  generators: number;
  notes: string;
}
