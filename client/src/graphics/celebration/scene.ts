import {
  CELEBRATION_S,
  fadeOut,
  pickSwatch,
  RAIN,
  rainStart,
  rigColour,
  rigLevel,
  RING_COUNT,
  rng,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  sweepDirection,
} from "./choreography";
import { ringHead } from "../stageLights/rig";

export interface Celebration {
  dispose(): void;
}

const CAMERA_DISTANCE = 1800;

// The million-dollar win, in three.js: a ton of confetti dropped from the
// ceiling, under a ring of 14 lights sweeping and changing colour. Like the stage lights it is a transparent layer behind the DOM
// graphics (no text in WebGL). Every piece is solid paper or foil that tumbles
// in 3D and catches the light, flying on a path worked out in the shader from
// the time since the win.
//
// `read` gives the seconds since the win. Everything is a function of that, so
// the views agree and a late one joins part-way.
export async function createCelebration(
  canvas: HTMLCanvasElement,
  read: () => number,
): Promise<Celebration> {
  const THREE = await import("three");
  const { EffectComposer } =
    await import("three/examples/jsm/postprocessing/EffectComposer.js");
  const { RenderPass } =
    await import("three/examples/jsm/postprocessing/RenderPass.js");
  const { UnrealBloomPass } =
    await import("three/examples/jsm/postprocessing/UnrealBloomPass.js");
  const { ShaderPass } =
    await import("three/examples/jsm/postprocessing/ShaderPass.js");

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const camera = new THREE.PerspectiveCamera(
    (2 * Math.atan(STAGE_HEIGHT / 2 / CAMERA_DISTANCE) * 180) / Math.PI,
    STAGE_WIDTH / STAGE_HEIGHT,
    10,
    6000,
  );
  camera.position.set(0, 0, CAMERA_DISTANCE);

  const scene = new THREE.Scene(); // the confetti: solid paper, drawn last
  const glowScene = new THREE.Scene(); // the lights: additive, with bloom
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  // --- The ring rig: 14 lights across the top of the frame, each sweeping
  // its beam to random directions and shifting through the colours.
  const flatVertex = /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `;
  const additive = (
    uniforms: Record<string, { value: unknown }>,
    vertexShader: string,
    fragmentShader: string,
  ) =>
    track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader,
        fragmentShader,
      }),
    );
  const coneGeometry = track(new THREE.CylinderGeometry(1, 0, 1, 40, 1, true));
  coneGeometry.translate(0, 0.5, 0); // apex at the origin, opening along +y
  const unitPlane = track(new THREE.PlaneGeometry(1, 1));
  const beamFragment = /* glsl */ `
    uniform vec3 uColour; uniform float uGain; varying float vAlong; varying vec3 vN; varying vec3 vV;
    void main() {
      float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
      float along = pow(1.0 - vAlong, 1.1) * smoothstep(0.0, 0.015, vAlong);
      gl_FragColor = vec4(uColour * uGain * edge * along, 1.0);
    }`;
  const beamVertex = /* glsl */ `
    varying float vAlong; varying vec3 vN; varying vec3 vV;
    void main() {
      vAlong = position.y;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  const sourceFragment = /* glsl */ `
    uniform vec3 uColour; uniform float uGain; varying vec2 vUv;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = exp(-d * d * 8.0) + 0.6 * exp(-d * d * 40.0);
      gl_FragColor = vec4(mix(uColour, vec3(1.0), 0.35 * exp(-d * d * 30.0)) * a * uGain, 1.0);
    }`;
  const BEAM_LENGTH = 1800;
  const rig = Array.from({ length: RING_COUNT }, (_, k) => {
    const head = ringHead(k);
    const x = head.x - STAGE_WIDTH / 2;
    const y = STAGE_HEIGHT / 2 - head.y;
    const beam = additive(
      { uColour: { value: new THREE.Color() }, uGain: { value: 0 } },
      beamVertex,
      beamFragment,
    );
    const cone = new THREE.Mesh(coneGeometry, beam);
    cone.position.set(x, y, 0);
    cone.scale.set(BEAM_LENGTH * 0.075, BEAM_LENGTH, BEAM_LENGTH * 0.075);
    cone.frustumCulled = false;
    glowScene.add(cone);
    const source = additive(
      { uColour: { value: new THREE.Color() }, uGain: { value: 0 } },
      flatVertex,
      sourceFragment,
    );
    const flare = new THREE.Mesh(unitPlane, source);
    flare.scale.set(150, 150, 1);
    flare.position.set(x, y, 5);
    flare.frustumCulled = false;
    glowScene.add(flare);
    return { k, cone, beam, flare, source };
  });
  const aim = new THREE.Vector3();
  const along = new THREE.Vector3(0, 1, 0);

  // --- Confetti: pieces of foil and paper, dropped from above the top of the frame.
  // Each flies on drag towards its terminal speed, flutters, and tumbles about
  // its own axis, all worked out in the shader from the time since it started falling.
  const pieceCount = RAIN.count;
  const cA = new Float32Array(pieceCount * 4); // origin xyz, start time
  const cB = new Float32Array(pieceCount * 4); // launch velocity xyz, drag
  const cC = new Float32Array(pieceCount * 4); // tumble axis xyz, spin rate
  const cD = new Float32Array(pieceCount * 4); // phase, size, -, flutter
  const cE = new Float32Array(pieceCount * 4); // terminal speed, aspect, metal, flutter rate
  const cColour = new Float32Array(pieceCount * 3);
  {
    const random = rng(7);
    for (let n = 0; n < pieceCount; n++) {
      const swatch = pickSwatch(random());
      // One in sixteen is a streamer.
      const streamer = random() < 0.0625;
      const axis = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1];
      // Nearer pieces are drawn bigger (and fall a little quicker); some are
      // well in front, large and soft.
      const z = -600 + random() * 950;
      cA.set(
        [
          (random() * 2 - 1) * 1250,
          STAGE_HEIGHT / 2 + 40 + random() * 80,
          z,
          rainStart(n / pieceCount),
        ],
        n * 4,
      );
      cB.set(
        [
          (random() - 0.5) * 120,
          -140 - random() * 160,
          0,
          1.8 + random() * 0.8,
        ],
        n * 4,
      );
      cC.set(
        [axis[0], axis[1], axis[2] + 0.001, 4 + random() * (streamer ? 6 : 11)],
        n * 4,
      );
      cD.set(
        [
          random(),
          streamer ? 8 + random() * 4 : 12 + random() * 15,
          0,
          20 + random() * 80,
        ],
        n * 4,
      );
      cE.set(
        [
          230 + random() * 200,
          streamer
            ? 9 + random() * 7
            : 1 + (random() < 0.3 ? 0.6 * random() : 0),
          streamer ? 0.6 : swatch.metal,
          2.5 + random() * 3.5,
        ],
        n * 4,
      );
      cColour.set(swatch.rgb, n * 3);
    }
  }
  const confettiGeometry = track(new THREE.InstancedBufferGeometry());
  {
    const quad = new THREE.PlaneGeometry(1, 1);
    confettiGeometry.index = quad.index;
    confettiGeometry.setAttribute("position", quad.getAttribute("position"));
    confettiGeometry.setAttribute("uv", quad.getAttribute("uv"));
    confettiGeometry.instanceCount = pieceCount;
    confettiGeometry.setAttribute(
      "aA",
      new THREE.InstancedBufferAttribute(cA, 4),
    );
    confettiGeometry.setAttribute(
      "aB",
      new THREE.InstancedBufferAttribute(cB, 4),
    );
    confettiGeometry.setAttribute(
      "aC",
      new THREE.InstancedBufferAttribute(cC, 4),
    );
    confettiGeometry.setAttribute(
      "aD",
      new THREE.InstancedBufferAttribute(cD, 4),
    );
    confettiGeometry.setAttribute(
      "aE",
      new THREE.InstancedBufferAttribute(cE, 4),
    );
    confettiGeometry.setAttribute(
      "aColour",
      new THREE.InstancedBufferAttribute(cColour, 3),
    );
  }
  const confettiMaterial = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uFade: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uTime;
        attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD; attribute vec4 aE; attribute vec3 aColour;
        varying vec3 vColour; varying float vMetal; varying vec3 vNormal; varying vec2 vUv; varying float vLive;
        vec3 rotate(vec3 v, vec3 ax, float a) {
          float c = cos(a); float s = sin(a);
          return v * c + cross(ax, v) * s + ax * dot(ax, v) * (1.0 - c);
        }
        void main() {
          float t = uTime - aA.w;
          vLive = t >= 0.0 ? 1.0 : 0.0;
          if (t < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float k = aB.w;
          vec3 term = vec3(0.0, -aE.x, 0.0);
          vec3 p = aA.xyz + term * t + (aB.xyz - term) * (1.0 - exp(-k * t)) / k;
          float ramp = 1.0 - exp(-t * 0.9);
          p.x += sin(t * aE.w + aD.x * 40.0) * aD.w * ramp;
          p.z += cos(t * aE.w * 0.8 + aD.x * 70.0) * aD.w * 0.6 * ramp;
          vec3 axis = normalize(aC.xyz);
          float angle = aC.w * t + aD.x * 6.2831;
          vec3 local = vec3(position.x * aD.y, position.y * aD.y * aE.y, 0.0);
          vec3 world = p + rotate(local, axis, angle);
          vNormal = rotate(vec3(0.0, 0.0, 1.0), axis, angle);
          vColour = aColour; vMetal = aE.z; vUv = uv;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uFade;
        varying vec3 vColour; varying float vMetal; varying vec3 vNormal; varying vec2 vUv; varying float vLive;
        void main() {
          vec3 n = normalize(vNormal);
          vec3 light = normalize(vec3(-0.35, 0.55, 0.75));
          vec3 hv = normalize(light + vec3(0.0, 0.0, 1.0));
          float d = abs(dot(n, light));
          float h = abs(dot(n, hv));
          float lit = 0.4 + 0.6 * d;
          float spec = (pow(h, 60.0) * 2.4 + pow(h, 10.0) * 0.3) * vMetal;
          vec3 col = vColour * lit * (1.0 - 0.25 * vMetal * (1.0 - d)) + (vColour * 0.4 + 0.6) * spec;
          vec2 q = abs(vUv - 0.5) * 2.0;
          float edge = 1.0 - smoothstep(0.88, 1.0, max(q.x, q.y));
          gl_FragColor = vec4(min(col, vec3(1.0)), edge * uFade * vLive);
        }`,
    }),
  );
  const confetti = new THREE.Mesh(confettiGeometry, confettiMaterial);
  confetti.frustumCulled = false;
  scene.add(confetti);

  // --- Bloom on the light, then brightness into alpha so it adds to what's
  // behind the layer; the confetti goes over that, solid.
  const composer = new EffectComposer(renderer);
  composer.setSize(STAGE_WIDTH, STAGE_HEIGHT);
  composer.addPass(new RenderPass(glowScene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(STAGE_WIDTH / 2, STAGE_HEIGHT / 2),
    0.6,
    0.65,
    0.5,
  );
  composer.addPass(bloom);
  composer.addPass(
    new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: flatVertex,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; varying vec2 vUv;
        void main() {
          vec3 c = clamp(texture2D(tDiffuse, vUv).rgb, 0.0, 1.0);
          gl_FragColor = vec4(c, max(c.r, max(c.g, c.b))); // premultiplied
        }`,
    }),
  );

  const start = read();
  const startedAt = performance.now();
  let frame = 0;
  let shown = false;

  const tick = () => {
    frame = requestAnimationFrame(tick);
    const t = start + (performance.now() - startedAt) / 1000;
    const live = t >= 0 && t < CELEBRATION_S;
    if (live !== shown) {
      shown = live;
      canvas.style.visibility = live ? "visible" : "hidden";
    }
    if (!live) return;
    const level = rigLevel(t);
    for (const light of rig) {
      const [dx, dy, dz] = sweepDirection(light.k, t);
      aim.set(dx, dy, dz);
      light.cone.quaternion.setFromUnitVectors(along, aim);
      const [r, g, b] = rigColour(light.k, t);
      light.beam.uniforms.uColour.value.setRGB(r, g, b);
      light.beam.uniforms.uGain.value = 0.3 * level;
      light.source.uniforms.uColour.value.setRGB(r, g, b);
      // A light pointing at the camera flares.
      light.source.uniforms.uGain.value =
        level * (0.7 + 0.9 * Math.max(0, dz) ** 3);
    }
    confettiMaterial.uniforms.uTime.value = t;
    confettiMaterial.uniforms.uFade.value = fadeOut(t);
    composer.render();
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      composer.dispose();
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
