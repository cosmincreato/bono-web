// Shell fur for Bono's model (assets/bono-mole.glb). Every mesh that uses the fur material is drawn again as a
// stack of slightly inflated shells; each shell keeps only the pixels that fall inside a strand, so together
// they read as short, soft fur. Strands are the nearest of jittered points on a 3D grid in the mesh's own space, so they
// stick to Bono as he moves. The model's COLOR_0 red channel says how long the fur is (1 = full, 0 = bare,
// around the eyes and mouth). Shared by the app (frontend/src/components) and the download page (bono-web/js).
import * as THREE from 'three';

const VERT_HEAD = /* glsl */`
uniform float uShell;
uniform float uLen;
uniform float uDensity;
attribute vec4 furMask;
varying vec3 vFurP;
varying float vFurM;
`;
const VERT_BODY = /* glsl */`
#include <begin_vertex>
vFurP = position * uDensity;
vFurM = furMask.r;
float furH = uShell * uLen * furMask.r;
transformed += normalize(objectNormal) * furH + vec3(0.0, -furH * uShell * 0.35, 0.0);
`;
const FRAG_HEAD = /* glsl */`
uniform float uShell;
varying vec3 vFurP;
varying float vFurM;
vec3 furHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`;
const FRAG_STRANDS = /* glsl */`
#include <clipping_planes_fragment>
if (uShell > 0.0) {
  if (vFurM < 0.05) discard;
  // nearest strand among the 8 cells around this point (strand roots are jittered inside their cells)
  vec3 base = floor(vFurP - 0.5);
  float best = 9.0, tall = 0.0;
  for (int z = 0; z <= 1; z++) for (int y = 0; y <= 1; y++) for (int x = 0; x <= 1; x++) {
    vec3 c = base + vec3(float(x), float(y), float(z)), h = furHash(c);
    vec3 d = c + 0.15 + 0.7 * h - vFurP;
    float dd = dot(d, d);
    if (dd < best) { best = dd; tall = fract(h.x * 7.13 + h.z * 3.7); }
  }
  float h = 0.55 + 0.45 * tall;
  if (uShell > h) discard;
  if (sqrt(best) > 0.62 * (1.0 - uShell / h)) discard;
}
`;
const FRAG_SHADE = /* glsl */`
#include <color_fragment>
diffuseColor.rgb *= mix(1.0, mix(0.78, 1.1, uShell), vFurM);
`;

/**
 * Adds shell fur to every mesh of `root` whose material is named `materialName`.
 * `length` and `density` are in model units (Bono is about 1.3 tall).
 */
export function addFur(root, { shells = 14, length = 0.035, density = 55, materialName = 'BonoFur' } = {}) {
  let base = null;
  root.traverse(o => { if (!base && o.isMesh && o.material?.name === materialName) base = o.material; });
  if (!base) return [];
  const mats = [];
  for (let i = 0; i <= shells; i++) {
    const m = base.clone();
    m.vertexColors = false;
    const uniforms = { uShell: { value: i / shells }, uLen: { value: length }, uDensity: { value: density } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
        .replace('#include <clipping_planes_fragment>', FRAG_STRANDS).replace('#include <color_fragment>', FRAG_SHADE);
    };
    m.customProgramCacheKey = () => 'bono-fur';
    mats.push(m);
  }
  const targets = [];
  root.traverse(o => { if (o.isMesh && o.material === base) targets.push(o); });
  for (const o of targets) {
    const g = o.geometry;
    if (g.attributes.color) { g.setAttribute('furMask', g.attributes.color); g.deleteAttribute('color'); }
    else if (!g.attributes.furMask) g.setAttribute('furMask', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4));
    o.material = mats[0];
    for (let i = 1; i <= shells; i++) {
      const s = new THREE.Mesh(g, mats[i]);
      s.renderOrder = i; s.frustumCulled = false; s.userData.furShell = true;
      o.add(s);
    }
  }
  return mats;
}
