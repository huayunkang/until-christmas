import * as THREE from 'three';
import { SNOWFALL_VERTEX_SHADER, SNOWFALL_FRAGMENT_SHADER } from './shaders';

interface SnowLayer {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  baseSpeed: number;
  baseOpacity: number;
}

interface BurstEffect {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  velocities: Float32Array;
  age: number;
  maxAge: number;
  swirl: boolean;
}

export class SnowSystem {
  public readonly group = new THREE.Group();
  private layers: SnowLayer[] = [];
  private bursts: BurstEffect[] = [];
  private sparkTex: THREE.CanvasTexture;
  private densityMultiplier = 1.0;
  private speedMultiplier = 1.0;

  constructor(nearCount: number, midCount: number, farCount: number) {
    this.sparkTex = this.createSparkTexture();

    // Foreground: large, soft, dreamy bokeh snow near camera
    this.addLayer(nearCount, {
      areaRadius: 12,
      boundsY: 13,
      minSize: 2.2,
      maxSize: 5.2,
      speed: 1.05,
      opacity: 0.48,
      softness: 0.02,
      pointScale: 1.45
    });

    // Midground: crisp winter snowfall swirling around the tree
    this.addLayer(midCount, {
      areaRadius: 17,
      boundsY: 16,
      minSize: 1.1,
      maxSize: 2.6,
      speed: 0.82,
      opacity: 0.72,
      softness: 0.16,
      pointScale: 1.0
    });

    // Background: delicate distant snow veil for atmospheric depth
    this.addLayer(farCount, {
      areaRadius: 28,
      boundsY: 20,
      minSize: 0.65,
      maxSize: 1.4,
      speed: 0.56,
      opacity: 0.45,
      softness: 0.2,
      pointScale: 0.75
    });
  }

  private createSparkTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,238,195,0.88)');
    grad.addColorStop(0.65, 'rgba(245,210,130,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  private addLayer(
    count: number,
    cfg: {
      areaRadius: number;
      boundsY: number;
      minSize: number;
      maxSize: number;
      speed: number;
      opacity: number;
      softness: number;
      pointScale: number;
    }
  ): void {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const speedMuls = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * cfg.areaRadius * 2;
      positions[i * 3 + 1] = Math.random() * cfg.boundsY;
      positions[i * 3 + 2] = (Math.random() - 0.5) * cfg.areaRadius * 2;

      phases[i] = Math.random();
      sizes[i] = cfg.minSize + Math.random() * (cfg.maxSize - cfg.minSize);
      speedMuls[i] = 0.72 + Math.random() * 0.56;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aSpeedMul', new THREE.BufferAttribute(speedMuls, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uSpeed: { value: cfg.speed },
        uWindX: { value: 0 },
        uOpacity: { value: cfg.opacity },
        uBoundsY: { value: cfg.boundsY },
        uAreaRadius: { value: cfg.areaRadius },
        uPointScale: { value: cfg.pointScale },
        uSoftness: { value: cfg.softness }
      },
      vertexShader: SNOWFALL_VERTEX_SHADER,
      fragmentShader: SNOWFALL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    this.group.add(points);
    this.layers.push({
      points,
      material,
      baseSpeed: cfg.speed,
      baseOpacity: cfg.opacity
    });
  }

  /**
   * Emits a localized burst of rising golden stardust or frosty snow sparkles.
   */
  public emitStardustBurst(origin: THREE.Vector3, options?: { count?: number; color?: string; swirl?: boolean }): void {
    const count = options?.count ?? 72;
    const swirl = options?.swirl ?? true;
    const baseCol = new THREE.Color(options?.color ?? '#ffe2a4');
    const altCol = new THREE.Color('#fff7e2');

    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x + (Math.random() - 0.5) * 0.25;
      positions[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.25;
      positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.25;

      const angle = Math.random() * Math.PI * 2;
      const radialSpeed = 0.6 + Math.random() * 2.1;
      velocities[i * 3] = Math.cos(angle) * radialSpeed;
      velocities[i * 3 + 1] = 0.9 + Math.random() * 2.6;
      velocities[i * 3 + 2] = Math.sin(angle) * radialSpeed;

      const c = baseCol.clone().lerp(altCol, Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.22,
      map: this.sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geometry, material);
    this.group.add(points);
    this.bursts.push({
      points,
      geometry,
      material,
      velocities,
      age: 0,
      maxAge: 2.3,
      swirl
    });
  }

  public setFlurryMode(density: number, speed: number): void {
    this.densityMultiplier = density;
    this.speedMultiplier = speed;
  }

  public setPixelRatio(pr: number): void {
    this.layers.forEach((l) => {
      l.material.uniforms.uPixelRatio.value = pr;
    });
  }

  public update(elapsed: number, delta: number, windX: number, introSnowOpacity: number): void {
    for (const l of this.layers) {
      l.material.uniforms.uTime.value = elapsed;
      l.material.uniforms.uWindX.value = windX;
      l.material.uniforms.uSpeed.value = l.baseSpeed * this.speedMultiplier;
      l.material.uniforms.uOpacity.value = Math.min(1.0, l.baseOpacity * this.densityMultiplier * introSnowOpacity);
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += delta;
      if (b.age >= b.maxAge) {
        this.group.remove(b.points);
        b.geometry.dispose();
        b.material.dispose();
        this.bursts.splice(i, 1);
        continue;
      }

      const posAttr = b.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const drag = Math.pow(0.975, delta * 60);

      for (let j = 0; j < arr.length; j += 3) {
        if (b.swirl) {
          const vx = b.velocities[j];
          const vz = b.velocities[j + 2];
          const rot = delta * 1.45;
          b.velocities[j] = (vx * Math.cos(rot) - vz * Math.sin(rot)) * drag;
          b.velocities[j + 2] = (vx * Math.sin(rot) + vz * Math.cos(rot)) * drag;
          b.velocities[j + 1] = b.velocities[j + 1] * drag - 0.32 * delta;
        } else {
          b.velocities[j] *= drag;
          b.velocities[j + 1] = b.velocities[j + 1] * drag - 1.15 * delta;
          b.velocities[j + 2] *= drag;
        }

        arr[j] += b.velocities[j] * delta;
        arr[j + 1] += b.velocities[j + 1] * delta;
        arr[j + 2] += b.velocities[j + 2] * delta;
      }
      posAttr.needsUpdate = true;

      const t = b.age / b.maxAge;
      b.material.opacity = Math.max(0, 1 - Math.pow(t, 1.4));
    }
  }

  public dispose(): void {
    this.sparkTex.dispose();
    this.layers.forEach((l) => {
      l.points.geometry.dispose();
      l.material.dispose();
    });
    this.bursts.forEach((b) => {
      b.geometry.dispose();
      b.material.dispose();
    });
  }
}
