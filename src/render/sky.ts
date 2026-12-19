import * as THREE from "three";
import type { TownId, TownScenery } from "./regions";
import { reflectionMap } from "./world";

// The specular path across the water must point towards the disc in the sky.
export function daylight(region: TownId) {
  return region === "outback" ? new THREE.Vector3(-0.73, 0.46, 0.47).normalize() :
    region === "snowy" ? new THREE.Vector3(-0.64, 0.52, 0.62).normalize() :
    region === "sydney" ? new THREE.Vector3(.42, .79, .32).normalize() : new THREE.Vector3(-.72, .65, .37).normalize();
}

// A seamless noise tile is cheaper than evaluating a hash at every octave on a tablet.
export function addSky(scene: THREE.Scene, world: TownScenery, airport: THREE.Group, region: TownId = "canberra") {
  const snow = region === "snowy", red = region === "outback", coast = region === "sydney";
  const horizon = red ? "#ffe3c5" : snow ? "#cfdeed" : coast ? "#c2e0ee" : "#d6e6ec";
  const reflection = world.water?.material.envMap ?? reflectionMap(red ? "#9e5133" : snow ? "#a7c2d7" : "#396783", horizon);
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
    mat.envMap = reflection;
    mat.envMapIntensity = mat.roughness < 0.3 ? 0.9 : 0.52;
  });
  // The mirror pass is off at altitude. Keep the shallows, wind streaks and
  // patches of deep blue visible from the plane without a second scene render.
  if (coast && world.water) {
    world.water.material.onBeforeCompile = (shader) => {
      shader.uniforms.windNoise = { value: noise };
      shader.uniforms.windTime = time;
      shader.fragmentShader = "uniform sampler2D windNoise; uniform float windTime;\n" + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec2 sea = vBumpMapUv - vec2(19.);
        float current = texture2D(windNoise, sea / 630.).r;
        float shoal = smoothstep(.2, .82, current * .72 + texture2D(windNoise, sea / 170.).r * .28);
        vec2 wind = sea * vec2(.009,.041) + vec2(windTime * .0011, .0);
        float crest = texture2D(windNoise, wind).r * .6 + texture2D(windNoise, wind * 3.7).r * .4;
        diffuseColor.rgb *= mix(vec3(.28,.49,.82), vec3(1.06,1.38,1.29), shoal) * (.79 + .42 * crest);
        diffuseColor.rgb += vec3(.12,.15,.15) * smoothstep(.78,1.,crest);
      `);
    };
  }
  // Use the sky's noise at metre and meadow scales to break up the tiling grass.
  world.root.traverse((mesh) => {
    if (!world.ground || !(mesh instanceof THREE.Mesh) || mesh.material.map !== world.ground.material.map) return;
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
  const sunDirection = daylight(region);
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: { noiseMap: { value: noise }, time, sun: { value: sunDirection },
      horizon: { value: new THREE.Color(horizon) }, coverage: { value: red ? 0.59 : snow ? 0.42 : coast ? 0.52 : 0.49 } },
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
      uniform vec3 horizon;
      uniform float coverage;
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
        vec3 col = mix(horizon, vec3(.071,.368,.762), smoothstep(-.065,.32,up));
        col = mix(col,vec3(.016,.115,.414),smoothstep(.16,.89,up));
        col += vec3(1.,.86,.63) * (.21*pow(sunlight,9.) + .52*pow(sunlight,160.) + 1.45*smoothstep(.9994,.9998,sunlight));
        if(up > .005) {
          vec2 p = r.xz * vec2(2.26,3.3) / (up + .104) + vec2(.052*time,5.3);
          // Uneven banks of cumulus with a bright sunward edge, and a
          // fading horizon. Warp the noise grid so the cells don't line up.
          float curl = texture2D(noiseMap, (p.yx * .52 + 3.8) / 256.).r;
          p += vec2(.96, .69) * curl;
          float n = clouds(p);
          float cover = smoothstep(coverage,coverage+.18,n) * smoothstep(.035,.18,up);
          float lit = texture2D(noiseMap, (p + sun.xz * .44) / 256.).r;
          vec3 cloud = mix(vec3(.53,.67,.79),vec3(1.1,1.065,1.),smoothstep(.40,.73,n + up*.16 + (.5-lit)*.41));
          col = mix(col, cloud, cover);
        }
        if (up < .32 && ${region === "canberra" ? "true" : "false"}) {
          vec2 az = normalize(r.xz);
          float ridge = .101 + clouds(az * 4.4) * .161 + .026 * (clouds(az * 22.) - .5);
          float spur = .10 + clouds(az.yx * 7.9) * .12;
          vec3 haze = mix(horizon,vec3(.28,.47,.62),smoothstep(.04,.24,up));
          col = mix(col, haze, .75 * (1. - smoothstep(ridge-.005,ridge+.005,up)));
          col = mix(col, haze*vec3(.77,.90,.96), .67 * (1. - smoothstep(spur-.004,spur+.005,up)));
        }
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 20), material);
  sky.frustumCulled = false;
  sky.renderOrder = 999;
  scene.add(sky);
  // A moving bank beyond the windscreen. Depth testing leaves the instruments
  // and, in chase view, the aircraft visible as the landscape disappears.
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { noiseMap: { value: noise }, time, amount: { value: 0 }, depth: { value: 3 } },
    vertexShader: `
      uniform float depth;
      varying vec2 ray;
      void main() {
        ray = position.xy / vec2(projectionMatrix[0].x, projectionMatrix[1].y);
        // Tilt the bank under the tail so nearby treetops disappear too.
        float distanceToCloud = depth / (1. - ray.y);
        vec4 clip = projectionMatrix * vec4(0.,0.,-distanceToCloud,1.);
        gl_Position = vec4(position.xy, clip.z / clip.w, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D noiseMap;
      uniform float time, amount;
      varying vec2 ray;
      float density(vec2 p){
        vec2 v=p/256.;
        return .53*texture2D(noiseMap,v).r + .26*texture2D(noiseMap,v*2.1).r
             + .14*texture2D(noiseMap,v*4.3).r + .07*texture2D(noiseMap,v*8.5).r;
      }
      void main() {
        vec2 p = ray * (4.5 + sin(time * .91)) + vec2(time * 1.45, -time*.32);
        float body=density(p);
        float edge=density(ray*11. + vec2(-time*3.1,time*.62));
        float veil=smoothstep(.05,.91, amount+(body-.5)*.65+(edge-.5)*.3);
        veil=mix(veil,1.,smoothstep(.8,.97,amount));
        vec3 tint=mix(vec3(.56,.71,.83),vec3(1.,.99,.94),clamp(.69*body+.44*edge+.23*ray.y,0.,1.));
        gl_FragColor=vec4(tint,veil*smoothstep(0.,.25,amount));
        #include <colorspace_fragment>
      }`,
  }));
  mist.frustumCulled = false;
  mist.renderOrder = 1010;
  mist.visible = false;
  scene.add(mist);
  const fog = scene.fog = new THREE.Fog(horizon, 36, 198);
  const hemi = new THREE.HemisphereLight(snow ? "#aecffc" : "#d5ebff", red ? "#e29a61" : snow ? "#c1d3e9" : "#dfc397", snow ? 1.46 : region === "canberra" ? 1.32 : 1.61);
  const sun = new THREE.DirectionalLight(red ? "#ffd09b" : snow ? "#fff8e7" : "#fff0d2", red ? 2.95 : snow ? 2.18 : coast ? 2.14 : 2.76);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 125 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.024;
  sun.shadow.bias = -0.00023;
  sun.shadow.radius = 2;
  const rim = new THREE.DirectionalLight("#caeaff", coast ? .70 : .46);
  rim.position.set(coast ? -12 : 10, 8, coast ? -7 : -18);
  scene.add(hemi, sun, sun.target, rim);
  return (elapsed: number, camera: THREE.PerspectiveCamera, clouds = 0, cockpit = true) => {
    time.value = elapsed;
    mist.visible = clouds > 0;
    mist.material.uniforms.amount.value = clouds;
    mist.material.uniforms.depth.value = cockpit ? 3 : Math.max(19, 17 / camera.aspect) + 13;
    const altitude = THREE.MathUtils.smoothstep(camera.position.y, 6, 23);
    fog.near = 36 + altitude * 21;
    fog.far = (snow ? 242 : red ? 254 : coast ? 232 : 218) + altitude * 69;
    sky.position.copy(camera.position);
    // Follow the action, keeping the available shadow texels close to the animal.
    sun.target.position.set(Math.round(camera.position.x), 0, Math.round(camera.position.z));
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 60);
  };
}
