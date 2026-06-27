"use client";
import { useEffect, useRef } from "react";

export default function DataCursor() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let W = window.innerWidth;
    let H = window.innerHeight;
    canvas.width = W;
    canvas.height = H;

    window.addEventListener("resize", () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;
    });

    document.documentElement.style.cursor = "none";

    let mx = W / 2, my = H / 2;
    let tx = W / 2, ty = H / 2; // target (lerped)
    let px = W / 2, py = H / 2; // previous
    let vx = 0, vy = 0;
    let speed = 0;
    let isMoving = false;
    let moveTimer;

    // Trail points
    const TRAIL_LEN = 8;
    const trail = Array.from({ length: TRAIL_LEN }, () => ({ x: W / 2, y: H / 2, a: 0 }));

    const onMove = (e) => {
      px = mx; py = my;
      mx = e.clientX; my = e.clientY;
      vx = mx - px; vy = my - py;
      speed = Math.sqrt(vx * vx + vy * vy);
      isMoving = speed > 0.5;
      clearTimeout(moveTimer);
      moveTimer = setTimeout(() => { isMoving = false; }, 100);
    };
    document.addEventListener("mousemove", onMove);

    const BLUE = "#3b82f6";
    const BLUE_DIM = "rgba(59,130,246,0.25)";
    const WHITE = "rgba(255,255,255,0.9)";

    let animId;
    let frame = 0;

    function draw() {
      frame++;
      ctx.clearRect(0, 0, W, H);

      // Lerp cursor position (smooth follow)
      tx += (mx - tx) * 0.18;
      ty += (my - ty) * 0.18;

      // Update trail
      for (let i = TRAIL_LEN - 1; i > 0; i--) {
        trail[i].x = trail[i - 1].x;
        trail[i].y = trail[i - 1].y;
      }
      trail[0].x = tx;
      trail[0].y = ty;

      // ── 1. Trail dots ──
      if (isMoving) {
        trail.forEach((pt, i) => {
          const alpha = (1 - i / TRAIL_LEN) * 0.35;
          const r = 1.5 * (1 - i / TRAIL_LEN);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(59,130,246,${alpha})`;
          ctx.fill();
        });
      }

      // ── 2. Crosshair lines ──
      const ARM = isMoving ? 10 : 14;
      const GAP = 4;
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.7;

      // Horizontal
      ctx.beginPath();
      ctx.moveTo(tx - ARM - GAP, ty);
      ctx.lineTo(tx - GAP, ty);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx + GAP, ty);
      ctx.lineTo(tx + ARM + GAP, ty);
      ctx.stroke();

      // Vertical
      ctx.beginPath();
      ctx.moveTo(tx, ty - ARM - GAP);
      ctx.lineTo(tx, ty - GAP);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tx, ty + GAP);
      ctx.lineTo(tx, ty + ARM + GAP);
      ctx.stroke();

      ctx.globalAlpha = 1;

      // ── 3. Outer ring (data selector) ──
      const ringR = isMoving ? 10 : 13;
      const pulse = 0.08 * Math.sin(frame * 0.06);

      ctx.beginPath();
      ctx.arc(tx, ty, ringR + pulse * 2, 0, Math.PI * 2);
      ctx.strokeStyle = BLUE;
      ctx.lineWidth = 1;
      ctx.globalAlpha = isMoving ? 0.5 : 0.3;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // ── 4. Corner ticks on ring ──
      const tickAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
      const rotOffset = frame * 0.008;
      tickAngles.forEach(a => {
        const angle = a + rotOffset;
        const r1 = ringR + pulse * 2;
        const r2 = r1 + 4;
        ctx.beginPath();
        ctx.moveTo(tx + r1 * Math.cos(angle), ty + r1 * Math.sin(angle));
        ctx.lineTo(tx + r2 * Math.cos(angle), ty + r2 * Math.sin(angle));
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      // ── 5. Center dot ──
      ctx.beginPath();
      ctx.arc(tx, ty, 2, 0, Math.PI * 2);
      ctx.fillStyle = WHITE;
      ctx.shadowColor = BLUE;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;

      // ── 6. Speed velocity line ──
      if (isMoving && speed > 2) {
        const len = Math.min(speed * 2, 40);
        const nx = vx / speed;
        const ny = vy / speed;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + nx * len, ty + ny * len);
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = 0.8;
        ctx.setLineDash([2, 3]);
        ctx.globalAlpha = 0.35;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      animId = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      cancelAnimationFrame(animId);
      document.removeEventListener("mousemove", onMove);
      document.documentElement.style.cursor = "auto";
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ position: "fixed", top: 0, left: 0, pointerEvents: "none", zIndex: 99999 }}
    />
  );
}