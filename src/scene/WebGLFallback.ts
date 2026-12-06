/**
 * Graceful Canvas 2D Winter Fallback when WebGL is unavailable.
 * Preserves the midnight-blue & champagne-gold artistic direction, animated snowfall,
 * glowing stylized Christmas tree, and full countdown usability.
 */
export class WebGLFallback {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId = 0;
  private flakes: Array<{ x: number; y: number; r: number; v: number; p: number }> = [];

  constructor(container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    for (let i = 0; i < 140; i++) {
      this.flakes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2.4,
        v: 0.02 + Math.random() * 0.04,
        p: Math.random() * Math.PI * 2
      });
    }

    window.addEventListener('resize', this.resize);
    this.resize();
    this.loop(0);
  }

  public getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }

  private resize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
  };

  private loop = (ms: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const t = ms * 0.001;
    const { width: w, height: h } = this.canvas;
    const ctx = this.ctx;

    const sky = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.72);
    sky.addColorStop(0, '#0f2247');
    sky.addColorStop(0.55, '#060f24');
    sky.addColorStop(1, '#02050f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Golden ambient glow
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 0, w * 0.5, h * 0.46, h * 0.38);
    glow.addColorStop(0, 'rgba(245, 215, 155, 0.25)');
    glow.addColorStop(1, 'rgba(245, 215, 155, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Stylized glowing particle tree
    const cx = w * 0.5;
    const topY = h * 0.2;
    const treeH = h * 0.52;
    const maxR = Math.min(w, h) * 0.16;

    for (let i = 0; i < 160; i++) {
      const frac = i / 160;
      const angle = frac * Math.PI * 10 + t * 0.45;
      const r = frac * maxR;
      const x = cx + Math.cos(angle) * r;
      const y = topY + frac * treeH;
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.4 + i);
      ctx.fillStyle = i % 9 === 0 ? `rgba(210, 52, 68, ${pulse})` : `rgba(245, 215, 155, ${pulse * 0.9})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + (1 - frac) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Star crown
    ctx.fillStyle = '#fff2cc';
    ctx.beginPath();
    ctx.arc(cx, topY - 12, 8 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Snowflakes
    ctx.fillStyle = 'rgba(232, 242, 255, 0.72)';
    for (const f of this.flakes) {
      f.y = (f.y + f.v * 0.016) % 1;
      const sx = ((f.x + Math.sin(t * 0.6 + f.p) * 0.02 + 1) % 1) * w;
      const sy = f.y * h;
      ctx.beginPath();
      ctx.arc(sx, sy, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    this.canvas.remove();
  }
}
