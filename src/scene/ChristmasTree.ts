import * as THREE from 'three';
import gsap from 'gsap';
import {
  TREE_BASE_Y,
  TREE_HEIGHT,
  STAR_Y,
  getOrganicTreeRadius,
  getBoughDroop,
  sampleTreePoint
} from './treeMath';
import {
  FOLIAGE_PARTICLE_VERTEX_SHADER,
  FOLIAGE_PARTICLE_FRAGMENT_SHADER,
  FAIRY_LIGHT_VERTEX_SHADER,
  FAIRY_LIGHT_FRAGMENT_SHADER,
  SPIRAL_RIBBON_VERTEX_SHADER,
  SPIRAL_RIBBON_FRAGMENT_SHADER,
  STAR_HALO_VERTEX_SHADER,
  STAR_HALO_FRAGMENT_SHADER
} from './shaders';
import { createSeededRandom, type DailyGrowthState } from '../core/growthSystem';
import type { QualityPreset } from '../core/quality';
import type { SavedWish } from '../features/wishStore';

export interface InteractiveBauble {
  mesh: THREE.Group;
  order: number;
  basePos: THREE.Vector3;
  baseScale: number;
  phase: number;
  colorType: 'crimson' | 'gold' | 'champagne';
}

export interface InteractiveSnowflake {
  mesh: THREE.Group;
  order: number;
  basePos: THREE.Vector3;
  phase: number;
}

export interface InteractiveGift {
  group: THREE.Group;
  lid: THREE.Group;
  orderIndex: number;
  blessingIndex: number;
  isOpened: boolean;
  baseY: number;
}

export interface WishOrnamentNode {
  wish: SavedWish;
  group: THREE.Group;
  orbMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
}

export class ChristmasTree {
  public readonly group = new THREE.Group();
  public readonly clickableObjects: THREE.Object3D[] = [];
  public readonly treeCollider: THREE.Mesh;

  // Exposed animation/shader control parameters
  public introGather = 1.0;
  public revealHeight = 1.25;
  public spiralClimb = 1.0;
  public starIntensity = 1.0;
  public shockwave = 0.0;
  public symphony = 0.0;
  public finaleWave = 0.0;
  public finaleDim = 0.0;

  private foliageMat: THREE.ShaderMaterial;
  private fairyMat: THREE.ShaderMaterial;
  private spiralMats: THREE.ShaderMaterial[] = [];
  private pineClusterMesh: THREE.InstancedMesh;
  private pineClusterMat: THREE.MeshStandardMaterial;
  private stardustPoints: THREE.Points;
  private stardustMat: THREE.PointsMaterial;
  private stardustBasePositions: Float32Array;
  private stardustPhases: Float32Array;

  private crownStarGroup = new THREE.Group();
  private starMesh: THREE.Mesh;
  private starHaloMesh: THREE.Mesh;
  private starHaloMat: THREE.ShaderMaterial;
  private starLight: THREE.PointLight;
  private treeCoreLight: THREE.PointLight;
  private treeWarmFill: THREE.PointLight;

  private baubles: InteractiveBauble[] = [];
  private snowflakes: InteractiveSnowflake[] = [];
  private gifts: InteractiveGift[] = [];
  private wishNodes: Map<string, WishOrnamentNode> = new Map();
  private wishContainer = new THREE.Group();

  private growthState: DailyGrowthState;
  private sparkTex: THREE.CanvasTexture;
  private reducedMotion: boolean;

