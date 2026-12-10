-- =============================================================================
-- AegisRelief AI — Merged Supabase / PostgreSQL Schema & Seed Script
-- Autonomous Disaster Logistics Command Center
-- Safe to run directly in Supabase SQL Editor or via psql.
-- =============================================================================

BEGIN;

-- =============================================================================
-- PART 1: SCHEMA
-- =============================================================================

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  short_label TEXT NOT NULL,
  region_name TEXT NOT NULL,
  center_lat_lon TEXT NOT NULL,
  map_watermark TEXT NOT NULL,
  weather_condition TEXT NOT NULL,
  rainfall_mm_hr INTEGER NOT NULL DEFAULT 0,
  wind_kmh INTEGER NOT NULL DEFAULT 0,
  water_level_m NUMERIC(6, 2) NOT NULL DEFAULT 0,
  active_alerts INTEGER NOT NULL DEFAULT 0,
  barometer_hpa INTEGER NOT NULL DEFAULT 1013,
  river_or_fault_label TEXT NOT NULL,
  river_or_fault_value TEXT NOT NULL,
  avg_reroute_saved_min INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS map_nodes (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('SUPPLIER', 'CAMP', 'SHELTER')),
  pos_x DOUBLE PRECISION NOT NULL,
  pos_y DOUBLE PRECISION NOT NULL,
  lat_lon TEXT NOT NULL,
  region TEXT NOT NULL,
  distance_km INTEGER,
  reliability_score INTEGER CHECK (reliability_score BETWEEN 0 AND 100),
  procurement_status TEXT CHECK (procurement_status IN ('VERIFIED', 'RESERVED', 'DISPATCHING', 'DEPLETED')),
  population INTEGER,
  urgency_score INTEGER CHECK (urgency_score BETWEEN 0 AND 100),
  stock_medical_kits INTEGER NOT NULL DEFAULT 0,
  stock_water_liters INTEGER NOT NULL DEFAULT 0,
  stock_mres INTEGER NOT NULL DEFAULT 0,
  stock_tarps INTEGER NOT NULL DEFAULT 0,
  stock_generators INTEGER NOT NULL DEFAULT 0,
  demand_json JSONB,
  inbound_json JSONB,
  status_note TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_map_nodes_scenario_kind ON map_nodes(scenario_id, kind);

CREATE TABLE IF NOT EXISTS hazard_zones (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('FLOOD', 'WASHOUT', 'WIND_CORRIDOR', 'SEISMIC_RUPTURE', 'ROADBLOCK')),
  severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'SEVERE', 'ELEVATED')),
  polygon_points JSONB NOT NULL,
  center_x DOUBLE PRECISION NOT NULL,
  center_y DOUBLE PRECISION NOT NULL,
  lat_lon TEXT NOT NULL,
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  affected_corridor TEXT NOT NULL,
  detected_at TEXT NOT NULL,
  is_simulated BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hazard_zones_scenario ON hazard_zones(scenario_id);

CREATE TABLE IF NOT EXISTS fleet_vehicles (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  callsign TEXT NOT NULL,
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('TRUCK', 'DRONE', 'AMPHIBIOUS')),
  origin_id TEXT NOT NULL REFERENCES map_nodes(id) ON DELETE RESTRICT,
  destination_id TEXT NOT NULL REFERENCES map_nodes(id) ON DELETE RESTRICT,
  cargo_json JSONB NOT NULL,
  cargo_summary TEXT NOT NULL,
  progress DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  speed_factor DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  fuel_or_battery DOUBLE PRECISION NOT NULL DEFAULT 100 CHECK (fuel_or_battery BETWEEN 0 AND 100),
  eta_minutes INTEGER NOT NULL DEFAULT 0,
  time_saved_minutes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('SAFE_DETOUR', 'ON_SCHEDULE', 'BLOCKED_REROUTING', 'AWAITING_APPROVAL')),
  blocked_path JSONB,
  safe_path JSONB NOT NULL,
  assigned_by TEXT NOT NULL,
  is_paused BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fleet_vehicles_scenario ON fleet_vehicles(scenario_id);

CREATE TABLE IF NOT EXISTS ai_agents (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  agent_code TEXT NOT NULL CHECK (agent_code IN ('WEATHER-AI', 'SUPPLY-AI', 'ROUTE-AI', 'COMMAND-AI')),
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('MONITORING', 'SCANNING', 'COMPUTING', 'NEGOTIATING', 'EXECUTING', 'AWAITING_APPROVAL')),
  confidence INTEGER NOT NULL CHECK (confidence BETWEEN 0 AND 100),
  current_objective TEXT NOT NULL,
  last_directive TEXT,
  decision_tree JSONB NOT NULL DEFAULT '[]'::jsonb,
  metrics_label TEXT NOT NULL,
  metrics_value TEXT NOT NULL,
  UNIQUE (scenario_id, agent_code)
);

