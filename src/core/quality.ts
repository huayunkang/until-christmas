export type QualityTier = 'low' | 'medium' | 'high';

export interface QualityPreset {
  tier: QualityTier;
  maxPixelRatio: number;
  foliageParticles: number;
  fairyLights: number;
  stardustCount: number;
  snowNear: number;
  snowMid: number;
  snowFar: number;
  skyStars: number;
  pineClusters: number;
  enableBloom: boolean;
  bloomStrength: number;
  enableAntialias: boolean;
  shadowEnabled: boolean;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  low: {
    tier: 'low',
    maxPixelRatio: 1.25,
    foliageParticles: 5200,
    fairyLights: 190,
    stardustCount: 420,
    snowNear: 65,
    snowMid: 240,
    snowFar: 420,
    skyStars: 950,
    pineClusters: 280,
    enableBloom: false,
    bloomStrength: 0.45,
    enableAntialias: false,
    shadowEnabled: false
  },
  medium: {
    tier: 'medium',
    maxPixelRatio: 1.65,
    foliageParticles: 11000,
    fairyLights: 320,
    stardustCount: 850,
    snowNear: 110,
    snowMid: 420,
    snowFar: 750,
    skyStars: 1600,
    pineClusters: 460,
    enableBloom: true,
    bloomStrength: 0.58,
    enableAntialias: true,
    shadowEnabled: false
  },
  high: {
    tier: 'high',
    maxPixelRatio: 2.0,
    foliageParticles: 18500,
    fairyLights: 480,
    stardustCount: 1400,
    snowNear: 150,
    snowMid: 650,
    snowFar: 1150,
    skyStars: 2400,
    pineClusters: 680,
    enableBloom: true,
    bloomStrength: 0.68,
    enableAntialias: true,
    shadowEnabled: true
  }
};

export function detectInitialQuality(): QualityTier {
  const saved = localStorage.getItem('until-christmas-quality');
  if (saved === 'low' || saved === 'medium' || saved === 'high') {
    return saved;
  }

  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;

  if (isMobile) {
    return cores >= 6 && deviceMemory >= 4 ? 'medium' : 'low';
  }
  if (cores >= 6 && deviceMemory >= 8) {
    return 'high';
  }
  return 'medium';
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}
