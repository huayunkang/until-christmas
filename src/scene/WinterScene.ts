import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import gsap from 'gsap';

import { SkyEnvironment } from './SkyEnvironment';
import { SnowGround } from './SnowGround';
import { SnowSystem } from './SnowSystem';
import { ChristmasTree, type InteractiveBauble, type InteractiveGift, type InteractiveSnowflake } from './ChristmasTree';
import { STAR_Y, TREE_BASE_Y, TREE_HEIGHT } from './treeMath';
import type { DailyGrowthState } from '../core/growthSystem';
import { QUALITY_PRESETS, type QualityPreset, type QualityTier, prefersReducedMotion } from '../core/quality';
import type { SavedWish } from '../features/wishStore';

export interface SceneCallbacks {
  onIntroCaption: (stage: 0 | 1 | 2 | 3) => void;
  onIntroComplete: () => void;
  onStarClick: (galaxyActive: boolean) => void;
  onBaubleClick: (streakCount: number, triggeredMeteor: boolean) => void;
  onSnowflakeClick: () => void;
  onGiftOpen: (blessingIndex: number) => void;
  onSnowmanClick: () => void;
  onAuroraToggle: (active: boolean) => void;
  onTreeDoubleClick: () => void;
  onWishClick: (wishId: string) => void;
  onFinaleTitleShow: () => void;
  onFinaleAudioCue: (cue: 'hush' | 'ignite' | 'aurora' | 'bells' | 'firework' | 'meteor' | 'end') => void;
  onIntroAudioCue: (cue: 'gather' | 'ignite') => void;
  onFpsUpdate?: (fps: number) => void;
}

