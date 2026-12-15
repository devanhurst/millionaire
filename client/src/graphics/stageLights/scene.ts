import {
  floorLevel,
  hazeLevel,
  lampLevel,
  LAMPS,
  lampTarget,
  stepProgress,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from "./rig";

// What the scene needs from the game, read every frame. The lights are a
// backdrop: nothing here knows about the question or the answers.
export interface StageLightsInput {
  // Whether the stage lights are down.
  down: boolean;
}

export interface StageLights {
  dispose(): void;
}

const BEAM_COLOUR = [0.62, 0.78, 1];
const LAMP_Z = 0;
const TARGET_Z = -300;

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

  // World units are stage pixels, y up, the frame centred on the origin, so a
  // shape on the z = 0 plane lines up with the DOM above it.
  const scene = new THREE.Scene();
  const distance = 1800;
  const camera = new THREE.PerspectiveCamera(
    (2 * Math.atan(STAGE_HEIGHT / 2 / distance) * 180) / Math.PI,
    STAGE_WIDTH / STAGE_HEIGHT,
    10,
    6000,
  );
  camera.position.set(0, 0, distance);
  const toWorld = (x: number, y: number, z = 0) => new THREE.Vector3(x - STAGE_WIDTH / 2, STAGE_HEIGHT / 2 - y, z);

  const additive = (uniforms: Record<string, { value: unknown }>, vertexShader: string, fragmentShader: string) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms,
      vertexShader,
      fragmentShader,
    });
  const flatVertex = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

  // --- Haze: a cool glow that hangs from the rig and fills the air.
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_WIDTH, STAGE_HEIGHT),
    additive(
      { uLevel: { value: 0 } },
      flatVertex,
      /* glsl */ `
      uniform float uLevel; varying vec2 vUv;
      void main() {
        float fromTop = 1.0 - vUv.y;
        float g = pow(1.0 - fromTop, 1.5) * 0.10 + 0.025;
        gl_FragColor = vec4(vec3(0.18, 0.3, 0.75) * g * uLevel, 1.0);
      }`,
    ),
  );
  haze.position.z = -400;
  haze.scale.setScalar(1 + 400 / distance);
  scene.add(haze);

  // --- Floor: bright, blotchy patches of light in the lower third, like the
  // breakup of a gobo thrown across the stage, drifting slowly.
  const floorHeight = 520;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_WIDTH, floorHeight),
    additive(
      { uLevel: { value: 0 }, uTime: { value: 0 } },
      flatVertex,
      /* glsl */ `
      uniform float uLevel; uniform float uTime; varying vec2 vUv;
      vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
      // Distance to the nearest of a scattered grid of points, each wandering about.
      float cells(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); float d = 1.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          vec2 o = hash(i + g);
          o = 0.5 + 0.5 * sin(uTime * 0.6 + 6.2831 * o);
          d = min(d, length(g + o - f));
        }
        return d;
      }
      void main() {
        vec2 p = vec2(vUv.x * 9.0, vUv.y * 3.2 + 0.0);
        float patches = smoothstep(0.62, 0.12, cells(p)) * smoothstep(0.55, 0.2, cells(p * 0.5 + 7.0));
        float cover = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.7, vUv.y) ; // fades out at both edges
        vec3 colour = mix(vec3(0.25, 0.5, 1.0), vec3(0.95, 0.97, 1.0), patches);
        gl_FragColor = vec4(colour * patches * cover * 0.9 * uLevel, 1.0);
      }`,
    ),
  );
  floor.position.copy(toWorld(STAGE_WIDTH / 2, STAGE_HEIGHT - floorHeight / 2, 0));
  scene.add(floor);

  // --- Beams: an open cone from each lamp, soft at the edges and fading with
  // distance; a pool of light where it lands; a starburst at the lamp itself.
  const beamUniforms = () => ({
    uColour: { value: new THREE.Vector3(...BEAM_COLOUR) },
    uGain: { value: 0 },
  });
  const beamMaterial = additive(
    beamUniforms(),
    /* glsl */ `
      varying vec3 vNormal; varying vec3 vView; varying float vAlong;
      void main() {
        vAlong = uv.y; // 1 at the lamp, 0 at the far end
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain;
      varying vec3 vNormal; varying vec3 vView; varying float vAlong;
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.4);
        float fade = smoothstep(0.0, 0.3, vAlong) * (0.15 + 0.85 * vAlong);
        gl_FragColor = vec4(uColour * edge * fade * uGain * 0.5, 1.0);
      }`,
  );
  // Apex at the origin, opening towards -y; scaled to length and radius per frame.
  const coneGeometry = new THREE.CylinderGeometry(0.015, 1, 1, 48, 1, true).translate(0, -0.5, 0);

  const poolMaterial = additive(
    beamUniforms(),
    flatVertex,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain; varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, d);
        gl_FragColor = vec4(uColour * a * a * uGain * 0.45, 1.0);
      }`,
  );
  const flareMaterial = additive(
    beamUniforms(),
    flatVertex,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain; varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float core = exp(-r * r * 90.0) * 2.2;
        float halo = exp(-r * 5.0) * 0.35;
        // Long streaks across and down, and shorter ones on the diagonals.
        float cross = exp(-abs(p.y) * 70.0) * exp(-abs(p.x) * 3.2) + exp(-abs(p.x) * 70.0) * exp(-abs(p.y) * 4.0);
        vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.7071;
        float diag = (exp(-abs(q.y) * 60.0) * exp(-abs(q.x) * 6.0) + exp(-abs(q.x) * 60.0) * exp(-abs(q.y) * 6.0)) * 0.5;
        float a = core + halo + cross * 0.7 + diag;
        gl_FragColor = vec4(mix(uColour, vec3(1.0), 0.6) * a * uGain, 1.0);
      }`,
  );
  const unitPlane = new THREE.PlaneGeometry(2, 2);

  const lamps = LAMPS.map((lamp) => {
    const material = beamMaterial.clone();
    const poolMat = poolMaterial.clone();
    const flareMat = flareMaterial.clone();
    const cone = new THREE.Mesh(coneGeometry, material);
    const pool = new THREE.Mesh(unitPlane, poolMat);
    const flare = new THREE.Mesh(unitPlane, flareMat);
    flare.position.copy(toWorld(lamp.x, lamp.y, LAMP_Z + 5));
    scene.add(cone, pool, flare);
    return { lamp, cone, pool, flare, material, poolMat, flareMat, origin: toWorld(lamp.x, lamp.y, LAMP_Z) };
  });

  // --- Bloom, then a last pass that turns brightness into alpha so the layer
  // adds light to whatever is behind it (OBS's camera, the studio) instead of
  // painting black over it.
  const composer = new EffectComposer(renderer);
  composer.setSize(STAGE_WIDTH, STAGE_HEIGHT);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(STAGE_WIDTH / 2, STAGE_HEIGHT / 2), 0.5, 0.6, 0.7);
  composer.addPass(bloom);
  composer.addPass(
    new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: flatVertex,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; varying vec2 vUv;
        void main() {
          vec3 c = clamp(texture2D(tDiffuse, vUv).rgb, 0.0, 1.0);
          float a = max(c.r, max(c.g, c.b));
          gl_FragColor = vec4(c, a); // premultiplied
        }`,
    }),
  );

  let progress = 0;
  let last = performance.now();
  let frame = 0;
  const up = new THREE.Vector3(0, -1, 0);
  const direction = new THREE.Vector3();
  const target = new THREE.Vector3();

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const down = read().down;
    progress = stepProgress(progress, down, dt);
    // With the lights up there is nothing to draw, so don't.
    canvas.style.visibility = progress === 0 ? "hidden" : "visible";
    if (progress === 0) return;

    const time = now / 1000;
    haze.material.uniforms.uLevel.value = hazeLevel(progress);
    floor.material.uniforms.uLevel.value = floorLevel(progress);
    floor.material.uniforms.uTime.value = time;

    for (const item of lamps) {
      const level = lampLevel(progress, item.lamp);
      const visible = level > 0;
      item.cone.visible = item.pool.visible = item.flare.visible = visible;
      if (!visible) continue;
      const aim = lampTarget(item.lamp, time);
      target.copy(toWorld(aim.x, aim.y, TARGET_Z));
      direction.subVectors(target, item.origin);
      // Run on past the aim, off the bottom of the frame.
      const length = direction.length() * 1.5;
      item.cone.position.copy(item.origin);
      item.cone.quaternion.setFromUnitVectors(up, direction.normalize());
      item.cone.scale.set(260, length, 260);
      item.material.uniforms.uGain.value = level;

      item.pool.position.copy(target).addScaledVector(direction, length / 1.5 - length / 1.5);
      item.pool.scale.set(210, 150, 1);
      item.poolMat.uniforms.uGain.value = level * floorLevel(progress);

      // A lamp flares as it strikes, then settles.
      const strike = 1 + 0.8 * Math.exp(-Math.pow((progress - item.lamp.onset - 0.08) * 14, 2));
      const size = 230 * (0.4 + 0.6 * level) * (0.9 + 0.1 * Math.sin(time * 2 + item.lamp.phase));
      item.flare.scale.set(size, size, 1);
      item.flareMat.uniforms.uGain.value = level * strike;
    }
    bloom.strength = 0.25 + 0.4 * progress;
    composer.render(dt);
  };
  frame = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      composer.dispose();
      coneGeometry.dispose();
      unitPlane.dispose();
      haze.geometry.dispose();
      haze.material.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      lamps.forEach((item) => {
        item.material.dispose();
        item.poolMat.dispose();
        item.flareMat.dispose();
      });
      beamMaterial.dispose();
      poolMaterial.dispose();
      flareMaterial.dispose();
      renderer.dispose();
    },
  };
}
