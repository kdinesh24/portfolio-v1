import * as THREE from "three";

/**
 * "Snap" disintegration: a snapshot of the page is drawn as a full-screen quad
 * that erodes along a noisy front, while every eroded grain becomes a particle
 * that drifts away on the wind and turns to ash.
 *
 * Everything is a pure function of `uProgress`, so playing progress backwards
 * reassembles the page.
 */

/** How long (in progress units) a grain lives after it breaks off */
const LIFE = 0.5;
const START = -0.03;
const END = 1 + LIFE + 0.03;

const SHARED_GLSL = /* glsl */ `
  uniform float uProgress;
  uniform float uAspect;
  uniform float uSeed;
  uniform float uSat;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p *= 2.03;
      a *= 0.5;
    }
    return v;
  }

  /** 0..1 — when this point of the screen breaks off */
  float dissolveDelay(vec2 uv) {
    vec2 p = vec2(uv.x * uAspect, uv.y);
    float n = fbm(p * 2.4 + uSeed);
    float grain = vnoise(p * 150.0 + uSeed * 3.0);
    float d = 0.5 * uv.x + 0.7 * n + 0.08 * grain;
    return clamp((d - 0.25) / 0.78, 0.0, 1.0);
  }

  vec3 saturateColor(vec3 c) {
    // same weights as CSS grayscale()
    float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(g), c, uSat);
  }
`;

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const QUAD_FRAG = /* glsl */ `
  ${SHARED_GLSL}
  uniform sampler2D uMap;
  uniform vec3 uEdge;
  varying vec2 vUv;

  void main() {
    float left = dissolveDelay(vUv) - uProgress;
    if (left < 0.0) discard;
    vec4 c = texture2D(uMap, vUv);
    vec3 rgb = saturateColor(c.rgb);
    // a thin, faintly lit crumbling edge
    float edge = 1.0 - smoothstep(0.0, 0.018, left);
    rgb = mix(rgb, uEdge, edge * 0.75);
    gl_FragColor = vec4(rgb * c.a, c.a);
  }
`;

const POINTS_VERT = /* glsl */ `
  ${SHARED_GLSL}
  uniform sampler2D uMap;
  uniform vec2 uRes;
  uniform float uLife;
  uniform float uSize;
  uniform vec3 uAsh;
  attribute vec2 aUv;
  attribute vec4 aRand;
  varying vec4 vColor;

  void main() {
    float age = (uProgress - dissolveDelay(aUv)) / uLife;
    if (age <= 0.0 || age >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec4(0.0);
      return;
    }

    vec4 tex = texture2D(uMap, aUv);
    float scale = uRes.y / 900.0;
    vec2 p = aUv * uRes;

    // wind (up and to the right), easing in like real ash catching a breeze
    float strength = 220.0 + 520.0 * aRand.x;
    vec2 wind = normalize(vec2(1.0, 0.42 + aRand.y * 0.5)) * strength;
    vec2 disp = wind * age * age;

    // swirl
    float ph = aRand.z * 6.2831;
    disp += vec2(
      sin(age * 5.0 + ph + p.y * 0.015),
      cos(age * 4.0 + ph * 1.3 + p.x * 0.012)
    ) * (18.0 + 46.0 * aRand.w) * age;

    // a tiny outward kick at the moment it breaks off
    disp += (aRand.yz - 0.5) * 14.0 * sqrt(age);
    disp.y += 70.0 * age * (0.4 + aRand.w);

    p += disp * scale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
    gl_PointSize = uSize * mix(1.0, 0.35 + 0.45 * aRand.w, smoothstep(0.0, 0.8, age));

    vec3 rgb = mix(saturateColor(tex.rgb), uAsh, smoothstep(0.0, 0.45, age) * 0.8);
    float alpha = tex.a * (1.0 - smoothstep(0.45, 1.0, age));
    vColor = vec4(rgb, alpha);
  }
`;

const POINTS_FRAG = /* glsl */ `
  varying vec4 vColor;
  void main() {
    gl_FragColor = vec4(vColor.rgb * vColor.a, vColor.a);
  }
`;

export type DustOptions = {
  width: number;
  height: number;
  dark: boolean;
  /** Initial saturation of the snapshot (0 = grayscale) */
  saturation?: number;
};

export class DustEffect {
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private texture: THREE.CanvasTexture;
  private uniforms: Record<string, THREE.IUniform>;
  private disposables: { dispose: () => void }[] = [];
  private raf = 0;
  private progress = START;

