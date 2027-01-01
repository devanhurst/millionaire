import {
  CAMERA_DISTANCE,
  flareScale,
  floorLevel,
  HOST_SPOT,
  hostBeam,
  stepHostLight,
  forwardFlareScale,
  forwardSpin,
  hazeLevel,
  lampDirection,
  lampLevel,
  swing,
  LAMPS,
  poolLevel,
  finaleBeamLevel,
  finaleSpread,
  finaleDirection,
  FLOOR_RING,
  initialLights,
  RING_COUNT,
  RING,
  lensGlare,
  ringFacing,
  ringHead,
  ringLevel,
  SIDE_LAMPS,
  sideDirection,
  sideFlare,
  sideProgress,
  stepLights,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type Direction,
} from "./rig";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// What the scene needs from the game, read every frame. The lights are a
// backdrop: nothing here knows about the question or the answers.
export interface StageLightsInput {
  // The game's lights: "up", or the state the lights went down to. The final
  // five questions ("round-3") get their own lights-down effect.
  lights: string;
  // The lights are going down with no animation to get there: they fade in.
  instant?: boolean;
  // The ring of lights is on the host (Ask the Host).
  host?: boolean;
}

export interface StageLights {
  dispose(): void;
}

const BEAM_COLOUR = [0.62, 0.78, 1];
const SIDE_COLOUR = [0.15, 0.32, 1];
const LAMP_Z = 0;
const BEAM_LENGTH = 1500;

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
  const distance = CAMERA_DISTANCE;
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

  // --- Floor: a soft glare across the lower frame, the breakup of the lights
  // thrown on the stage. It is mirrored left to right and kept faint, so the
  // two sides match and nothing on it is a bright spot.
  const floorHeight = 520;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(STAGE_WIDTH, floorHeight),
    additive(
      { uLevel: { value: 0 } },
      flatVertex,
      /* glsl */ `
      uniform float uLevel; varying vec2 vUv;
      vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
      float cells(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); float d = 1.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          d = min(d, length(g + hash(i + g) - f));
        }
        return d;
      }
      void main() {
        // Distance from the middle, so both halves are the same.
        float side = abs(vUv.x - 0.5) * 2.0;
        float patches = smoothstep(1.0, 0.1, cells(vec2(side * 4.0, vUv.y * 3.0)));
        float cover = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
        float glow = 0.55 + 0.45 * patches;
        vec3 colour = vec3(0.4, 0.58, 1.0);
        gl_FragColor = vec4(colour * glow * cover * 0.2 * uLevel, 1.0);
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
    // 1 to keep the beam bright to its far end (where it lands on the floor).
    uEnd: { value: 0 },
  });
  // `uStreak` splits a beam into a bundle of narrow shafts that fan out from the
  // lamp, each with its own width, brightness and reach: 0 is one smooth beam,
  // 1 is all shafts. The ring's beams are left smooth.
  // `uFloor` is where along the beam it meets the floor and stops (in vAlong's
  // terms: 1 at the lamp, 0 at the far end); below 0, it doesn't.
  const beamMaterial = additive(
    { ...beamUniforms(), uStreak: { value: 0 }, uSeed: { value: 0 }, uMirror: { value: 1 }, uFloor: { value: -1 } },
    /* glsl */ `
      varying vec3 vNormal; varying vec3 vView; varying float vAlong; varying vec2 vRim;
      void main() {
        vRim = position.xz; // the angle around the cone: uv.x skews on its tapered faces
        vAlong = uv.y; // 1 at the lamp, 0 at the far end
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain; uniform float uEnd;
      uniform float uStreak; uniform float uSeed; uniform float uMirror; uniform float uFloor;
      varying vec3 vNormal; varying vec3 vView; varying float vAlong; varying vec2 vRim;
      float hash(float n) { return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }
      // The light at this angle from a number of shafts spread unevenly around the
      // cone. They wrap, so there is no seam.
      float shafts(float around, float count) {
        float x = around * count; float cell = floor(x); float sum = 0.0;
        for (int j = -1; j <= 1; j++) {
          float id = floor(mod(cell + float(j) + count + 0.5, count)) + count * 7.0;
          float centre = cell + float(j) + 0.5 + (hash(id) - 0.5) * 0.7;
          float width = mix(0.2, 0.45, hash(id + 0.31));
          float reach = mix(0.2, 0.0, hash(id + 0.57)); // where it has died away
          float d = (x - centre) / width;
          sum += exp(-d * d) * mix(0.35, 1.0, hash(id + 0.83)) * smoothstep(reach - 0.25, reach + 0.35, vAlong);
        }
        return sum;
      }
      void main() {
        float edge = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.4);
        float fade = mix(smoothstep(0.0, 0.3, vAlong), 1.0, uEnd) * (0.15 + 0.85 * vAlong);
        fade *= smoothstep(uFloor - 0.04, uFloor + 0.22, vAlong);
        float streak = 1.0;
        if (uStreak > 0.0) {
          float around = atan(vRim.x * uMirror, vRim.y) / 6.2831853 + 0.5;
          // A few main shafts, finer ones between them, and a little even light.
          float light = 0.35 + 1.15 * shafts(around, 18.0) + 0.4 * shafts(around, 47.0);
          // Rolled off, so shafts that cross don't burn out to white.
          streak = mix(1.0, 1.5 * (1.0 - exp(-light)), uStreak);
        }
        gl_FragColor = vec4(uColour * edge * fade * streak * uGain * 0.5, 1.0);
      }`,
  );
  // Apex at the origin, opening towards -y; scaled to length and radius per frame.
  const coneGeometry = new THREE.CylinderGeometry(0.015, 1, 1, 48, 1, true).translate(0, -0.5, 0);

  const flareMaterial = additive(
    { ...beamUniforms(), uWhite: { value: 0.6 } },
    flatVertex,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain; uniform float uWhite; varying vec2 vUv;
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
        gl_FragColor = vec4(mix(uColour, vec3(1.0), uWhite) * a * uGain, 1.0);
      }`,
  );
  const unitPlane = new THREE.PlaneGeometry(2, 2);

  // --- Gobo pools: the breakup of light a lamp throws on the floor where its beam
  // lands, a soft disc of patches. Every light has one except the final five's
  // ring of 14 (whose beams carry no pool). Each lamp has its own pattern, and
  // the right-hand lamps mirror the left-hand ones, so the floor stays symmetric.
  const goboMaterial = additive(
    { ...beamUniforms(), uSeed: { value: 0 } },
    flatVertex,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain; uniform float uSeed; varying vec2 vUv;
      vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
      float cells(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); float d = 1.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(float(x), float(y));
          d = min(d, length(g + hash(i + g + uSeed) - f));
        }
        return d;
      }
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float disc = smoothstep(1.0, 0.2, d);
        float patches = smoothstep(0.75, 0.15, cells(vUv * 4.0));
        gl_FragColor = vec4(uColour * disc * (0.35 + 0.65 * patches) * uGain * 0.35, 1.0);
      }`,
  );
  // Seeds for the patterns, by lamp: corner, inner, inner, corner.
  const LAMP_SEEDS = [1.3, 4.7, 4.7, 1.3];
  // Beams are built pointing down, and turned to where they point.
  const up = new THREE.Vector3(0, -1, 0);
  const direction = new THREE.Vector3();
  // The seed picks the beam's shafts.
  const streakBeam = (material: InstanceType<typeof THREE.ShaderMaterial>, seed: number, mirror: number) => {
    material.uniforms.uStreak.value = 1;
    material.uniforms.uSeed.value = seed;
    material.uniforms.uMirror.value = mirror;
  };
  // Points a lamp's beam and lands it: the beam stops where it meets the floor,
  // and throws its pool there, the size of the beam's own spread with a soft
  // edge. The pool travels in with the beam as it comes down, and they settle
  // together.
  const LAMP_SPREAD = 320;
  const LAMP_POOL = { x: 355, y: 255 };
  const SIDE_POOL = { x: 480, y: 290 };
  type LampBeam = {
    lamp: (typeof LAMPS)[number];
    mirror: number;
    origin: InstanceType<typeof THREE.Vector3>;
    cone: InstanceType<typeof THREE.Mesh>;
    pool: InstanceType<typeof THREE.Mesh>;
    material: InstanceType<typeof THREE.ShaderMaterial>;
  };
  const landBeam = (
    { lamp, mirror, origin, cone, pool, material }: LampBeam,
    [dx, dy, dz]: Direction,
    poolSize = LAMP_POOL,
  ) => {
    direction.set(dx, dy, dz);
    cone.position.copy(origin);
    cone.quaternion.setFromUnitVectors(up, direction);
    cone.scale.set(LAMP_SPREAD, BEAM_LENGTH, LAMP_SPREAD);
    const reach = dy < -0.02 ? (toWorld(0, lamp.floor.y).y - origin.y) / dy : Infinity;
    const lands = reach < BEAM_LENGTH;
    material.uniforms.uFloor.value = lands ? 1 - reach / BEAM_LENGTH : -1;
    pool.visible = lands;
    if (lands) pool.position.copy(origin).addScaledVector(direction, reach);
    pool.scale.set(poolSize.x * mirror, poolSize.y, 1);
  };
  const lamps = LAMPS.map((lamp, index) => {
    const material = beamMaterial.clone();
    const poolMat = goboMaterial.clone();
    poolMat.uniforms.uSeed.value = LAMP_SEEDS[index];
    // The right-hand pair are the left-hand pair mirrored.
    const mirror = lamp.x > STAGE_WIDTH / 2 ? -1 : 1;
    streakBeam(material, LAMP_SEEDS[index], mirror);
    const flareMat = flareMaterial.clone();
    const cone = new THREE.Mesh(coneGeometry, material);
    const pool = new THREE.Mesh(unitPlane, poolMat);
    const flare = new THREE.Mesh(unitPlane, flareMat);
    flare.position.copy(toWorld(lamp.x, lamp.y, LAMP_Z + 5));
    scene.add(cone, pool, flare);
    return { lamp, mirror, cone, pool, flare, material, poolMat, flareMat, origin: toWorld(lamp.x, lamp.y, LAMP_Z) };
  });

  // --- The final five questions' lights down: 14 lights in a ring across the
  // top, their faint beams closing radially in on the floor's centre (with no
  // pools of their own); and two blue lights at the sides, with pools.
  const WHITE = [0.8, 0.88, 1];
  // `white` is how much of the source's glare is white rather than the beam's colour.
  const makeBeam = (colour: number[], poolSeed: number | null, white = 0.6) => {
    const material = beamMaterial.clone();
    material.uniforms.uColour.value.set(...colour);
    const flareMat = flareMaterial.clone();
    flareMat.uniforms.uColour.value.set(...colour);
    flareMat.uniforms.uWhite.value = white;
    const cone = new THREE.Mesh(coneGeometry, material);
    const flare = new THREE.Mesh(unitPlane, flareMat);
    cone.visible = flare.visible = false;
    scene.add(cone, flare);
    // A pool only where asked for: not under the ring's lights.
    let pool: InstanceType<typeof THREE.Mesh> | null = null;
    let poolMat: InstanceType<typeof THREE.ShaderMaterial> | null = null;
    if (poolSeed !== null) {
      poolMat = goboMaterial.clone();
      poolMat.uniforms.uColour.value.set(...colour);
      poolMat.uniforms.uSeed.value = poolSeed;
      pool = new THREE.Mesh(unitPlane, poolMat);
      pool.visible = false;
      scene.add(pool);
    }
    return { cone, pool, flare, material, poolMat, flareMat };
  };
  // Where a ring beam lands on the floor: a clear-edged spot, a little diffuse
  // at its edge (not a gobo pool: it has no pattern).
  const discMaterial = additive(
    { uColour: { value: new THREE.Vector3(...WHITE) }, uGain: { value: 0 } },
    flatVertex,
    /* glsl */ `
      uniform vec3 uColour; uniform float uGain; varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        gl_FragColor = vec4(uColour * smoothstep(1.0, 0.7, d) * uGain, 1.0);
      }`,
  );
  const floorY = toWorld(0, FLOOR_RING.y).y;
  const ring = Array.from({ length: RING_COUNT }, (_, k) => {
    const head = ringHead(k);
    const beam = makeBeam(WHITE, null);
    beam.flare.position.copy(toWorld(head.x, head.y, LAMP_Z + 5));
    const disc = new THREE.Mesh(unitPlane, discMaterial.clone());
    disc.visible = false;
    scene.add(disc);
    return { ...beam, disc, k, origin: toWorld(head.x, head.y, LAMP_Z) };
  });
  // The pool of light the host stands in, where the ring's beams all land.
  const hostPool = new THREE.Mesh(unitPlane, discMaterial.clone());
  hostPool.position.copy(toWorld(HOST_SPOT.x, HOST_SPOT.y, HOST_SPOT.z));
  hostPool.scale.set(290, 105, 1);
  hostPool.visible = false;
  scene.add(hostPool);
  const hit = new THREE.Vector3();
  const sides = SIDE_LAMPS.map((lamp) => {
    const beam = makeBeam(SIDE_COLOUR, 6.1, 0);
    const pool = beam.pool!;
    const poolMat = beam.poolMat!;
    // The pair are mirror images.
    const mirror = lamp.x > STAGE_WIDTH / 2 ? -1 : 1;
    // The same shafts as the white corner lamps, whose places they take.
    streakBeam(beam.material, LAMP_SEEDS[0], mirror);
    beam.flare.position.copy(toWorld(lamp.x, lamp.y, LAMP_Z + 5));
    return { ...beam, pool, poolMat, lamp, mirror, origin: toWorld(lamp.x, lamp.y, LAMP_Z) };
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

  let state = initialLights();
  let hostProgress = 0;
  let last = performance.now();
  let frame = 0;

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const input = read();
    state = stepLights(state, input.lights, dt, !!input.instant);
    const { progress, forward, spinAngle, finale } = state;
    // With the lights up there is nothing to draw, so don't.
    hostProgress = stepHostLight(hostProgress, !!input.host, dt);
    const host = smoothstep(0, 1, hostProgress);
    const idle = progress === 0 && finale === null && host === 0;
    canvas.style.visibility = idle ? "hidden" : "visible";
    canvas.style.opacity = state.appear < 1 ? String(state.appear) : "";
    if (idle) return;

    haze.material.uniforms.uLevel.value = hazeLevel(progress);
    floor.material.uniforms.uLevel.value = floorLevel(progress);

    // The lamps give way to the ring while it is on the host: at full they burn
    // out to white where the two cross.
    const giveWay = 1 - 0.75 * host;
    for (const [index, item] of lamps.entries()) {
      const level = lampLevel(progress) * giveWay;
      const visible = level > 0;
      item.cone.visible = item.pool.visible = item.flare.visible = visible;
      if (!visible) continue;
      const swung = swing(progress);
      landBeam(item, lampDirection(item.lamp, swung));
      const spin = forwardSpin(item.lamp, index, spinAngle);
      if (spin !== 0) item.cone.rotateY(spin);
      item.material.uniforms.uGain.value = level * (1 + 0.15 * forward);
      item.poolMat.uniforms.uGain.value = level * poolLevel(swung) * 1.7;

      const size = 105 * forwardFlareScale(item.lamp, swung, forward) * (0.4 + 0.6 * level);
      item.flare.scale.set(size, size, 1);
      item.flareMat.uniforms.uGain.value = level * 0.75;
    }

    // The final five's effect, if it is showing: it plays once, forwards, and
    // its side lights go out when the lights come up.
    const t = finale ?? 0;
    const shown = finale !== null;
    const beamLevel = shown ? finaleBeamLevel(t) * state.fade : 0;
    const headLevel = shown ? ringLevel(t) * state.fade : 0;
    const spread = finaleSpread(t);
    for (const item of ring) {
      item.flare.visible = headLevel > 0.001;
      item.cone.visible = beamLevel > 0.001;
      item.disc.visible = false;
      const [dx, dy, dz] = finaleDirection(item.k, t);
      direction.set(dx, dy, dz);
      // A light flares only as it faces the viewer: none while it points away
      // (the back ones at the start), growing as it turns towards them. The
      // rig is close, so its near side is bigger than its far side.
      const glare = lensGlare(ringFacing(item.k, t));
      item.flare.visible = headLevel > 0.001 && glare > 0.002;
      if (item.flare.visible) {
        const near = -(ringHead(item.k).y - RING.y) / RING.ry;
        const size = 125 * (1 + 0.3 * near) * (0.4 + 0.6 * glare) * (1 + 0.8 * glare ** 4);
        item.flare.scale.set(size, size, 1);
        item.flareMat.uniforms.uGain.value = headLevel * 1.3 * glare * (1 + 0.5 * glare ** 2);
      }
      if (!item.cone.visible) continue;
      // Where the beam meets the floor, if it points down far enough to.
      let length = BEAM_LENGTH;
      let lands = false;
      if (dy < -0.02) {
        const reach = (floorY - item.origin.y) / dy;
        hit.copy(item.origin).addScaledVector(direction, reach);
        if (reach < 4200 && hit.z < 1100) {
          length = reach;
          lands = true;
        }
      }
      item.material.uniforms.uEnd.value = lands ? 0.3 + 0.7 * spread : 0;
      item.cone.position.copy(item.origin);
      item.cone.quaternion.setFromUnitVectors(up, direction);
      item.cone.scale.set(90, length, 90);
      item.material.uniforms.uGain.value = beamLevel * 0.35;
      if (lands) {
        // It shows as the beam comes down to the floor, and travels in with it,
        // fading with it as they begin to overlap.
        const arrive = smoothstep(2600, 1500, length);
        item.disc.visible = true;
        item.disc.position.copy(hit);
        // Lying on the floor: foreshortened just as the gobo pools are.
        item.disc.scale.set(150, 86, 1);
        item.disc.material.uniforms.uGain.value = beamLevel * arrive * 0.3;
      }
    }
    // On the host, its lights hold still, over whatever it was last doing.
    hostPool.visible = host > 0;
    if (host > 0) {
      hostPool.material.uniforms.uGain.value = host * 0.85;
      for (const item of ring) {
        const beam = hostBeam(item.k);
        item.disc.visible = false;
        item.cone.visible = item.flare.visible = true;
        item.cone.position.copy(item.origin);
        item.cone.quaternion.setFromUnitVectors(up, direction.set(...beam.direction));
        item.cone.scale.set(85, beam.length, 85);
        item.material.uniforms.uEnd.value = 0;
        item.material.uniforms.uGain.value = host * 0.42;
        const near = -(ringHead(item.k).y - RING.y) / RING.ry;
        const size = 120 * (1 + 0.3 * near);
        item.flare.scale.set(size, size, 1);
        item.flareMat.uniforms.uGain.value = host * 0.9;
      }
    }
    // The blue side lights sweep like the ordinary lamps, finishing as the
    // effect ends.
    const sideP = shown ? sideProgress(t) : 0;
    const sideSwung = swing(sideP);
    const side = shown ? lampLevel(sideP) * state.fade * giveWay : 0;
    for (const item of sides) {
      item.cone.visible = item.pool.visible = item.flare.visible = side > 0.001;
      if (!item.cone.visible) continue;
      landBeam(item, sideDirection(item.lamp, sideSwung), SIDE_POOL);
      item.material.uniforms.uGain.value = side * 0.8;
      item.poolMat.uniforms.uGain.value = side * poolLevel(sideSwung) * 1.7;
      const size = 230 * sideFlare(t) * flareScale(item.lamp, sideSwung);
      item.flare.scale.set(size, size, 1);
      item.flareMat.uniforms.uGain.value = side * 0.6;
    }
    bloom.strength = 0.25 + 0.4 * Math.max(progress, shown ? 0.6 : 0, 0.4 * host);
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
      [...ring, ...sides].forEach((item) => {
        item.material.dispose();
        item.poolMat?.dispose();
        item.flareMat.dispose();
      });
      ring.forEach((item) => item.disc.material.dispose());
      hostPool.material.dispose();
      discMaterial.dispose();
      goboMaterial.dispose();
      beamMaterial.dispose();
      flareMaterial.dispose();
      renderer.dispose();
    },
  };
}
