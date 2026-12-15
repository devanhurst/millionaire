import type { LightState, OptionLetter } from "@/types";
import { BEAM_COUNT, beamPoses, damp, DEFAULT_AIM, RIG_X, STAGE_HEIGHT, STAGE_WIDTH } from "./rig";

// What the scene needs from the game, read every frame.
export interface StageLightsInput {
  lights: LightState;
  // The answers that are lit: a locked final answer, or the revealed correct one.
  lit: Partial<Record<OptionLetter, "final" | "correct">>;
}

export interface StageLights {
  dispose(): void;
}

const LETTERS: OptionLetter[] = ["A", "B", "C", "D"];
const COLOURS = { final: [1, 0.55, 0.08], correct: [0.05, 0.85, 0.3] } as const;
// Hue and size of the lamps; a little cool, as on the show.
const BEAM_COLOUR = [0.55, 0.75, 1];
const LAMP_Y = 640;
const LAMP_Z = 520;
const TARGET_Z = -120;

// three is loaded on demand, so pages that never show the lights don't carry it.
export async function createStageLights(
  canvas: HTMLCanvasElement,
  read: () => StageLightsInput,
): Promise<StageLights> {
  const THREE = await import("three");
  const { EffectComposer } = await import("three/examples/jsm/postprocessing/EffectComposer.js");
  const { RenderPass } = await import("three/examples/jsm/postprocessing/RenderPass.js");
  const { UnrealBloomPass } = await import("three/examples/jsm/postprocessing/UnrealBloomPass.js");
  const { ShaderPass } = await import("three/examples/jsm/postprocessing/ShaderPass.js");

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  renderer.setPixelRatio(1);
  renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
  renderer.setClearColor(0x000000, 0);

  // World units are stage pixels, with y up and the frame centred on the
  // origin, so a rectangle on the z = 0 plane lines up with the DOM above it.
  const scene = new THREE.Scene();
  const distance = 1800;
  const camera = new THREE.PerspectiveCamera(
    (2 * Math.atan(STAGE_HEIGHT / 2 / distance) * 180) / Math.PI,
    STAGE_WIDTH / STAGE_HEIGHT,
    10,
    6000,
  );
  camera.position.set(0, 0, distance);
  const toWorld = (x: number, y: number) => new THREE.Vector3(x - STAGE_WIDTH / 2, STAGE_HEIGHT / 2 - y, 0);

  // --- Beams: an open cone from each lamp, soft at its edges and fading with
  // distance, and a pool of light where it lands.
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColour: { value: new THREE.Vector3(...BEAM_COLOUR) }, uGain: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal; varying vec3 vView; varying float vAlong;
      void main() {
        vAlong = uv.y; // 1 at the lamp, 0 at the floor
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour; uniform float uGain;
      varying vec3 vNormal; varying vec3 vView; varying float vAlong;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.6);
        float fade = smoothstep(0.0, 0.25, vAlong) * (0.25 + 0.75 * vAlong);
        gl_FragColor = vec4(uColour * edge * fade * uGain * 0.55, 1.0);
      }`,
  });
  // Apex at the origin, opening towards -y; scaled to length and radius per frame.
  const coneGeometry = new THREE.CylinderGeometry(0.02, 1, 1, 48, 1, true).translate(0, -0.5, 0);

  const poolMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColour: { value: new THREE.Vector3(...BEAM_COLOUR) }, uGain: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour; uniform float uGain; varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d);
        gl_FragColor = vec4(uColour * a * a * uGain * 0.5, 1.0);
      }`,
  });
  const poolGeometry = new THREE.PlaneGeometry(2, 2);

  const beams = Array.from({ length: BEAM_COUNT }, (_, i) => {
    const material = beamMaterial.clone();
    const cone = new THREE.Mesh(coneGeometry, material);
    const poolMat = poolMaterial.clone();
    const pool = new THREE.Mesh(poolGeometry, poolMat);
    scene.add(cone, pool);
    return { cone, pool, material, poolMat, lamp: new THREE.Vector3(RIG_X[i] - STAGE_WIDTH / 2, STAGE_HEIGHT / 2 + (LAMP_Y - STAGE_HEIGHT), LAMP_Z) };
  });

  // --- Lit answers: the box's own shape, emissive, behind the DOM lozenge. The
  // lozenge covers it; bloom is what escapes round the edge.
  const glowMaterials = LETTERS.map(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColour: { value: new THREE.Vector3(1, 0.55, 0.08) }, uGain: { value: 0 } },
        vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uColour; uniform float uGain; void main(){ gl_FragColor = vec4(uColour * uGain, 1.0); }`,
      }),
  );
  const glows = LETTERS.map((_, i) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), glowMaterials[i]);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, width: 0, height: 0, gain: 0 };
  });
  // The lozenge's outline: a bar with pointed ends (see lozengePath.ts).
  const lozengeShape = (width: number, height: number) => {
    const depth = height * 0.45;
    const shape = new THREE.Shape();
    shape.moveTo(0, height / 2);
    shape.lineTo(depth, 0);
    shape.lineTo(width - depth, 0);
    shape.lineTo(width, height / 2);
    shape.lineTo(width - depth, height);
    shape.lineTo(depth, height);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  };

  // --- Bloom, then a last pass that turns brightness into alpha so the layer
  // adds light to whatever is behind it (OBS's camera, the studio) instead of
  // painting black over it.
  const composer = new EffectComposer(renderer);
  composer.setSize(STAGE_WIDTH, STAGE_HEIGHT);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(STAGE_WIDTH / 2, STAGE_HEIGHT / 2), 0.35, 0.45, 0.7);
  composer.addPass(bloom);
  composer.addPass(
    new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; varying vec2 vUv;
        void main() {
          vec3 c = clamp(texture2D(tDiffuse, vUv).rgb, 0.0, 1.0);
          float a = max(c.r, max(c.g, c.b));
          gl_FragColor = vec4(c, a); // premultiplied
        }`,
    }),
  );

  const lozengeBoxes = (): (DOMRect | null)[] => {
    const stage = canvas.parentElement;
    const elements = stage?.querySelectorAll<HTMLElement>(".answer-lozenge");
    if (!stage || !elements || elements.length !== LETTERS.length) return LETTERS.map(() => null);
    const stageBox = stage.getBoundingClientRect();
    const scale = stageBox.width / STAGE_WIDTH || 1;
    return Array.from(elements, (el) => {
      const box = el.getBoundingClientRect();
      return new DOMRect((box.left - stageBox.left) / scale, (box.top - stageBox.top) / scale, box.width / scale, box.height / scale);
    });
  };

  let focus = 0;
  let aimX = DEFAULT_AIM.x;
  let aimY = DEFAULT_AIM.y;
  let last = performance.now();
  let frame = 0;
  const up = new THREE.Vector3(0, -1, 0);
  const direction = new THREE.Vector3();

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const input = read();
    const lit = LETTERS.map((letter) => input.lit[letter] ?? null);
    const boxes = lit.some(Boolean) ? lozengeBoxes() : [];

    // The lights going down closes the beams in; a lit answer is where they land.
    const down = input.lights !== "up";
    focus = damp(focus, down ? 1 : 0, 1.6, dt);
    const litIndex = lit.findIndex(Boolean);
    const litBox = litIndex >= 0 ? boxes[litIndex] : null;
    const aim = litBox ? { x: litBox.x + litBox.width / 2, y: litBox.y + litBox.height / 2 } : DEFAULT_AIM;
    aimX = damp(aimX, aim.x, 3, dt);
    aimY = damp(aimY, aim.y, 3, dt);

    const poses = beamPoses({ time: now / 1000, focus, aim: { x: aimX, y: aimY } });
    poses.forEach((pose, i) => {
      const beam = beams[i];
      const target = toWorld(pose.x, pose.y);
      target.z = TARGET_Z;
      direction.subVectors(target, beam.lamp);
      const length = direction.length();
      beam.cone.position.copy(beam.lamp);
      beam.cone.quaternion.setFromUnitVectors(up, direction.normalize());
      // The beam's far end is as wide as its pool.
      beam.cone.scale.set(pose.radius * 0.8, length, pose.radius * 0.8);
      beam.material.uniforms.uGain.value = pose.intensity;
      beam.pool.position.copy(target);
      beam.pool.scale.set(pose.radius, pose.radius * 0.8, 1);
      beam.poolMat.uniforms.uGain.value = pose.intensity;
    });

    // Bloom swells as the lights go down and again on a lit answer.
    const anyLit = litIndex >= 0;
    glows.forEach((glow, i) => {
      const state = lit[i];
      const box = boxes[i];
      glow.gain = damp(glow.gain, state && box ? 1 : 0, state ? 5 : 3, dt);
      glow.mesh.visible = glow.gain > 0.01 && !!box;
      if (!box) return;
      if (Math.abs(glow.width - box.width) > 0.5 || Math.abs(glow.height - box.height) > 0.5) {
        glow.mesh.geometry.dispose();
        glow.mesh.geometry = lozengeShape(box.width, box.height);
        glow.width = box.width;
        glow.height = box.height;
      }
      // Shape coordinates are y-up from the box's own corner.
      const corner = toWorld(box.x, box.y + box.height);
      glow.mesh.position.set(corner.x, corner.y, 1);
      const colour = COLOURS[state ?? "final"];
      const pulse = 1 + 0.12 * Math.sin(now / 260);
      glowMaterials[i].uniforms.uColour.value.set(colour[0], colour[1], colour[2]);
      glowMaterials[i].uniforms.uGain.value = glow.gain * 1.1 * pulse;
    });
    bloom.strength = damp(bloom.strength, anyLit ? 0.85 : down ? 0.4 : 0.25, 4, dt);
    composer.render(dt);
  };
  frame = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      composer.dispose();
      coneGeometry.dispose();
      poolGeometry.dispose();
      beams.forEach((beam) => {
        beam.material.dispose();
        beam.poolMat.dispose();
      });
      glows.forEach((glow) => glow.mesh.geometry.dispose());
      glowMaterials.forEach((material) => material.dispose());
      beamMaterial.dispose();
      poolMaterial.dispose();
      renderer.dispose();
    },
  };
}
