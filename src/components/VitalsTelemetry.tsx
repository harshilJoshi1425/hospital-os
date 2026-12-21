import React, { useEffect, useState } from 'react';

// Generates an interactive high-fidelity waveform (real AD8232 samples when connected, simulated otherwise)
interface WaveProps {
  color: string;
  speed?: number;
  amplitude?: number;
  frequency?: number;
  height?: number;
  isFlat?: boolean;
  samples?: number[];
}

export const LiveEcgMonitor: React.FC<WaveProps> = ({
  color,
  speed = 4,
  amplitude = 20,
  frequency = 0.05,
  height = 50,
  isFlat = false,
  samples,
}) => {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const samplesRef = React.useRef<number[] | undefined>(samples);
  samplesRef.current = samples;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let phase = 0;

    // Handle high DPI retina screens
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);
      const centerY = h / 2;

      // Draw faint medical background green/grey grids
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.15)';
      ctx.lineWidth = 0.5;
      
      // Vertical grid lines
      for (let x = 0; x < w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      // Horizontal grid lines
      for (let y = 0; y < h; y += 15) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Draw the baseline center-line
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, centerY);
      ctx.lineTo(w, centerY);
      ctx.stroke();
      ctx.setLineDash([]); // Reset line dash

      const liveSamples = samplesRef.current;
      const hasRealEcg = !isFlat && Array.isArray(liveSamples) && liveSamples.length >= 4 && liveSamples.some((v) => v > 0);

      if (!isFlat && hasRealEcg && liveSamples) {
        const valid = liveSamples.filter((v) => v > 0);
        const min = Math.min(...valid);
        const max = Math.max(...valid);
        const span = Math.max(max - min, 120);
        const mid = (min + max) / 2;

        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = color;
        ctx.shadowBlur = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const stepPx = Math.max(w / Math.max(valid.length * 2, 40), 4);
        let idxOffset = Math.floor(phase / 8) % valid.length;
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
        ctx.shadowBlur = 0;
      } else if (!isFlat) {
        // Draw the simulated telemetry wave curve
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = color;
        ctx.shadowBlur = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        let drawing = false;

        for (let x = 0; x <= w; x += 1.5) {
          let y = centerY;
          
          // Generate a smooth simulated ECG wave
          const t = (x + phase) % 150;
          if (t > 15 && t < 24) {
            // P-wave
            y -= Math.sin((t - 15) * Math.PI / 9) * 4;
          } else if (t >= 26 && t < 28) {
            // Q-drop
            y += (t - 26) * 5;
          } else if (t >= 28 && t < 31) {
            // R-peak
            y -= (31 - t) * (amplitude * 1.5);
          } else if (t >= 31 && t < 34) {
            // S-drop
            y += (t - 31) * (amplitude * 1.0);
          } else if (t >= 34 && t < 38) {
            // Return to baseline
            y += (38 - t) * 3;
          } else if (t > 48 && t < 65) {
            // T-wave
            y -= Math.sin((t - 48) * Math.PI / 17) * 7;
          }

          if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.shadowBlur = 0; // Reset shadow for next draws
      } else {
        // Draw standard flat-line as a fail-safe
        ctx.beginPath();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.moveTo(0, centerY);
        ctx.lineTo(w, centerY);
        ctx.stroke();
      }

      // Progress animation phase
      phase = (phase + speed) % 3000;
      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, [color, speed, amplitude, isFlat]);

  return (
    <canvas 
      ref={canvasRef} 
      className="w-full h-full block bg-slate-950 rounded-lg overflow-hidden"
      style={{ display: 'block', minHeight: `${height}px` }}
    />
  );
};

interface SparklineProps {
  data: number[];
  color: string;
  height?: number;
  width?: number;
}

export const Sparkline: React.FC<SparklineProps> = ({ data, color, height = 32, width = 120 }) => {
  if (!data || data.length === 0) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min === 0 ? 1 : max - min;

  const points = data.map((val, index) => {
    const x = (index / (data.length - 1)) * width;
    const y = height - ((val - min) / range) * (height * 0.7) - height * 0.15;
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(' L ')}`;
  // Closed Area path for gradient filling
  const areaD = `${pathD} L ${width},${height} L 0,${height} Z`;

  return (
    <svg width={width} height={height} className="overflow-visible" id="sparkline-trend-svg">
      <defs>
        <linearGradient id={`sparkGrad-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#sparkGrad-${color})`} />
      <path d={pathD} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Pulse circle at last reading */}
      <circle
        cx={width}
        cy={height - ((data[data.length - 1] - min) / range) * (height * 0.7) - height * 0.15}
        r="3"
        fill={color}
      />
    </svg>
  );
};
