// Man-made pieces: one instanced draw per kind, following the ground.
import * as THREE from 'three';
import { patch } from './shared.js';
import { structures } from '../core/world.js';
export class Props {
  constructor(scene, geo, map, normalMap, at) {
    const mat = patch(new THREE.MeshStandardMaterial({ map, normalMap, side: THREE.DoubleSide }), {
      key: 'props', vertHead: 'attribute vec4 color; varying vec4 vC;', vert: 'vC=color;', head: 'varying vec4 vC;',
      map: '#include <map_fragment>\n{ float g=texture2D(uNoise,vW.xz*.6+vW.y*.8).r; diffuseColor.rgb*=mix(.35,1.,vC.g)*(.55+.9*vC.r)*(.75+.5*g); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.058,.02),smoothstep(.5,.75,g)*vC.b*.7); }',
      rough: 'float roughnessFactor=mix(.90,.55,step(.25,vMapUv.x)*step(vMapUv.x,.75));', ao: 'reflectedLight.indirectDiffuse*=vC.g; reflectedLight.indirectSpecular*=vC.g;',
    });
    const by = {}; for (const s of structures()) (by[s.kind] ||= []).push(s); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    for (const k in by) { const m = new THREE.InstancedMesh(geo[k], mat, by[k].length); by[k].forEach((s, i) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); let y = at(s.x, s.z), tilt = 0; if (k === 'fence') { const a = at(s.x - c * 1.15, s.z + n * 1.15), b = at(s.x + c * 1.15, s.z - n * 1.15); tilt = Math.atan2(b - a, 2.3); y = (a + b) / 2; } else if (k === 'container') y -= .05; m.setMatrixAt(i, M.compose(p.set(s.x, y, s.z), q.setFromEuler(e.set(0, s.yaw, tilt, 'YXZ')), one)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); }
  }
}
