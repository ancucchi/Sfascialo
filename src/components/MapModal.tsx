import React, { useMemo, useRef, useState } from 'react';
import { Compass, Lock, Minus, Plus, X } from 'lucide-react';
import type { MapRoomSummary } from '../game/types';
import { ROOM_SIZE } from '../game/worldGen';

interface MapModalProps {
  rooms: MapRoomSummary[];
  currentRoomIndex: number;
  playerPos: { x: number; z: number };
  onClose: () => void;
}

const CELL_PX = 84;
const GAP_PX = 10;
const STEP_PX = CELL_PX + GAP_PX;

export const MapModal: React.FC<MapModalProps> = ({
  rooms,
  currentRoomIndex,
  playerPos,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);
  const currentRoom = useMemo(
    () => rooms.find((r) => r.index === currentRoomIndex) ?? rooms[0],
    [rooms, currentRoomIndex],
  );

  // Center initial pan on player's current room
  const [pan, setPan] = useState<{ x: number; y: number }>(() => ({
    x: -(currentRoom?.gx ?? 0) * STEP_PX,
    y: -(currentRoom?.gz ?? 0) * STEP_PX,
  }));

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; panX: number; panY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    panX: 0,
    panY: 0,
  });

  const visitedCount = rooms.filter((r) => r.visited).length;

  const handleRecenter = () => {
    setPan({
      x: -(currentRoom?.gx ?? 0) * STEP_PX,
      y: -(currentRoom?.gz ?? 0) * STEP_PX,
    });
    setZoom(1);
  };

  // Player marker in SVG coordinates
  const playerSvgX = (playerPos.x / ROOM_SIZE) * STEP_PX;
  const playerSvgY = (playerPos.z / ROOM_SIZE) * STEP_PX;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 md:p-8"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.48)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="map-modal-title"
    >
      <div
        className="w-full max-w-4xl h-[82vh] max-h-[680px] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        style={{ backgroundColor: '#fffcf7' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 gap-4">
          <div>
            <h2 id="map-modal-title" className="font-display font-extrabold text-xl text-slate-900">
              Mappa dell&apos;Edificio
            </h2>
            <p className="text-xs font-medium text-slate-600 mt-0.5 font-mono-num">
              {visitedCount} zone esplorate · Trascina per navigare il complesso infinito
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRecenter}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Centra sulla posizione attuale"
            >
              <Compass className="w-3.5 h-3.5 text-orange-600" />
              <span>Centra</span>
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.15).toFixed(2)))}
              aria-label="Riduci zoom mappa"
              className="w-9 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
              aria-label="Aumenta zoom mappa"
              className="w-9 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi mappa"
              className="w-9 h-9 rounded-lg bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Pan/Zoom Blueprint Viewport */}
        <div
          className="relative flex-1 overflow-hidden bg-[#f4efe6] cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            dragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              panX: pan.x,
              panY: pan.y,
            };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            setPan({
              x: dragRef.current.panX + dx / zoom,
              y: dragRef.current.panY + dy / zoom,
            });
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
        >
          {/* Blueprint subtle dot grid */}
          <svg className="w-full h-full" viewBox="-400 -260 800 520">
            <g transform={`scale(${zoom}) translate(${pan.x}, ${pan.y})`}>
              {/* Corridor links between rooms */}
              {rooms.map((room) =>
                room.connections.map((conn) => {
                  if (conn.targetIndex < room.index) return null;
                  const target = rooms.find((r) => r.index === conn.targetIndex);
                  if (!target) return null;
                  const x1 = room.gx * STEP_PX;
                  const y1 = room.gz * STEP_PX;
                  const x2 = target.gx * STEP_PX;
                  const y2 = target.gz * STEP_PX;

                  return (
                    <line
                      key={`link_${room.index}_${conn.targetIndex}`}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={conn.gateBroken ? '#94a3b8' : '#f59e0b'}
                      strokeWidth={10}
                      strokeLinecap="round"
                    />
                  );
                }),
              )}

              {/* Room cells */}
              {rooms.map((room) => {
                const rx = room.gx * STEP_PX - CELL_PX / 2;
                const ry = room.gz * STEP_PX - CELL_PX / 2;
                const isCurrent = room.index === currentRoomIndex;
                const fill = room.visited ? '#ffffff' : '#e2e8f0';
                const stroke = isCurrent
                  ? '#ea580c'
                  : room.visited
                    ? room.accentColor
                    : '#94a3b8';

                return (
                  <g key={`cell_${room.index}`}>
                    <rect
                      x={rx}
                      y={ry}
                      width={CELL_PX}
                      height={CELL_PX}
                      rx={10}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isCurrent ? 3.5 : 2}
                      strokeDasharray={room.visited ? undefined : '5 4'}
                    />
                    {room.visited ? (
                      <>
                        <rect
                          x={rx + 6}
                          y={ry + 6}
                          width={CELL_PX - 12}
                          height={6}
                          rx={3}
                          fill={room.accentColor}
                          opacity={0.85}
                        />
                        <text
                          x={rx + CELL_PX / 2}
                          y={ry + 26}
                          textAnchor="middle"
                          fill="#0f172a"
                          fontSize={10}
                          fontWeight={700}
                        >
                          {room.name.length > 13 ? `${room.name.slice(0, 12)}…` : room.name}
                        </text>
                        <text
                          x={rx + CELL_PX / 2}
                          y={ry + 73}
                          textAnchor="middle"
                          fill={
                            room.smashedProps === room.totalProps && room.totalProps > 0
                              ? '#16a34a'
                              : '#475569'
                          }
                          fontSize={10}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={700}
                        >
                          {room.smashedProps === room.totalProps && room.totalProps > 0
                            ? `${room.smashedProps}/${room.totalProps} ✓`
                            : `${room.smashedProps}/${room.totalProps}`}
                        </text>
                      </>
                    ) : (
                      <text
                        x={rx + CELL_PX / 2}
                        y={ry + CELL_PX / 2 + 6}
                        textAnchor="middle"
                        fill="#64748b"
                        fontSize={18}
                        fontWeight={800}
                      >
                        ?
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Gate Tier Badges rendered cleanly above room borders */}
              {rooms.map((room) =>
                room.connections.map((conn) => {
                  if (conn.targetIndex < room.index) return null;
                  if (conn.gateTier === null || conn.gateBroken) return null;
                  const target = rooms.find((r) => r.index === conn.targetIndex);
                  if (!target) return null;
                  const mx = ((room.gx + target.gx) / 2) * STEP_PX;
                  const my = ((room.gz + target.gz) / 2) * STEP_PX;

                  return (
                    <g key={`badge_${room.index}_${conn.targetIndex}`} transform={`translate(${mx}, ${my})`}>
                      <circle r={11} fill="#1e293b" stroke="#fbbf24" strokeWidth={2.5} />
                      <text
                        y={3.5}
                        textAnchor="middle"
                        fill="#fde047"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {conn.gateTier}
                      </text>
                    </g>
                  );
                }),
              )}

              {/* Live Player Dot */}
              <g transform={`translate(${playerSvgX}, ${playerSvgY})`}>
                <circle r={11} fill="rgba(234, 88, 12, 0.22)" />
                <circle r={6.5} fill="#ea580c" stroke="#ffffff" strokeWidth={2.5} />
              </g>
            </g>
          </svg>

          {/* Compact Legend */}
          <div
            className="absolute bottom-3 left-3 px-3.5 py-2 rounded-xl border border-slate-900/10 flex flex-wrap items-center gap-3 text-xs text-slate-700 shadow-sm"
            style={{ backgroundColor: 'rgba(255, 252, 247, 0.94)' }}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />
              Tu
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border-2 border-sky-500 bg-white inline-block" />
              Esplorata
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border-2 border-dashed border-slate-400 bg-slate-200 inline-block" />
              Nuova Zona (?)
            </span>
            <span aria-hidden="true" className="text-slate-300">|</span>
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-amber-600" />
              Porta a Livello
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
