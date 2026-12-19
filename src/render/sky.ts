import * as THREE from "three";
import type { WorldBuild } from "./world";

// A seamless noise tile is cheaper than evaluating a hash at every octave on a tablet.
export function addSky(scene: THREE.Scene, world: WorldBuild, airport: THREE.Group) {
  const pixels = new Uint8Array(256 * 256);
  let seed = 7943;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const noise = new THREE.DataTexture(pixels, 256, 256, THREE.RedFormat);
  noise.magFilter = noise.minFilter = THREE.LinearFilter;
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.needsUpdate = true;
  const time = { value: 0 };
  // The wings, fuselage and windows catch the same skyline as the lake.
  for (const root of [airport, world.root]) root.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const mat = mesh.material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || mat.roughness > 0.4 || mat.envMap) return;
    mat.envMap = world.water.material.envMap;
    mat.envMapIntensity = mat.roughness < 0.3 ? 0.9 : 0.52;
  });
  // Use the sky's noise at metre and meadow scales to break up the tiling grass.
  world.root.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || mesh.material.map !== world.ground.material.map) return;
    mesh.material.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.grassNoise = { value: noise };
      shader.uniforms.sunTime = time;
      shader.vertexShader = "varying vec2 lawn;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        lawn = (modelMatrix * vec4(position, 1.)).xz;
      `);
      shader.fragmentShader = "uniform float sunTime; uniform sampler2D grassNoise; varying vec2 lawn;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        float patches = texture2D(grassNoise, lawn / 1200.).r * .6
                      + texture2D(grassNoise, lawn / 447.).r * .28
                      + texture2D(grassNoise, lawn / 157.).r * .12;
        vec3 tint = mix(vec3(.55,.85,.87), vec3(1.46,1.18,.89), smoothstep(.2,.84,patches));
        float shade = texture2D(grassNoise, (lawn + vec2(.48,.2) * sunTime) / 5100.).r;
        diffuseColor.rgb *= tint * (.83 + .3 * texture2D(grassNoise, lawn / 2900.).r)
                          * mix(vec3(.67,.75,.85), vec3(1.08), smoothstep(.16,.65,shade));
      `);
    };
  });
  const sunDirection = new THREE.Vector3(-0.54, 0.77, 0.44).normalize();
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: { noiseMap: { value: noise }, time, sun: { value: sunDirection } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform vec3 sun;
      uniform float time;
      varying vec3 ray;
      float clouds(vec2 p) {
        vec2 uv = p / 256.;
        return texture2D(noiseMap,uv).r*.51 + texture2D(noiseMap,uv*2.07).r*.26 +
               texture2D(noiseMap,uv*4.19).r*.13 + texture2D(noiseMap,uv*8.5).r*.07 +
               texture2D(noiseMap,uv*17.21).r*.03;
      }
      void main() {
        vec3 r = normalize(ray);
        float up = max(0., r.y);
        float sunlight = max(0., dot(r, sun));
        vec3 col = mix(vec3(.78,.90,.94), vec3(.115,.495,.85), smoothstep(-.04,.32,up));
        col = mix(col,vec3(.018,.155,.51),smoothstep(.19,.86,up));
        col += vec3(1.,.86,.63) * (.21*pow(sunlight,9.) + .52*pow(sunlight,160.) + 1.45*smoothstep(.9994,.9998,sunlight));
        if(up > .005) {
          vec2 p = r.xz * vec2(3.25,4.3) / (up + .115) + vec2(.082*time,5.3);
          float n = clouds(p);
          float cover = smoothstep(.485,.688,n) * smoothstep(.01,.15,up);
          float lit = texture2D(noiseMap, (p + sun.xz * .32) / 256.).r;
          vec3 cloud = mix(vec3(.57,.69,.82),vec3(1.14,1.085,1.),smoothstep(.46,.75,n + up*.12 + (.5-lit)*.25));
          col = mix(col, cloud, cover);
        }
        if (up < .32) {
          vec2 az = normalize(r.xz);
          float ridge = .112 + clouds(az * 4.4) * .168 + .047 * (clouds(az * 22.) - .5);
          vec3 haze = mix(vec3(.74,.86,.91),vec3(.47,.66,.78),smoothstep(.01,.27,up));
          col = mix(col, haze, 1. - smoothstep(ridge-.002,ridge+.002,up));
        }
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), material);
  sky.frustumCulled = false;
  sky.renderOrder = 999;
  scene.add(sky);
  const fog = scene.fog = new THREE.Fog("#d6e6ec", 36, 198);
  const hemi = new THREE.HemisphereLight("#d5ebff", "#dfc397", 1.61);
  const sun = new THREE.DirectionalLight("#fff0d2", 2.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 125 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.024;
  sun.shadow.bias = -0.00023;
  sun.shadow.radius = 2;
  const rim = new THREE.DirectionalLight("#caeaff", 0.46);
  rim.position.set(10, 8, -18);
  scene.add(hemi, sun, sun.target, rim);
  return (elapsed: number, camera: THREE.Camera) => {
    time.value = elapsed;
    const altitude = THREE.MathUtils.smoothstep(camera.position.y, 6, 23);
    fog.near = 36 + altitude * 21;
    fog.far = 194 + altitude * 69;
    sky.position.copy(camera.position);
    // Follow the action, keeping the available shadow texels close to the animal.
    sun.target.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 60);
  };
}
