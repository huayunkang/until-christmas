import * as THREE from 'three';

export const TREE_BASE_Y = 0.96;
export const TREE_HEIGHT = 6.55;
export const TREE_TOP_Y = TREE_BASE_Y + TREE_HEIGHT; // 7.51
export const STAR_Y = TREE_TOP_Y + 0.36; // 7.87
export const TREE_MAX_RADIUS = 2.48;

/**
 * Returns the organic, scalloped, multi-whorl radius of the Christmas tree at
 * normalized height h in [0, 1] and azimuthal angle theta in [0, 2*PI].
 * Layered natural bough whorls, graceful concave upper spire, full lower skirt,
 * and azimuthal branch asymmetry ensure sculptural depth from all 360 degrees.
 */
export function getOrganicTreeRadius(h: number, theta: number): number {
  const clampedH = Math.max(0, Math.min(1, h));

  // Graceful evergreen profile: fuller base tapering smoothly to a refined spire
  const baseEnvelope = Math.pow(1.0 - clampedH, 0.92) * TREE_MAX_RADIUS;

  // Soft lower skirt swell around h = 0.05..0.22
  const skirtFlare = Math.sin(Math.min(1, clampedH * 4.8) * Math.PI) * 0.16 * (1.0 - clampedH);

  // 11 sculpted bough whorls with subtle natural undulation
  const tiers = 11.0;
  const tierPos = clampedH * tiers;
  const tierFract = tierPos - Math.floor(tierPos);
  const tierProfile = Math.pow(1.0 - tierFract, 0.7) * Math.sin(tierFract * Math.PI);
  const tierUndulation = (tierProfile - 0.3) * 0.26 * (1.0 - clampedH * 0.74);

  // Organic azimuthal branch lobes
  const tierIndex = Math.floor(tierPos);
  const lobeCount = 7 - Math.floor(clampedH * 2);
  const lobePhase = tierIndex * 1.18;
  const branchLobe =
    (Math.cos(theta * lobeCount + lobePhase) * 0.5 + 0.5) * 0.19 * (1.0 - clampedH * 0.7) +
    Math.sin(theta * 3.0 - clampedH * 4.2) * 0.06 * (1.0 - clampedH * 0.55);

  return Math.max(0.05, baseEnvelope + skirtFlare + tierUndulation + branchLobe);
}

/**
 * Computes gentle downward droop near outer branch tips.
 */
export function getBoughDroop(h: number, radialNorm: number): number {
  const outer = Math.pow(Math.max(0, radialNorm), 1.75);
  return -outer * 0.26 * (1.0 - h * 0.7);
}

/**
 * Samples a 3D point on or slightly outside the organic tree canopy.
 */
export function sampleTreePoint(h: number, theta: number, radialFactor = 1.0): THREE.Vector3 {
  const r = getOrganicTreeRadius(h, theta) * radialFactor;
  const droop = getBoughDroop(h, radialFactor);
  const y = TREE_BASE_Y + h * TREE_HEIGHT + droop;
  return new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
}
