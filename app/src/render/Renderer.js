import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    flow: { value: 0 },
    alert: { value: 0 },
    vignette: { value: 0.55 },
    grain: { value: 0.07 },
    aberration: { value: 0.0012 },
    scanlines: { value: 0.35 },
    resolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform float flow;
    uniform float alert;
    uniform float vignette;
    uniform float grain;
    uniform float aberration;
    uniform float scanlines;
    uniform vec2 resolution;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec2 dir = uv - 0.5;
      float ca = aberration * (0.6 + alert * 2.2);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir * ca).b;

      float n = hash(uv * resolution + vec2(time * 31.0, time * 17.0));
      col += (n - 0.5) * (grain * (0.65 + 0.35 * (1.0 - flow)));
      col *= 1.0 - scanlines * 0.055 * (0.5 + 0.5 * sin(uv.y * resolution.y * 1.35));

      float v = smoothstep(0.88, 0.24, length(dir));
      col *= mix(1.0, v, vignette + alert * 0.22);

      // Yellowed institutional grade, lifted shadows.
      col = col * vec3(1.06, 0.99, 0.78) + vec3(0.010, 0.009, 0.003);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class Renderer {
  constructor(canvas, quality) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality.name !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, quality.pixelRatio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.renderer.shadowMap.enabled = !!quality.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0a06);
    this.scene.fog = new THREE.FogExp2(0x171308, 0.032);

    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 90);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = null;
    if (quality.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.82);
      this.composer.addPass(this.bloom);
    }
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());

    this.width = 1;
    this.height = 1;
    this._lastInfo = { calls: 0, triangles: 0 };
  }

  setCamera(camera) {
    this.camera = camera;
    this.composer.passes[0].camera = camera;
  }

  resize(width, height) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    const dpr = Math.min(globalThis.devicePixelRatio || 1, this.quality.pixelRatio);
    const pixels = this.width * this.height * dpr * dpr;
    const scale = pixels > this.quality.maxPixels ? Math.sqrt(this.quality.maxPixels / pixels) : 1;
    const w = Math.floor(this.width * scale);
    const h = Math.floor(this.height * scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    if (this.camera.isPerspectiveCamera) {
      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();
    }
    this.grade.uniforms.resolution.value.set(w, h);
  }

  render(dt, state = {}) {
    const u = this.grade.uniforms;
    u.time.value = state.time || 0;
    u.flow.value = state.flow ?? 0;
    u.alert.value = state.alert ?? 0;
    u.vignette.value = state.vignette ?? 0.55;
    u.grain.value = this.quality.post === 'minimal' ? 0.022 : 0.045;
    u.aberration.value = this.quality.post === 'minimal' ? 0.0006 : 0.0012;
    u.scanlines.value = this.quality.post === 'full' ? 0.22 : this.quality.post === 'reduced' ? 0.14 : 0;
    if (this.bloom) this.bloom.strength = 0.32 + (state.flow || 0) * 0.1;
    this.renderer.info.reset();
    this.composer.render(dt);
    this._lastInfo.calls = this.renderer.info.render.calls;
    this._lastInfo.triangles = this.renderer.info.render.triangles;
  }

  get info() {
    return this._lastInfo;
  }

  dispose() {
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}
