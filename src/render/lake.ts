import * as THREE from "three";
import { daylight } from "./sky";
import { Reflector } from "three/addons/objects/Reflector.js";
import type { TownScenery } from "./regions";

// Lake Burley Griffin's water jet. Each droplet follows a parabola and drifts downwind.
function waterJet(root: THREE.Group) {
  const seeds = new Float32Array(1700 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = (i * 0.618034 + Math.sin(i * 37) + 1) % 1;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.5, 0), 4.5);
  const time = { value: 0 };
  const spray = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time },
    vertexShader: `
      uniform float time;
      varying float density;
      void main() {
        float t = fract(position.x + time * (.405 + .14 * position.z));
        float h = 6.9 - pow(position.z, 3.) * 3.2;
        float a = position.y * 6.283185;
        float spread = .075 + (.64 + position.z * 1.12) * t * t;
        vec3 p = vec3(cos(a) * spread, 4. * t * (1. - t) * h, sin(a) * spread);
        p.x += t * t * (.8 + .24 * sin(time - t * 2.5));
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp((54. + 120. * t) / max(.1, -v.z), 1., 28.);
        density = mix(.8, .21, smoothstep(.22,.65,t)) * (1. - smoothstep(40.,90.,-v.z));
      }`,
    fragmentShader: `
      varying float density;
      void main() {
        float falloff = 1. - smoothstep(.04, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(.82,.95,1.,falloff * density);
        #include <colorspace_fragment>
      }`,
  }));
  spray.name = "Memorial water jet";
  spray.position.set(-8, 0.06, 1);
  root.add(spray);
  return time;
}

// A small mirror pass picks up actual buildings, trees and swans along this shoreline.
// The original rippled material remains available for distant views and older GPUs.
export function reflectLake(renderer: THREE.WebGLRenderer, world: TownScenery, harbour = false) {
  const surface = world.water;
  if (!surface) return () => {};
  const jet = harbour ? { value: 0 } : waterJet(world.root);
  if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) {
    return (time: number) => { jet.value = time; };
  }
  const reflection = new Reflector(surface.geometry, {
    textureWidth: 512, textureHeight: 320, clipBias: 0.0003, multisample: 0,
    shader: {
      uniforms: {
        textureMatrix: { value: null }, color: { value: null }, tDiffuse: { value: null },
        sun: { value: daylight(harbour ? "sydney" : "canberra") },
        time: { value: 0 }, rippleMap: { value: null }, swimmer: { value: new THREE.Vector2(200, 200) },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 mirror;
        varying vec3 point;
        void main() {
          point = (modelMatrix * vec4(position, 1.)).xyz;
          mirror = textureMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec3 sun;
        uniform sampler2D rippleMap;
        uniform float time;
        uniform vec2 swimmer;
        varying vec4 mirror;
        varying vec3 point;
        void main() {
          vec3 viewDir = normalize(cameraPosition - point);
          vec2 p = point.xz * vec2(.062, .128);
          vec2 wave = vec2(texture2D(rippleMap, p + time * vec2(.013,.019)).r,
                           texture2D(rippleMap, p.yx * 1.52 + time * vec2(.022,-.013)).r) - .5;
          // Cross-wind chop breaks up reflections in the open harbour.
          ${harbour ? `
          vec2 swell = vec2(texture2D(rippleMap, p.yx * .47 + .006 * time).r,
                            texture2D(rippleMap, p * .37 - .009 * time).r) - .5;
          wave = wave * 1.13 + swell * .92;` : ""}
          float d = distance(swimmer, point.xz) * 1.62;
          float wake = sin(15.0*d - 5.2*time) * smoothstep(.1,.68,d) * (1. - smoothstep(.7,2.65,d));
          wave.y += wake * .45;
          vec2 coord = clamp(mirror.xy/mirror.w + wave * ${harbour ? "vec2(.021,.061)" : "vec2(.018,.036)"}, .001, .999);
          vec3 reflected = texture2D(tDiffuse, coord).rgb;
          float fresnel = pow(1. - max(0., viewDir.y), 3.);
          float variation = sin(point.x * .53 + point.z * 1.18) * .5 + .5;
          vec3 water = ${harbour ? "mix(vec3(.006,.068,.157),vec3(.012,.158,.228),.45 + .16 * variation + wave.x * .49)" : "mix(vec3(.014,.208,.258),vec3(.041,.327,.325),variation)"};
          vec3 color = mix(water, reflected, ${harbour ? ".105 + .36" : ".23 + .51"} * fresnel);
          vec3 n = normalize(vec3(wave.x*.25, 1., wave.y*.27));
          float light = max(0., dot(sun, reflect(-viewDir,n)));
          color += vec3(1.,.93,.75) * (1.45*pow(light, 260.) + .11*pow(light, 15.));
          float spray = distance(point.xz, vec2(-7.65, 1.));
          float ripples = .5 + .5 * sin(17. * spray + 2.3 * wave.y - 5.5 * time);
          ${harbour ? "" : "color += (.16 + .32 * ripples) * (1. - smoothstep(.1, 2.4, spray));"}
          color += .18 * pow(max(0., wake), 4.) + .035*wave.x;
          gl_FragColor = vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    },
  });
  reflection.position.copy(surface.position);
  reflection.quaternion.copy(surface.quaternion);
  reflection.name = harbour ? "Sydney Harbour reflections" : "Lake Burley Griffin reflections";
  world.root.add(reflection);
  const uniforms = (reflection.material as THREE.ShaderMaterial).uniforms;
  uniforms.rippleMap.value = surface.material.bumpMap;
  const render = reflection.onBeforeRender.bind(reflection);
  let last = -Infinity;
  reflection.onBeforeRender = (...args) => {
    const now = uniforms.time.value;
    if (now - last < 1 / 15) return;
    last = now;
    render(...args);
  };
  const bounds = new THREE.Box3().setFromObject(surface);
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4();
  return (time: number, camera: THREE.Camera, swimming: boolean, x = 0, z = 0, reflections = true) => {
    jet.value = time;
    const eye = camera.position;
    reflection.visible = reflections && eye.y < 10 && (harbour || (Math.abs(eye.z) < 32 && Math.abs(eye.x) < 43));
    if (reflection.visible) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      reflection.visible = frustum.intersectsBox(bounds);
    }
    surface.visible = !reflection.visible;
    uniforms.time.value = time;
    uniforms.swimmer.value.set(swimming ? x : 200, swimming ? z : 200);
    if (!reflection.visible) last = -Infinity;
  };
}
