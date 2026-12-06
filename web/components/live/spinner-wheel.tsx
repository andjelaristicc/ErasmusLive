"use client";

import { useEffect, useRef, useState } from "react";
import { getColors } from "@/lib/live/render";

// Faithful port of legacy's drawSpinCanvas() / spinWheel().
export function SpinnerWheel({ names }: { names: string[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const angleRef = useRef(0);
  const spinningRef = useRef(false);
  const [result, setResult] = useState("Press spin!");
  const list = names.length ? names : ["?"];

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const colors = getColors();
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 6;
    const n = list.length;
    const slice = (2 * Math.PI) / n;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    list.forEach((name, i) => {
      const start = angleRef.current + i * slice - Math.PI / 2;
      const end = start + slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.25)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#fff";
      ctx.shadowColor = "rgba(0,0,0,.6)";
      ctx.shadowBlur = 3;
      ctx.font = "bold " + (n > 8 ? 10 : 13) + 'px "DM Sans", sans-serif';
      const label = name.length > 11 ? name.slice(0, 10) + "…" : name;
      ctx.fillText(label || "?", r - 8, 5);
      ctx.restore();
    });
    // Hub: ink ring + brand raspberry dot — legacy drew this as a
    // near-black ring with a bright violet dot, sized for a dark stage;
    // on the light Transit canvas an ink ring reads as a pointer hub and
    // the accent dot ties it back to the brand color instead of a
    // leftover neon violet.
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, 2 * Math.PI);
    ctx.fillStyle = "#1a1d1c";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, 2 * Math.PI);
    ctx.fillStyle = "#b0125b";
    ctx.fill();
  }

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names]);

  function spin() {
    if (spinningRef.current) return;
    spinningRef.current = true;
    setResult("🎯 Spinning...");

    const extraSpins = 5 + Math.random() * 5;
    const extraAngle = Math.random() * 2 * Math.PI;
    const startAngle = angleRef.current;
    const targetAngle = startAngle + extraSpins * 2 * Math.PI + extraAngle;
    const duration = 3200;
    const startTime = performance.now();
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

    function frame(now: number) {
      const t = Math.min((now - startTime) / duration, 1);
      angleRef.current = startAngle + (targetAngle - startAngle) * easeOut(t);
      draw();
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        angleRef.current = targetAngle % (2 * Math.PI);
        spinningRef.current = false;
        const slice = (2 * Math.PI) / list.length;
        const offset = ((-angleRef.current % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const winnerIdx = Math.floor(offset / slice) % list.length;
        setResult(`🎉 ${list[winnerIdx]}`);
      }
    }
    requestAnimationFrame(frame);
  }

  return (
    <div className="spinner-container">
      <div className="spinner-canvas-wrap">
        <div className="spin-pointer">▼</div>
        <canvas ref={canvasRef} width={260} height={260} style={{ borderRadius: "50%" }} />
      </div>
      <div className="spin-result">{result}</div>
      <button type="button" onClick={spin} className="btn" style={{ marginTop: ".25rem" }}>
        🎯 Spin!
      </button>
      <div className="name-tags">
        {list.map((n, i) => (
          <span key={i} className="name-tag">
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}
