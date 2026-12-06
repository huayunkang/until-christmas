// ============================================================================
// CUSTOM GLSL SHADERS FOR UNTIL CHRISTMAS
// Calibrated for rich midnight deep-blue contrast, luminous champagne gold,
// vivid aurora curtains, crisp optical star spikes & velvety snow reflections
// ============================================================================

export const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAuroraIntensity;
  uniform float uGalaxyMix;
  uniform float uIntroReveal;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = clamp(dir.y, -0.2, 1.0);

    // Rich velvety midnight indigo-navy cinema gradient (no washed-out grey)
    vec3 zenithCol = vec3(0.004, 0.009, 0.028);
    vec3 midCol = vec3(0.012, 0.028, 0.074);
    vec3 horizonCol = vec3(0.026, 0.056, 0.128);

    vec3 col = mix(horizonCol, midCol, smoothstep(-0.02, 0.24, y));
    col = mix(col, zenithCol, smoothstep(0.22, 0.78, y));

    // Distant softly layered snow-mountain silhouette along the horizon for atmospheric depth
    float az = atan(dir.z, dir.x);
    float ridgeBack = 0.055 + 0.032 * sin(az * 3.0 + 0.4) + 0.018 * sin(az * 7.0 - 1.2) + 0.008 * sin(az * 15.0);
    float ridgeFront = 0.028 + 0.02 * sin(az * 4.0 + 2.1) + 0.012 * cos(az * 9.0 + 0.8);
    float backMask = 1.0 - smoothstep(ridgeBack - 0.004, ridgeBack + 0.006, y);
    float frontMask = 1.0 - smoothstep(ridgeFront - 0.003, ridgeFront + 0.005, y);

    // Subtle icy moonlight glow just behind the horizon ridge
    float horizonGlow = exp(-abs(y - ridgeBack) * 14.0) * 0.16;
    col += vec3(0.06, 0.12, 0.25) * horizonGlow;

    // Cosmic Milky Way Nebula band (seamless, deep jewel contrast — never triggers bloom washout)
    vec3 galDir = normalize(vec3(dir.x * 0.72 + dir.z * 0.69, dir.y * 0.86 - dir.x * 0.34, dir.z));
    float bandDist = abs(galDir.y - 0.16 + sin(galDir.x * 2.5) * 0.15);
    float bandMask = exp(-bandDist * bandDist * 12.0) * smoothstep(0.05, 0.24, y);
    vec2 nebUv = vec2(galDir.x * 2.4 + galDir.z * 1.9, galDir.y * 4.0);
    float neb1 = fbm(nebUv + vec2(uTime * 0.01, 0.0));
    float neb2 = fbm(nebUv * 2.3 - vec2(uTime * 0.014, 1.4));
    vec3 milkyColor = mix(vec3(0.08, 0.15, 0.42), vec3(0.42, 0.31, 0.18), neb2);
    milkyColor = mix(milkyColor, vec3(0.28, 0.14, 0.44), smoothstep(0.44, 0.85, neb1));
    float galaxyStrength = mix(0.06, 0.52, uGalaxyMix);
    col += milkyColor * bandMask * (0.35 + neb1 * 0.85) * galaxyStrength;

    // Seamless Aurora Borealis flowing curtains (periodic 3D dir.xz coords -> zero 360° seam, stays crisp below bloom threshold)
    if (uAuroraIntensity > 0.01 && y > 0.03) {
      vec2 pRing = vec2(cos(az), sin(az));
      float n1 = fbm(pRing * 1.85 + vec2(uTime * 0.055, -uTime * 0.035));
      float n2 = fbm(pRing * 2.45 - vec2(uTime * 0.045, uTime * 0.04) + 3.7);

      float waveA = sin(az * 2.0 + uTime * 0.22 + n1 * 3.2);
      float waveB = cos(az * 3.0 - uTime * 0.17 + n2 * 2.8);

      float bandA = exp(-pow((y - (0.27 + waveA * 0.075)) * 10.5, 2.0));
      float bandB = exp(-pow((y - (0.38 + waveB * 0.085)) * 9.0, 2.0));

      float curtainRays = 0.45 + 0.55 * fbm(vec2(pRing.x * 5.5 + uTime * 0.12, pRing.y * 5.5 + y * 2.2));
      float verticalStreaks = 0.65 + 0.35 * sin((pRing.x * 14.0 - pRing.y * 11.0) + uTime * 0.6 + n1 * 4.0);
      float skyFade = smoothstep(0.06, 0.18, y) * smoothstep(0.72, 0.32, y);

      vec3 emerald = mix(vec3(0.03, 0.52, 0.42), vec3(0.32, 0.56, 0.36), smoothstep(0.18, 0.42, y));
      vec3 royalViolet = mix(vec3(0.08, 0.36, 0.58), vec3(0.38, 0.16, 0.56), smoothstep(0.24, 0.52, y));

      vec3 aurora = (emerald * bandA + royalViolet * bandB * 0.78) * curtainRays * verticalStreaks * skyFade;
      col += aurora * min(1.05, uAuroraIntensity) * 0.68;
    }

    // Clamp sky safely below bloom threshold so the midnight sky never turns into white fog
    col = min(col, vec3(0.58, 0.64, 0.72));

    // Apply distant misty ridges in front of sky & aurora
    col = mix(col, vec3(0.014, 0.03, 0.072), backMask * 0.88);
    col = mix(col, vec3(0.01, 0.022, 0.054), frontMask * 0.94);

    // Intro fade-in from pure midnight void
    col *= mix(0.12, 1.0, uIntroReveal);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const FOLIAGE_PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uIntroGather;
  uniform float uRevealHeight;
  uniform float uShockwave;
  uniform float uSymphony;
  uniform float uFinaleWave;
  uniform vec3 uPointerWorld;
  uniform float uPointerStrength;
  uniform float uReducedMotion;

  attribute vec3 aScatterPos;
  attribute float aSize;
  attribute float aPhase;
  attribute float aHeightNorm;
  attribute float aKind; // 0: pine foliage, 1: frost tip, 2: warm gold ember

  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  void main() {
    float motionScale = mix(1.0, 0.25, uReducedMotion);

    // Smooth gathering from dark void during intro with swirling helix drift
    float localGather = smoothstep(aHeightNorm * 0.45, aHeightNorm * 0.45 + 0.55, uIntroGather);
    float swirlAngle = (1.0 - localGather) * (3.2 + aPhase * 0.8);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    vec3 scattered = aScatterPos;
    scattered.xz = mat2(cs, -sn, sn, cs) * scattered.xz;

    vec3 pos = mix(scattered, position, localGather);

    // Subtle living wind sway
    float wind = sin(uTime * 0.9 + pos.y * 0.8 + aPhase) * 0.022 * motionScale;
    pos.x += wind * (0.4 + aHeightNorm * 0.6);
    pos.z += cos(uTime * 0.75 + pos.x + aPhase) * 0.016 * motionScale;

    // Interactive 3D pointer turbulence field
    if (uPointerStrength > 0.01 && localGather > 0.85) {
      vec3 toParticle = pos - uPointerWorld;
      float dist = length(toParticle);
      float influence = exp(-dist * dist * 0.68) * uPointerStrength * motionScale;
      vec3 swirl = normalize(vec3(-toParticle.z, 0.45, toParticle.x) + 0.0001);
      pos += (normalize(toParticle + 0.0001) * 0.22 + swirl * 0.18) * influence;
    }

    // Shockwave pulse traveling top -> bottom when crown star ignites
    float wavePos = 1.05 - uShockwave * 1.25;
    float shockRing = exp(-pow((aHeightNorm - wavePos) * 9.0, 2.0)) * step(0.001, uShockwave) * (1.0 - smoothstep(0.85, 1.0, uShockwave));
    pos.xz *= (1.0 + shockRing * 0.03);

    // Rich deep emerald pine + cool frosted silver-blue tips + refined champagne embers
    vec3 pineDeep = vec3(0.026, 0.115, 0.095);
    vec3 pineMid = vec3(0.058, 0.205, 0.155);
    vec3 frostCol = vec3(0.54, 0.68, 0.84);
    vec3 goldCol = vec3(0.95, 0.76, 0.42);

    vec3 baseCol = mix(pineDeep, pineMid, fract(aPhase * 1.7));
    if (aKind > 0.5 && aKind < 1.5) {
      baseCol = mix(pineMid, frostCol, 0.58);
    } else if (aKind >= 1.5) {
      baseCol = mix(vec3(0.86, 0.62, 0.26), goldCol, 0.5 + 0.5 * sin(uTime * 2.1 + aPhase));
    }

    float twinkle = 0.78 + 0.22 * sin(uTime * (1.8 + fract(aPhase) * 2.2) + aPhase * 6.2831);
    vec3 shockCol = vec3(0.96, 0.82, 0.52) * shockRing * 0.85;

    // Aurora symphony harmonic color ripple (restrained to prevent whiteout)
    float symWave = (0.5 + 0.5 * sin(aHeightNorm * 10.0 - uTime * 3.2 + aPhase)) * uSymphony;
    vec3 symTint = mix(vec3(0.18, 0.62, 0.54), vec3(0.82, 0.66, 0.36), aHeightNorm) * symWave * 0.24;

    // Finale bottom-to-top golden warmth (controlled saturation)
    float finaleBoost = smoothstep(aHeightNorm - 0.12, aHeightNorm + 0.05, uFinaleWave) * step(0.01, uFinaleWave);
    vec3 finaleTint = vec3(0.85, 0.68, 0.36) * finaleBoost * 0.14;

    vColor = baseCol * twinkle + shockCol + symTint + finaleTint;
    vKind = aKind;

    float heightMask = smoothstep(aHeightNorm - 0.18, aHeightNorm + 0.04, uRevealHeight);
    vAlpha = mix(0.24, 0.78, localGather) * heightMask;
    if (aKind >= 1.5) {
      vAlpha *= (0.68 + 0.32 * twinkle);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float sizePulse = 1.0 + shockRing * 0.4 + symWave * 0.14;
    gl_PointSize = clamp(aSize * sizePulse * uPixelRatio * (15.5 / -mvPos.z), 1.4, 32.0);
  }
`;

export const FOLIAGE_PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float softDisc = smoothstep(0.5, 0.12, d);
    float hotCore = exp(-d * d * 28.0);
    float alpha = (vKind >= 1.5 ? (softDisc * 0.42 + hotCore * 0.85) : softDisc * 0.52) * vAlpha;

    vec3 col = vColor + (vKind >= 1.5 ? vec3(0.95, 0.86, 0.65) * hotCore * 0.28 : vec3(0.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

export const FAIRY_LIGHT_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uDensityCutoff;
  uniform float uRevealHeight;
  uniform float uShockwave;
  uniform float uSymphony;
  uniform float uFinaleWave;
  uniform float uFinaleDim;
  uniform vec3 uPointerWorld;
  uniform float uPointerStrength;

  attribute float aOrder;
  attribute float aPhase;
  attribute float aSize;
  attribute float aHeightNorm;
  attribute vec3 aLightColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;

    if (uPointerStrength > 0.01) {
      vec3 diff = pos - uPointerWorld;
      float d = length(diff);
      float push = exp(-d * d * 0.9) * uPointerStrength;
      pos += normalize(diff + 0.0001) * push * 0.15;
    }

    float dayVis = smoothstep(aOrder - 0.04, aOrder + 0.04, uDensityCutoff);
    float introVis = smoothstep(aHeightNorm - 0.08, aHeightNorm + 0.03, uRevealHeight);

    float breath = 0.62 + 0.38 * sin(uTime * (1.4 + fract(aPhase) * 1.8) + aPhase * 6.2831);
    float sparkle = pow(0.5 + 0.5 * sin(uTime * 4.2 + aPhase * 19.7), 7.0) * 0.55;

    float wavePos = 1.05 - uShockwave * 1.25;
    float shock = exp(-pow((aHeightNorm - wavePos) * 8.0, 2.0)) * step(0.001, uShockwave) * (1.0 - smoothstep(0.85, 1.0, uShockwave));

    float sym = (0.5 + 0.5 * sin(aHeightNorm * 12.0 - uTime * 3.8 + aPhase * 3.0)) * uSymphony;
    vec3 symColor = mix(vec3(0.32, 0.88, 0.76), vec3(1.0, 0.84, 0.48), 0.5 + 0.5 * sin(uTime + aPhase));

    float finaleBoost = 1.0;
    if (uFinaleDim > 0.001) {
      float tierLit = smoothstep(aHeightNorm - 0.08, aHeightNorm + 0.04, uFinaleWave);
      finaleBoost = mix(1.0, mix(0.06, 1.22, tierLit), uFinaleDim);
    }

    vec3 finalCol = mix(aLightColor, symColor, sym * 0.52);
    finalCol *= (breath + sparkle + shock * 0.9) * finaleBoost;

    vColor = finalCol;
    vAlpha = dayVis * introVis;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float scale = aSize * (0.82 + 0.22 * breath + sparkle * 0.35 + shock * 0.5);
    gl_PointSize = clamp(scale * uPixelRatio * (22.0 / -mvPos.z), 0.0, 48.0) * step(0.02, vAlpha);
  }
`;

export const FAIRY_LIGHT_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5 || vAlpha < 0.01) discard;

    float core = exp(-d * d * 42.0);
    float halo = exp(-d * d * 9.5) * 0.48;
    float crossGlint = (exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 10.0) + exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 10.0)) * 0.18;

    float intensity = core + halo + crossGlint;
    vec3 col = vColor * intensity + vec3(1.0, 0.94, 0.82) * core * 0.5;
    float alpha = clamp(intensity * vAlpha * 0.92, 0.0, 1.0);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const SPIRAL_RIBBON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const SPIRAL_RIBBON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uClimbProgress;
  uniform float uIntensity;
  uniform float uSymphony;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float t = vUv.x;
    if (t > uClimbProgress) discard;

    float headDist = uClimbProgress - t;
    float headGlow = exp(-headDist * 28.0) * step(uClimbProgress, 0.995) * 1.8;

    float endFade = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.92, t);

    float flow1 = 0.5 + 0.5 * sin(t * 26.0 - uTime * 2.4);
    float flow2 = pow(0.5 + 0.5 * sin(t * 52.0 - uTime * 3.8), 5.0) * 0.72;

    float core = 0.35 + 0.65 * abs(dot(normalize(vNormal), normalize(vViewDir)));

    vec3 col = mix(uColorA, uColorB, t);
    col = mix(col, vec3(0.45, 0.88, 0.8), uSymphony * 0.35 * (0.5 + 0.5 * sin(t * 14.0 - uTime * 3.0)));
    col *= (0.55 + flow1 * 0.45 + flow2 + headGlow) * min(1.05, uIntensity) * (0.55 + 0.45 * core);

    float alpha = clamp((0.24 + 0.48 * core + flow2 * 0.32 + headGlow * 0.55) * endFade * min(0.92, uIntensity), 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const SNOW_GROUND_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vDist;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vDist = length(wp.xz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SNOW_GROUND_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uTreeGlow;
  uniform float uShockwave;
  uniform float uAuroraIntensity;
  uniform float uIntroReveal;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vDist;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Deep moonlit winter snow (preserves dark midnight atmosphere!)
    vec3 shadowSnow = vec3(0.016, 0.034, 0.082);
    vec3 litSnow = vec3(0.068, 0.118, 0.215);

    vec3 moonDir = normalize(vec3(-0.45, 0.65, -0.55));
    float moonNdl = max(0.0, dot(N, moonDir));
    vec3 col = mix(shadowSnow, litSnow, 0.28 + 0.72 * moonNdl);

    // Warm champagne-gold pool of light reflecting off the snow beneath the tree
    float treePool = exp(-vDist * vDist * 0.065);
    float treeCore = exp(-vDist * vDist * 0.26);
    float shimmer = 0.93 + 0.07 * sin(uTime * 1.7 + vDist * 1.2);
    vec3 warmBounce = vec3(0.92, 0.66, 0.3) * (treePool * 0.34 + treeCore * 0.38) * min(1.15, uTreeGlow) * shimmer;
    col += warmBounce;

    // Subtle icy glaze fresnel reflection of aurora & warm tree glow
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.4);
    vec3 envReflect = mix(vec3(0.07, 0.14, 0.29), vec3(0.18, 0.68, 0.58), clamp(uAuroraIntensity * 0.55, 0.0, 0.85));
    envReflect += vec3(0.9, 0.68, 0.34) * treePool * 0.42 * min(1.15, uTreeGlow);
    col += envReflect * fresnel * 0.32;

    // Crisp view-dependent crystalline snow micro-sparkles
    vec2 cell = floor(vWorldPos.xz * 7.5);
    float rnd = hash21(cell);
    vec2 local = fract(vWorldPos.xz * 7.5) - 0.5;
    float dotDist = length(local);
    float glintAngle = sin(dot(V.xz, vec2(rnd * 17.0, (1.0 - rnd) * 19.0)) * 5.0 + uTime * 0.9 + rnd * 25.0);
    float sparkle = smoothstep(0.94, 0.998, glintAngle) * smoothstep(0.28, 0.03, dotDist) * exp(-vDist * 0.075);
    vec3 sparkleCol = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.86, 0.58), treePool);
    col += sparkleCol * sparkle * 1.15;

    // Expanding golden shockwave ring on snow
    float ringRadius = uShockwave * 17.0;
    float ring = exp(-pow((vDist - ringRadius) * 0.85, 2.0)) * step(0.001, uShockwave) * (1.0 - smoothstep(0.65, 1.0, uShockwave));
    col += vec3(0.98, 0.82, 0.48) * ring * 0.72;

    // Seamless blend into midnight horizon
    float fogFactor = smoothstep(9.5, 32.0, vDist);
    vec3 fogCol = vec3(0.011, 0.024, 0.058);
    col = mix(col, fogCol, fogFactor);

    col *= mix(0.08, 1.0, uIntroReveal);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const SNOWFALL_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSpeed;
  uniform float uWindX;
  uniform float uOpacity;
  uniform float uBoundsY;
  uniform float uAreaRadius;
  uniform float uPointScale;

  attribute float aPhase;
  attribute float aSize;
  attribute float aSpeedMul;

  varying float vAlpha;
  varying float vPhase;

  void main() {
    vec3 pos = position;
    float fall = uTime * uSpeed * aSpeedMul;
    pos.y = mod(pos.y - fall, uBoundsY) - 0.5;

    pos.x += sin(uTime * 0.42 + aPhase * 6.2831 + pos.y * 0.35) * 0.65 + uWindX * 1.1;
    pos.z += cos(uTime * 0.36 + aPhase * 4.13 + pos.y * 0.28) * 0.55;

    pos.x = mod(pos.x + uAreaRadius, uAreaRadius * 2.0) - uAreaRadius;
    pos.z = mod(pos.z + uAreaRadius, uAreaRadius * 2.0) - uAreaRadius;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float depth = -mvPos.z;
    float nearFade = smoothstep(1.5, 3.6, depth);
    float topFade = smoothstep(uBoundsY - 0.5, uBoundsY - 2.4, pos.y);
    float botFade = smoothstep(-0.3, 1.0, pos.y);

    vAlpha = uOpacity * nearFade * topFade * botFade;
    vPhase = aPhase;

    gl_PointSize = clamp(aSize * uPointScale * uPixelRatio * (16.5 / max(depth, 1.0)), 1.4, 46.0);
  }
