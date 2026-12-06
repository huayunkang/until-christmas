import * as THREE from 'three';
import { SKY_VERTEX_SHADER, SKY_FRAGMENT_SHADER } from './shaders';

interface MeteorItem {
  line: THREE.Line;
  material: THREE.LineBasicMaterial;
  head: THREE.Mesh;
  headMat: THREE.MeshBasicMaterial;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
  length: number;
}

interface FireworkBurst {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

export class SkyEnvironment {
  public readonly group = new THREE.Group();
  public readonly skyMesh: THREE.Mesh;
  public readonly skyUniforms: {
    uTime: { value: number };
    uAuroraIntensity: { value: number };
    uGalaxyMix: { value: number };
    uIntroReveal: { value: number };
  };

  private starField: THREE.Points;
  private starMat: THREE.ShaderMaterial;
  private galaxyVortex: THREE.Points;
  private galaxyVortexMat: THREE.PointsMaterial;
  private meteors: MeteorItem[] = [];
  private fireworks: FireworkBurst[] = [];
  private meteorAmbientCooldown = 9;
  private softCircleTex: THREE.CanvasTexture;

  constructor(starCount: number) {
    this.softCircleTex = this.createSoftCircleTexture();

    // 1. Custom GLSL Sky Dome (Midnight Blue + Milky Way + Aurora Borealis)
    this.skyUniforms = {
      uTime: { value: 0 },
      uAuroraIntensity: { value: 0.08 },
      uGalaxyMix: { value: 0.0 },
      uIntroReveal: { value: 1.0 }
    };

    const skyGeo = new THREE.SphereGeometry(78, 48, 32);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.name = 'night-sky';
    this.group.add(this.skyMesh);

    // 2. Twinkling Celestial Starfield
    const { points: starField, mat: starMat } = this.buildStarfield(starCount);
    this.starField = starField;
    this.starMat = starMat;
    this.group.add(starField);

    // 3. Cosmic Orbital Ring (Revealed in Galaxy Mode Easter Egg)
    const { points: galaxyVortex, mat: galaxyVortexMat } = this.buildGalaxyVortex();
    this.galaxyVortex = galaxyVortex;
    this.galaxyVortexMat = galaxyVortexMat;
    this.group.add(galaxyVortex);
  }

  private createSoftCircleTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.28, 'rgba(255,246,225,0.85)');
    grad.addColorStop(0.65, 'rgba(220,235,255,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  private buildStarfield(count: number) {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const palette = [
      new THREE.Color('#eef4ff'),
      new THREE.Color('#ffe8be'),
      new THREE.Color('#c8ddff'),
      new THREE.Color('#ffdcb0')
    ];

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      // Bias stars into upper hemisphere (above horizon)
      const phi = Math.acos(0.05 + v * 0.95);
      const r = 56 + Math.random() * 14;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 0.9 + Math.pow(Math.random(), 2.8) * 3.4;

      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uGalaxyMix: { value: 0 },
        uIntroReveal: { value: 1 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uGalaxyMix;
        uniform float uIntroReveal;
        attribute float aPhase;
        attribute float aSize;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = color;
          float tw = 0.55 + 0.45 * sin(uTime * (0.9 + fract(aPhase) * 2.2) + aPhase * 6.2831);
          vAlpha = tw * mix(0.72, 1.15, uGalaxyMix) * uIntroReveal;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp(aSize * mix(1.0, 1.38, uGalaxyMix) * uPixelRatio, 1.2, 10.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float a = exp(-d * d * 18.0) * vAlpha;
          gl_FragColor = vec4(vColor, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true
    });

    const points = new THREE.Points(geo, mat);
    return { points, mat };
  }

  private buildGalaxyVortex() {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cGold = new THREE.Color('#f7dca0');
    const cIce = new THREE.Color('#8cb8ff');
    const cViolet = new THREE.Color('#b08cff');

    for (let i = 0; i < count; i++) {
      const arm = i % 3;
      const t = Math.pow(Math.random(), 0.72);
      const radius = 5.5 + t * 19.0;
      const angle = arm * ((Math.PI * 2) / 3) + t * 5.2 + (Math.random() - 0.5) * 0.65;
      const y = 3.2 + (Math.random() - 0.5) * 2.2 + Math.sin(angle * 2) * 0.6;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      const mixCol = t < 0.45 ? cGold.clone().lerp(cIce, t / 0.45) : cIce.clone().lerp(cViolet, (t - 0.45) / 0.55);
      colors[i * 3] = mixCol.r;
      colors[i * 3 + 1] = mixCol.g;
      colors[i * 3 + 2] = mixCol.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.28,
      map: this.softCircleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, mat);
    points.rotation.z = 0.22;
    return { points, mat };
  }

  public spawnMeteor(dramatic = false): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = 28 + Math.random() * 14;
    const origin = new THREE.Vector3(
      Math.cos(angle) * dist,
      14 + Math.random() * 12,
      Math.sin(angle) * dist - 8
    );

    const dir = new THREE.Vector3(
      (Math.random() - 0.5) * 24,
      -9 - Math.random() * 7,
      (Math.random() - 0.5) * 16
    ).normalize();

