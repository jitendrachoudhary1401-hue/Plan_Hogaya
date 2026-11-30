import { useEffect, useRef, useState } from 'react';

interface Corridor {
  id: string;
  label: string;
  from: { code: string; lat: number; lon: number };
  to: { code: string; lat: number; lon: number };
  status: 'delayed' | 'at_risk' | 'recovered';
  summary: string;
}

const CORRIDORS: Corridor[] = [
  {
    id: 'del-bom',
    label: 'DEL → BOM',
    from: { code: 'DEL', lat: 28.55, lon: 77.1 },
    to: { code: 'BOM', lat: 19.09, lon: 72.87 },
    status: 'delayed',
    summary: 'AI-310 +135m delay • Chauffeur pickup & dinner at risk',
  },
  {
    id: 'lhr-jfk',
    label: 'LHR → JFK',
    from: { code: 'LHR', lat: 51.47, lon: -0.45 },
    to: { code: 'JFK', lat: 40.64, lon: -73.78 },
    status: 'at_risk',
    summary: 'BA-142 +45m fog hold • Tight JFK ground transfer buffer',
  },
  {
    id: 'fra-sin',
    label: 'FRA → SIN',
    from: { code: 'FRA', lat: 50.03, lon: 8.57 },
    to: { code: 'SIN', lat: 1.36, lon: 103.99 },
    status: 'recovered',
    summary: 'LH-400 resolved • Revision #2 committed cleanly',
  },
];

function latLonToXYZ(lat: number, lon: number, radius: number) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return {
    x: -radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.cos(phi),
    z: radius * Math.sin(phi) * Math.sin(theta),
  };
}

function rotatePoint(p: { x: number; y: number; z: number }, rotY: number, rotX: number) {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.z * cosY + p.x * sinY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = p.y * cosX - z1 * sinX;
  const z2 = z1 * cosX + p.y * sinX;
  return { x: x1, y: y2, z: z2 };
}

