# ROLE & OBJECTIVE
Act as a Principal Full-Stack Engineer, UI/UX Architect, and AI Systems Designer. Build a high-density, real-time, mission-critical web application: **AegisRelief AI** — an **AI-Powered Emergency Response & Supply Chain Coordination Platform** for Emergency Management, Supply Chain Logistics, Resource Optimization, and Multi-Agent Collaboration.

# CORE PROBLEM & SYSTEM ARCHITECTURE
During emergencies (floods, earthquakes, cyclones, supply chain disruptions), damaged infrastructure, blocked routes, and rapidly shifting weather conditions delay life-saving aid. Build an interactive, operational command center that:
1. Continuously monitors live weather/hazard zones and fleet telemetry.
2. Discovers and allocates critical inventory across regional suppliers and relief hubs.
3. Computes dynamic, hazard-avoiding delivery routes in real time.
4. Orchestrates autonomous relief orders and dispatch decisions via a collaborative network of specialized AI agents.

# TECH STACK & DESIGN SYSTEM
- **Framework:** React (with Lucide-React icons, Tailwind CSS, and Recharts or custom SVG data visualizations).
- **Aesthetic & Theme:** "Tactical Command Dark Mode" — high-contrast slate/obsidian backgrounds (`#090D16`, `#111827`), crisp 1px borders (`#1F2937`), and semantic status telemetry:
  - Cyan/Blue (`#06B6D4`): Active Telemetry & Fleet
  - Emerald (`#10B981`): Safe Routes & Verified Stock
  - Amber (`#F59E0B`): Rerouting, Warnings & Negotiation
  - Crimson (`#EF4444`): Severe Hazard Zones, Blocked Roads & Critical Shortages
- **Typography:** Inter/Plus Jakarta Sans for UI, JetBrains Mono for coordinates, ETAs, stock counts, and agent logs.

# APPLICATION LAYOUT & KEY MODULES
Design a responsive, multi-panel Command Center Dashboard with a top global status bar, a left navigation rail, a central interactive tactical map, and a right-hand live Multi-Agent Collaboration Feed:

## 1. Top Global Telemetry Bar
- **Platform Identity:** AegisRelief AI | Autonomous Disaster Logistics Command.
- **Scenario Simulator Dropdown (Interactive):** Allow the user to switch between live disaster scenarios that dynamically update the entire UI state:
  - *Scenario A: Severe Monsoon Flooding (Godavari Basin)*
  - *Scenario B: Coastal Cyclone Landfall (Visakhapatnam Corridor)*
  - *Scenario C: Seismic Infrastructure Disruption (Urban Zone)*
- **Live KPI Tickers:** Active Relief Orders, Fleet Vehicles En Route, Critical Supply Fulfillment %, Avg. Reroute Time Saved, and Active Weather Alerts.
- **Autonomous Mode Toggle:** Switch between `FULL AUTONOMOUS` (agents auto-execute dispatches) and `HUMAN-IN-THE-LOOP` (agents propose plans requiring operator approval).

## 2. Central Interactive Tactical Map & Routing Engine
- Build an interactive SVG/Canvas geospatial grid map (with pan/zoom controls, layer toggles, and clickable nodes) displaying:
  - **Dynamic Weather & Hazard Overlays:** Pulsing red/amber polygons representing flood zones, washed-out bridges, and high-wind corridors.
  - **Node Types:** Regional Suppliers (Warehouses), Emergency Relief Camps (Demand Zones), and Affected Shelters.
  - **Live Fleet Tracking:** Moving truck/drone icons along active paths with real-time progress bars, cargo manifests, and battery/fuel levels.
  - **Smart Rerouting Engine:** Highlight original blocked routes (dashed red lines) vs. AI-computed safe detours (glowing emerald lines). Include a **"Trigger Flash Flood / Roadblock" simulation button** on the map so the user can watch the system immediately detect the blockage, recalculate a safe path, and update ETAs in real time.

## 3. Collaborative Multi-Agent Network Panel (Live Stream & Inspector)
Create a dedicated, real-time agent orchestration terminal showing 4 specialized AI agents communicating, negotiating, and resolving bottlenecks via structured message logs and state badges:
1. **Sentinel-Weather & Hazard Agent (`[WEATHER-AI]`):** Monitors meteorological feeds, flood levels, and road closures; broadcasts hazard coordinates.
2. **Inventory & Supplier Scout Agent (`[SUPPLY-AI]`):** Queries regional suppliers, tracks real-time stock (Water, Medical Kits, MREs, Tarps, Generators), and reserves inventory.
3. **Pathfinder Routing & Fleet Agent (`[ROUTE-AI]`):** Calculates multi-modal safe routes around hazard polygons, optimizes vehicle load capacity, and assigns drivers/drones.
4. **Orchestrator & Dispatch Commander (`[COMMAND-AI]`):** Resolves conflicts between agents, prioritizes high-urgency relief camps, and executes final dispatch orders.
- **Interactive Feature:** Allow users to click any agent to inspect its current reasoning state, decision tree, or manually inject a directive/priority override.

## 4. Resource Optimization & Supplier Matrix (Tabbed Bottom/Modal View)
- **Regional Supplier Directory:** Table/cards showing supplier name, distance, reliability score, available SKUs (Medical, Food/Water, Shelter, Power), and automated procurement status.
- **Demand vs. Supply Gap Analyzer:** Real-time progress bars and charts comparing relief camp urgency scores against inbound shipments.
- **Create Emergency Relief Request (Interactive Modal):** A form where an operator can submit a new urgent supply request (e.g., *"500 Medical Kits & 2,000L Water to Shelter Alpha"*), triggering a live step-by-step multi-agent workflow from stock lookup to route assignment.

# INTERACTIVITY & REALISM REQUIREMENTS
- **Zero Static Dead-Ends:** Every button, map node, vehicle, alert, and agent log must be interactive.
- **Live Simulation Loop:** Include a `Play / Pause Live Simulation` clock (`1x`, `2x`, `5x` speed) where vehicles move along routes, weather conditions shift, inventory depletes/replenishes, and AI agents post timestamped collaborative logs every few seconds.
- **Rich Realistic Mock Data:** Populate with realistic regional coordinates, supply SKUs, vehicle IDs, weather metrics (rainfall mm/hr, wind speed, water level), and detailed agent reasoning chains.

# DELIVERABLE
Generate the complete, cleanly structured, single-page React application with all state management, interactive map visualizations, multi-agent simulation engine, and responsive Tailwind styling ready to run immediately.