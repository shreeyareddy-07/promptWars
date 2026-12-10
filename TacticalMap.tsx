import React, { useState, useRef } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Layers,
  Zap,
  Truck,
  Plane,
  Ship,
  Warehouse,
  Tent,
  Building2,
  X,
  AlertOctagon,
  Navigation,
  Fuel,
  Clock,
  ShieldCheck,
  Trash2,
  Crosshair,
} from 'lucide-react';
import {
  FleetVehicle,
  GeoPoint,
  HazardZone,
  MapNode,
  ScenarioData,
} from '../types';
import {
  interpolateAlongPath,
  pointsToPathD,
  pointsToSvgString,
} from '../utils/geometry';

interface TacticalMapProps {
  scenario: ScenarioData;
  nodes: MapNode[];
  hazards: HazardZone[];
  fleet: FleetVehicle[];
  selectedNodeId: string | null;
  selectedVehicleId: string | null;
  selectedHazardId: string | null;
  onSelectNode: (id: string | null) => void;
  onSelectVehicle: (id: string | null) => void;
  onSelectHazard: (id: string | null) => void;
  onTriggerFlashFlood: (customPoint?: GeoPoint) => void;
  onClearSimulatedHazards: () => void;
  onQuickDispatchToNode: (nodeId: string) => void;
  onToggleVehiclePause: (vehicleId: string) => void;
  onForceRerouteVehicle: (vehicleId: string) => void;
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  scenario,
  nodes,
  hazards,
  fleet,
  selectedNodeId,
  selectedVehicleId,
  selectedHazardId,
  onSelectNode,
  onSelectVehicle,
  onSelectHazard,
  onTriggerFlashFlood,
  onClearSimulatedHazards,
  onQuickDispatchToNode,
  onToggleVehiclePause,
  onForceRerouteVehicle,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [placeHazardMode, setPlaceHazardMode] = useState(false);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [layers, setLayers] = useState({
    hazards: true,
    blockedRoutes: true,
    safeDetours: true,
    fleet: true,
    radarGrid: true,
  });

