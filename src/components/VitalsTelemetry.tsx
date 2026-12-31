import React, { useEffect } from 'react';
import { useTheme } from './ThemeToggle';

interface WaveProps {
  color?: string;
  speed?: number;
  amplitude?: number;
  frequency?: number;
  height?: number;
  isFlat?: boolean;
  samples?: number[];
  theme?: 'clinical' | 'dark';
}

export const LiveEcgMonitor: React.FC<WaveProps> = ({
  color,
  speed = 4,
  amplitude = 18,
  height = 96,
  isFlat = false,
  samples,
  theme = 'clinical',
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const samplesRef = React.useRef<number[] | undefined>(samples);
  samplesRef.current = samples;

  const { theme: appTheme } = useTheme();
  const effectiveTheme = theme === 'dark' || appTheme === 'dark' ? 'dark' : 'clinical';
  const strokeColor =
    effectiveTheme === 'dark' && (!color || color === '#0d9488' || color === '#1E3A4C')
      ? '#2dd4bf'
      : color || (effectiveTheme === 'clinical' ? '#0d9488' : '#34d399');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let phase = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(() => resizeCanvas());
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      if (w <= 0 || h <= 0) {
        animationFrameId = requestAnimationFrame(draw);
        return;
      }
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const centerY = h / 2;

      // Subtle millimeter clinical paper grid
      const minorGrid = effectiveTheme === 'clinical' ? 'rgba(20, 184, 166, 0.13)' : 'rgba(45, 212, 191, 0.10)';
      const majorGrid = effectiveTheme === 'clinical' ? 'rgba(13, 148, 136, 0.22)' : 'rgba(45, 212, 191, 0.22)';

      ctx.lineWidth = 0.6;
      for (let x = 0; x < w; x += 16) {
        ctx.strokeStyle = x % 80 === 0 ? majorGrid : minorGrid;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 16) {
        ctx.strokeStyle = y % 80 === 0 ? majorGrid : minorGrid;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Baseline reference
      ctx.strokeStyle = effectiveTheme === 'clinical' ? 'rgba(100, 116, 139, 0.22)' : 'rgba(94, 234, 212, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(w, centerY);
      ctx.stroke();
      ctx.setLineDash([]);

      const liveSamples = samplesRef.current;
      const hasRealEcg = !isFlat && Array.isArray(liveSamples) && liveSamples.length >= 4 && liveSamples.some((v) => v > 0);

      if (!isFlat && hasRealEcg && liveSamples) {
        const valid = liveSamples.filter((v) => v > 0);
        const min = Math.min(...valid);
        const max = Math.max(...valid);
        const span = Math.max(max - min, 120);
        const mid = (min + max) / 2;

        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const stepPx = Math.max(w / Math.max(valid.length * 2, 40), 4);
        const idxOffset = Math.floor(phase / 8) % valid.length;
        let started = false;
        for (let x = 0, i = 0; x <= w; x += stepPx, i++) {
          const val = valid[(i + idxOffset) % valid.length];
          const norm = (val - mid) / (span / 2);
          const y = centerY - norm * (h * 0.36);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      } else if (!isFlat) {
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        let drawing = false;
        for (let x = 0; x <= w; x += 1.5) {
          let y = centerY;
          const t = (x + phase) % 150;
          if (t > 15 && t < 24) {
            y -= Math.sin(((t - 15) * Math.PI) / 9) * 4;
          } else if (t >= 26 && t < 28) {
            y += (t - 26) * 5;
          } else if (t >= 28 && t < 31) {
            y -= (31 - t) * (amplitude * 1.45);
          } else if (t >= 31 && t < 34) {
            y += (t - 31) * (amplitude * 0.95);
          } else if (t >= 34 && t < 38) {
            y += (38 - t) * 3;
          } else if (t > 48 && t < 65) {
            y -= Math.sin(((t - 48) * Math.PI) / 17) * 6;
          }

          if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.8;
        ctx.moveTo(0, centerY);
        ctx.lineTo(w, centerY);
        ctx.stroke();
      }

      phase = (phase + speed) % 3000;
      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, [strokeColor, speed, amplitude, isFlat, effectiveTheme]);

  return (
    <div className="skeuo-well rounded-xl p-1.5 w-full h-full overflow-hidden" style={{ minHeight: `${height}px` }}>
      <canvas
        ref={canvasRef}
        className={`w-full h-full block rounded-lg ${
          effectiveTheme === 'clinical' ? 'bg-[#f6fdfb]' : 'bg-[#041118]'
        }`}
        style={{ display: 'block', width: '100%', height: '100%' }}
      />
    </div>
  );
};

interface SparklineProps {
  data: number[];
  color: string;
  height?: number;
  width?: number;
}

export const Sparkline: React.FC<SparklineProps> = ({ data, color, height = 22, width = 76 }) => {
  const { theme } = useTheme();
  if (!data || data.length === 0) return null;

  const stroke = theme === 'dark' && color === '#0d9488' ? '#2dd4bf' : color;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min === 0 ? 1 : max - min;
  const denom = Math.max(data.length - 1, 1);

  const points = data.map((val, index) => {
    const x = (index / denom) * width;
    const y = height - ((val - min) / range) * (height * 0.7) - height * 0.15;
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(' L ')}`;

  return (
    <svg width={width} height={height} className="overflow-visible shrink-0">
      <path d={pathD} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

interface StabilityDonutProps {
  score: number;
  size?: number;
  label?: string;
}

export const StabilityDonut: React.FC<StabilityDonutProps> = ({ score, size = 70, label = 'Stability' }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const ringColor =
    clamped >= 80 ? (isDark ? '#2dd4bf' : '#0d9488') : clamped >= 60 ? '#f59e0b' : '#fb7185';

  return (
    <div className="flex flex-col items-center shrink-0">
      <div
        className="relative rounded-full skeuo-well p-0.5 flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={isDark ? '#0e2b38' : '#d9f0ec'} strokeWidth="7" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={ringColor}
            strokeWidth="7"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span
          className="absolute rounded-full flex items-center justify-center text-xs font-bold text-slate-800"
          style={{
            width: size - 22,
            height: size - 22,
            background: isDark
              ? 'linear-gradient(180deg, #13313f 0%, #091d27 100%)'
              : 'linear-gradient(180deg, #ffffff 0%, #eafaf6 100%)',
            boxShadow: isDark
              ? '0 2px 6px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(153, 246, 228, 0.16)'
              : '0 2px 5px rgba(13, 148, 136, 0.12), inset 0 1px 0 rgba(255,255,255,0.95)',
          }}
        >
          {clamped}%
        </span>
      </div>
      <span className="text-[10px] text-slate-500 mt-1 font-medium">{label}</span>
    </div>
  );
};

export interface TrendPoint {
  time: string;
  hr: number;
  spo2: number;
}

interface VitalsTrendChartProps {
  data: TrendPoint[];
  height?: number;
  filled?: boolean;
  hrColor?: string;
  spo2Color?: string;
}

export const VitalsTrendChart: React.FC<VitalsTrendChartProps> = ({
  data,
  height = 176,
  filled = true,
  hrColor = '#f43f5e',
  spo2Color = '#0d9488',
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const resolvedHr = isDark && hrColor === '#0d9488' ? '#2dd4bf' : isDark && hrColor === '#f43f5e' ? '#fb7185' : hrColor;
  const resolvedSpo2 = isDark && spo2Color === '#0d9488' ? '#2dd4bf' : isDark && spo2Color === '#059669' ? '#34d399' : spo2Color;
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-slate-400" style={{ minHeight: height }}>
        Collecting sensor samples for trend chart...
      </div>
    );
  }

  const w = 560;
  const h = height;
  const padL = 32;
  const padR = 14;
  const padT = 12;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const yMin = 50;
  const yMax = 140;
  const yTicks = [50, 75, 100, 125];

  const xAt = (i: number) => (data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW);
  const yAt = (v: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, v || yMin));
    return padT + plotH - ((clamped - yMin) / (yMax - yMin)) * plotH;
  };

  const buildPath = (key: 'hr' | 'spo2') =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(d[key]).toFixed(1)}`).join(' ');

  const buildArea = (key: 'hr' | 'spo2') => {
    const line = buildPath(key);
    const lastX = xAt(data.length - 1).toFixed(1);
    const firstX = xAt(0).toFixed(1);
    const baseY = (padT + plotH).toFixed(1);
    return `${line} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  };

  const hrPath = buildPath('hr');
  const spo2Path = buildPath('spo2');
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="relative w-full select-none" style={{ height }}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id="vtHrGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={resolvedHr} stopOpacity={isDark ? '0.28' : '0.16'} />
            <stop offset="100%" stopColor={resolvedHr} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="vtSpo2Grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={resolvedSpo2} stopOpacity={isDark ? '0.24' : '0.14'} />
            <stop offset="100%" stopColor={resolvedSpo2} stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke={isDark ? 'rgba(45, 212, 191, 0.14)' : '#f1f5f9'} strokeWidth="1" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="10" fill={isDark ? '#78a09d' : '#94a3b8'}>
                {tick}
              </text>
            </g>
          );
        })}

        {filled && <path d={buildArea('hr')} fill="url(#vtHrGrad)" />}
        {filled && <path d={buildArea('spo2')} fill="url(#vtSpo2Grad)" />}

        <path d={hrPath} fill="none" stroke={resolvedHr} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
        <path d={spo2Path} fill="none" stroke={resolvedSpo2} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />

        {data.map((d, i) => {
          const x = xAt(i);
          const showLabel = data.length <= 6 || i % 2 === 0 || i === data.length - 1;
          return (
            <g key={`${d.time}-${i}`}>
              {showLabel && (
                <text x={x} y={h - 6} textAnchor="middle" fontSize="10" fill={isDark ? '#78a09d' : '#94a3b8'}>
                  {d.time}
                </text>
              )}
              <circle cx={x} cy={yAt(d.hr)} r={hoverIdx === i ? 4.5 : 2.5} fill={resolvedHr} />
              <circle cx={x} cy={yAt(d.spo2)} r={hoverIdx === i ? 4.5 : 2.5} fill={resolvedSpo2} />
              <rect
                x={x - plotW / Math.max(data.length * 2, 4)}
                y={padT}
                width={plotW / Math.max(data.length, 2)}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hovered && hoverIdx !== null && (
        <div
          className="absolute top-1 bg-white border border-slate-200 rounded-lg shadow-sm px-2.5 py-1.5 text-[11px] pointer-events-none z-10"
          style={{ left: `${Math.min(72, Math.max(6, (hoverIdx / Math.max(data.length - 1, 1)) * 80))}%` }}
        >
          <p className="font-semibold text-slate-800">{hovered.time}</p>
          <p style={{ color: resolvedHr }}>Heart Rate: {hovered.hr} bpm</p>
          <p style={{ color: resolvedSpo2 }}>SpO₂: {hovered.spo2}%</p>
        </div>
      )}
    </div>
  );
};