  constructor(preset: QualityPreset, growth: DailyGrowthState, reducedMotion: boolean) {
    this.growthState = growth;
    this.reducedMotion = reducedMotion;
    this.sparkTex = this.createSparkTex();

    // 1. Sculpted Organic Trunk & Subtle Inner Core (prevents see-through hollow gaps)
    this.buildTrunkAndInnerCore();

    // 2. Sculpted 3D Pine Foliage Bough Clusters (InstancedMesh for authentic volume from all 360°)
    const { mesh: pineMesh, mat: pineMat } = this.buildPineBoughClusters(preset.pineClusters);
    this.pineClusterMesh = pineMesh;
    this.pineClusterMat = pineMat;
    this.group.add(pineMesh);

    // 3. Custom GLSL Multi-Role Foliage & Ember Particle Cloud
    const { points: foliagePoints, mat: foliageMat } = this.buildFoliageParticles(preset.foliageParticles);
    this.foliageMat = foliageMat;
    this.group.add(foliagePoints);

    // 4. Twin Ascending Golden Spiral Light Ribbons
    this.buildSpiralRibbons();

    // 5. Multi-Layer Breathing & Twinkling Fairy Lights
    const { points: fairyPoints, mat: fairyMat } = this.buildFairyLights(preset.fairyLights);
    this.fairyMat = fairyMat;
    this.group.add(fairyPoints);

    // 6. Floating Ambient Stardust Orbiting the Tree
    const { points: dustPoints, mat: dustMat, basePos, phases } = this.buildStardustHalo(preset.stardustCount);
    this.stardustPoints = dustPoints;
    this.stardustMat = dustMat;
    this.stardustBasePositions = basePos;
    this.stardustPhases = phases;
    this.group.add(dustPoints);

    // 7. Interactive Ornaments: Blown-Glass Baubles, Crystalline Snowflakes, Miniature Gifts
    this.buildBaubles(growth.dateSeed);
    this.buildSnowflakeOrnaments(growth.dateSeed);
    this.buildGifts(growth.dateSeed);

    // 8. 3D Sculpted Crown Star + Volumetric Halo
    const { starMesh, haloMesh, haloMat, starLight } = this.buildCrownStar();
    this.starMesh = starMesh;
    this.starHaloMesh = haloMesh;
    this.starHaloMat = haloMat;
    this.starLight = starLight;
    this.group.add(this.crownStarGroup);

    // 9. Warm Tree Interior Lighting (illuminates snow, gifts, and glossy baubles)
    this.treeCoreLight = new THREE.PointLight(0xffcf82, 3.8, 14, 1.5);
    this.treeCoreLight.position.set(0, 3.4, 0);
    this.treeWarmFill = new THREE.PointLight(0xf6b968, 2.2, 11, 1.6);
    this.treeWarmFill.position.set(0, 1.6, 0.8);
    this.group.add(this.treeCoreLight, this.treeWarmFill);

    // 10. Invisible tree body collider for double-click stardust & pointer 3D raycasting
    const colliderGeo = new THREE.ConeGeometry(2.65, TREE_HEIGHT, 16);
    colliderGeo.translate(0, TREE_BASE_Y + TREE_HEIGHT * 0.5, 0);
    this.treeCollider = new THREE.Mesh(colliderGeo, new THREE.MeshBasicMaterial({ visible: false }));
    this.treeCollider.userData = { interactType: 'tree' };
    this.group.add(this.treeCollider);
    this.group.add(this.wishContainer);

    this.applyGrowthState(growth);
  }