`;

export const SNOWFALL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uSoftness;
  varying float vAlpha;
  varying float vPhase;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5 || vAlpha < 0.01) discard;

    float disc = smoothstep(0.5, uSoftness, d);
    float core = exp(-d * d * 14.0) * 0.25;
    vec3 snowCol = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.97, 0.92), fract(vPhase * 3.7));
    gl_FragColor = vec4(snowCol, (disc * 0.72 + core) * vAlpha);
  }
`;

export const STAR_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const STAR_HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Delicate crisp 4-point & 8-point cinema optical star diffraction spikes (no cotton-ball blowout!)
    float angle = uTime * 0.12;
    float cs = cos(angle);
    float sn = sin(angle);
    vec2 rp = mat2(cs, -sn, sn, cs) * p;

    float rayMain =
      exp(-abs(rp.x) * 28.0) * exp(-abs(rp.y) * 2.6) +
      exp(-abs(rp.y) * 28.0) * exp(-abs(rp.x) * 2.6);
    vec2 dp = mat2(0.7071, -0.7071, 0.7071, 0.7071) * rp;
    float rayDiag = (
      exp(-abs(dp.x) * 34.0) * exp(-abs(dp.y) * 4.8) +
      exp(-abs(dp.y) * 34.0) * exp(-abs(dp.x) * 4.8)
    ) * 0.42;

    float innerGlow = exp(-r * r * 12.0) * 0.55;
    float outerHalo = exp(-r * r * 4.2) * 0.22;
    float pulse = 0.93 + 0.07 * sin(uTime * 2.4);

    float lum = (innerGlow + outerHalo + (rayMain + rayDiag) * 0.62) * pulse * min(1.25, uIntensity) * smoothstep(1.0, 0.12, r);
    vec3 col = mix(vec3(0.98, 0.78, 0.42), vec3(1.0, 0.95, 0.84), clamp(innerGlow + rayMain * 0.45, 0.0, 1.0));

    gl_FragColor = vec4(col * lum, clamp(lum * 0.85, 0.0, 0.92));
  }
`;