    const speed = dramatic ? 28 + Math.random() * 14 : 22 + Math.random() * 10;
    const velocity = dir.multiplyScalar(speed);
    const length = dramatic ? 4.8 + Math.random() * 3.0 : 3.2 + Math.random() * 1.8;

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      origin.clone(),
      origin.clone().addScaledVector(velocity.clone().normalize(), -length)
    ]);
    const material = new THREE.LineBasicMaterial({
      color: dramatic ? 0xffe6b3 : 0xdbeaff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const line = new THREE.Line(lineGeo, material);

    const headGeo = new THREE.SphereGeometry(dramatic ? 0.14 : 0.09, 8, 8);
    const headMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.copy(origin);

    this.group.add(line, head);
    this.meteors.push({
      line,
      material,
      head,
      headMat,
      origin,
      velocity,
      age: 0,
      maxAge: dramatic ? 1.35 + Math.random() * 0.6 : 1.05 + Math.random() * 0.4,
      length
    });
  }

  public triggerMeteorShower(count = 14): void {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => {
        this.spawnMeteor(true);
      }, i * 165 + Math.random() * 110);
    }
  }

  public spawnFirework(center?: THREE.Vector3): void {
    const pos =
      center ??
      new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        9.2 + Math.random() * 5.2,
        -9 - Math.random() * 8
      );

    const count = 95;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const palettes = [
      [new THREE.Color('#ffe6a6'), new THREE.Color('#ffb85c')],
      [new THREE.Color('#ff6e7f'), new THREE.Color('#ffe0b5')],
      [new THREE.Color('#9ed6ff'), new THREE.Color('#fff2d2')]
    ];
    const [colA, colB] = palettes[Math.floor(Math.random() * palettes.length)];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;

      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const speed = 2.4 + Math.random() * 3.8;

      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      const c = colA.clone().lerp(colB, Math.random());
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.34,
      map: this.softCircleTex,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const points = new THREE.Points(geometry, material);
    this.group.add(points);

    this.fireworks.push({
      points,
      geometry,
      material,
      velocities,
      age: 0,
      maxAge: 2.2
    });
  }

  public setPixelRatio(pr: number): void {
    this.starMat.uniforms.uPixelRatio.value = pr;
  }

  public update(elapsed: number, delta: number, galaxyMix: number, auroraIntensity: number, introReveal: number): void {
    this.skyUniforms.uTime.value = elapsed;
    this.skyUniforms.uGalaxyMix.value = galaxyMix;
    this.skyUniforms.uAuroraIntensity.value = auroraIntensity;
    this.skyUniforms.uIntroReveal.value = introReveal;

    this.starMat.uniforms.uTime.value = elapsed;
    this.starMat.uniforms.uGalaxyMix.value = galaxyMix;
    this.starMat.uniforms.uIntroReveal.value = introReveal;

    // Slowly rotate celestial sphere and galaxy vortex
    this.starField.rotation.y = elapsed * 0.008;
    this.galaxyVortex.rotation.y = elapsed * 0.075;
    this.galaxyVortexMat.opacity = galaxyMix * 0.78 * introReveal;

    // Rare poetic ambient shooting star
    this.meteorAmbientCooldown -= delta;
    if (this.meteorAmbientCooldown <= 0 && introReveal > 0.9) {
      this.spawnMeteor(false);
      this.meteorAmbientCooldown = 12 + Math.random() * 14;
    }

    // Update active meteors
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.age += delta;
      if (m.age >= m.maxAge) {
        this.group.remove(m.line, m.head);
        m.line.geometry.dispose();
        m.material.dispose();
        m.head.geometry.dispose();
        m.headMat.dispose();
        this.meteors.splice(i, 1);
        continue;
      }

      const progress = m.age / m.maxAge;
      const headPos = m.origin.clone().addScaledVector(m.velocity, m.age);
      const tailPos = headPos.clone().addScaledVector(m.velocity.clone().normalize(), -m.length * (1 - progress * 0.4));

      const posAttr = m.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, headPos.x, headPos.y, headPos.z);
      posAttr.setXYZ(1, tailPos.x, tailPos.y, tailPos.z);
      posAttr.needsUpdate = true;

      m.head.position.copy(headPos);
      const fade = Math.sin(progress * Math.PI);
      m.material.opacity = fade * 0.95;
      m.headMat.opacity = fade;
    }

    // Update active fireworks
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.age += delta;
      if (fw.age >= fw.maxAge) {
        this.group.remove(fw.points);
        fw.geometry.dispose();
        fw.material.dispose();
        this.fireworks.splice(i, 1);
        continue;
      }

      const posAttr = fw.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const drag = Math.pow(0.96, delta * 60);
      for (let j = 0; j < arr.length; j += 3) {
        fw.velocities[j] *= drag;
        fw.velocities[j + 1] = fw.velocities[j + 1] * drag - 1.9 * delta;
        fw.velocities[j + 2] *= drag;

        arr[j] += fw.velocities[j] * delta;
        arr[j + 1] += fw.velocities[j + 1] * delta;
        arr[j + 2] += fw.velocities[j + 2] * delta;
      }
      posAttr.needsUpdate = true;

      const t = fw.age / fw.maxAge;
      fw.material.opacity = Math.max(0, 1 - Math.pow(t, 1.55));
    }
  }

  public dispose(): void {
    this.softCircleTex.dispose();
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.starField.geometry.dispose();
    this.starMat.dispose();
    this.galaxyVortex.geometry.dispose();
    this.galaxyVortexMat.dispose();
    this.meteors.forEach((m) => {
      m.line.geometry.dispose();
      m.material.dispose();
      m.head.geometry.dispose();
      m.headMat.dispose();
    });
    this.fireworks.forEach((fw) => {
      fw.geometry.dispose();
      fw.material.dispose();
    });
  }
}