CREATE TABLE IF NOT EXISTS agent_logs (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  logged_at TEXT NOT NULL,
  agent_code TEXT NOT NULL CHECK (agent_code IN ('WEATHER-AI', 'SUPPLY-AI', 'ROUTE-AI', 'COMMAND-AI')),
  target_agent TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('INFO', 'WARN', 'CRITICAL', 'SUCCESS')),
  action TEXT NOT NULL,
  message TEXT NOT NULL,
  telemetry_tag TEXT,
  related_node_id TEXT REFERENCES map_nodes(id) ON DELETE SET NULL,
  related_vehicle_id TEXT REFERENCES fleet_vehicles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_logs_scenario_created ON agent_logs(scenario_id, created_at DESC);

CREATE TABLE IF NOT EXISTS relief_requests (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  target_node_id TEXT NOT NULL REFERENCES map_nodes(id) ON DELETE CASCADE,
  priority TEXT NOT NULL CHECK (priority IN ('CRITICAL', 'HIGH', 'ELEVATED')),
  medical_kits INTEGER NOT NULL DEFAULT 0,
  water_liters INTEGER NOT NULL DEFAULT 0,
  mres INTEGER NOT NULL DEFAULT 0,
  tarps INTEGER NOT NULL DEFAULT 0,
  generators INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  approval_status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'DISPATCHED')),
  assigned_vehicle_id TEXT REFERENCES fleet_vehicles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pending_approvals (
  id TEXT PRIMARY KEY,
  scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  proposed_by TEXT NOT NULL CHECK (proposed_by IN ('WEATHER-AI', 'SUPPLY-AI', 'ROUTE-AI', 'COMMAND-AI')),
  urgency TEXT NOT NULL CHECK (urgency IN ('CRITICAL', 'HIGH', 'MEDIUM')),
  eta_impact TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- PART 2: SEED DATA (Scenarios A, B, and C)
-- =============================================================================

INSERT INTO scenarios (
  id, label, short_label, region_name, center_lat_lon, map_watermark,
  weather_condition, rainfall_mm_hr, wind_kmh, water_level_m, active_alerts,
  barometer_hpa, river_or_fault_label, river_or_fault_value, avg_reroute_saved_min
) VALUES
(
  'monsoon',
  'Scenario A: Severe Monsoon Flooding (Godavari Basin)',
  'Godavari Monsoon Flood',
  'Godavari Basin Sector · AP/TS Corridor',
  '17.0005° N, 81.8040° E',
  'SECTOR 04 // GODAVARI DELTA HYDRO-GRID',
  'Red Alert Monsoon Surge',
  114, 58, 18.4, 4, 992,
  'Godavari Gauge', '18.4m (+3.2m Danger)', 36
),
(
  'cyclone',
  'Scenario B: Coastal Cyclone Landfall (Visakhapatnam Corridor)',
  'Vizag Cyclone Landfall',
  'Visakhapatnam Coastal Corridor · Bay of Bengal',
  '17.6868° N, 83.2185° E',
  'SECTOR 07 // VIZAG CYCLONE LANDFALL GRID',
  'Cat-3 Severe Cyclonic Storm',
  142, 148, 4.6, 5, 964,
  'Storm Surge', '4.6m · Gusts 148 km/h', 41
),
(
  'seismic',
  'Scenario C: Seismic Infrastructure Disruption (Urban Zone)',
  'Urban Seismic Disruption',
  'Metropolitan Fault Zone · Sector 09',
  '23.0225° N, 72.5714° E',
  'SECTOR 09 // URBAN SEISMIC CORRIDOR M6.4',
  'M6.4 Aftershock Watch · Clear Sky',
  0, 16, 2.1, 6, 1011,
  'Peak Ground Accel', '0.42g · 3 Bridges Compromised', 37
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO map_nodes (
  id, scenario_id, name, code, kind, pos_x, pos_y, lat_lon, region,
  distance_km, reliability_score, procurement_status, population, urgency_score,
  stock_medical_kits, stock_water_liters, stock_mres, stock_tarps, stock_generators,
  demand_json, inbound_json, status_note
) VALUES
-- Monsoon Scenario Nodes
('SUP-VJA', 'monsoon', 'Vijayawada Central Depot', 'SUP-01', 'SUPPLIER', 115, 490, '16.5062° N, 80.6480° E', 'Krishna-West Hub', 128, 98, 'DISPATCHING', NULL, NULL, 2400, 28000, 6500, 1800, 48, NULL, NULL, 'Primary heavy-truck staging hub operational at 98% throughput.'),
('SUP-KKD', 'monsoon', 'Kakinada Port Logistics Hub', 'SUP-02', 'SUPPLIER', 870, 355, '16.9891° N, 82.2475° E', 'East Coast Port', 64, 94, 'RESERVED', NULL, NULL, 1150, 19500, 4200, 2100, 34, NULL, NULL, 'Amphibious & barge loading dock active; coastal squall advisory.'),
('SUP-VSK', 'monsoon', 'Visakha MedVault & UAV Pad', 'SUP-03', 'SUPPLIER', 860, 145, '17.6868° N, 83.2185° E', 'North Coastal Hub', 175, 99, 'VERIFIED', NULL, NULL, 3800, 12000, 3100, 900, 62, NULL, NULL, 'Cold-chain trauma kits & heavy-lift drone fleet ready for airlift.'),
('SUP-KHM', 'monsoon', 'Khammam Highland Reserve', 'SUP-04', 'SUPPLIER', 170, 145, '17.2473° N, 80.1514° E', 'Western Uplands', 92, 91, 'VERIFIED', NULL, NULL, 920, 15000, 5100, 1450, 29, NULL, NULL, 'Elevated dry-ground warehouse; clear northern bypass route.'),
('CAMP-ALPHA', 'monsoon', 'Shelter Alpha · Polavaram Basin', 'CMP-A', 'SHELTER', 390, 290, '17.2452° N, 81.6431° E', 'Polavaram West Bank', NULL, NULL, NULL, 1840, 94, 140, 900, 620, 210, 4, '{"medicalKits":650,"waterLiters":4500,"mres":2400,"tarps":600,"generators":14}', '{"medicalKits":400,"waterLiters":2500,"mres":1200,"tarps":250,"generators":6}', 'CRITICAL: Levee overtopping; urgent trauma kits & potable water required.'),
('CAMP-BETA', 'monsoon', 'Devipatnam Relief Camp', 'CMP-B', 'CAMP', 520, 235, '17.3210° N, 81.7780° E', 'Upper Delta Gorge', NULL, NULL, NULL, 1290, 87, 210, 1400, 880, 310, 5, '{"medicalKits":500,"waterLiters":3200,"mres":1800,"tarps":500,"generators":12}', '{"medicalKits":280,"waterLiters":1500,"mres":900,"tarps":200,"generators":5}', 'Road access severed from south; aerial/northern detour active.'),
('CAMP-GAMMA', 'monsoon', 'Amalapuram Delta Shelter', 'CMP-C', 'SHELTER', 685, 420, '16.5787° N, 82.0061° E', 'Konaseema Floodplain', NULL, NULL, NULL, 2150, 78, 390, 2800, 1400, 480, 8, '{"medicalKits":600,"waterLiters":5200,"mres":2800,"tarps":750,"generators":16}', '{"medicalKits":200,"waterLiters":2200,"mres":1100,"tarps":300,"generators":6}', 'Amphibious convoy inbound from Kakinada Port; power grid unstable.'),
('CAMP-DELTA', 'monsoon', 'Rajahmundry Ridge Staging Camp', 'CMP-D', 'CAMP', 695, 175, '17.0005° N, 81.8040° E', 'East Bank High Ground', NULL, NULL, NULL, 960, 62, 460, 3900, 1750, 520, 11, '{"medicalKits":500,"waterLiters":4200,"mres":2000,"tarps":600,"generators":12}', '{"medicalKits":100,"waterLiters":1000,"mres":500,"tarps":100,"generators":2}', 'Stable secondary distribution point receiving northern overland supply.'),

-- Cyclone Scenario Nodes
('SUP-VZM', 'cyclone', 'Vizianagaram Inland Depot', 'SUP-01', 'SUPPLIER', 310, 165, '18.1067° N, 83.3956° E', 'Inland Rail Terminal', 54, 97, 'DISPATCHING', NULL, NULL, 2100, 24000, 5800, 3100, 74, NULL, NULL, 'Sheltered concrete depot; priority generator & tarp staging.'),
('SUP-RJY', 'cyclone', 'Rajam Logistics Reserve', 'SUP-02', 'SUPPLIER', 130, 120, '18.4480° N, 83.6610° E', 'North Foothills', 112, 95, 'VERIFIED', NULL, NULL, 1600, 22000, 4900, 1900, 52, NULL, NULL, 'Outside primary wind eyewall; full fleet readiness.'),
('SUP-TUNI', 'cyclone', 'Tuni Southern Supply Hub', 'SUP-03', 'SUPPLIER', 140, 485, '17.3573° N, 82.5461° E', 'NH-16 South Corridor', 96, 92, 'RESERVED', NULL, NULL, 1350, 18500, 4400, 2200, 41, NULL, NULL, 'High-clearance heavy trucks staged for southern coastal entry.'),
('CAMP-BML', 'cyclone', 'Bheemunipatnam Coastal Shelter', 'CMP-A', 'SHELTER', 690, 105, '17.8902° N, 83.4525° E', 'North Shore Landfall', NULL, NULL, NULL, 2420, 96, 120, 750, 480, 150, 3, '{"medicalKits":750,"waterLiters":5600,"mres":3000,"tarps":900,"generators":18}', '{"medicalKits":450,"waterLiters":3000,"mres":1500,"tarps":500,"generators":10}', 'CRITICAL: Roof damage on Block B; 148 km/h wind gusts grounding light UAVs.'),
('CAMP-VZG', 'cyclone', 'Vizag Steel Plant Relief Hub', 'CMP-B', 'CAMP', 585, 335, '17.6188° N, 83.1753° E', 'Industrial Harbor Zone', NULL, NULL, NULL, 1960, 84, 280, 2100, 1100, 420, 9, '{"medicalKits":600,"waterLiters":4200,"mres":2200,"tarps":700,"generators":20}', '{"medicalKits":220,"waterLiters":1800,"mres":900,"tarps":300,"generators":8}', 'Substation offline; backup generators & water purification urgently needed.'),
('CAMP-AKP', 'cyclone', 'Anakapalli Inland Shelter', 'CMP-C', 'SHELTER', 380, 430, '17.6913° N, 83.0039° E', 'Inland Buffer Zone', NULL, NULL, NULL, 1410, 71, 420, 3400, 1650, 600, 12, '{"medicalKits":500,"waterLiters":4000,"mres":2100,"tarps":750,"generators":15}', '{"medicalKits":150,"waterLiters":1200,"mres":600,"tarps":200,"generators":4}', 'Receiving evacuees from Pudimadaka fishing villages.'),
('CAMP-PDM', 'cyclone', 'Pudimadaka Marine Camp', 'CMP-D', 'CAMP', 560, 475, '17.4910° N, 83.0010° E', 'South Surge Shore', NULL, NULL, NULL, 1620, 89, 170, 1100, 700, 240, 4, '{"medicalKits":580,"waterLiters":4400,"mres":2300,"tarps":800,"generators":16}', '{"medicalKits":250,"waterLiters":2000,"mres":1000,"tarps":350,"generators":7}', 'Coastal highway blocked by downed power pylons and storm surge.'),

-- Seismic Scenario Nodes
('SUP-WEST', 'seismic', 'West Ring Trauma & Pharma Depot', 'SUP-01', 'SUPPLIER', 105, 300, '23.0395° N, 72.5020° E', 'West Ring Perimeter', 18, 99, 'DISPATCHING', NULL, NULL, 4200, 21000, 5400, 2600, 58, NULL, NULL, 'Seismic base-isolated facility; intact surgical & blood-plasma inventory.'),
('SUP-NORTH', 'seismic', 'North Airbase UAV & Relief Hub', 'SUP-02', 'SUPPLIER', 675, 115, '23.0772° N, 72.6347° E', 'Airport Logistics Apron', 22, 98, 'DISPATCHING', NULL, NULL, 3100, 26000, 7200, 3200, 82, NULL, NULL, 'Runway inspected & operational; 12 heavy cargo drones launching.'),
('SUP-SOUTH', 'seismic', 'South Industrial Power Reserve', 'SUP-03', 'SUPPLIER', 280, 495, '22.9685° N, 72.5480° E', 'South Ring Highway', 25, 93, 'RESERVED', NULL, NULL, 1100, 17000, 3900, 2900, 95, NULL, NULL, 'Mobile substations, lighting towers & heavy rescue tents staged.'),
('CAMP-OLD', 'seismic', 'Old City Triage Plaza', 'CMP-A', 'SHELTER', 675, 300, '23.0258° N, 72.5873° E', 'East Bank Historic Core', NULL, NULL, NULL, 3180, 97, 190, 1200, 750, 300, 5, '{"medicalKits":950,"waterLiters":6400,"mres":3200,"tarps":1100,"generators":22}', '{"medicalKits":600,"waterLiters":3200,"mres":1500,"tarps":450,"generators":10}', 'CRITICAL: Central arterial flyover collapsed; UAV & north-ring detour active.'),
('CAMP-CENT', 'seismic', 'Riverfront Stadium Shelter', 'CMP-B', 'CAMP', 280, 300, '23.0301° N, 72.5562° E', 'West Bank Open Zone', NULL, NULL, NULL, 2650, 81, 410, 2900, 1500, 620, 10, '{"medicalKits":700,"waterLiters":5200,"mres":2800,"tarps":900,"generators":18}', '{"medicalKits":300,"waterLiters":2000,"mres":1000,"tarps":300,"generators":6}', 'Open-ground staging camp; high demand for water & shelter tents.'),
('CAMP-EAST', 'seismic', 'East Rail Yard Evac Camp', 'CMP-C', 'SHELTER', 875, 495, '22.9942° N, 72.6288° E', 'Southeast Sector', NULL, NULL, NULL, 1890, 86, 240, 1500, 920, 340, 6, '{"medicalKits":620,"waterLiters":4500,"mres":2100,"tarps":750,"generators":16}', '{"medicalKits":250,"waterLiters":1800,"mres":800,"tarps":350,"generators":8}', 'Water main rupture; power & potable tankers rerouted via outer ring.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO hazard_zones (
  id, scenario_id, name, type, severity, polygon_points, center_x, center_y, lat_lon, metrics, affected_corridor, detected_at
) VALUES
('HAZ-POLAVARAM', 'monsoon', 'Polavaram Spillway Flash Flood', 'FLOOD', 'CRITICAL', '[{"x":285,"y":205},{"x":375,"y":195},{"x":430,"y":255},{"x":350,"y":315},{"x":265,"y":270}]', 342, 248, '17.218° N, 81.612° E', '{"rainfallMmHr":128,"waterLevelM":19.6,"windKmh":54,"visibilityKm":1.2}', 'NH-165 West Bank Approach', '04:12 UTC'),
('HAZ-DOWLESWARAM', 'monsoon', 'Dowleswaram Barrage Bridge Washout', 'WASHOUT', 'CRITICAL', '[{"x":485,"y":285},{"x":585,"y":280},{"x":615,"y":365},{"x":520,"y":395},{"x":465,"y":345}]', 535, 334, '16.935° N, 81.774° E', '{"rainfallMmHr":109,"waterLevelM":18.8,"windKmh":62,"visibilityKm":1.8}', 'Central Godavari Crossing', '04:28 UTC'),
('HAZ-KONASEEMA', 'monsoon', 'Konaseema Tidal Surge Zone', 'WIND_CORRIDOR', 'SEVERE', '[{"x":715,"y":440},{"x":825,"y":425},{"x":855,"y":515},{"x":745,"y":540},{"x":690,"y":495}]', 766, 484, '16.512° N, 82.120° E', '{"rainfallMmHr":92,"waterLevelM":3.4,"windKmh":76,"visibilityKm":2.5}', 'Coastal Canal Road', '04:41 UTC'),
('HAZ-EYEWALL', 'cyclone', 'Cyclone Eyewall Wind Corridor', 'WIND_CORRIDOR', 'CRITICAL', '[{"x":550,"y":140},{"x":705,"y":145},{"x":730,"y":265},{"x":615,"y":295},{"x":525,"y":225}]', 625, 214, '17.742° N, 83.310° E', '{"rainfallMmHr":158,"windKmh":152,"waterLevelM":4.8,"visibilityKm":0.4}', 'Beach Road & Kailasagiri Ridge', '05:05 UTC'),
('HAZ-SURGE', 'cyclone', 'Pudimadaka Surge & Pylon Blockade', 'FLOOD', 'CRITICAL', '[{"x":430,"y":385},{"x":525,"y":390},{"x":545,"y":465},{"x":455,"y":495},{"x":410,"y":440}]', 473, 435, '17.545° N, 83.040° E', '{"rainfallMmHr":124,"windKmh":128,"waterLevelM":4.2,"visibilityKm":0.9}', 'Anakapalli–Pudimadaka Link', '05:18 UTC'),
('HAZ-FLYOVER', 'seismic', 'Central Flyover Structural Collapse', 'SEISMIC_RUPTURE', 'CRITICAL', '[{"x":405,"y":240},{"x":545,"y":235},{"x":560,"y":345},{"x":425,"y":360},{"x":390,"y":300}]', 472, 296, '23.024° N, 72.571° E', '{"seismicPga":"0.46g","windKmh":14,"visibilityKm":6.5}', 'Ellis Bridge & Central Arterial', '03:48 UTC'),
('HAZ-GASMAIN', 'seismic', 'South Sector Gas Leak & Rubble', 'ROADBLOCK', 'SEVERE', '[{"x":615,"y":435},{"x":735,"y":435},{"x":745,"y":530},{"x":625,"y":545},{"x":595,"y":485}]', 668, 488, '22.989° N, 72.598° E', '{"seismicPga":"0.38g","windKmh":16,"visibilityKm":4.2}', 'South Cross-Town Avenue', '04:02 UTC')
ON CONFLICT (id) DO NOTHING;

INSERT INTO fleet_vehicles (
  id, scenario_id, callsign, vehicle_type, origin_id, destination_id,
  cargo_json, cargo_summary, progress, speed_factor, fuel_or_battery,
  eta_minutes, time_saved_minutes, status, blocked_path, safe_path, assigned_by
) VALUES
('FLT-TRK-01', 'monsoon', 'TRUCK-A01 · TITAN', 'TRUCK', 'SUP-VJA', 'CAMP-ALPHA', '{"medicalKits":400,"waterLiters":2500,"mres":1200,"tarps":250,"generators":6}', '400 MedKits · 2,500L Water · 6 Gen', 46, 1.4, 78, 24, 38, 'SAFE_DETOUR', '[{"x":115,"y":490},{"x":255,"y":375},{"x":340,"y":270},{"x":390,"y":290}]', '[{"x":115,"y":490},{"x":255,"y":375},{"x":380,"y":385},{"x":435,"y":340},{"x":390,"y":290}]', 'ROUTE-AI'),
('FLT-UAV-04', 'monsoon', 'DRONE-V04 · FALCON', 'DRONE', 'SUP-VSK', 'CAMP-BETA', '{"medicalKits":280,"waterLiters":500,"mres":400,"tarps":0,"generators":2}', '280 Trauma Kits · 500L Water · 2 Gen', 63, 2.3, 69, 11, 54, 'ON_SCHEDULE', NULL, '[{"x":860,"y":145},{"x":695,"y":175},{"x":585,"y":195},{"x":520,"y":235}]', 'COMMAND-AI'),
('FLT-AMP-02', 'monsoon', 'AMPHIB-K02 · TRITON', 'AMPHIBIOUS', 'SUP-KKD', 'CAMP-GAMMA', '{"medicalKits":200,"waterLiters":2200,"mres":1100,"tarps":300,"generators":6}', '2,200L Water · 1,100 MRE · 300 Tarps', 34, 1.6, 84, 19, 29, 'SAFE_DETOUR', '[{"x":870,"y":355},{"x":800,"y":465},{"x":685,"y":420}]', '[{"x":870,"y":355},{"x":785,"y":375},{"x":725,"y":395},{"x":685,"y":420}]', 'ROUTE-AI'),
('FLT-TRK-07', 'monsoon', 'TRUCK-H07 · ATLAS', 'TRUCK', 'SUP-KHM', 'CAMP-BETA', '{"medicalKits":0,"waterLiters":1000,"mres":500,"tarps":200,"generators":3}', '1,000L Water · 500 MRE · 200 Tarps', 52, 1.35, 81, 27, 22, 'ON_SCHEDULE', NULL, '[{"x":170,"y":145},{"x":325,"y":120},{"x":515,"y":105},{"x":540,"y":170},{"x":520,"y":235}]', 'ROUTE-AI'),
('FLT-TRK-11', 'cyclone', 'TRUCK-C11 · BASTION', 'TRUCK', 'SUP-VZM', 'CAMP-BML', '{"medicalKits":450,"waterLiters":3000,"mres":1500,"tarps":500,"generators":10}', '450 MedKits · 500 Tarps · 10 Gen', 41, 1.35, 82, 22, 44, 'SAFE_DETOUR', '[{"x":310,"y":165},{"x":510,"y":215},{"x":645,"y":175},{"x":690,"y":105}]', '[{"x":310,"y":165},{"x":455,"y":95},{"x":590,"y":80},{"x":690,"y":105}]', 'ROUTE-AI'),
('FLT-AMP-14', 'cyclone', 'AMPHIB-T14 · VANGUARD', 'AMPHIBIOUS', 'SUP-TUNI', 'CAMP-PDM', '{"medicalKits":250,"waterLiters":2000,"mres":1000,"tarps":350,"generators":7}', '2,000L Water · 350 Tarps · 7 Gen', 58, 1.5, 74, 17, 31, 'SAFE_DETOUR', '[{"x":140,"y":485},{"x":380,"y":430},{"x":475,"y":445},{"x":560,"y":475}]', '[{"x":140,"y":485},{"x":320,"y":535},{"x":470,"y":540},{"x":560,"y":475}]', 'ROUTE-AI'),
('FLT-TRK-19', 'cyclone', 'TRUCK-R19 · AEGIS', 'TRUCK', 'SUP-RJY', 'CAMP-VZG', '{"medicalKits":220,"waterLiters":1800,"mres":900,"tarps":300,"generators":8}', '8 Generators · 1,800L Water · 220 Med', 48, 1.4, 79, 25, 19, 'ON_SCHEDULE', NULL, '[{"x":130,"y":120},{"x":220,"y":320},{"x":380,"y":360},{"x":585,"y":335}]', 'COMMAND-AI'),
('FLT-UAV-21', 'seismic', 'DRONE-S21 · KESTREL', 'DRONE', 'SUP-NORTH', 'CAMP-OLD', '{"medicalKits":350,"waterLiters":400,"mres":300,"tarps":0,"generators":2}', '350 Trauma Kits · Plasma · 2 Gen', 54, 2.5, 76, 7, 49, 'ON_SCHEDULE', NULL, '[{"x":675,"y":115},{"x":675,"y":210},{"x":675,"y":300}]', 'COMMAND-AI'),
('FLT-TRK-24', 'seismic', 'TRUCK-W24 · IRONCLAD', 'TRUCK', 'SUP-WEST', 'CAMP-OLD', '{"medicalKits":250,"waterLiters":2800,"mres":1200,"tarps":450,"generators":8}', '2,800L Water · 250 Med · 8 Gen', 38, 1.5, 88, 19, 35, 'SAFE_DETOUR', '[{"x":105,"y":300},{"x":280,"y":300},{"x":480,"y":300},{"x":675,"y":300}]', '[{"x":105,"y":300},{"x":105,"y":115},{"x":465,"y":115},{"x":675,"y":115},{"x":675,"y":300}]', 'ROUTE-AI'),
('FLT-TRK-29', 'seismic', 'TRUCK-S29 · SENTINEL', 'TRUCK', 'SUP-SOUTH', 'CAMP-EAST', '{"medicalKits":250,"waterLiters":1800,"mres":800,"tarps":350,"generators":8}', '8 Generators · 1,800L Water · 350 Tarps', 45, 1.45, 83, 21, 28, 'SAFE_DETOUR', '[{"x":280,"y":495},{"x":465,"y":495},{"x":675,"y":495},{"x":875,"y":495}]', '[{"x":280,"y":495},{"x":465,"y":565},{"x":765,"y":565},{"x":875,"y":495}]', 'ROUTE-AI')
ON CONFLICT (id) DO NOTHING;

INSERT INTO ai_agents (
  id, scenario_id, agent_code, name, role, status, confidence,
  current_objective, decision_tree, metrics_label, metrics_value
) VALUES
('AGT-MON-W', 'monsoon', 'WEATHER-AI', 'Sentinel-Weather & Hazard', 'Meteorological & Hydro-Telemetry', 'MONITORING', 96, 'Tracking Polavaram spillway discharge & Dowleswaram barrage crest.', '[{"step":"Ingest Doppler + River Gauge","detail":"114 mm/hr rainfall · Godavari @ 18.4m","status":"COMPLETE"},{"step":"Classify Flood Polygons","detail":"3 active hazard corridors locked on geo-grid","status":"COMPLETE"},{"step":"Predict Next 60m Crest","detail":"Evaluating Konaseema tidal backflow risk","status":"ACTIVE"}]', 'Sensor Feeds', '42 Active'),
('AGT-MON-S', 'monsoon', 'SUPPLY-AI', 'Inventory & Supplier Scout', 'SKU Allocation & Stock Reservation', 'SCANNING', 94, 'Balancing trauma kit & water deficit at Shelter Alpha (94% urgency).', '[{"step":"Audit Regional Depots","detail":"4 hubs verified · 8,270 MedKits total","status":"COMPLETE"},{"step":"Reserve Critical SKUs","detail":"Locked 400 MedKits @ Vijayawada Depot","status":"COMPLETE"},{"step":"Gap Reconciliation","detail":"Sourcing remaining 250 MedKits for Alpha","status":"ACTIVE"}]', 'Stock Match', '91.4%'),
('AGT-MON-R', 'monsoon', 'ROUTE-AI', 'Pathfinder Routing & Fleet', 'Dynamic Detour & Multi-Modal Routing', 'COMPUTING', 95, 'Maintaining hazard-free detours around Dowleswaram washout.', '[{"step":"Prune Flooded Edges","detail":"2 primary bridges marked impassable","status":"COMPLETE"},{"step":"Compute A* Safe Detours","detail":"Southern ridge bypass saves 38 min vs halt","status":"COMPLETE"},{"step":"Monitor Battery / Fuel","detail":"4 convoys nominal (>69% reserve)","status":"ACTIVE"}]', 'Avg Saved', '36 min'),
('AGT-MON-C', 'monsoon', 'COMMAND-AI', 'Orchestrator & Dispatch Cmd', 'Conflict Resolution & Execution', 'EXECUTING', 97, 'Prioritizing Shelter Alpha & Devipatnam life-support pipelines.', '[{"step":"Rank Camp Urgency","detail":"Alpha (94) > Beta (87) > Gamma (78)","status":"COMPLETE"},{"step":"Resolve Fleet Contention","detail":"Allocated UAV Falcon to Devipatnam airlift","status":"COMPLETE"},{"step":"Dispatch Telemetry Loop","detail":"4 live orders synchronized with hubs","status":"ACTIVE"}]', 'Dispatches', '4 Active'),
('AGT-CYC-W', 'cyclone', 'WEATHER-AI', 'Sentinel-Weather & Hazard', 'Cyclone Telemetry & Wind Shear', 'MONITORING', 97, 'Tracking 148 km/h eyewall gusts & enforcing UAV no-fly ceiling.', '[{"step":"Track Landfall Vector","detail":"Eye crossing 17.7°N at 18 km/h NW","status":"COMPLETE"},{"step":"Ground Light Drones","detail":"Wind > 90 km/h along Kailasagiri coast","status":"COMPLETE"},{"step":"Surge Decay Forecast","detail":"Monitoring high-tide coupling at 12:30 IST","status":"ACTIVE"}]', 'Wind Peak', '148 km/h'),
('AGT-CYC-S', 'cyclone', 'SUPPLY-AI', 'Inventory & Supplier Scout', 'Generator & Shelter Tarp Sourcing', 'SCANNING', 93, 'Securing diesel generators & heavy tarps from inland depots.', '[{"step":"Check Grid Outages","detail":"3 coastal camps on emergency diesel","status":"COMPLETE"},{"step":"Allocate Generators","detail":"Dispatched 18 units from Vizianagaram/Rajam","status":"COMPLETE"},{"step":"Replenish Water Buffer","detail":"Staging 6,800L across inland buffers","status":"ACTIVE"}]', 'Power Units', '25 Active'),
('AGT-CYC-R', 'cyclone', 'ROUTE-AI', 'Pathfinder Routing & Fleet', 'Wind-Shielded Overland Detours', 'COMPUTING', 94, 'Rerouting heavy trucks via northern foothills to avoid pylon falls.', '[{"step":"Disable Coastal NH-16","detail":"Downed 132kV lines across southern link","status":"COMPLETE"},{"step":"Shift to Inland Foothills","detail":"Northern bypass clear with +44m saved","status":"COMPLETE"},{"step":"Verify Amphibious Draft","detail":"4.6m surge within TRITON tolerance","status":"ACTIVE"}]', 'Wind Detours', '2 Active'),
('AGT-CYC-C', 'cyclone', 'COMMAND-AI', 'Orchestrator & Dispatch Cmd', 'Multi-Agent Cyclone Response', 'EXECUTING', 96, 'Coordinating ground-only heavy relief under eyewall no-fly rule.', '[{"step":"Accept WEATHER-AI No-Fly","detail":"Suspended UAV sorties inside 35km radius","status":"COMPLETE"},{"step":"Reassign to Heavy Trucks","detail":"Converted airlift manifest to TRUCK-C11","status":"COMPLETE"},{"step":"Prioritize Bheemunipatnam","detail":"Urgency 96 shelter receiving lead convoy","status":"ACTIVE"}]', 'Mode', 'Ground+Amphib'),
('AGT-SEI-W', 'seismic', 'WEATHER-AI', 'Sentinel-Weather & Hazard', 'Seismic Structural & Aftershock Feed', 'MONITORING', 95, 'Monitoring M4.2+ aftershocks & gas-main hazard zones.', '[{"step":"Ingest Accelerometers","detail":"0.42g PGA logged on central fault","status":"COMPLETE"},{"step":"Flag Collapsed Bridges","detail":"Central Flyover & South Ave locked red","status":"COMPLETE"},{"step":"Track Aftershock Decay","detail":"Clear skies enable full UAV air corridor","status":"ACTIVE"}]', 'Seismic PGA', '0.42g'),
('AGT-SEI-S', 'seismic', 'SUPPLY-AI', 'Inventory & Supplier Scout', 'Surgical Trauma & Power Allocation', 'SCANNING', 96, 'Routing surgical trauma kits to Old City Triage Plaza (97% urgency).', '[{"step":"Verify Cold-Chain","detail":"West Ring & Airbase depots 100% intact","status":"COMPLETE"},{"step":"Reserve Trauma & Power","detail":"600 MedKits + 18 Gen committed","status":"COMPLETE"},{"step":"Balance Water Mains","detail":"Offsetting East Rail pipe rupture","status":"ACTIVE"}]', 'Hub Integrity', '100%'),
('AGT-SEI-R', 'seismic', 'ROUTE-AI', 'Pathfinder Routing & Fleet', 'Rubble Avoidance & UAV Corridors', 'COMPUTING', 97, 'Using outer ring arterial & unobstructed UAV vertical lanes.', '[{"step":"Isolate Collapsed Spans","detail":"Central & South arterials pruned","status":"COMPLETE"},{"step":"Lock Outer Ring Bypass","detail":"TRUCK-W24 saving 35 min via north arc","status":"COMPLETE"},{"step":"Optimize Drone Sorties","detail":"7-min rapid trauma shuttle active","status":"ACTIVE"}]', 'UAV Lanes', 'Open (Clear)'),
('AGT-SEI-C', 'seismic', 'COMMAND-AI', 'Orchestrator & Dispatch Cmd', 'Urban Triage & Dispatch Control', 'EXECUTING', 98, 'Maintaining continuous trauma shuttle to Old City Triage Plaza.', '[{"step":"Triage Score Ranking","detail":"Old City (97) > East Rail (86) > Stadium (81)","status":"COMPLETE"},{"step":"Approve Hybrid Air/Road","detail":"UAV fast-track + heavy truck follow-on","status":"COMPLETE"},{"step":"Monitor Gas Leak Exclusion","detail":"Keeping convoys 400m clear of South Ave","status":"ACTIVE"}]', 'Active Sorties', '3 Convoys')
ON CONFLICT (id) DO NOTHING;

INSERT INTO agent_logs (
  id, scenario_id, logged_at, agent_code, target_agent, severity, action, message, telemetry_tag, related_node_id, related_vehicle_id
) VALUES
('log-m1', 'monsoon', '10:31:08', 'WEATHER-AI', 'ALL', 'CRITICAL', 'HAZARD_LOCK', 'Godavari gauge breached 18.4m at Dowleswaram Barrage. Central bridge crossing marked IMPASSABLE.', '16.935°N 81.774°E', 'CAMP-ALPHA', NULL),
('log-m2', 'monsoon', '10:31:22', 'ROUTE-AI', 'COMMAND-AI', 'WARN', 'REROUTE_COMPUTED', 'Recalculated TRUCK-A01 onto southern ridge detour around Polavaram spillway flood polygon.', '-38m ETA DELTA', NULL, 'FLT-TRK-01'),
('log-m3', 'monsoon', '10:31:45', 'SUPPLY-AI', 'COMMAND-AI', 'INFO', 'STOCK_RESERVED', 'Reserved 280 Trauma Kits + 2 Generators at Visakha MedVault for Devipatnam Camp.', 'SUP-03 -> CMP-B', 'SUP-VSK', NULL),
('log-m4', 'monsoon', '10:32:04', 'COMMAND-AI', 'ALL', 'SUCCESS', 'DISPATCH_ACTIVE', 'UAV DRONE-V04 cleared for high-altitude medical corridor; AMPHIB-K02 dispatched to Amalapuram.', 'PRIORITY: ALPHA/BETA', NULL, 'FLT-UAV-04')
ON CONFLICT (id) DO NOTHING;

COMMIT;