  const svgRef = useRef<SVGSVGElement | null>(null);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const selectedVehicle = fleet.find((v) => v.id === selectedVehicleId) || null;
  const selectedHazard = hazards.find((h) => h.id === selectedHazardId) || null;
  const hasSimulatedHazards = hazards.some((h) => h.isSimulated);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => Math.max(0.75, Math.min(2.6, Number((z + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (placeHazardMode && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * 1000;
      const relY = ((e.clientY - rect.top) / rect.height) * 600;
      // Convert screen SVG coords taking zoom/pan into account
      const mapX = (relX - 500 - pan.x) / zoom + 500;
      const mapY = (relY - 300 - pan.y) / zoom + 300;
      onTriggerFlashFlood({
        x: Math.max(60, Math.min(940, Math.round(mapX))),
        y: Math.max(60, Math.min(540, Math.round(mapY))),
      });
      setPlaceHazardMode(false);
      return;
    }

    if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDragging) return;
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const clearSelections = () => {
    onSelectNode(null);
    onSelectVehicle(null);
    onSelectHazard(null);
  };

  return (
    <div className="relative w-full h-full min-h-[380px] bg-[#090D16] border border-[#1F2937] rounded-lg overflow-hidden flex flex-col select-none">
      {/* Top Map HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#111827]/90 border-b border-[#1F2937] z-10">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            Tactical Geo-Routing Grid
          </span>
          <span className="hidden md:inline text-[11px] font-mono-tech text-slate-400 border-l border-[#1F2937] pl-2 truncate">
            {scenario.regionName} · {scenario.centerLatLon}
          </span>
        </div>

        {/* Action Controls: Trigger Flash Flood + Layer Toggle + Zoom */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => onTriggerFlashFlood()}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/40 shadow-[0_0_12px_rgba(239,68,68,0.18)] transition-all cursor-pointer"
            title="Inject a live flash flood / roadblock onto an active corridor and watch AI agents reroute"
          >
            <Zap className="w-3.5 h-3.5 text-red-400" />
            <span>Trigger Flash Flood / Roadblock</span>
          </button>

          <button
            onClick={() => setPlaceHazardMode((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
              placeHazardMode
                ? 'bg-amber-500/25 text-amber-200 border-amber-400'
                : 'bg-[#090D16] text-slate-300 border-[#1F2937] hover:border-slate-600'
            }`}
            title="Click anywhere on the map to drop a custom roadblock"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{placeHazardMode ? 'Click Map...' : 'Drop Pin'}</span>
          </button>

          {hasSimulatedHazards && (
            <button
              onClick={onClearSimulatedHazards}
              className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 transition-colors cursor-pointer"
              title="Clear simulated roadblocks"
            >
              <Trash2 className="w-3 h-3" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          {/* Layer Toggle Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowLayerMenu((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                showLayerMenu
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  : 'bg-[#090D16] text-slate-300 border-[#1F2937] hover:border-slate-600'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Layers</span>
            </button>

            {showLayerMenu && (
              <div className="absolute right-0 mt-1.5 w-48 bg-[#111827] border border-[#1F2937] rounded-md shadow-2xl p-2 z-30 space-y-1">
                {(
                  [
                    ['hazards', 'Hazard Polygons'],
                    ['blockedRoutes', 'Blocked Routes (Red)'],
                    ['safeDetours', 'AI Safe Detours (Green)'],
                    ['fleet', 'Live Fleet Telemetry'],
                    ['radarGrid', 'Geo-Grid & Radar'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center justify-between px-2 py-1 rounded hover:bg-[#161F30] text-[11px] text-slate-200 cursor-pointer"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                      className="accent-cyan-400 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center bg-[#090D16] border border-[#1F2937] rounded overflow-hidden">
            <button
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
              className="p-1 text-slate-300 hover:text-white hover:bg-[#161F30] cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[10px] font-mono-tech text-slate-400">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.2).toFixed(2))))}
              className="p-1 text-slate-300 hover:text-white hover:bg-[#161F30] cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={resetView}
              className="p-1 text-slate-400 hover:text-cyan-300 hover:bg-[#161F30] border-l border-[#1F2937] cursor-pointer"
              title="Reset Map View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main SVG Tactical Canvas */}
      <div className="relative flex-1 bg-[#090D16] overflow-hidden">
        {placeHazardMode && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400 text-amber-200 text-xs font-medium shadow-lg pointer-events-none">
            Click anywhere on the tactical map to inject a flash flood / roadblock polygon
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMidYMid slice"
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`w-full h-full ${
            placeHazardMode
              ? 'cursor-crosshair'
              : isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
          }`}
        >
          <defs>
            {/* Tactical Grid Pattern */}
            <pattern id="tactical-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#1E293B"
                strokeWidth="0.6"
                strokeOpacity="0.55"
              />
            </pattern>
            <pattern id="tactical-subgrid" width="200" height="200" patternUnits="userSpaceOnUse">
              <rect width="200" height="200" fill="url(#tactical-grid)" />
              <path
                d="M 200 0 L 0 0 0 200"
                fill="none"
                stroke="#334155"
                strokeWidth="1"
                strokeOpacity="0.45"
              />
            </pattern>

            {/* Glow Filters */}
            <filter id="glow-emerald" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-cyan" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-red" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Hazard diagonal hatch */}
            <pattern
              id="hazard-hatch"
              width="10"
              height="10"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="10" stroke="#EF4444" strokeWidth="1.8" strokeOpacity="0.35" />
            </pattern>
          </defs>

          {/* Transform Group for Pan & Zoom */}
          <g
            transform={`translate(${500 + pan.x}, ${300 + pan.y}) scale(${zoom}) translate(-500, -300)`}
          >
            {/* Background & Grid */}
            <rect x="-400" y="-400" width="1800" height="1400" fill="#090D16" />
            {layers.radarGrid && (
              <>
                <rect x="0" y="0" width="1000" height="600" fill="url(#tactical-subgrid)" />
                {/* Subtle Radar Concentric Rings */}
                <g opacity="0.22" stroke="#06B6D4" fill="none">
                  <circle cx="500" cy="300" r="140" strokeDasharray="4 6" strokeWidth="0.8" />
                  <circle cx="500" cy="300" r="270" strokeDasharray="4 6" strokeWidth="0.8" />
                  <circle cx="500" cy="300" r="410" strokeDasharray="4 6" strokeWidth="0.8" />
                </g>
              </>
            )}

            {/* Sector Watermark */}
            <text
              x="22"
              y="28"
              fill="#475569"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="1.6"
            >
              {scenario.mapWatermark}
            </text>

            {/* River / Coastline / Fault Line Geometry */}
            {scenario.riverOrCoastPath.map((line, idx) => (
              <g key={`geo-feature-${idx}`}>
                <path
                  d={pointsToPathD(line)}
                  fill="none"
                  stroke={scenario.id === 'seismic' ? '#F59E0B' : '#0284C7'}
                  strokeWidth={scenario.id === 'seismic' ? 3 : 16}
                  strokeOpacity={scenario.id === 'seismic' ? 0.25 : 0.14}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={scenario.id === 'seismic' ? '8 6' : undefined}
                />
                <path
                  d={pointsToPathD(line)}
                  fill="none"
                  stroke={scenario.id === 'seismic' ? '#F59E0B' : '#0EA5E9'}
                  strokeWidth="1.5"
                  strokeOpacity="0.4"
                  strokeDasharray={scenario.id === 'seismic' ? '6 4' : undefined}
                />
              </g>
            ))}

            {/* Base Road / Corridor Network */}
            {scenario.roadNetwork.map((road, idx) => (
              <path
                key={`road-${idx}`}
                d={pointsToPathD(road)}
                fill="none"
                stroke="#1E293B"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* Dynamic Weather & Hazard Polygons */}
            {layers.hazards &&
              hazards.map((hazard) => {
                const isSelected = selectedHazardId === hazard.id;
                const isCrit = hazard.severity === 'CRITICAL';
                const strokeColor = isCrit ? '#EF4444' : '#F59E0B';
                const fillColor = isCrit ? '#EF4444' : '#F59E0B';
                return (
                  <g
                    key={hazard.id}
                    data-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSelections();
                      onSelectHazard(hazard.id);
                    }}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={pointsToSvgString(hazard.polygon)}
                      fill={fillColor}
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 2.6 : 1.6}
                      className="animate-hazard-pulse"
                      filter={isSelected ? 'url(#glow-red)' : undefined}
                    />
                    <polygon
                      points={pointsToSvgString(hazard.polygon)}
                      fill="url(#hazard-hatch)"
                      pointerEvents="none"
                    />
                    {/* Hazard Center Beacon */}
                    <circle
                      cx={hazard.center.x}
                      cy={hazard.center.y}
                      r="5"
                      fill={strokeColor}
                      stroke="#090D16"
                      strokeWidth="1.5"
                    />
                    <rect
                      x={hazard.center.x - 62}
                      y={hazard.center.y + 10}
                      width="124"
                      height="16"
                      rx="3"
                      fill="#090D16"
                      fillOpacity="0.88"
                      stroke={strokeColor}
                      strokeOpacity="0.55"
                      strokeWidth="0.8"
                    />
                    <text
                      x={hazard.center.x}
                      y={hazard.center.y + 21}
                      textAnchor="middle"
                      fill={isCrit ? '#FCA5A5' : '#FCD34D'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="600"
                    >
                      {hazard.name.slice(0, 22)}
                    </text>
                  </g>
                );
              })}

            {/* Original Blocked Routes (Dashed Crimson) */}
            {layers.blockedRoutes &&
              fleet.map((v) => {
                if (!v.blockedPath || v.blockedPath.length < 2) return null;
                const mid = v.blockedPath[Math.floor(v.blockedPath.length / 2)];
                return (
                  <g key={`blocked-${v.id}`}>
                    <path
                      d={pointsToPathD(v.blockedPath)}
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="2.2"
                      strokeDasharray="6 6"
                      strokeOpacity="0.78"
                    />
                    {/* Blockage X marker */}
                    <g transform={`translate(${mid.x}, ${mid.y})`}>
                      <circle r="8" fill="#090D16" stroke="#EF4444" strokeWidth="1.5" />
                      <path d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5" stroke="#EF4444" strokeWidth="1.8" />
                    </g>
                  </g>
                );
              })}

            {/* AI-Computed Safe Detours & Active Corridors */}
            {layers.safeDetours &&
              fleet.map((v) => {
                const isSelected = selectedVehicleId === v.id;
                const isDetour = v.status === 'SAFE_DETOUR';
                const isAwaiting = v.status === 'AWAITING_APPROVAL';
                const routeColor = isAwaiting
                  ? '#F59E0B'
                  : isDetour
                    ? '#10B981'
                    : '#06B6D4';

                return (
                  <g
                    key={`safe-${v.id}`}
                    data-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSelections();
                      onSelectVehicle(v.id);
                    }}
                    className="cursor-pointer"
                  >
                    {/* Glow underlay */}
                    <path
                      d={pointsToPathD(v.safePath)}
                      fill="none"
                      stroke={routeColor}
                      strokeWidth={isSelected ? 6 : 4}
                      strokeOpacity={isSelected ? 0.35 : 0.18}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      filter="url(#glow-emerald)"
                    />
                    {/* Animated directional flow dashes */}
                    <path
                      d={pointsToPathD(v.safePath)}
                      fill="none"
                      stroke={routeColor}
                      strokeWidth={isSelected ? 2.8 : 2.1}
                      strokeDasharray="8 6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={v.isPaused ? '' : 'animate-dash-flow'}
                    />
                  </g>
                );
              })}

            {/* Map Nodes: Suppliers, Relief Camps, Shelters */}
            {nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isSupplier = node.kind === 'SUPPLIER';
              const urgency = node.urgencyScore ?? 0;
              const nodeColor = isSupplier
                ? '#06B6D4'
                : urgency >= 90
                  ? '#EF4444'
                  : urgency >= 75
                    ? '#F59E0B'
                    : '#10B981';

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.pos.x}, ${node.pos.y})`}
                  data-interactive="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearSelections();
                    onSelectNode(node.id);
                  }}
                  className="cursor-pointer group"
                >
                  {/* Urgency Pulse Ring for critical camps/shelters */}
                  {!isSupplier && urgency >= 85 && (
                    <circle
                      r="16"
                      fill="none"
                      stroke={nodeColor}
                      strokeWidth="1.5"
                      className="animate-ping-slow"
                    />
                  )}

                  {/* Outer selection halo */}
                  {isSelected && (
                    <circle
                      r="22"
                      fill={nodeColor}
                      fillOpacity="0.16"
                      stroke={nodeColor}
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Node Badge Shape */}
                  <circle
                    r="14"
                    fill="#111827"
                    stroke={nodeColor}
                    strokeWidth={isSelected ? 2.6 : 1.8}
                    filter={isSelected ? 'url(#glow-cyan)' : undefined}
                  />

                  {/* Icon inside SVG via foreignObject or clean SVG glyphs */}
                  {isSupplier ? (
                    <path
                      d="M -6 4 L -6 -2 L 0 -6 L 6 -2 L 6 4 Z M -3 4 L -3 0 L 3 0 L 3 4"
                      fill="none"
                      stroke="#22D3EE"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                  ) : node.kind === 'SHELTER' ? (
                    <path
                      d="M -6 5 L 0 -5 L 6 5 Z M 0 -5 L 0 5"
                      fill="none"
                      stroke={nodeColor}
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  ) : (
                    <path
                      d="M -5 5 L -5 -4 L 5 -4 L 5 5 M -2 -1 L 2 -1 M 0 -3 L 0 1"
                      fill="none"
                      stroke={nodeColor}
                      strokeWidth="1.4"
                    />
                  )}

                  {/* Code tag */}
                  <rect
                    x="-21"
                    y="-27"
                    width="42"
                    height="13"
                    rx="3"
                    fill={nodeColor}
                    fillOpacity="0.2"
                    stroke={nodeColor}
                    strokeWidth="0.8"
                  />
                  <text
                    x="0"
                    y="-17.5"
                    textAnchor="middle"
                    fill="#F8FAFC"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {node.code}
                  </text>

                  {/* Node Name pill */}
                  <rect
                    x="-58"
                    y="17"
                    width="116"
                    height="16"
                    rx="3"
                    fill="#090D16"
                    fillOpacity="0.9"
                    stroke="#1F2937"
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="28"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="8.8"
                    fontWeight="600"
                  >
                    {node.name.split('·')[0].trim().slice(0, 20)}
                  </text>
                </g>
              );
            })}