  /**
   * @param image Snapshot of exactly the visible viewport (any pixel scale).
   *              Transparent pixels are treated as background and do not turn to dust.
   */
  constructor(host: HTMLElement, image: HTMLCanvasElement, opts: DustOptions) {
    const { width: W, height: H, dark } = opts;
    this.width = W;
    this.height = H;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(W, H, false);
    this.renderer.setClearColor(0x000000, 0);
    this.canvas = this.renderer.domElement;
    Object.assign(this.canvas.style, {
      position: "absolute",
      inset: "0",
      width: `${W}px`,
      height: `${H}px`,
      pointerEvents: "none",
    });
    host.appendChild(this.canvas);

    this.camera = new THREE.OrthographicCamera(0, W, H, 0, -1, 1);

    this.texture = new THREE.CanvasTexture(image);
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.disposables.push(this.texture);

    this.uniforms = {
      uProgress: { value: START },
      uAspect: { value: W / H },
      uSeed: { value: Math.random() * 100 },
      uSat: { value: opts.saturation ?? 1 },
      uMap: { value: this.texture },
      uRes: { value: new THREE.Vector2(W, H) },
      uLife: { value: LIFE },
      uSize: { value: 1 },
      // dusty grey (neutral, a touch cool) — no warm/sand tint
      uEdge: {
        value: dark
          ? new THREE.Color(0.8, 0.8, 0.82)
          : new THREE.Color(0.34, 0.34, 0.36),
      },
      uAsh: {
        value: dark
          ? new THREE.Color(0.56, 0.56, 0.58)
          : new THREE.Color(0.46, 0.46, 0.48),
      },
    };

    // --- static snapshot that erodes ---
    const quadGeo = new THREE.PlaneGeometry(W, H);
    const quadMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: QUAD_VERT,
      fragmentShader: QUAD_FRAG,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(quadGeo, quadMat);
    quad.position.set(W / 2, H / 2, 0);
    this.scene.add(quad);
    this.disposables.push(quadGeo, quadMat);

    // --- grains ---
    const step = Math.max(2, Math.round(Math.sqrt((W * H) / 300_000)));
    this.uniforms.uSize.value = step * dpr;
    const { uvs, rands } = sampleGrains(image, W, H, step);
    const pointsGeo = new THREE.BufferGeometry();
    // `position` is unused by the shader but three needs it for draw ranges
    pointsGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array((uvs.length / 2) * 3), 3),
    );
    pointsGeo.setAttribute("aUv", new THREE.BufferAttribute(uvs, 2));
    pointsGeo.setAttribute("aRand", new THREE.BufferAttribute(rands, 4));
    const pointsMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: POINTS_VERT,
      fragmentShader: POINTS_FRAG,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
    });
    const points = new THREE.Points(pointsGeo, pointsMat);
    points.frustumCulled = false;
    points.renderOrder = 1;
    this.scene.add(points);
    this.disposables.push(pointsGeo, pointsMat);
  }

  setSaturation(s: number) {
    this.uniforms.uSat.value = s;
  }

  render() {
    this.uniforms.uProgress.value = this.progress;
    this.renderer.render(this.scene, this.camera);
  }

  /** Page → dust */
  dissolve(durationMs: number) {
    return this.play(START, END, durationMs, (t) => t * (0.75 + 0.25 * t));
  }

  /** Dust → page */
  restore(durationMs: number) {
    return this.play(END, START, durationMs, (t) => 1 - (1 - t) ** 1.6);
  }

  private play(
    from: number,
    to: number,
    durationMs: number,
    ease: (t: number) => number,
  ) {
    cancelAnimationFrame(this.raf);
    return new Promise<void>((resolve) => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / durationMs);
        this.progress = from + (to - from) * ease(t);
        this.render();
        if (t < 1) {
          this.raf = requestAnimationFrame(tick);
        } else {
          resolve();
        }
      };
      this.raf = requestAnimationFrame(tick);
    });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

function sampleGrains(
  image: HTMLCanvasElement,
  W: number,
  H: number,
  step: number,
) {
  const ctx = image.getContext("2d", { willReadFrequently: true });
  const iw = image.width;
  const ih = image.height;
  const sx = iw / W;
  const sy = ih / H;
  const uvList: number[] = [];
  if (ctx) {
    const data = ctx.getImageData(0, 0, iw, ih).data;
    for (let y = 0; y < H; y += step) {
      const py = Math.min(ih - 1, Math.floor((y + step / 2) * sy));
      for (let x = 0; x < W; x += step) {
        const px = Math.min(iw - 1, Math.floor((x + step / 2) * sx));
        const a = data[(py * iw + px) * 4 + 3];
        if (a > 20) {
          uvList.push((x + step / 2) / W, 1 - (y + step / 2) / H);
        }
      }
    }
  }
  const uvs = new Float32Array(uvList);
  const rands = new Float32Array((uvList.length / 2) * 4);
  for (let i = 0; i < rands.length; i++) rands[i] = Math.random();
  return { uvs, rands };
}
