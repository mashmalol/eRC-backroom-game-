export class Radar {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = 176;
  }

  update(radar) {
    if (!radar) return;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const size = this.size;
    if (this.canvas.width !== size * dpr) {
      this.canvas.width = size * dpr;
      this.canvas.height = size * dpr;
      this.canvas.style.width = `${size}px`;
      this.canvas.style.height = `${size}px`;
    }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size / 2 - 6;
    const scale = maxR / radar.radius;
    const yaw = radar.playerYaw || 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    ctx.fillStyle = 'rgba(8,7,4,0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy, maxR + 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(232,195,90,0.16)';
    ctx.lineWidth = 1;
    for (let r = maxR / 3; r <= maxR; r += maxR / 3) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - maxR, cy);
    ctx.lineTo(cx + maxR, cy);
    ctx.moveTo(cx, cy - maxR);
    ctx.lineTo(cx, cy + maxR);
    ctx.stroke();

    const project = (dx, dz) => {
      const sx = dx * cos - dz * sin;
      const sy = dx * sin + dz * cos;
      return { x: cx + sx * scale, y: cy + sy * scale };
    };

    ctx.fillStyle = 'rgba(232,195,90,0.20)';
    const cellPx = 2.4 * scale;
    for (const c of radar.cells) {
      const p = project(c.x, c.z);
      if (Math.hypot(p.x - cx, p.y - cy) > maxR + cellPx) continue;
      ctx.fillRect(p.x - cellPx / 2, p.y - cellPx / 2, cellPx, cellPx);
    }

    ctx.fillStyle = 'rgba(255,220,122,0.95)';
    for (const t of radar.tokens) {
      const p = project(t.x, t.z);
      if (Math.hypot(p.x - cx, p.y - cy) > maxR) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of radar.entities) {
      const p = project(e.x, e.z);
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d > maxR) continue;
      ctx.fillStyle = e.alert > 0.5 ? 'rgba(231,90,58,0.98)' : 'rgba(160,110,80,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, e.alert > 0.5 ? 3.4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (radar.exit) {
      const p = project(radar.exit.x, radar.exit.z);
      let dx = p.x - cx;
      let dy = p.y - cy;
      const len = Math.hypot(dx, dy);
      if (len > maxR) {
        dx = (dx / len) * maxR;
        dy = (dy / len) * maxR;
      }
      ctx.fillStyle = 'rgba(143,191,106,0.95)';
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + dy - 5);
      ctx.lineTo(cx + dx + 4, cy + dy + 3);
      ctx.lineTo(cx + dx - 4, cy + dy + 3);
      ctx.closePath();
      ctx.fill();
    }

    // Player arrow, always pointing up.
    ctx.fillStyle = 'rgba(232,223,196,0.95)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }
}