            {/* Live Moving Fleet Vehicles */}
            {layers.fleet &&
              fleet.map((v) => {
                const { point } = interpolateAlongPath(v.safePath, v.progress);
                const isSelected = selectedVehicleId === v.id;
                const vColor =
                  v.status === 'AWAITING_APPROVAL'
                    ? '#F59E0B'
                    : v.status === 'SAFE_DETOUR'
                      ? '#10B981'
                      : '#06B6D4';

                return (
                  <g
                    key={v.id}
                    transform={`translate(${point.x}, ${point.y})`}
                    data-interactive="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSelections();
                      onSelectVehicle(v.id);
                    }}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle r="18" fill={vColor} fillOpacity="0.2" stroke={vColor} strokeWidth="1.5" />
                    )}

                    {/* Vehicle marker background */}
                    <circle
                      r="11"
                      fill="#0F172A"
                      stroke={vColor}
                      strokeWidth="2"
                      filter="url(#glow-cyan)"
                    />

                    {/* Vehicle Type Symbol */}
                    {v.type === 'DRONE' ? (
                      <path
                        d="M -5 -5 L 5 5 M -5 5 L 5 -5 M -2 0 L 2 0"
                        stroke={vColor}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    ) : v.type === 'AMPHIBIOUS' ? (
                      <path
                        d="M -6 1 L 6 1 L 4 5 L -4 5 Z M -2 -3 L 2 -3 L 2 1 L -2 1 Z"
                        fill="none"
                        stroke={vColor}
                        strokeWidth="1.4"
                      />
                    ) : (
                      <path
                        d="M -6 -3 L 2 -3 L 2 3 L -6 3 Z M 2 -1 L 6 -1 L 6 3 L 2 3"
                        fill="none"
                        stroke={vColor}
                        strokeWidth="1.4"
                      />
                    )}