export class WinterScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private preset: QualityPreset;
  private growth: DailyGrowthState;
  private reducedMotion: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;

  private sky: SkyEnvironment;
  private snowGround: SnowGround;
  private snowSystem: SnowSystem;
  private tree: ChristmasTree;

  // Intro hero spark (the lone golden starlight that awakens in pitch darkness)
  private introSparkGroup = new THREE.Group();
  private introSparkLight: THREE.PointLight;
  private introSparkSprite: THREE.Sprite;
  private introSparkTex: THREE.CanvasTexture;

  // Dynamic state values animated via GSAP
  private state = {
    introReveal: 0.0,
    introSnowOpacity: 0.0,
    galaxyMix: 0.0,
    auroraBoost: 0.0,
    treeGlowMul: 1.0
  };

  private isGalaxyMode = false;
  private isAuroraManual = false;
  private isIntroPlaying = false;
  private isFinalePlaying = false;
  private isPaused = false;

  private introTl: gsap.core.Timeline | null = null;
  private finaleTl: gsap.core.Timeline | null = null;

  // Interaction & raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(99, 99);
  private pointerSmooth = new THREE.Vector2(0, 0);
  private pointerWorld = new THREE.Vector3(0, -100, 0);
  private pointerFieldStrength = 0;
  private pointerDownPos = new THREE.Vector2();
  private pointerDownTime = 0;
  private lastTapTime = 0;
  private lastTapPos = new THREE.Vector2();
  private baubleStreak = 0;
  private baubleStreakResetTimer: number | null = null;
  private fireworkIntervals: number[] = [];
  private finaleTitleFallbackTimer: number | null = null;
  private finaleTitleShown = false;

  // Default poised hero framing (clean vertical room for star crown + visible gift boxes + countdown)
  private readonly heroTarget = new THREE.Vector3(0, 3.55, 0);
  private readonly defaultCamPosDesktop = new THREE.Vector3(0.45, 4.0, 14.6);
  private readonly defaultCamPosMobile = new THREE.Vector3(0.45, 4.25, 17.6);

  // Render loop & FPS tracking
  private rafId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;

  constructor(
    container: HTMLElement,
    tier: QualityTier,
    growth: DailyGrowthState,
    callbacks: SceneCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.preset = QUALITY_PRESETS[tier];
    this.growth = growth;
    this.reducedMotion = prefersReducedMotion();

    // Prevent GSAP from stretching timelines under low-FPS / backgrounded software WebGL frames
    gsap.ticker.lagSmoothing(0);

    // 1. Renderer setup with cinema-grade Filmic tone mapping
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.preset.enableAntialias,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.preset.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene & Atmospheric Midnight Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020510);
    this.scene.fog = new THREE.FogExp2(0x040a1a, 0.017);

    // 3. Camera
    const isMobile = window.innerWidth < 768;
    this.camera = new THREE.PerspectiveCamera(
      isMobile ? 48 : 42,
      window.innerWidth / window.innerHeight,
      0.1,
      140
    );
    this.camera.position.copy(this.getDefaultCamPos());

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 22.5;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = Math.PI * 0.495; // stays above snow surface
    this.controls.target.copy(this.heroTarget);
    this.controls.autoRotate = !this.reducedMotion;
    this.controls.autoRotateSpeed = 0.24;

    // 5. Cinema Winter Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x4b74b8, 0x0a162b, 0.72);
    this.scene.add(hemiLight);

    const moonKey = new THREE.DirectionalLight(0xa9cbff, 0.95);
    moonKey.position.set(-9, 14, -10);
    this.scene.add(moonKey);

    const warmRim = new THREE.DirectionalLight(0xffd794, 0.55);
    warmRim.position.set(8, 7, 10);
    this.scene.add(warmRim);

    // 6. Build World Modules
    this.sky = new SkyEnvironment(this.preset.skyStars);
    this.snowGround = new SnowGround();
    this.snowSystem = new SnowSystem(this.preset.snowNear, this.preset.snowMid, this.preset.snowFar);
    this.tree = new ChristmasTree(this.preset, growth, this.reducedMotion);

    this.scene.add(this.sky.group, this.snowGround.group, this.snowSystem.group, this.tree.group);

    // 7. Build Intro Hero Spark
    const { light, sprite, tex } = this.buildIntroSpark();
    this.introSparkLight = light;
    this.introSparkSprite = sprite;
    this.introSparkTex = tex;
    this.scene.add(this.introSparkGroup);

    // 8. Post-Processing Pipeline (Adaptive Bloom)
    this.setupPostProcessing();

    // 9. Event Listeners
    this.bindEvents();

    // Start render loop
    this.clock.start();
    this.animate();
  }

  private getDefaultCamPos(): THREE.Vector3 {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.75) {
      return this.defaultCamPosMobile.clone();
    }
    return this.defaultCamPosDesktop.clone();
  }

  private buildIntroSpark() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,252,240,1)');
    g.addColorStop(0.2, 'rgba(255,226,158,0.92)');
    g.addColorStop(0.55, 'rgba(235,182,92,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);

    const spriteMat = new THREE.SpriteMaterial({
      map: tex,
      color: 0xffe8b2,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(1.2, 1.2, 1);

    const light = new THREE.PointLight(0xffdf99, 0, 12, 1.5);
    this.introSparkGroup.add(sprite, light);
    this.introSparkGroup.visible = false;

    return { light, sprite, tex };
  }

  private setupPostProcessing(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }

    if (!this.preset.enableBloom) return;

    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      Math.min(0.44, this.preset.bloomStrength * 0.65),
      0.46,
      0.82
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    this.composer = composer;
    this.bloomPass = bloom;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
  }

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, this.preset.maxPixelRatio);

    this.camera.aspect = w / h;
    this.camera.fov = w < 768 ? 48 : 42;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);

    this.sky.setPixelRatio(pr);
    this.snowSystem.setPixelRatio(pr);
    this.tree.setPixelRatio(pr);
  };

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (e: PointerEvent): void => {
    this.updatePointerNdc(e.clientX, e.clientY);

    // Raycast against tree collider for living 3D particle repulsion & cursor feedback
    if (this.isIntroPlaying) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const treeHit = this.raycaster.intersectObject(this.tree.treeCollider, false);
    if (treeHit.length > 0) {
      this.pointerWorld.copy(treeHit[0].point);
      this.pointerFieldStrength = THREE.MathUtils.lerp(this.pointerFieldStrength, 1.0, 0.35);
    } else {
      this.pointerFieldStrength *= 0.85;
    }

    // Subtle pointer cursor change over clickable treasures
    const interactTargets = [...this.tree.clickableObjects, ...this.snowGround.snowmanHitTargets];
    const hits = this.raycaster.intersectObjects(interactTargets, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private onPointerLeave = (): void => {
    this.pointerFieldStrength = 0;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.set(e.clientX, e.clientY);
    this.pointerDownTime = performance.now();
    this.updatePointerNdc(e.clientX, e.clientY);
    this.controls.autoRotate = false;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const moveDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    const holdTime = performance.now() - this.pointerDownTime;

    // Resume gentle auto-rotate after user releases drag
    if (!this.reducedMotion && !this.isIntroPlaying && !this.isFinalePlaying) {
      window.setTimeout(() => {
        if (!this.isIntroPlaying && !this.isFinalePlaying) {
          this.controls.autoRotate = true;
        }
      }, 3200);
    }

    // Ignore drag gestures — only process intentional clicks / taps
    if (moveDist > 9 || holdTime > 420 || this.isIntroPlaying) return;

    this.updatePointerNdc(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    // Detect double-click / double-tap
    const now = performance.now();
    const isDoubleTap =
      now - this.lastTapTime < 340 &&
      Math.hypot(e.clientX - this.lastTapPos.x, e.clientY - this.lastTapPos.y) < 34;
    this.lastTapTime = now;
    this.lastTapPos.set(e.clientX, e.clientY);

    // 1. Check direct clickable objects (crown star, wishes, baubles, snowflakes, gifts, snowman)
    const interactTargets = [...this.tree.clickableObjects, ...this.snowGround.snowmanHitTargets];
    const hits = this.raycaster.intersectObjects(interactTargets, false);
    const firstVisibleHit = hits.find((h) => this.isObjectChainVisible(h.object));

    if (firstVisibleHit) {
      const data = firstVisibleHit.object.userData;
      switch (data.interactType) {
        case 'star':
          this.toggleGalaxyMode();
          return;
        case 'wish':
          if (typeof data.wishId === 'string') {
            this.callbacks.onWishClick(data.wishId);
          }
          return;
        case 'bauble':
          if (data.bauble) {
            this.handleBaubleTap(data.bauble as InteractiveBauble);
          }
          return;
        case 'snowflake':
          if (data.snowflake) {
            this.tree.spinSnowflake(data.snowflake as InteractiveSnowflake);
            this.snowSystem.emitStardustBurst(firstVisibleHit.point, { count: 28, color: '#dceeff', swirl: false });
            this.callbacks.onSnowflakeClick();
          }
          return;
        case 'gift':
          if (data.gift) {
            const gift = data.gift as InteractiveGift;
            const pos = this.tree.openGift(gift);
            this.snowSystem.emitStardustBurst(pos, { count: 65, color: '#ffe49e', swirl: true });
            this.callbacks.onGiftOpen(gift.blessingIndex);
          }
          return;
        case 'snowman':
          this.triggerSnowmanEasterEgg();
          return;
      }
    }

    // 2. Check double-click on tree body → Stardust Vortex Burst!
    if (isDoubleTap) {
      const treeHit = this.raycaster.intersectObject(this.tree.treeCollider, false);
      if (treeHit.length > 0) {
        this.snowSystem.emitStardustBurst(treeHit[0].point, { count: 115, color: '#ffe29c', swirl: true });
        this.callbacks.onTreeDoubleClick();
        return;
      }

      // 3. Double-click on the open night sky → Aurora & Tree Light Symphony (Easter Egg #5)!
      if (this.pointerNdc.y > -0.1) {
        this.toggleAuroraSymphony();
      }
    }
  };

  private isObjectChainVisible(obj: THREE.Object3D): boolean {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (!curr.visible) return false;
      curr = curr.parent;
    }
    return true;
  }

  private handleBaubleTap(bauble: InteractiveBauble): void {
    this.tree.bounceBauble(bauble);
    const wp = new THREE.Vector3();
    bauble.mesh.getWorldPosition(wp);
    this.snowSystem.emitStardustBurst(wp, {
      count: 26,
      color: bauble.colorType === 'crimson' ? '#ff8b97' : '#ffe6a8',
      swirl: false
    });

    this.baubleStreak++;
    if (this.baubleStreakResetTimer !== null) {
      clearTimeout(this.baubleStreakResetTimer);
    }
    this.baubleStreakResetTimer = window.setTimeout(() => {
      this.baubleStreak = 0;
    }, 5500);

    const triggeredMeteor = this.baubleStreak >= 5;
    if (triggeredMeteor) {
      this.baubleStreak = 0;
      this.triggerMeteorShower();
    }
    this.callbacks.onBaubleClick(this.baubleStreak, triggeredMeteor);
  }

  // ==================== EASTER EGGS ====================

  public toggleGalaxyMode(): void {
    this.isGalaxyMode = !this.isGalaxyMode;
    this.tree.pulseCrownStar();
    this.tree.triggerShockwave();

    gsap.to(this.state, {
      galaxyMix: this.isGalaxyMode ? 1.0 : 0.0,
      duration: 2.2,
      ease: 'power2.inOut'
    });

    if (this.scene.fog instanceof THREE.FogExp2) {
      gsap.to(this.scene.fog, {
        density: this.isGalaxyMode ? 0.007 : 0.018,
        duration: 2.0,
        ease: 'power2.inOut'
      });
    }

    this.snowSystem.emitStardustBurst(new THREE.Vector3(0, STAR_Y, 0), {
      count: 90,
      color: this.isGalaxyMode ? '#c8dcff' : '#ffe3a3',
      swirl: true
    });

    this.callbacks.onStarClick(this.isGalaxyMode);
  }

  public triggerMeteorShower(): void {
    this.sky.triggerMeteorShower(16);
  }

  public triggerSnowmanEasterEgg(): void {
    this.snowGround.triggerSnowmanDance();
    const pos = this.snowGround.getSnowmanWorldPosition();
    this.snowSystem.emitStardustBurst(pos, { count: 70, color: '#e0f0ff', swirl: true });
    this.callbacks.onSnowmanClick();
  }

  public toggleAuroraSymphony(forceOn?: boolean): void {
    this.isAuroraManual = forceOn !== undefined ? forceOn : !this.isAuroraManual;

    gsap.to(this.state, {
      auroraBoost: this.isAuroraManual ? 1.0 : 0.0,
      duration: 2.4,
      ease: 'power2.inOut'
    });
    gsap.to(this.tree, {
      symphony: this.isAuroraManual ? 1.0 : 0.0,
      duration: 2.0,
      ease: 'power2.inOut'
    });

    this.callbacks.onAuroraToggle(this.isAuroraManual);
  }

  // ==================== CINEMATIC OPENING DIRECTOR ====================

  public playOpening(shortened = false): void {
    this.killActiveTimelines();
    this.isIntroPlaying = true;
    this.controls.enabled = false;
    this.controls.autoRotate = false;

    const finalPos = this.getDefaultCamPos();

    // Reset scene elements into pitch winter darkness
    this.state.introReveal = 0.0;
    this.state.introSnowOpacity = 0.0;
    this.tree.introGather = 0.0;
    this.tree.revealHeight = 0.0;
    this.tree.spiralClimb = 0.0;
    this.tree.starIntensity = 0.0;
    this.tree.shockwave = 0.0;

    // Position the hero golden spark in darkness
    this.introSparkGroup.visible = true;
    this.introSparkGroup.position.set(-1.8, 2.2, 3.2);
    this.introSparkLight.intensity = 0;
    (this.introSparkSprite.material as THREE.SpriteMaterial).opacity = 0;

    // Intimate close-up starting camera
    this.camera.position.set(0.0, 2.7, 7.6);
    this.controls.target.set(0, 2.7, 0);
    this.camera.lookAt(this.controls.target);

    const speed = shortened || this.reducedMotion ? 0.42 : 1.0;
    const tl = gsap.timeline({
      onComplete: () => {
        this.finishOpeningState();
      }
    });
    this.introTl = tl;

    // Stage 1: Single faint gold starlight awakens in darkness & illuminates falling snow
    tl.call(() => this.callbacks.onIntroCaption(1), [], 0.1)
      .to(this.introSparkLight, { intensity: 4.2, duration: 1.1 * speed, ease: 'power2.out' }, 0)
      .to(this.introSparkSprite.material, { opacity: 1.0, duration: 1.0 * speed, ease: 'power2.out' }, 0)
      .to(this.state, { introSnowOpacity: 0.72, duration: 1.5 * speed, ease: 'power1.inOut' }, 0.35 * speed)
      .to(
        this.introSparkGroup.position,
        { x: 0.9, y: 1.4, z: 1.9, duration: 1.6 * speed, ease: 'sine.inOut' },
        0.2 * speed
      );

    // Stage 2: Fine particles gather inward from void; golden spark spirals upward
    const t2 = 1.65 * speed;
    tl.call(() => this.callbacks.onIntroAudioCue('gather'), [], t2)
      .call(() => this.callbacks.onIntroCaption(2), [], t2 + 0.3 * speed)
      .to(this.state, { introReveal: 0.65, introSnowOpacity: 1.0, duration: 2.0 * speed, ease: 'power2.out' }, t2)
      .to(this.tree, { introGather: 1.0, duration: 2.4 * speed, ease: 'power3.inOut' }, t2)
      .to(this.tree, { revealHeight: 1.2, duration: 2.5 * speed, ease: 'power2.inOut' }, t2 + 0.35 * speed)
      .to(this.tree, { spiralClimb: 1.0, duration: 2.4 * speed, ease: 'power2.inOut' }, t2 + 0.45 * speed)
      .to(
        this.introSparkGroup.position,
        { x: 0, y: STAR_Y, z: 0, duration: 2.4 * speed, ease: 'power2.inOut' },
        t2 + 0.45 * speed
      )
      .to(
        this.controls.target,
        { x: 0, y: 4.5, z: 0, duration: 2.4 * speed, ease: 'power2.inOut' },
        t2 + 0.45 * speed
      )
      .to(
        this.camera.position,
        { x: 2.2, y: 4.6, z: 9.2, duration: 2.5 * speed, ease: 'power2.inOut' },
        t2 + 0.45 * speed
      );

    // Stage 3: Tree-top star ignites, golden shockwave cascades down tree & snow!
    const t3 = 4.65 * speed;
    tl.call(() => {
      this.callbacks.onIntroAudioCue('ignite');
      this.tree.triggerShockwave();
      this.snowSystem.emitStardustBurst(new THREE.Vector3(0, STAR_Y, 0), {
        count: 95,
        color: '#ffe5a8',
        swirl: true
      });
    }, [], t3)
      .to(this.introSparkSprite.material, { opacity: 0, duration: 0.4 * speed }, t3)
      .to(this.introSparkLight, { intensity: 0, duration: 0.4 * speed }, t3)
      .to(this.tree, { starIntensity: 1.0, duration: 0.85 * speed, ease: 'back.out(1.7)' }, t3)
      .to(this.state, { introReveal: 1.0, duration: 1.1 * speed, ease: 'power2.out' }, t3);

    // Stage 4: Camera glides gracefully back to poised wide view + poetic tagline
    const t4 = 5.45 * speed;
    tl.call(() => this.callbacks.onIntroCaption(3), [], t4)
      .to(
        this.camera.position,
        {
          x: finalPos.x,
          y: finalPos.y,
          z: finalPos.z,
          duration: 2.55 * speed,
          ease: 'power3.inOut'
        },
        t4
      )
      .to(
        this.controls.target,
        {
          x: this.heroTarget.x,
          y: this.heroTarget.y,
          z: this.heroTarget.z,
          duration: 2.55 * speed,
          ease: 'power3.inOut'
        },
        t4
      );
  }

  public skipOpening(): void {
    if (!this.isIntroPlaying) return;
    if (this.introTl) {
      this.introTl.kill();
      this.introTl = null;
    }
    this.finishOpeningState();
  }

  private finishOpeningState(): void {
    this.isIntroPlaying = false;
    this.introSparkGroup.visible = false;
    this.state.introReveal = 1.0;
    this.state.introSnowOpacity = 1.0;
    this.tree.introGather = 1.0;
    this.tree.revealHeight = 1.25;
    this.tree.spiralClimb = 1.0;
    this.tree.starIntensity = 1.0;

    const finalPos = this.getDefaultCamPos();
    this.camera.position.copy(finalPos);
    this.controls.target.copy(this.heroTarget);
    this.controls.enabled = true;
    this.controls.autoRotate = !this.reducedMotion;
    this.controls.update();

    this.callbacks.onIntroCaption(0);
    this.callbacks.onIntroComplete();
  }

  // ==================== CHRISTMAS FINALE PERFORMANCE ====================

  public playFinale(): void {
    this.killActiveTimelines();
    this.isIntroPlaying = false;
    this.isFinalePlaying = true;
    this.finaleTitleShown = false;
    this.controls.enabled = false;
    this.controls.autoRotate = false;

    const showTitleOnce = () => {
      if (this.finaleTitleShown) return;
      this.finaleTitleShown = true;
      this.callbacks.onFinaleTitleShow();
    };

    // Guaranteed wall-clock safety trigger so Finale title always appears cleanly even on slow GPUs
    this.finaleTitleFallbackTimer = window.setTimeout(showTitleOnce, 6200);

    // Ensure full scene visibility
    this.state.introReveal = 1.0;
    this.state.introSnowOpacity = 1.0;
    this.tree.introGather = 1.0;
    this.tree.revealHeight = 1.25;
    this.tree.spiralClimb = 1.0;

    const orbitState = { angle: 0.05, radius: this.getDefaultCamPos().z, y: 4.1 };
    const tl = gsap.timeline({
      onComplete: () => {
        showTitleOnce();
        this.isFinalePlaying = false;
        this.controls.enabled = true;
        this.controls.autoRotate = !this.reducedMotion;
        this.snowSystem.setFlurryMode(1.15, 1.0);
        this.callbacks.onFinaleAudioCue('end');
      }
    });
    this.finaleTl = tl;

    // 1. Momentary Hush (0 - 1.2s): lights dim quietly, snow slows
    tl.call(() => {
      this.callbacks.onFinaleAudioCue('hush');
      this.snowSystem.setFlurryMode(0.55, 0.35);
    }, [], 0)
      .to(this.tree, { finaleDim: 1.0, finaleWave: 0.0, starIntensity: 0.25, duration: 1.1, ease: 'power2.inOut' }, 0)
      .to(this.state, { treeGlowMul: 0.35, duration: 1.1, ease: 'power2.inOut' }, 0);

    // 2. Tree lights illuminate tier by tier from base to crown (1.2 - 3.2s)
    tl.to(this.tree, { finaleWave: 1.05, duration: 2.0, ease: 'power2.inOut' }, 1.2)
      .to(this.state, { treeGlowMul: 1.18, duration: 1.8, ease: 'power2.out' }, 1.4);

    // 3. Crown star erupts + golden shockwave + cathedral Christmas bells (3.1s)
    tl.call(() => {
      this.callbacks.onFinaleAudioCue('ignite');
      this.callbacks.onFinaleAudioCue('bells');
      this.tree.triggerShockwave();
      this.tree.pulseCrownStar();
      this.snowSystem.emitStardustBurst(new THREE.Vector3(0, STAR_Y, 0), {
        count: 130,
        color: '#ffe6a3',
        swirl: true
      });
    }, [], 3.1)
      .to(this.tree, { starIntensity: 1.18, finaleDim: 0.0, symphony: 0.5, duration: 1.0, ease: 'power2.out' }, 3.1);

    // 4. Sky blooms with Aurora, Meteor Shower, Fireworks & winter flurry (3.4s)
    tl.call(() => {
      this.callbacks.onFinaleAudioCue('aurora');
      this.callbacks.onFinaleAudioCue('meteor');
      this.sky.triggerMeteorShower(16);
      this.snowSystem.setFlurryMode(1.55, 1.3);
      this.launchFinaleFireworks();
    }, [], 3.4)
      .to(this.state, { auroraBoost: 0.95, galaxyMix: 0.55, duration: 2.0, ease: 'power2.inOut' }, 3.4);

    // 5. Majestic 360-degree cinema orbit around the glowing tree (3.2 - 10.2s)
    tl.to(
      orbitState,
      {
        angle: Math.PI * 2 + 0.05,
        y: 4.9,
        radius: this.getDefaultCamPos().z * 0.95,
        duration: 7.0,
        ease: 'power1.inOut',
        onUpdate: () => {
          this.camera.position.set(
            Math.sin(orbitState.angle) * orbitState.radius,
            orbitState.y + Math.sin(orbitState.angle * 2) * 0.4,
            Math.cos(orbitState.angle) * orbitState.radius
          );
          this.controls.target.copy(this.heroTarget);
          this.camera.lookAt(this.heroTarget);
        }
      },
      3.2
    );

    // 6. Reveal "Merry Christmas!" poetry overlay (5.8s)
    tl.call(showTitleOnce, [], 5.8);

    // Settle gracefully into celebratory glowing state
    tl.to(this.tree, { starIntensity: 1.12, symphony: 0.3, duration: 1.6 }, 8.8)
      .to(this.state, { treeGlowMul: 1.12, duration: 1.6 }, 8.8);
  }

  private launchFinaleFireworks(): void {
    this.clearFireworkTimers();
    const timings = [0, 750, 1450, 2250, 3100, 3950, 4800, 5700, 6600];
    timings.forEach((ms) => {
      const id = window.setTimeout(() => {
        this.sky.spawnFirework();
        this.callbacks.onFinaleAudioCue('firework');
      }, ms);
      this.fireworkIntervals.push(id);
    });
  }

  private clearFireworkTimers(): void {
    this.fireworkIntervals.forEach((id) => clearTimeout(id));
    this.fireworkIntervals = [];
  }

  private killActiveTimelines(): void {
    if (this.introTl) {
      this.introTl.kill();
      this.introTl = null;
    }
    if (this.finaleTl) {
      this.finaleTl.kill();
      this.finaleTl = null;
    }
    this.clearFireworkTimers();
    if (this.finaleTitleFallbackTimer !== null) {
      clearTimeout(this.finaleTitleFallbackTimer);
      this.finaleTitleFallbackTimer = null;
    }
  }

  // ==================== WISHES, GROWTH & QUALITY ====================

  public loadSavedWishes(wishes: SavedWish[]): void {
    wishes.forEach((w) => this.tree.addWishOrnament(w));
  }

  public launchNewWish(wish: SavedWish, onLand?: () => void): void {
    // Launch from a warm foreground point near the camera's view
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const startPos = this.camera.position.clone().addScaledVector(forward, 3.6);
    startPos.y -= 0.7;

    this.tree.addWishOrnament(wish, startPos, (landedPos) => {
      this.snowSystem.emitStardustBurst(landedPos, { count: 70, color: '#ffe59f', swirl: true });
      onLand?.();
    });
  }

  public removeWish(wishId: string): void {
    this.tree.removeWishOrnament(wishId);
  }

  public applyGrowthState(growth: DailyGrowthState): void {
    this.growth = growth;
    this.tree.applyGrowthState(growth);
  }

  public setQuality(tier: QualityTier): void {
    if (this.preset.tier === tier) return;
    this.preset = QUALITY_PRESETS[tier];
    const pr = Math.min(window.devicePixelRatio || 1, this.preset.maxPixelRatio);
    this.renderer.setPixelRatio(pr);
    this.setupPostProcessing();
    this.sky.setPixelRatio(pr);
    this.snowSystem.setPixelRatio(pr);
    this.tree.setPixelRatio(pr);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (!paused) {
      this.clock.getDelta(); // flush large delta accumulated while tab was hidden
    }
  }

  /**
   * Renders one crisp synchronous frame and returns the WebGL canvas for Greeting Card compositing.
   */
  public captureSnapshot(): HTMLCanvasElement {
    this.renderFrame();
    return this.renderer.domElement;
  }

  private renderFrame(): void {
    if (this.composer && this.preset.enableBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate);
    if (this.isPaused) return;

    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += delta;

    // FPS telemetry
    this.fpsFrames++;
    this.fpsAccum += delta;
    if (this.fpsAccum >= 0.6) {
      const fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.callbacks.onFpsUpdate?.(fps);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Smooth mouse parallax & breeze
    const targetPx = Math.abs(this.pointerNdc.x) <= 1 ? this.pointerNdc.x : 0;
    const targetPy = Math.abs(this.pointerNdc.y) <= 1 ? this.pointerNdc.y : 0;
    this.pointerSmooth.x += (targetPx - this.pointerSmooth.x) * Math.min(1, delta * 3.0);
    this.pointerSmooth.y += (targetPy - this.pointerSmooth.y) * Math.min(1, delta * 3.0);

    // Subtle living camera parallax when user is idle
    if (!this.isIntroPlaying && !this.isFinalePlaying) {
      this.controls.update();
      if (!this.reducedMotion) {
        this.controls.target.x = THREE.MathUtils.lerp(
          this.controls.target.x,
          this.heroTarget.x + this.pointerSmooth.x * 0.28,
          delta * 2.5
        );
        this.controls.target.y = THREE.MathUtils.lerp(
          this.controls.target.y,
          this.heroTarget.y + this.pointerSmooth.y * 0.16,
          delta * 2.5
        );
      }
    }

    // Decay pointer turbulence smoothly
    this.pointerFieldStrength = Math.max(0, this.pointerFieldStrength - delta * 1.4);
    this.tree.setPointerField(this.pointerWorld, this.pointerFieldStrength);

    // Combine ambient daily aurora with interactive/finale aurora boost
    const effectiveAurora = Math.min(1.35, this.growth.auroraAmbient + this.state.auroraBoost);
    const effectiveTreeGlow =
      this.growth.snowBounceGlow *
      this.state.treeGlowMul *
      THREE.MathUtils.smoothstep(this.tree.revealHeight, 0.15, 1.0);

    // Update all world layers
    this.sky.update(this.elapsed, delta, this.state.galaxyMix, effectiveAurora, this.state.introReveal);
    this.snowGround.update(
      this.elapsed,
      effectiveTreeGlow,
      this.tree.shockwave,
      effectiveAurora,
      this.state.introReveal
    );
    this.snowSystem.update(
      this.elapsed,
      delta,
      this.pointerSmooth.x * 0.7,
      this.state.introSnowOpacity
    );
    this.tree.update(this.elapsed, this.camera);

    // Intro spark subtle shimmer while active
    if (this.introSparkGroup.visible) {
      const s = 1.15 + 0.18 * Math.sin(this.elapsed * 7.0);
      this.introSparkSprite.scale.set(s, s, 1);
    }

    this.renderFrame();
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.killActiveTimelines();
    if (this.baubleStreakResetTimer !== null) clearTimeout(this.baubleStreakResetTimer);

    window.removeEventListener('resize', this.onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);

    this.controls.dispose();
    this.sky.dispose();
    this.snowGround.dispose();
    this.snowSystem.dispose();
    this.tree.dispose();
    this.introSparkTex.dispose();
    (this.introSparkSprite.material as THREE.Material).dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}

export { TREE_BASE_Y, TREE_HEIGHT };
