// The printed garden remains the source of colour and texture. This pass
// lights a perspective water plane underneath the original score and flowers.
import {
  CanvasTexture, Mesh, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, Vector3, WebGLRenderer
} from '../fsc/three.module.js';

const vertexShader = /* glsl */ `
  varying vec3 world;
  void main() {
    vec4 positionWorld = modelMatrix * vec4(position, 1.0);
    world = positionWorld.xyz;
    gl_Position = projectionMatrix * viewMatrix * positionWorld;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D paper, slopes;
  uniform vec2 resolution;
  uniform vec3 tint;
  uniform float clock;
  uniform float sweep;
  uniform float sceneTone;
  uniform vec3 touches[6];
  varying vec3 world;

  void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    vec2 p = world.xz;
    // Analytic slopes of three gentle waves; no repeated texture tiles.
    float a = dot(p, vec2(4.1, 6.2)) + clock * .58;
    float b = dot(p, vec2(-1.7, 12.4)) - clock * .71;
    float c = dot(p, vec2(7.4, 14.2)) + clock * 1.16;
    vec2 slope = vec2(.025, .048) * cos(a)
               + vec2(-.016, .071) * cos(b)
               + vec2(.022, .040) * cos(c);
    float rings = 0.0;
    vec2 scoreUV = vec2(uv.x, 1.0 - uv.y);
    for (int i = 0; i < 6; i++) {
      vec3 tap = touches[i];
      if (tap.z >= 0.0 && tap.z < 2.8) {
        vec2 d = (scoreUV - tap.xy) * vec2(1.0, 1.48);
        float r = length(d);
        float band = r - (.014 + tap.z * .039);
        float energy = (1.0 - tap.z / 2.8) * exp(-abs(band) * 35.0);
        float height = texture2D(slopes,vec2(min(1.,r*9.),1.-min(1.,tap.z/1.5))).r;
        float wobble = cos(band * 176.0) * energy + (height-.502)*2.5*(1.-smoothstep(1.,1.5,tap.z));
        slope += d / max(r, .002) * wobble * .080;
        rings += wobble * .030;
      }
    }
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
    vec3 eye = normalize(cameraPosition - world);
    vec3 light = normalize(vec3(.12, .68, -.65));
    vec3 halfDir = normalize(eye + light);
    float lightness = pow(max(dot(n, halfDir), 0.0), 26.0);
    float fresnel = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 3.0);

    // Perspective splits one reflection into a narrow gap in the distance
    // and a larger, broken ribbon nearer the viewer.
    float depth = 1.0 - uv.y;
    float shift = .015 * sin(p.y * 3.5 + clock * .38);
    float center = mix(.56, .51, depth) + shift;
    float width = mix(.064, .245, depth);
    float ribbon = exp(-pow(abs(uv.x - center) / width, 2.0) * 2.1);
    float flecks = pow(.5 + .5 * sin(p.y * 16.0 + .7 * sin(p.x * 7.0) + clock * .74), 5.0);
    float shimmer = ribbon * (.35 + .65 * flecks) * (.41 + .59 * lightness);
    shimmer *= smoothstep(.02, .23, depth) * (1.0 - smoothstep(.74, 1.0, depth));

    float pool=smoothstep(.495,.56,depth);
    vec2 bend = pool * vec2(slope.x * .075, slope.y * .032);
    vec3 art = texture2D(paper, clamp(uv + bend, vec2(.001), vec2(.999))).rgb;
    float grain = sin(p.y * 29.0 + sin(p.x * 6.2) + .77 * clock);
    float shadow = .046 * depth + .016 * grain;
    float cycle = 0.0;
    if (sweep >= 0.0) {
      float r = length((scoreUV - vec2(.5, 545.0 / 730.0)) * vec2(1100.0, 2336.0));
      cycle = .026 * exp(-abs(r - sweep * 560.0) * .075);
    }
    vec3 water = art * (1.0 - shadow);
    water = mix(water, tint, .10 * fresnel + shimmer * sceneTone + cycle);
    water = clamp(water + tint * (rings + flecks * .014), 0.0, 1.0);
    gl_FragColor = vec4(mix(art,water,pool), 1.0);
  }
`;

export function createWater(background, aspect, waves) {
  const map=document.createElement('canvas');
  map.width=72; map.height=60;
  const c=map.getContext('2d'), pixels=c.createImageData(72,60);
  waves.flat().forEach((v,i)=>{pixels.data[4*i]=v+128; pixels.data[4*i+3]=255});
  c.putImageData(pixels,0,0);
  const view = document.createElement('canvas');
  const renderer = new WebGLRenderer({
    canvas: view, alpha: false, antialias: false, depth: false,
    stencil: false, powerPreference: 'low-power'
  });
  const stage = new Scene();
  // Use the shared local build's camera object with a perspective projection.
  // Its inverse is needed for Three's view/frustum calculations.
  const camera = new OrthographicCamera();
  const near = .1, far = 75, top = near * Math.tan(43 * Math.PI / 360);
  camera.projectionMatrix.makePerspective(-top * aspect, top * aspect, top, -top, near, far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.position.set(0, 2.45, 4.4);
  camera.lookAt(0, 0, -.8);
  const geometry = new PlaneGeometry(76, 76);
  geometry.rotateX(-Math.PI / 2);
  const texture = new CanvasTexture(background);
  texture.generateMipmaps = false;
  const uniforms = {
    slopes: {value:new CanvasTexture(map)}, paper: {value: texture},
    resolution: {value: {x: 0, y: 0}},
    tint: {value: new Vector3()},
    clock: {value: 0},
    sweep: {value: -1},
    sceneTone: {value: 0},
    touches: {value: Array.from({length: 6}, () => new Vector3(0, 0, -1))}
  };
  stage.add(new Mesh(geometry, new ShaderMaterial({vertexShader, fragmentShader, uniforms, depthTest: false})));
  const strength = {morning: .31, evening: .33, night: .41};
  let lost = false, previousScene, previousWidth;
  view.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  view.addEventListener('webglcontextrestored', () => {
    lost = false;
    previousScene = undefined;
    texture.needsUpdate = true;
  });

  return (target, scene, s, time, sweep, ripples, cssWidth) => {
    if (lost) return false;
    const width = cssWidth > 590 ? 1100 : 780;
    if (width !== previousWidth) {
      const height = Math.round(width / aspect);
      renderer.setSize(width, height, false);
      Object.assign(uniforms.resolution.value, {x: width, y: height});
      previousWidth = width;
    }
    if (scene !== previousScene) {
      const hex = Number.parseInt(s.wash.slice(1), 16);
      uniforms.tint.value.set((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
      uniforms.sceneTone.value = strength[scene];
      texture.needsUpdate = true;
      previousScene = scene;
    }
    uniforms.clock.value = time;
    uniforms.sweep.value = sweep;
    for (let i = 0; i < 6; i++) {
      const q = ripples[ripples.length - 1 - i];
      if (q) uniforms.touches.value[i].set(q.x / background.width, q.y / background.height, time - q.t);
      else uniforms.touches.value[i].z = -1;
    }
    renderer.render(stage, camera);
    if (renderer.getContext().isContextLost()) return false;
    target.drawImage(view, 0, 0, background.width, background.height);
    return true;
  };
}
