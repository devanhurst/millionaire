import {
  CELEBRATION_S,
  fadeOut,
  pickSwatch,
  RAIN,
  rainStart,
  rng,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from "./choreography";

export interface Celebration {
  dispose(): void;
}

const CAMERA_DISTANCE = 1800;

// The million-dollar win, in three.js: a ton of confetti dropped from the
// ceiling. Like the stage lights it is a transparent layer behind the DOM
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

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(STAGE_WIDTH, STAGE_HEIGHT, false);
  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(
    (2 * Math.atan(STAGE_HEIGHT / 2 / CAMERA_DISTANCE) * 180) / Math.PI,
    STAGE_WIDTH / STAGE_HEIGHT,
    10,
    6000,
  );
  camera.position.set(0, 0, CAMERA_DISTANCE);

  const scene = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(item: T) => {
    disposables.push(item);
    return item;
  };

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
    confettiMaterial.uniforms.uTime.value = t;
    confettiMaterial.uniforms.uFade.value = fadeOut(t);
    renderer.clear();
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
