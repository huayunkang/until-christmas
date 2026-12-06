import * as THREE from 'three';
import gsap from 'gsap';
import { SNOW_GROUND_VERTEX_SHADER, SNOW_GROUND_FRAGMENT_SHADER } from './shaders';

export class SnowGround {
  public readonly group = new THREE.Group();
  public readonly snowmanGroup = new THREE.Group();
  public readonly snowmanHitTargets: THREE.Object3D[] = [];
  public readonly uniforms: {
    uTime: { value: number };
    uTreeGlow: { value: number };
    uShockwave: { value: number };
    uAuroraIntensity: { value: number };
    uIntroReveal: { value: number };
  };

  private groundMesh: THREE.Mesh;
  private lanternLight: THREE.PointLight;
  private lanternGlowMat: THREE.MeshBasicMaterial;
  private leftArm: THREE.Object3D;
  private rightArm: THREE.Object3D;
  private snowmanHead: THREE.Object3D;
  private isDancing = false;
  private distantTrees: THREE.InstancedMesh;

  constructor() {
    this.uniforms = {
      uTime: { value: 0 },
      uTreeGlow: { value: 0.85 },
      uShockwave: { value: 0 },
      uAuroraIntensity: { value: 0.1 },
      uIntroReveal: { value: 1.0 }
    };

    // 1. Gently undulating sculpted winter snow terrain
    const geo = new THREE.CircleGeometry(36, 96);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      // Keep center clearing smooth under the tree & gifts, gentle snowdrifts farther out
      const driftMask = THREE.MathUtils.smoothstep(dist, 2.2, 11.0);
      const h =
        (Math.sin(x * 0.24) * Math.cos(z * 0.22) * 0.42 +
          Math.sin(x * 0.65 + z * 0.45) * 0.14) *
          driftMask +
        Math.max(0, (dist - 12) * 0.045);
      // Slight gentle mound directly under the tree trunk
      const mound = Math.exp(-dist * dist * 0.25) * 0.12;
      pos.setY(i, h + mound);
    }
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      vertexShader: SNOW_GROUND_VERTEX_SHADER,
      fragmentShader: SNOW_GROUND_FRAGMENT_SHADER,
      uniforms: this.uniforms
    });
    this.groundMesh = new THREE.Mesh(geo, mat);
    this.groundMesh.receiveShadow = true;
    this.group.add(this.groundMesh);

    // 2. Clean open snow horizon (distant mountain ridges live seamlessly in SKY_FRAGMENT_SHADER)
    this.distantTrees = this.buildDistantForest();
    this.distantTrees.visible = false;
    this.group.add(this.distantTrees);

    // 3. Hidden Miniature Snowman holding a warm golden lantern (Easter Egg #4)
    const { lanternLight, lanternGlowMat, leftArm, rightArm, head } = this.buildSnowman();
    this.lanternLight = lanternLight;
    this.lanternGlowMat = lanternGlowMat;
    this.leftArm = leftArm;
    this.rightArm = rightArm;
    this.snowmanHead = head;
    this.group.add(this.snowmanGroup);
  }

  private buildDistantForest(): THREE.InstancedMesh {
    // Low, soft, fog-dissolved far-horizon pine silhouette pushed far back (radius 25-33)
    // so the hero Christmas tree stands majestically unobstructed in the night sky!
    const count = 48;
    const coneGeo = new THREE.ConeGeometry(0.95, 2.2, 6);
    coneGeo.translate(0, 1.05, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x071429,
      roughness: 0.98,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      fog: true
    });

    const mesh = new THREE.InstancedMesh(coneGeo, mat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.sin(i * 12.7) * 0.09;
      const radius = 25.5 + Math.abs(Math.sin(i * 4.3)) * 7.5;
      const scaleH = 0.65 + Math.abs(Math.cos(i * 7.1)) * 0.85;
      const scaleW = 0.8 + Math.abs(Math.sin(i * 3.9)) * 0.5;

      dummy.position.set(Math.cos(angle) * radius, 0.35, Math.sin(angle) * radius);
      dummy.scale.set(scaleW, scaleH, scaleW);
      dummy.rotation.y = i * 1.4;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }

  private buildSnowman() {
    // Tucked subtly off to the back-right snow clearing — discoverable when orbiting!
    this.snowmanGroup.position.set(-4.35, 0.12, -2.95);
    this.snowmanGroup.rotation.y = Math.atan2(4.35, 2.95);

    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xdce8fa,
      roughness: 0.72,
      metalness: 0.05,
      emissive: 0x10203a,
      emissiveIntensity: 0.25
    });
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.85 });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xb62638,
      roughness: 0.6,
      emissive: 0x3b0810,
      emissiveIntensity: 0.35
    });
    const carrotMat = new THREE.MeshStandardMaterial({
      color: 0xe37b36,
      roughness: 0.55,
      emissive: 0x3a1804,
      emissiveIntensity: 0.25
    });
    const twigMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 });

    // Body spheres
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), snowMat);
    bottom.position.y = 0.34;
    bottom.scale.set(1, 0.9, 1);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), snowMat);
    torso.position.y = 0.84;

    const head = new THREE.Group();
    head.position.y = 1.24;
    const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 16), snowMat);
    head.add(headBall);

    // Eyes & carrot nose
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), coalMat);
    eyeL.position.set(-0.075, 0.04, 0.185);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.075;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.16, 8), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.01, 0.23);

    // Cozy top hat
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 16), coalMat);
    brim.position.y = 0.17;
    const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.22, 16), coalMat);
    hatTop.position.y = 0.28;
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.152, 0.045, 16), scarfMat);
    hatBand.position.y = 0.2;
    head.add(eyeL, eyeR, nose, brim, hatTop, hatBand);

    // Warm crimson scarf
    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.052, 10, 20), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 1.05;
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.04), scarfMat);
    scarfTail.position.set(0.14, 0.89, 0.17);
    scarfTail.rotation.z = -0.25;

    // Coal buttons
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), coalMat);
      btn.position.set(0, 0.72 + i * 0.11, 0.28 - i * 0.015);
      this.snowmanGroup.add(btn);
    }

    // Twig arms
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.26, 0.9, 0);
    const leftTwig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.42, 6), twigMat);
    leftTwig.rotation.z = Math.PI / 2.6;
    leftTwig.position.set(-0.16, 0.06, 0);
    leftArm.add(leftTwig);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.26, 0.9, 0);
    const rightTwig = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.44, 6), twigMat);
    rightTwig.rotation.z = -Math.PI / 2.8;
    rightTwig.position.set(0.18, 0.08, 0.06);
    rightArm.add(rightTwig);

    // Tiny golden lantern hanging from right twig arm (draws the curious eye softly!)
    const lanternFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.055, 0.14, 6),
      new THREE.MeshStandardMaterial({ color: 0xd8a852, metalness: 0.7, roughness: 0.3 })
    );
    lanternFrame.position.set(0.35, -0.02, 0.12);
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0 });
    const lanternCore = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), lanternGlowMat);
    lanternCore.position.copy(lanternFrame.position);
    rightArm.add(lanternFrame, lanternCore);

    const lanternLight = new THREE.PointLight(0xffcf7a, 1.35, 5.0, 1.8);
    lanternLight.position.set(0.35, 0.1, 0.15);
    rightArm.add(lanternLight);

    // Invisible generous hit collider for easy clicking/tapping
    const hitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 1.75, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 0.88;
    hitBox.userData = { interactType: 'snowman' };

    this.snowmanGroup.add(bottom, torso, head, scarfRing, scarfTail, leftArm, rightArm, hitBox);
    this.snowmanHitTargets.push(hitBox, bottom, torso, headBall);
    bottom.userData = { interactType: 'snowman' };
    torso.userData = { interactType: 'snowman' };
    headBall.userData = { interactType: 'snowman' };

    return { lanternLight, lanternGlowMat, leftArm, rightArm, head };
  }

  public triggerSnowmanDance(): void {
    if (this.isDancing) return;
    this.isDancing = true;

    const baseY = 0.12;
    const tl = gsap.timeline({
      onComplete: () => {
        this.isDancing = false;
      }
    });

    tl.to(this.snowmanGroup.position, { y: baseY + 0.42, duration: 0.28, ease: 'power2.out' })
      .to(this.snowmanGroup.rotation, { y: this.snowmanGroup.rotation.y + Math.PI * 2, duration: 0.9, ease: 'power2.inOut' }, 0)
      .to(this.leftArm.rotation, { z: 0.75, duration: 0.22, yoyo: true, repeat: 5, ease: 'sine.inOut' }, 0)
      .to(this.rightArm.rotation, { z: -0.65, duration: 0.22, yoyo: true, repeat: 5, ease: 'sine.inOut' }, 0.05)
      .to(this.snowmanGroup.position, { y: baseY, duration: 0.34, ease: 'bounce.out' }, 0.32)
      .to(this.snowmanGroup.position, { y: baseY + 0.28, duration: 0.22, ease: 'power2.out' }, 0.72)
      .to(this.snowmanGroup.position, { y: baseY, duration: 0.32, ease: 'bounce.out' }, 0.94)
      .to(this.lanternLight, { intensity: 3.4, duration: 0.35, yoyo: true, repeat: 3 }, 0);
  }

  public getSnowmanWorldPosition(): THREE.Vector3 {
    const pos = new THREE.Vector3();
    this.snowmanGroup.getWorldPosition(pos);
    pos.y += 1.0;
    return pos;
  }

  public update(elapsed: number, treeGlow: number, shockwave: number, auroraIntensity: number, introReveal: number): void {
    this.uniforms.uTime.value = elapsed;
    this.uniforms.uTreeGlow.value = treeGlow;
    this.uniforms.uShockwave.value = shockwave;
    this.uniforms.uAuroraIntensity.value = auroraIntensity;
    this.uniforms.uIntroReveal.value = introReveal;

    // Subtle idle breathing & lantern flicker on snowman
    if (!this.isDancing) {
      this.snowmanHead.rotation.z = Math.sin(elapsed * 1.3) * 0.06;
      this.rightArm.rotation.x = Math.sin(elapsed * 1.8) * 0.05;
      this.lanternLight.intensity = (1.1 + 0.28 * Math.sin(elapsed * 4.2)) * introReveal;
    }
    this.lanternGlowMat.color.setHSL(0.11, 0.85, 0.72 + 0.08 * Math.sin(elapsed * 5.0));
  }

  public dispose(): void {
    this.groundMesh.geometry.dispose();
    (this.groundMesh.material as THREE.Material).dispose();
    this.distantTrees.geometry.dispose();
    (this.distantTrees.material as THREE.Material).dispose();
    this.snowmanGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}
