import { bend } from "./bending.js?v=1";
// A single instanced draw. Each stream follows a short arc in the disk plane.
export function addParticles(THREE, group, time) {
  const count = 64000;
  const geometry = new THREE.InstancedBufferGeometry();
  const strip = new THREE.PlaneGeometry(2, 2, 4, 1);
  geometry.setIndex(strip.index);
  geometry.setAttribute("position", strip.attributes.position);
  const seeds = new Float32Array(count * 4);
  let state = 14917;
  for (let i = 0; i < seeds.length; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    seeds[i] = state / 4294967296;
  }
  geometry.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: { time },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    toneMapped: false,
    vertexShader: bend + `
      attribute vec4 seed;
      uniform float time;
      varying vec2 vCoord;
      varying vec3 vLight;
      void main() {
        vCoord = position.xy;
        float t = seed.x;
        float r = 0.86 + 1.92 * t;
        float omega = 1.42 * inversesqrt(r*r*r);
        float phase = 6.2831853 * seed.y + time * omega;
        float angle = phase + position.x * (0.055 + seed.w * 0.115) / r;
        vec2 dir = vec2(cos(angle), sin(angle));
        float ripple = sin(3.0*angle + 11.0*r - time*0.26);
        float radius = r + 0.009*ripple + position.y*(0.008 + 0.009*seed.z);
        float height = (seed.z - 0.5)*(0.046 + 0.052*t) + 0.008*ripple;
        vec3 p = vec3(dir*radius, height);
        vec3 tangent = normalize(normalMatrix * vec3(-dir.y, dir.x, 0.0));
        float approach = 0.78 + 0.38*tangent.z*inversesqrt(r);
        float fade = smoothstep(0.0, 0.045, t)*(1.0 - smoothstep(0.52,1.0,t));
        float band = 0.76 + 0.24*sin(77.0*r + 2.4*ripple + 2.0*angle);
        vec3 color = mix(vec3(1.0,0.90,0.74), vec3(1.0,0.45,0.17), smoothstep(0.0,0.8,t));
        vLight = color * (0.078 * fade * band * approach * (1.0 - 0.58*t));
        gl_Position = projectionMatrix * vec4(bendLight(p),1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vCoord;
      varying vec3 vLight;
      void main() {
        vec2 edge = max(1.0 - vCoord*vCoord, 0.0);
        float envelope = edge.x*edge.y;
        gl_FragColor = vec4(vLight*12., envelope*envelope*.08333);
      }
    `,
  });
  const streams = new THREE.Mesh(geometry, material);
  streams.name = "Accretion streams";
  streams.frustumCulled = false;
  streams.renderOrder = 3;
  group.add(streams);
  return streams;
}