                    {/* Compact floating telemetry badge */}
                    <g transform="translate(14, -14)">
                      <rect
                        x="0"
                        y="0"
                        width="86"
                        height="24"
                        rx="4"
                        fill="#090D16"
                        fillOpacity="0.92"
                        stroke={vColor}
                        strokeOpacity="0.65"
                        strokeWidth="0.9"
                      />
                      <text
                        x="5"
                        y="10"
                        fill="#F8FAFC"
                        fontSize="8"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {v.callsign.split('·')[0].trim()}
                      </text>
                      <text
                        x="5"
                        y="19.5"
                        fill={vColor}
                        fontSize="7.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {v.status === 'AWAITING_APPROVAL'
                          ? 'HOLD: APPROVAL'
                          : `ETA ${v.etaMinutes}m · ${Math.round(v.progress)}%`}
                      </text>
                    </g>
                  </g>
                );
              })}
          </g>
        </svg>

        {/* Bottom-Left Map Legend */}
        <div className="absolute bottom-3 left-3 bg-[#090D16]/90 backdrop-blur-sm border border-[#1F2937] rounded-md px-2.5 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300 pointer-events-none">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /> Supplier Hub
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Critical Camp
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3.5 border-t-2 border-dashed border-red-500" /> Blocked Road
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3.5 border-t-2 border-emerald-400" /> AI Safe Detour
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 bg-red-500/30 border border-red-500 rounded-xs" /> Hazard Zone
          </span>
        </div>

        {/* Interactive Node / Vehicle / Hazard Inspector Drawer */}
        {(selectedNode || selectedVehicle || selectedHazard) && (
          <div className="absolute top-3 right-3 w-76 max-w-[calc(100%-1.5rem)] bg-[#111827]/95 backdrop-blur-md border border-[#1F2937] rounded-lg shadow-2xl p-3 z-20 text-xs">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#1F2937]">
              <div className="flex items-center gap-2 min-w-0">
                {selectedNode && (
                  <>
                    {selectedNode.kind === 'SUPPLIER' ? (
                      <Warehouse className="w-4 h-4 text-cyan-400 shrink-0" />
                    ) : selectedNode.kind === 'SHELTER' ? (
                      <Tent className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Building2 className="w-4 h-4 text-red-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{selectedNode.name}</div>
                      <div className="font-mono-tech text-[10px] text-slate-400">
                        {selectedNode.code} · {selectedNode.latLon}
                      </div>
                    </div>
                  </>
                )}
                {selectedVehicle && (
                  <>
                    {selectedVehicle.type === 'DRONE' ? (
                      <Plane className="w-4 h-4 text-cyan-400 shrink-0" />
                    ) : selectedVehicle.type === 'AMPHIBIOUS' ? (
                      <Ship className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Truck className="w-4 h-4 text-cyan-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {selectedVehicle.callsign}
                      </div>
                      <div className="font-mono-tech text-[10px] text-slate-400">
                        {selectedVehicle.type} · Assigned by {selectedVehicle.assignedBy}
                      </div>
                    </div>
                  </>
                )}
                {selectedHazard && (
                  <>
                    <AlertOctagon className="w-4 h-4 text-red-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{selectedHazard.name}</div>
                      <div className="font-mono-tech text-[10px] text-red-300">
                        {selectedHazard.severity} · {selectedHazard.latLon}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <button
                onClick={clearSelections}
                className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Node Details */}
            {selectedNode && (
              <div className="pt-2.5 space-y-2.5">
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {selectedNode.statusNote}
                </p>

                {selectedNode.kind === 'SUPPLIER' ? (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[11px]">
                      <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                        <span className="text-slate-500 text-[10px] block">Reliability</span>
                        <span className="text-emerald-400 font-bold">
                          {selectedNode.reliabilityScore}%
                        </span>
                      </div>
                      <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                        <span className="text-slate-500 text-[10px] block">Procurement</span>
                        <span className="text-cyan-300 font-bold">
                          {selectedNode.procurementStatus}
                        </span>
                      </div>
                    </div>
                    <div className="bg-[#090D16] p-2 rounded border border-[#1F2937] space-y-1 font-mono-tech text-[11px]">
                      <div className="text-[10px] text-slate-400 uppercase">Verified Stock</div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Medical Kits</span>
                        <span className="text-slate-100">{selectedNode.stock.medicalKits}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Potable Water</span>
                        <span className="text-slate-100">{selectedNode.stock.waterLiters} L</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">MRE Packs / Tarps</span>
                        <span className="text-slate-100">
                          {selectedNode.stock.mres} / {selectedNode.stock.tarps}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Generators</span>
                        <span className="text-slate-100">{selectedNode.stock.generators}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[11px]">
                      <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                        <span className="text-slate-500 text-[10px] block">Population</span>
                        <span className="text-slate-100 font-bold">
                          {selectedNode.population?.toLocaleString()}
                        </span>
                      </div>
                      <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                        <span className="text-slate-500 text-[10px] block">Urgency Score</span>
                        <span
                          className={`font-bold ${
                            (selectedNode.urgencyScore ?? 0) >= 85
                              ? 'text-red-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {selectedNode.urgencyScore}/100
                        </span>
                      </div>
                    </div>
                    {selectedNode.demand && (
                      <div className="bg-[#090D16] p-2 rounded border border-[#1F2937] space-y-1 font-mono-tech text-[11px]">
                        <div className="text-[10px] text-slate-400 uppercase">
                          Stock vs Target Demand
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Med Kits</span>
                          <span className="text-cyan-300">
                            {selectedNode.stock.medicalKits} / {selectedNode.demand.medicalKits}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Water (L)</span>
                          <span className="text-cyan-300">
                            {selectedNode.stock.waterLiters} / {selectedNode.demand.waterLiters}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Generators</span>
                          <span className="text-cyan-300">
                            {selectedNode.stock.generators} / {selectedNode.demand.generators}
                          </span>
                        </div>
                      </div>
                    )}
                    <button
                      onClick={() => onQuickDispatchToNode(selectedNode.id)}
                      className="w-full py-1.5 px-3 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Dispatch Urgent Relief Here
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Vehicle Details */}
            {selectedVehicle && (
              <div className="pt-2.5 space-y-2.5">
                <div className="bg-[#090D16] p-2 rounded border border-[#1F2937] space-y-1">
                  <div className="text-[10px] text-slate-400">Route Corridor</div>
                  <div className="text-[11px] font-medium text-slate-100">
                    {selectedVehicle.originName} → {selectedVehicle.destinationName}
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech font-semibold ${
                        selectedVehicle.status === 'SAFE_DETOUR'
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : selectedVehicle.status === 'AWAITING_APPROVAL'
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                      }`}
                    >
                      {selectedVehicle.status.replace('_', ' ')}
                    </span>
                    <span className="font-mono-tech text-[11px] text-emerald-300">
                      -{selectedVehicle.timeSavedMinutes}m saved
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-mono-tech text-slate-400">
                    <span>Transit Progress</span>
                    <span className="text-cyan-300">{Math.round(selectedVehicle.progress)}%</span>
                  </div>
                  <div className="h-1.5 bg-[#090D16] rounded-full overflow-hidden border border-[#1F2937]">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                      style={{ width: `${selectedVehicle.progress}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[11px]">
                  <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <div>
                      <span className="text-[9px] text-slate-500 block">ETA</span>
                      <span className="text-slate-100 font-bold">{selectedVehicle.etaMinutes} min</span>
                    </div>
                  </div>
                  <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937] flex items-center gap-1.5">
                    <Fuel className="w-3.5 h-3.5 text-emerald-400" />
                    <div>
                      <span className="text-[9px] text-slate-500 block">
                        {selectedVehicle.type === 'DRONE' ? 'Battery' : 'Fuel'}
                      </span>
                      <span className="text-slate-100 font-bold">
                        {Math.round(selectedVehicle.fuelOrBattery)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#090D16] p-2 rounded border border-[#1F2937]">
                  <span className="text-[10px] text-slate-500 block mb-0.5">Cargo Manifest</span>
                  <span className="font-mono-tech text-[11px] text-slate-200">
                    {selectedVehicle.cargoSummary}
                  </span>
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => onForceRerouteVehicle(selectedVehicle.id)}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[11px] font-semibold cursor-pointer"
                  >
                    <Navigation className="w-3 h-3" />
                    Re-Optimize Path
                  </button>
                  <button
                    onClick={() => onToggleVehiclePause(selectedVehicle.id)}
                    className="py-1.5 px-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-[#1F2937] text-[11px] font-medium cursor-pointer"
                  >
                    {selectedVehicle.isPaused ? 'Resume' : 'Hold'}
                  </button>
                </div>
              </div>
            )}

            {/* Hazard Details */}
            {selectedHazard && (
              <div className="pt-2.5 space-y-2">
                <div className="bg-[#090D16] p-2 rounded border border-red-500/30 space-y-1">
                  <div className="text-[10px] text-slate-400">Affected Corridor</div>
                  <div className="text-[11px] font-semibold text-red-200">
                    {selectedHazard.affectedCorridor}
                  </div>
                  <div className="text-[10px] font-mono-tech text-slate-400">
                    Detected: {selectedHazard.detectedAt}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[11px]">
                  {selectedHazard.metrics.rainfallMmHr !== undefined && (
                    <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                      <span className="text-[9px] text-slate-500 block">Rainfall</span>
                      <span className="text-cyan-300">{selectedHazard.metrics.rainfallMmHr} mm/hr</span>
                    </div>
                  )}
                  {selectedHazard.metrics.waterLevelM !== undefined && (
                    <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                      <span className="text-[9px] text-slate-500 block">Water Level</span>
                      <span className="text-red-300">{selectedHazard.metrics.waterLevelM} m</span>
                    </div>
                  )}
                  {selectedHazard.metrics.windKmh !== undefined && (
                    <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                      <span className="text-[9px] text-slate-500 block">Wind Gusts</span>
                      <span className="text-amber-300">{selectedHazard.metrics.windKmh} km/h</span>
                    </div>
                  )}
                  {selectedHazard.metrics.seismicPga && (
                    <div className="bg-[#090D16] p-1.5 rounded border border-[#1F2937]">
                      <span className="text-[9px] text-slate-500 block">Peak Accel</span>
                      <span className="text-red-300">{selectedHazard.metrics.seismicPga}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded p-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>ROUTE-AI geo-fenced polygon; active convoys diverted.</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