  private createSparkTex(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,235,186,0.85)');
    g.addColorStop(0.65, 'rgba(230,188,110,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  private buildTrunkAndInnerCore(): void {
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x261811,
      roughness: 0.94,
      metalness: 0.04
    });
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 1.35, 12);
    trunkGeo.translate(0, 0.65, 0);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    this.group.add(trunk);

    // Subtle dark evergreen inner silhouette spine (deep shadow core inside foliage)
    const innerGeo = new THREE.ConeGeometry(1.58, TREE_HEIGHT * 0.9, 14, 10, true);
    innerGeo.translate(0, TREE_BASE_Y + TREE_HEIGHT * 0.48, 0);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x051412,
      roughness: 0.95,
      metalness: 0.05,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide
    });
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    this.group.add(innerMesh);
  }

  private buildPineBoughClusters(count: number) {
    // Refined feathery evergreen pine bough sprig (softer, smaller, denser & naturally layered)
    const sprigGeo = new THREE.ConeGeometry(0.18, 0.52, 6);
    sprigGeo.rotateX(Math.PI * 0.5);
    sprigGeo.scale(1.18, 0.44, 1.0);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x0d2d25,
      roughness: 0.82,
      metalness: 0.06,
      emissive: 0x04120f,
      emissiveIntensity: 0.28
    });

    const mesh = new THREE.InstancedMesh(sprigGeo, mat, count);
    const rng = createSeededRandom(20261225);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const u = rng();
      const h = 1.0 - Math.pow(1.0 - u, 0.62);
      const theta = rng() * Math.PI * 2;
      const radial = 0.52 + rng() * 0.44;
      const pos = sampleTreePoint(h, theta, radial);

      dummy.position.copy(pos);
      const outward = new THREE.Vector3(Math.cos(theta), -0.22 * (1 - h * 0.65), Math.sin(theta)).normalize();
      const target = pos.clone().add(outward);
      dummy.lookAt(target);
      dummy.rotateZ((rng() - 0.5) * 0.65);

      const scaleBase = (0.52 + rng() * 0.55) * (1.0 - h * 0.5);
      dummy.scale.set(scaleBase * 1.1, scaleBase * 0.82, scaleBase * 1.12);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const isFrosted = radial > 0.88 && rng() > 0.52;
      if (isFrosted) {
        color.setRGB(0.22 + rng() * 0.12, 0.36 + rng() * 0.12, 0.44 + rng() * 0.14);
      } else {
        color.setHSL(0.45 + (rng() - 0.5) * 0.04, 0.5 + rng() * 0.14, 0.09 + rng() * 0.08);
      }
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    return { mesh, mat };
  }

  private buildFoliageParticles(count: number) {
    const rng = createSeededRandom(12252026);
    const positions = new Float32Array(count * 3);
    const scatterPos = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const heights = new Float32Array(count);
    const kinds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Natural density curve across tree height
      const h = 1.0 - Math.pow(1.0 - rng(), 0.64);
      const theta = rng() * Math.PI * 2;
      // Bias slightly toward outer sculpted boughs with warm inner depth
      const radial = 0.25 + Math.pow(rng(), 0.52) * 0.82;
      const r = getOrganicTreeRadius(h, theta) * radial;
      const droop = getBoughDroop(h, radial);
      const y = TREE_BASE_Y + h * TREE_HEIGHT + droop + (rng() - 0.5) * 0.14;

      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // Scattered dark-void origin for opening particle-gather choreography
      const sAngle = rng() * Math.PI * 2;
      const sDist = 6.5 + rng() * 14.0;
      scatterPos[i * 3] = Math.cos(sAngle) * sDist;
      scatterPos[i * 3 + 1] = 1.0 + rng() * 10.5;
      scatterPos[i * 3 + 2] = Math.sin(sAngle) * sDist;

      phases[i] = rng() * Math.PI * 2;
      heights[i] = h;

      // Assign particle role: ~64% deep pine, ~19% frosted snow tips, ~17% golden inner embers
      const roll = rng();
      if (radial > 0.88 && roll > 0.45) {
        kinds[i] = 1.0; // snow-frosted tip
        sizes[i] = 0.9 + rng() * 2.1;
      } else if (roll < 0.17) {
        kinds[i] = 2.0; // warm champagne golden ember
        sizes[i] = 1.0 + Math.pow(rng(), 1.8) * 2.8;
      } else {
        kinds[i] = 0.0; // lush evergreen needle dust
        sizes[i] = 1.3 + rng() * 2.9;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heights, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uIntroGather: { value: 1.0 },
        uRevealHeight: { value: 1.25 },
        uShockwave: { value: 0 },
        uSymphony: { value: 0 },
        uFinaleWave: { value: 0 },
        uPointerWorld: { value: new THREE.Vector3(0, -100, 0) },
        uPointerStrength: { value: 0 },
        uReducedMotion: { value: this.reducedMotion ? 1.0 : 0.0 }
      },
      vertexShader: FOLIAGE_PARTICLE_VERTEX_SHADER,
      fragmentShader: FOLIAGE_PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points, mat };
  }

  private buildSpiralRibbons(): void {
    const configs = [
      {
        turns: 4.8,
        phase: 0,
        radiusOffset: 0.14,
        tubeRadius: 0.036,
        colorA: new THREE.Color('#e8b25a'),
        colorB: new THREE.Color('#fff2cc')
      },
      {
        turns: 4.2,
        phase: Math.PI,
        radiusOffset: 0.22,
        tubeRadius: 0.022,
        colorA: new THREE.Color('#f2c779'),
        colorB: new THREE.Color('#e5f0ff')
      }
    ];

    for (const cfg of configs) {
      const curvePts: THREE.Vector3[] = [];
      const steps = 140;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const h = 0.03 + t * 0.94;
        const theta = cfg.phase + t * Math.PI * 2 * cfg.turns;
        const r = getOrganicTreeRadius(h, theta) + cfg.radiusOffset * (1.0 - t * 0.45);
        const y = TREE_BASE_Y + h * TREE_HEIGHT + getBoughDroop(h, 1.0) * 0.5;
        curvePts.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
      }

      const curve = new THREE.CatmullRomCurve3(curvePts);
      const tubeGeo = new THREE.TubeGeometry(curve, 220, cfg.tubeRadius, 8, false);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uClimbProgress: { value: 1.0 },
          uIntensity: { value: 1.0 },
          uSymphony: { value: 0 },
          uColorA: { value: cfg.colorA },
          uColorB: { value: cfg.colorB }
        },
        vertexShader: SPIRAL_RIBBON_VERTEX_SHADER,
        fragmentShader: SPIRAL_RIBBON_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });

      const mesh = new THREE.Mesh(tubeGeo, mat);
      this.group.add(mesh);
      this.spiralMats.push(mat);
    }
  }

  private buildFairyLights(count: number) {
    const rng = createSeededRandom(20261206);
    const positions = new Float32Array(count * 3);
    const orders = new Float32Array(count);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const heights = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const lightPalette = [
      new THREE.Color('#ffe2a2'), // champagne gold
      new THREE.Color('#ffd07b'), // warm candle amber
      new THREE.Color('#fff5dc'), // warm starlight white
      new THREE.Color('#ff897a'), // subtle warm festive rose-gold
      new THREE.Color('#d8eaff') // crisp winter ice highlight
    ];

    for (let i = 0; i < count; i++) {
      // Place fairy lights organically along outer bough contours
      const h = 0.04 + Math.pow(rng(), 0.78) * 0.92;
      const theta = i * 2.3999632 + (rng() - 0.5) * 0.45;
      const radial = 0.86 + rng() * 0.18;
      const pos = sampleTreePoint(h, theta, radial);

      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;

      // Deterministic reveal order so lights enrich evenly across the whole tree as days progress
      orders[i] = rng();
      phases[i] = rng();
      sizes[i] = 1.6 + Math.pow(rng(), 1.5) * 2.6;
      heights[i] = h;

      // 80% champagne/warm gold, 12% ice white, 8% soft festive warm coral-red
      const pick = rng();
      const col =
        pick < 0.48
          ? lightPalette[0]
          : pick < 0.76
            ? lightPalette[1]
            : pick < 0.88
              ? lightPalette[2]
              : pick < 0.94
                ? lightPalette[4]
                : lightPalette[3];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aOrder', new THREE.BufferAttribute(orders, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heights, 1));
    geo.setAttribute('aLightColor', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uDensityCutoff: { value: 0.65 },
        uRevealHeight: { value: 1.25 },
        uShockwave: { value: 0 },
        uSymphony: { value: 0 },
        uFinaleWave: { value: 0 },
        uFinaleDim: { value: 0 },
        uPointerWorld: { value: new THREE.Vector3(0, -100, 0) },
        uPointerStrength: { value: 0 }
      },
      vertexShader: FAIRY_LIGHT_VERTEX_SHADER,
      fragmentShader: FAIRY_LIGHT_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    return { points, mat };
  }

  private buildStardustHalo(count: number) {
    const rng = createSeededRandom(8848);
    const positions = new Float32Array(count * 3);
    const basePos = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const cGold = new THREE.Color('#f7dca1');
    const cIce = new THREE.Color('#cfe4ff');

    for (let i = 0; i < count; i++) {
      const h = rng();
      const theta = rng() * Math.PI * 2;
      const baseR = getOrganicTreeRadius(h, theta);
      const r = baseR + 0.35 + Math.pow(rng(), 1.4) * 2.8;
      const y = TREE_BASE_Y + h * (TREE_HEIGHT + 0.8);

      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      basePos[i * 3] = x;
      basePos[i * 3 + 1] = y;
      basePos[i * 3 + 2] = z;

      phases[i] = rng() * Math.PI * 2;
      const col = cGold.clone().lerp(cIce, rng() * 0.35);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.14,
      map: this.sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const points = new THREE.Points(geo, mat);
    return { points, mat, basePos, phases };
  }

  private buildBaubles(seed: number): void {
    const rng = createSeededRandom(seed ^ 0x51a7);
    const totalCount = 54;
    const sphereGeo = new THREE.SphereGeometry(0.145, 20, 16);
    const capGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.05, 10);

    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xb82234,
      roughness: 0.14,
      metalness: 0.52,
      emissive: 0x5c0b16,
      emissiveIntensity: 0.65
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xecc478,
      roughness: 0.16,
      metalness: 0.86,
      emissive: 0x5e3e12,
      emissiveIntensity: 0.45
    });
    const champagneMat = new THREE.MeshStandardMaterial({
      color: 0xf6e2bc,
      roughness: 0.22,
      metalness: 0.72,
      emissive: 0x45351a,
      emissiveIntensity: 0.28
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf4d28b,
      roughness: 0.28,
      metalness: 0.9
    });

    const goldenAngle = 2.399963229728653;

    for (let i = 0; i < totalCount; i++) {
      const h = 0.09 + (i / totalCount) * 0.79;
      const theta = i * goldenAngle + (rng() - 0.5) * 0.25;
      const pos = sampleTreePoint(h, theta, 1.02);

      const group = new THREE.Group();
      group.position.copy(pos);

      const typeRoll = i % 5;
      const colorType: 'crimson' | 'gold' | 'champagne' =
        typeRoll === 0 || typeRoll === 3 ? 'crimson' : typeRoll === 1 || typeRoll === 4 ? 'gold' : 'champagne';
      const bodyMat = (
        colorType === 'crimson' ? crimsonMat : colorType === 'gold' ? goldMat : champagneMat
      ).clone();

      const ball = new THREE.Mesh(sphereGeo, bodyMat);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.145;
      group.add(ball, cap);

      const baseScale = (0.78 + rng() * 0.42) * (1.0 - h * 0.22);
      group.scale.setScalar(baseScale);

      const order = rng();
      const item: InteractiveBauble = {
        mesh: group,
        order,
        basePos: pos.clone(),
        baseScale,
        phase: rng() * Math.PI * 2,
        colorType
      };
      ball.userData = { interactType: 'bauble', bauble: item };

      this.group.add(group);
      this.baubles.push(item);
      this.clickableObjects.push(ball);
    }
  }

  private buildSnowflakeOrnaments(seed: number): void {
    const rng = createSeededRandom(seed ^ 0x99f2);
    const totalCount = 24;

    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xe8f3ff,
      roughness: 0.12,
      metalness: 0.35,
      emissive: 0x7cb4f0,
      emissiveIntensity: 0.58
    });
    const armGeo = new THREE.BoxGeometry(0.022, 0.32, 0.016);
    const tickGeo = new THREE.BoxGeometry(0.016, 0.09, 0.014);

    for (let i = 0; i < totalCount; i++) {
      const h = 0.14 + (i / totalCount) * 0.74;
      const theta = i * 2.3999632 + 1.2 + (rng() - 0.5) * 0.3;
      const pos = sampleTreePoint(h, theta, 1.08);

      const flake = new THREE.Group();
      flake.position.copy(pos);

      for (let b = 0; b < 3; b++) {
        const arm = new THREE.Mesh(armGeo, crystalMat);
        arm.rotation.z = (b * Math.PI) / 3;
        flake.add(arm);
      }
      for (let b = 0; b < 6; b++) {
        const a = (b * Math.PI) / 3;
        const tick = new THREE.Mesh(tickGeo, crystalMat);
        tick.position.set(Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0);
        tick.rotation.z = -a + 0.65;
        flake.add(tick);
      }

      const scale = 0.72 + rng() * 0.4;
      flake.scale.setScalar(scale);

      const item: InteractiveSnowflake = {
        mesh: flake,
        order: rng(),
        basePos: pos.clone(),
        phase: rng() * Math.PI * 2
      };

      // Hit sphere for gentle snowflake chime tap
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.userData = { interactType: 'snowflake', snowflake: item };
      flake.add(hit);
      this.clickableObjects.push(hit);

      this.group.add(flake);
      this.snowflakes.push(item);
    }
  }

  private buildGifts(seed: number): void {
    const rng = createSeededRandom(seed ^ 0x4129);
    const maxGifts = 10;

    const wrapPalettes = [
      { box: 0x991f2f, ribbon: 0xf4d48c }, // festive velvet crimson + gold
      { box: 0x162b4d, ribbon: 0xf5d79b }, // midnight navy + champagne
      { box: 0xd9b36c, ribbon: 0xa61e2e }, // champagne gold + warm red
      { box: 0x154038, ribbon: 0xf7e0a8 }, // deep winter pine + gold
      { box: 0x731d2f, ribbon: 0xffe9bd } // burgundy + ivory gold
    ];

    for (let i = 0; i < maxGifts; i++) {
      const angle = (i / maxGifts) * Math.PI * 2 + 0.35 + (rng() - 0.5) * 0.25;
      const dist = 1.65 + (i % 2) * 0.72 + rng() * 0.35;
      const w = 0.44 + rng() * 0.26;
      const h = 0.36 + rng() * 0.24;
      const d = 0.44 + rng() * 0.26;

      const palette = wrapPalettes[i % wrapPalettes.length];
      const boxMat = new THREE.MeshStandardMaterial({
        color: palette.box,
        roughness: 0.48,
        metalness: 0.18,
        emissive: palette.box,
        emissiveIntensity: 0.08
      });
      const ribbonMat = new THREE.MeshStandardMaterial({
        color: palette.ribbon,
        roughness: 0.28,
        metalness: 0.65,
        emissive: palette.ribbon,
        emissiveIntensity: 0.15
      });

      const giftGroup = new THREE.Group();
      const baseY = 0.05;
      giftGroup.position.set(Math.cos(angle) * dist, baseY, Math.sin(angle) * dist);
      giftGroup.rotation.y = rng() * Math.PI * 2;

      // Box body
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      body.position.y = h * 0.5;
      giftGroup.add(body);

      // Vertical ribbons
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.018, h + 0.005, 0.065), ribbonMat);
      rib1.position.y = h * 0.5;
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, h + 0.005, d + 0.018), ribbonMat);
      rib2.position.y = h * 0.5;
      giftGroup.add(rib1, rib2);

      // Lid group (animates open when clicked!)
      const lid = new THREE.Group();
      lid.position.y = h;
      const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.09, d + 0.05), boxMat);
      lidMesh.position.y = 0.04;
      const lidRib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.065, 0.096, 0.068), ribbonMat);
      lidRib1.position.y = 0.04;
      const lidRib2 = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.096, d + 0.065), ribbonMat);
      lidRib2.position.y = 0.04;

      // Sculpted double-loop ribbon bow
      const bowLoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 16), ribbonMat);
      bowLoop1.position.set(-0.06, 0.13, 0);
      bowLoop1.rotation.z = 0.4;
      const bowLoop2 = bowLoop1.clone();
      bowLoop2.position.x = 0.06;
      bowLoop2.rotation.z = -0.4;

      lid.add(lidMesh, lidRib1, lidRib2, bowLoop1, bowLoop2);
      giftGroup.add(lid);

      const giftItem: InteractiveGift = {
        group: giftGroup,
        lid,
        orderIndex: i,
        blessingIndex: i,
        isOpened: false,
        baseY
      };

      body.userData = { interactType: 'gift', gift: giftItem };
      lidMesh.userData = { interactType: 'gift', gift: giftItem };
      this.clickableObjects.push(body, lidMesh);

      this.group.add(giftGroup);
      this.gifts.push(giftItem);
    }
  }

  private buildCrownStar() {
    this.crownStarGroup.position.set(0, STAR_Y, 0);

    // Sculpted 3D 5-pointed faceted star geometry
    const outerR = 0.44;
    const innerR = 0.19;
    const depth = 0.14;
    const vertices: number[] = [];
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 + Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }

    for (let i = 0; i < 10; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % 10];
      // Front face triangle
      vertices.push(0, 0, depth, x1, y1, 0, x2, y2, 0);
      // Back face triangle
      vertices.push(0, 0, -depth, x2, y2, 0, x1, y1, 0);
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    starGeo.computeVertexNormals();

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xffefc2,
      emissive: 0xffc862,
      emissiveIntensity: 1.15,
      roughness: 0.16,
      metalness: 0.88
    });

    const starMesh = new THREE.Mesh(starGeo, starMat);
    starMesh.userData = { interactType: 'star' };
    this.crownStarGroup.add(starMesh);

    // Generous click collider for the crown star
    const starHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    starHit.userData = { interactType: 'star' };
    this.crownStarGroup.add(starHit);
    this.clickableObjects.push(starMesh, starHit);

    // Optical GLSL halo & crisp diffraction spikes (billboards toward camera each frame)
    const haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.95 }
      },
      vertexShader: STAR_HALO_VERTEX_SHADER,
      fragmentShader: STAR_HALO_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.05), haloMat);
    this.crownStarGroup.add(haloMesh);

    const starLight = new THREE.PointLight(0xffd98a, 2.8, 10, 1.6);
    this.crownStarGroup.add(starLight);

    return { starMesh, haloMesh, haloMat, starLight };
  }

  public applyGrowthState(growth: DailyGrowthState): void {
    this.growthState = growth;
    this.fairyMat.uniforms.uDensityCutoff.value = growth.lightDensity;

    // Show deterministic subset of baubles, snowflakes, and gifts according to the day
    this.baubles.forEach((b) => {
      const visible = b.order <= growth.baubleRatio;
      b.mesh.visible = visible;
    });
    this.snowflakes.forEach((s) => {
      s.mesh.visible = s.order <= growth.snowflakeOrnamentRatio;
    });
    this.gifts.forEach((g) => {
      g.group.visible = g.orderIndex < growth.giftCount;
    });
  }

  public bounceBauble(bauble: InteractiveBauble): void {
    gsap.killTweensOf(bauble.mesh.scale);
    gsap.fromTo(
      bauble.mesh.scale,
      { x: bauble.baseScale * 1.48, y: bauble.baseScale * 1.48, z: bauble.baseScale * 1.48 },
      {
        x: bauble.baseScale,
        y: bauble.baseScale,
        z: bauble.baseScale,
        duration: 0.72,
        ease: 'elastic.out(1.2, 0.4)'
      }
    );

    const ball = bauble.mesh.children[0] as THREE.Mesh;
    const mat = ball.material as THREE.MeshStandardMaterial;
    const prevIntensity = mat.emissiveIntensity;
    gsap.fromTo(
      mat,
      { emissiveIntensity: 2.3 },
      { emissiveIntensity: prevIntensity, duration: 0.9, ease: 'power2.out' }
    );
  }

  public spinSnowflake(flake: InteractiveSnowflake): void {
    gsap.to(flake.mesh.rotation, {
      y: flake.mesh.rotation.y + Math.PI * 2,
      z: flake.mesh.rotation.z + Math.PI,
      duration: 1.1,
      ease: 'power2.out'
    });
  }

  public openGift(gift: InteractiveGift): THREE.Vector3 {
    const worldPos = new THREE.Vector3();
    gift.group.getWorldPosition(worldPos);
    worldPos.y += 0.48;

    gsap.killTweensOf(gift.lid.position);
    gsap.killTweensOf(gift.lid.rotation);
    gsap.killTweensOf(gift.group.position);

    const tl = gsap.timeline();
    tl.to(gift.group.position, { y: gift.baseY + 0.18, duration: 0.18, ease: 'power2.out' })
      .to(gift.group.position, { y: gift.baseY, duration: 0.3, ease: 'bounce.out' })
      .to(gift.lid.position, { y: 0.72, x: 0.14, duration: 0.38, ease: 'back.out(2)' }, 0.05)
      .to(gift.lid.rotation, { z: -0.55, x: 0.25, duration: 0.38, ease: 'power2.out' }, 0.05)
      .to(gift.lid.position, { y: gift.lid.position.y, x: 0, duration: 0.5, ease: 'power2.inOut', delay: 2.2 })
      .to(gift.lid.rotation, { z: 0, x: 0, duration: 0.5, ease: 'power2.inOut' }, '<');

    gift.isOpened = true;
    return worldPos;
  }

  public pulseCrownStar(): void {
    gsap.fromTo(
      this.crownStarGroup.scale,
      { x: 1.45, y: 1.45, z: 1.45 },
      { x: 1, y: 1, z: 1, duration: 1.0, ease: 'elastic.out(1, 0.45)' }
    );
  }

  public triggerShockwave(): void {
    this.shockwave = 0.001;
    gsap.killTweensOf(this, 'shockwave');
    gsap.fromTo(
      this,
      { shockwave: 0.001 },
      {
        shockwave: 1.0,
        duration: 1.9,
        ease: 'power2.out',
        onComplete: () => {
          this.shockwave = 0;
        }
      }
    );
  }

  /**
   * Adds a saved user wish ornament onto the tree. When animateFromCamera is provided,
   * flies the luminous wish crystal gracefully along a curved arc from foreground onto its bough!
   */
  public addWishOrnament(
    wish: SavedWish,
    animateFrom?: THREE.Vector3,
    onLand?: (pos: THREE.Vector3) => void
  ): void {
    if (this.wishNodes.has(wish.id)) return;

    const targetPos = sampleTreePoint(wish.heightNorm, wish.angle, 1.09);
    const group = new THREE.Group();

    // Faceted glowing crystal star-lantern orb
    const orbGeo = new THREE.OctahedronGeometry(0.16, 1);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: new THREE.Color().setHSL(0.11 + wish.hueShift, 0.9, 0.62),
      emissiveIntensity: 1.85,
      roughness: 0.1,
      metalness: 0.35
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.userData = { interactType: 'wish', wishId: wish.id };

    // Delicate golden equatorial ring around the wish crystal
    const ringGeo = new THREE.TorusGeometry(0.21, 0.014, 8, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xd9a648,
      emissiveIntensity: 0.7,
      metalness: 0.9,
      roughness: 0.2
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.38;

    // Soft additive halo sprite
    const haloMat = new THREE.SpriteMaterial({
      map: this.sparkTex,
      color: 0xffe6a6,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(0.9, 0.9, 1);

    // Generous click hit sphere
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData = { interactType: 'wish', wishId: wish.id };

    group.add(orb, ring, haloSprite, hit);
    this.wishContainer.add(group);
    this.clickableObjects.push(orb, hit);

    const node: WishOrnamentNode = {
      wish,
      group,
      orbMat,
      haloMesh: haloSprite as unknown as THREE.Mesh,
      basePos: targetPos.clone(),
      phase: Math.random() * Math.PI * 2
    };
    this.wishNodes.set(wish.id, node);

    if (animateFrom) {
      group.position.copy(animateFrom);
      group.scale.setScalar(1.65);

      const midPoint = animateFrom.clone().lerp(targetPos, 0.5);
      midPoint.y += 1.6;
      const curve = new THREE.QuadraticBezierCurve3(animateFrom.clone(), midPoint, targetPos.clone());
      const state = { t: 0 };

      gsap.to(state, {
        t: 1,
        duration: 1.75,
        ease: 'power2.inOut',
        onUpdate: () => {
          const p = curve.getPoint(state.t);
          group.position.copy(p);
          group.rotation.y += 0.1;
          const sc = THREE.MathUtils.lerp(1.65, 1.0, state.t);
          group.scale.setScalar(sc);
        },
        onComplete: () => {
          group.position.copy(targetPos);
          onLand?.(targetPos.clone());
        }
      });
    } else {
      group.position.copy(targetPos);
    }
  }

  public removeWishOrnament(wishId: string): void {
    const node = this.wishNodes.get(wishId);
    if (!node) return;

    this.wishContainer.remove(node.group);
    for (let i = this.clickableObjects.length - 1; i >= 0; i--) {
      if (this.clickableObjects[i].userData?.wishId === wishId) {
        this.clickableObjects.splice(i, 1);
      }
    }
    node.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      } else if (obj instanceof THREE.Sprite) {
        obj.material.dispose();
      }
    });
    this.wishNodes.delete(wishId);
  }

  public setPointerField(worldPoint: THREE.Vector3, strength: number): void {
    this.foliageMat.uniforms.uPointerWorld.value.copy(worldPoint);
    this.foliageMat.uniforms.uPointerStrength.value = strength;
    this.fairyMat.uniforms.uPointerWorld.value.copy(worldPoint);
    this.fairyMat.uniforms.uPointerStrength.value = strength;
  }

  public setPixelRatio(pr: number): void {
    this.foliageMat.uniforms.uPixelRatio.value = pr;
    this.fairyMat.uniforms.uPixelRatio.value = pr;
  }

  public update(elapsed: number, camera: THREE.Camera): void {
    const motion = this.reducedMotion ? 0.25 : 1.0;

    // Update foliage & fairy shaders
    this.foliageMat.uniforms.uTime.value = elapsed;
    this.foliageMat.uniforms.uIntroGather.value = this.introGather;
    this.foliageMat.uniforms.uRevealHeight.value = this.revealHeight;
    this.foliageMat.uniforms.uShockwave.value = this.shockwave;
    this.foliageMat.uniforms.uSymphony.value = this.symphony;
    this.foliageMat.uniforms.uFinaleWave.value = this.finaleWave;

    this.fairyMat.uniforms.uTime.value = elapsed;
    this.fairyMat.uniforms.uRevealHeight.value = this.revealHeight;
    this.fairyMat.uniforms.uShockwave.value = this.shockwave;
    this.fairyMat.uniforms.uSymphony.value = this.symphony;
    this.fairyMat.uniforms.uFinaleWave.value = this.finaleWave;
    this.fairyMat.uniforms.uFinaleDim.value = this.finaleDim;

    // Pine clusters fade in naturally as the tree forms
    const solidVis = THREE.MathUtils.smoothstep(this.revealHeight, 0.25, 0.95) * this.introGather;
    this.pineClusterMesh.visible = solidVis > 0.05;
    this.pineClusterMat.opacity = solidVis;
    this.pineClusterMat.transparent = solidVis < 0.99;

    // Spiral ribbons
    this.spiralMats.forEach((mat, idx) => {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uClimbProgress.value = idx === 0 ? this.spiralClimb : Math.max(0, (this.spiralClimb - 0.14) / 0.86);
      mat.uniforms.uIntensity.value =
        this.growthState.spiralIntensity * (idx === 0 ? 1.0 : 0.72) * (1.0 - this.finaleDim * 0.55 + this.finaleWave * 0.55);
      mat.uniforms.uSymphony.value = this.symphony;
    });

    // Ambient orbiting stardust
    const dustAttr = this.stardustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = dustAttr.array as Float32Array;
    for (let i = 0; i < this.stardustPhases.length; i++) {
      const p = this.stardustPhases[i];
      const bx = this.stardustBasePositions[i * 3];
      const by = this.stardustBasePositions[i * 3 + 1];
      const bz = this.stardustBasePositions[i * 3 + 2];
      arr[i * 3] = bx + Math.sin(elapsed * 0.45 + p) * 0.16 * motion;
      arr[i * 3 + 1] = by + Math.cos(elapsed * 0.55 + p * 1.3) * 0.18 * motion;
      arr[i * 3 + 2] = bz + Math.cos(elapsed * 0.4 + p) * 0.16 * motion;
    }
    dustAttr.needsUpdate = true;
    this.stardustPoints.rotation.y = elapsed * 0.045 * motion;
    this.stardustMat.opacity =
      this.growthState.stardustOpacity * THREE.MathUtils.smoothstep(this.introGather, 0.4, 1.0) * 0.72;

    // Crown star rotation, optical billboard halo & warm lighting
    this.starMesh.rotation.y = elapsed * 0.55 * motion;
    this.starHaloMesh.lookAt(camera.position);
    const starBoost = this.starIntensity * this.growthState.starGlowBoost;
    this.starHaloMat.uniforms.uTime.value = elapsed;
    this.starHaloMat.uniforms.uIntensity.value = starBoost * 1.15;
    this.starMesh.visible = this.starIntensity > 0.04;
    this.starLight.intensity = 4.0 * starBoost;

    // Interior lights scale with intro formation and finale (balanced to never wash out)
    const lightScale = THREE.MathUtils.smoothstep(this.revealHeight, 0.1, 1.0) * (1.0 - this.finaleDim * 0.72 + this.finaleWave * 0.45);
    this.treeCoreLight.intensity = (2.4 + 0.25 * Math.sin(elapsed * 1.9)) * lightScale * Math.min(1.15, this.growthState.snowBounceGlow);
    this.treeWarmFill.intensity = 1.65 * lightScale * Math.min(1.15, this.growthState.snowBounceGlow);

    // Gentle living shimmer on baubles, snowflakes, and wish ornaments
    const ornVisScale = THREE.MathUtils.smoothstep(this.revealHeight, 0.35, 1.0);
    for (const b of this.baubles) {
      if (!b.mesh.visible) continue;
      b.mesh.position.y = b.basePos.y + Math.sin(elapsed * 1.4 + b.phase) * 0.014 * motion;
      if (ornVisScale < 0.99) {
        b.mesh.scale.setScalar(b.baseScale * ornVisScale);
      }
    }

    for (const s of this.snowflakes) {
      if (!s.mesh.visible) continue;
      s.mesh.rotation.y = elapsed * 0.65 * motion + s.phase;
      s.mesh.position.y = s.basePos.y + Math.sin(elapsed * 1.2 + s.phase) * 0.02 * motion;
    }

    for (const node of this.wishNodes.values()) {
      node.group.rotation.y = elapsed * 0.7 + node.phase;
      node.orbMat.emissiveIntensity = 1.65 + 0.45 * Math.sin(elapsed * 2.4 + node.phase);
    }
  }

  public dispose(): void {
    this.sparkTex.dispose();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      } else if (obj instanceof THREE.Sprite) {
        obj.material.dispose();
      }
    });
  }
}