export function InteractiveGlobe3D({
  mode = 'delayed',
  onSelectCorridor,
  compact = false,
}: {
  mode?: 'delayed' | 'recovered' | 'reset';
  onSelectCorridor?: (id: string) => void;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotRef = useRef({ y: -1.15, x: 0.35, dragging: false, lastX: 0, lastY: 0 });
  const [activeId, setActiveId] = useState<string>('del-bom');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const render = () => {
      tick += 0.02;
      if (!rotRef.current.dragging) {
        rotRef.current.y += 0.0026;
      }

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 380;
      const h = canvas.clientHeight || 300;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.39;
      const { y: rotY, x: rotX } = rotRef.current;

      // Outer atmospheric glow
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.4);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
      halo.addColorStop(0.6, 'rgba(13, 148, 136, 0.09)');
      halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Tilted orbital ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 1.24, radius * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3D Globe sphere
      const sphereGrad = ctx.createRadialGradient(
        cx - radius * 0.32,
        cy - radius * 0.32,
        radius * 0.08,
        cx,
        cy,
        radius
      );
      sphereGrad.addColorStop(0, '#1e3a6d');
      sphereGrad.addColorStop(0.55, '#0f172a');
      sphereGrad.addColorStop(1, '#060a14');
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Wireframe grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 0.75;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 10) {
          const rp = rotatePoint(latLonToXYZ(lat, lon, radius), rotY, rotX);
          if (rp.z > -6) {
            if (!started) {
              ctx.moveTo(cx + rp.x, cy - rp.y);
              started = true;
            } else {
              ctx.lineTo(cx + rp.x, cy - rp.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -85; lat <= 85; lat += 8) {
          const rp = rotatePoint(latLonToXYZ(lat, lon, radius), rotY, rotX);
          if (rp.z > -6) {
            if (!started) {
              ctx.moveTo(cx + rp.x, cy - rp.y);
              started = true;
            } else {
              ctx.lineTo(cx + rp.x, cy - rp.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Great-circle flight corridors + shockwave rings
      CORRIDORS.forEach((c, idx) => {
        const effectiveStatus =
          c.id === 'del-bom' && (mode === 'recovered' || mode === 'reset') ? 'recovered' : c.status;

        const color =
          effectiveStatus === 'delayed'
            ? '#f87171'
            : effectiveStatus === 'at_risk'
            ? '#fbbf24'
            : '#34d399';

        const pA = latLonToXYZ(c.from.lat, c.from.lon, radius);
        const pB = latLonToXYZ(c.to.lat, c.to.lon, radius);

        const steps = 30;
        const arcPoints: Array<{ x: number; y: number; z: number }> = [];
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const lerp = {
            x: pA.x + (pB.x - pA.x) * t,
            y: pA.y + (pB.y - pA.y) * t,
            z: pA.z + (pB.z - pA.z) * t,
          };
          const len = Math.hypot(lerp.x, lerp.y, lerp.z) || 1;
          const lift = Math.sin(t * Math.PI) * radius * 0.24;
          const lifted = {
            x: (lerp.x / len) * (radius + lift),
            y: (lerp.y / len) * (radius + lift),
            z: (lerp.z / len) * (radius + lift),
          };
          arcPoints.push(rotatePoint(lifted, rotY, rotX));
        }

        ctx.strokeStyle = color;
        ctx.lineWidth = c.id === activeId ? 2.5 : 1.3;
        ctx.globalAlpha = c.id === activeId ? 0.95 : 0.45;
        ctx.beginPath();
        let started = false;
        for (const pt of arcPoints) {
          if (pt.z > -12) {
            if (!started) {
              ctx.moveTo(cx + pt.x, cy - pt.y);
              started = true;
            } else {
              ctx.lineTo(cx + pt.x, cy - pt.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();

        // Moving energy pulse
        const packetIdx = Math.floor(((tick * 0.65 + idx * 0.33) % 1) * steps);
        const packetPt = arcPoints[packetIdx];
        if (packetPt && packetPt.z > 0) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx + packetPt.x, cy - packetPt.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Airport nodes + animated pulse ring on active delayed hub
        [
          { pt: rotatePoint(pA, rotY, rotX), code: c.from.code, isTarget: false },
          { pt: rotatePoint(pB, rotY, rotX), code: c.to.code, isTarget: true },
        ].forEach(({ pt, code, isTarget }) => {
          if (pt.z > 0) {
            if (c.id === activeId && isTarget && effectiveStatus === 'delayed') {
              const pulseR = 6 + ((tick * 10) % 12);
              ctx.globalAlpha = Math.max(0, 1 - pulseR / 18);
              ctx.strokeStyle = color;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(cx + pt.x, cy - pt.y, pulseR, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.globalAlpha = 1;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(cx + pt.x, cy - pt.y, c.id === activeId ? 4.5 : 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '600 10px "JetBrains Mono", monospace';
            ctx.fillStyle = '#f1f5f9';
            ctx.fillText(code, cx + pt.x + 7, cy - pt.y + 3);
          }
        });
        ctx.globalAlpha = 1;
      });

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [activeId, mode]);

  const activeCorridor = CORRIDORS.find((c) => c.id === activeId) || CORRIDORS[0];

  return (
    <div className="relative rounded-3xl glass-dark text-white p-5 shadow-2xl border border-white/10 overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="tracking-wide text-sky-200">Live 3D Route Topology</span>
        </div>
        <span className="font-data-mono text-[11px] text-slate-400">Drag to orbit</span>
      </div>

      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          rotRef.current.dragging = true;
          rotRef.current.lastX = e.clientX;
          rotRef.current.lastY = e.clientY;
        }}
        onPointerMove={(e) => {
          if (!rotRef.current.dragging) return;
          const dx = e.clientX - rotRef.current.lastX;
          const dy = e.clientY - rotRef.current.lastY;
          rotRef.current.y += dx * 0.008;
          rotRef.current.x = Math.max(-0.9, Math.min(0.9, rotRef.current.x + dy * 0.008));
          rotRef.current.lastX = e.clientX;
          rotRef.current.lastY = e.clientY;
        }}
        onPointerUp={() => {
          rotRef.current.dragging = false;
        }}
        onPointerLeave={() => {
          rotRef.current.dragging = false;
        }}
        className={`w-full cursor-grab active:cursor-grabbing touch-none block ${
          compact ? 'h-[220px]' : 'h-[270px] sm:h-[310px]'
        }`}
      />

      <div className="mt-2 flex flex-wrap gap-2">
        {CORRIDORS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setActiveId(c.id);
              onSelectCorridor?.(c.id);
              if (c.id === 'del-bom') rotRef.current.y = -1.2;
              if (c.id === 'lhr-jfk') rotRef.current.y = 0.6;
              if (c.id === 'fra-sin') rotRef.current.y = -0.9;
            }}
            className={`px-3 py-1 rounded-full text-xs font-data-mono transition ${
              c.id === activeId
                ? 'bg-sky-500 text-white font-semibold shadow-md'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="mt-2.5 text-xs text-slate-300">{activeCorridor.summary}</div>
    </div>
  );
}
