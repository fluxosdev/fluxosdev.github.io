// The art styles: how each colour slot is shaded, plus ink outlines and fur shells.
import * as T from 'three';
import { SLOTS } from './data.js';

const ramp = (...v) => { const t = new T.DataTexture(new Uint8Array(v), v.length, 1, T.RedFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
const RAMP = ramp(150, 150, 212, 255, 255), INK = ramp(40, 110, 200, 255);
const nogl = { polygonOffset: false };

export function material(slot, look, hex) {
  const kind = SLOTS[slot]?.[2] || 'cloth', color = new T.Color(hex), glass = kind === 'glass'; let m;
  const std = (o) => new T.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o }), phys = (o) => new T.MeshPhysicalMaterial({ color, ...o });
  if (glass) m = phys({ roughness: .06, metalness: 0, transparent: true, opacity: slot === 'glass' ? .22 : .4, side: slot === 'glass' ? T.FrontSide : T.DoubleSide, depthWrite: false, envMapIntensity: 1.4 });
  else if (look === 'gold') m = phys({ color: color.clone().lerp(new T.Color('#c98f3a'), .72), metalness: .92, roughness: kind === 'gloss' ? .14 : .32, envMapIntensity: 1.5 });
  else if (look === 'sketch') { m = new T.MeshToonMaterial({ color, gradientMap: INK }); hatch(m); }
  else if (kind === 'glow') m = new T.MeshBasicMaterial({ color });
  else if (look === 'toon') m = new T.MeshToonMaterial({ color, gradientMap: RAMP });
  else if (kind === 'metal') m = std({ metalness: .75, roughness: .28, envMapIntensity: 1.5, flatShading: look === 'lowpoly' });
  else if (look === 'vinyl') m = phys({ roughness: .34, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .75 });
  else if (look === 'clay') m = std({ roughness: .78, envMapIntensity: .3 });
  else if (look === 'lowpoly' || look === 'voxel') m = std({ flatShading: true, roughness: .9, envMapIntensity: .4 });
  else if (look === 'retro') m = new T.MeshLambertMaterial({ color });
  else if (kind === 'gloss') m = phys({ roughness: .22, clearcoat: .8, clearcoatRoughness: .1, envMapIntensity: .8 });
  else m = phys({ roughness: 1, sheen: 1, sheenRoughness: .45, sheenColor: color.clone().lerp(new T.Color('#fff'), .35).multiplyScalar(.55), envMapIntensity: .45 });
  m.name = slot; return m;
}

function hatch(m) { // pen strokes that thicken where the light falls off
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float lum = dot(outgoingLight, vec3(.3,.59,.11)) / max(.03, dot(diffuseColor.rgb, vec3(.3,.59,.11)));
      vec2 q = gl_FragCoord.xy / ${Math.min(2, globalThis.devicePixelRatio || 1).toFixed(2)};
      float tone = dot(diffuseColor.rgb, vec3(.3,.59,.11));
      float w = 1.1 * sin(q.y * .05 + q.x * .031);
      float a = smoothstep(.55, .85, sin((q.x + q.y + w) * .95)), b = smoothstep(.5, .85, sin((q.x - q.y + w) * .95));
      float ink = max(a * step(lum, .92), b * step(lum, .5)); ink = max(ink, step(tone, .05) * .92); ink = max(ink, b * step(tone, .16));
      outgoingLight = mix(mix(vec3(.96,.93,.87), diffuseColor.rgb + .12, .42), vec3(.035,.03,.06), ink * .88);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hatch';
}

export function outline(width, color = '#241420') {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide }); m.userData.w = { value: width };
  m.onBeforeCompile = s => { s.uniforms.uW = m.userData.w; s.vertexShader = 'uniform float uW;\n' + s.vertexShader.replace('#include <project_vertex>', `
    #ifdef USE_SKINNING
      transformed += normalize(objectNormal) * uW;
    #else
      transformed += normal * uW;
    #endif
    #include <project_vertex>`); };
  m.customProgramCacheKey = () => 'outline'; return m;
}

// one fur layer; h runs 0..1 from skin to tip
export function furLayer(h, len) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .35 }); m.userData.len = len;
  m.onBeforeCompile = s => {
    s.uniforms.uLen = len; s.uniforms.uH = { value: h };
    s.vertexShader = 'attribute float fl; uniform float uLen, uH; varying vec3 vRest; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRest = position; vF = fl; vec3 dirF = normalize(objectNormal + vec3(0., -.75, .0) * uH * uH);
      transformed += dirF * uLen * fl * uH;`);
    s.fragmentShader = `uniform float uH; varying vec3 vRest; varying float vF;
      float hs(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vF < .04) discard; float n = ns(vRest * 150.) * .62 + ns(vRest * 46.) * .38; if (n < .24 + uH * .5) discard;
      diffuseColor.rgb *= mix(.66, 1.12, uH) * (.86 + .28 * ns(vRest * 60.));`);
  };
  m.customProgramCacheKey = () => 'fur'; return m;
}
