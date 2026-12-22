// Streamed terrain: a quadtree of chunks built in a worker, fine near the runner, coarse to the horizon.
import * as THREE from 'three';
import { patch, U } from './shared.js';

export const GROUND = /* glsl */`
uniform mediump sampler2DArray uGA,uGN;
void addLayer(float l,float w,vec2 uv,vec2 dx,vec2 dy,inout vec3 a,inout vec3 n,inout float s){
  if(w<.02)return; vec3 m=textureGrad(uGN,vec3(uv,l),dx,dy).rgb; float k=w*(.18+m.b*m.b); a+=textureGrad(uGA,vec3(uv,l),dx,dy).rgb*k; n+=vec3(m.rg*2.-1.,m.b)*k; s+=k; }`;

export class Terrain {
  constructor(scene, chunkSource, arrays, ground) {
    this.scene = scene; this.ground = ground; this.src = chunkSource; this.chunks = new Map(); this.pending = new Set(); this.k = 1.5; this.keep = 420; this.tick = 0; this.group = new THREE.Group(); scene.add(this.group);
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.userData.uniforms = { uGA: { value: arrays.a }, uGN: { value: arrays.n } };
    this.mat = patch(m, {
      key: 'terrain', lamps: true, vertHead: 'attribute vec4 cover; varying vec4 vC; varying vec3 vN;', vert: 'vC=cover; vN=normal;',
      head: `varying vec4 vC; varying vec3 vN; ${GROUND}`,
      map: /* glsl */`
        vec3 N0=normalize(vN),a=vec3(0.),n=vec3(0.),alb; float s=0.; float dist=distance(cameraPosition,vW); vec4 mac=texture2D(uNoise,vW.xz*.0127);
        float rk=clamp(vC.b+(mac.g-.5)*.5*step(.04,vC.b),0.,1.),dirt=worn(vC.r,vW.xz),fo=vC.g*(1.-rk),gr=max(0.,1.-dirt-fo-rk); dirt*=1.-rk;
        float far=smoothstep(14.,55.,dist); vec2 p=vW.xz*.5,dx=dFdx(p),dy=dFdy(p),q=mat2(.80,.60,-.60,.80)*vW.xz*.083,ex=dFdx(q),ey=dFdy(q);
        if(far<1.){float w=1.-far; addLayer(0.,gr*w,p,dx,dy,a,n,s);addLayer(1.,dirt*w,p,dx,dy,a,n,s);addLayer(2.,fo*w,p,dx,dy,a,n,s);}
        if(far>0.){addLayer(0.,gr*far,q,ex,ey,a,n,s);addLayer(1.,dirt*far,q,ex,ey,a,n,s);addLayer(2.,fo*far,q,ex,ey,a,n,s);}
        vec3 T=vec3(1.,0.,0.),B=vec3(0.,0.,1.); vec3 nw=N0;
        if(rk>.02){ vec3 b=pow(abs(N0),vec3(6.)); b/=b.x+b.y+b.z; vec3 r=vW*mix(.21,.021,smoothstep(120.,900.,dist)); vec3 rx=dFdx(r),ry=dFdy(r); float w=rk;
          if(b.x>.05)addLayer(3.,w*b.x,r.zy,rx.zy,ry.zy,a,n,s); if(b.y>.05)addLayer(3.,w*b.y,r.xz,rx.xz,ry.xz,a,n,s); if(b.z>.05)addLayer(3.,w*b.z,r.xy,rx.xy,ry.xy,a,n,s); }
        a/=max(s,1e-4); n/=max(s,1e-4); alb=a*a*(a*.305+.695);                                   // sRGB -> linear
        vec3 gt=grassTint(vW.xz); alb=mix(alb,alb*gt*vec3(1.72,1.74,1.30),gr); alb*=mix(vec3(1.),vec3(.80,.73,.64)*(.62+.66*mac.b),dirt); { vec4 md=texture2D(uNoise,vW.xz*.11); alb*=(.74+.52*md.r)*mix(1.,.80+.40*md.b,1.-far); }
        vec4 cn=texture2D(uNoise,vW.xz*.045); vec3 canopy=mix(vec3(.020,.034,.012),vec3(.060,.085,.024),cn.r*cn.g*2.2); alb=mix(alb,canopy,fo*smoothstep(uTreeFar*.72,uTreeFar*1.1,dist)*.92);
        float wet=max(smoothstep(1.1,.05,vW.y)*step(-6.,vW.y),uRain*(.35+.5*dirt)); alb*=1.-.55*wet;
        float snow=smoothstep(360.,520.,vW.y+(mac.r-.5)*170.)*smoothstep(.55,.80,N0.y); alb=mix(alb,vec3(.72,.76,.82),snow);
        vec3 tint;float cov,line; territory(vW.xz,tint,cov,line); line+=cov*wave(vW.xz); float lum=dot(alb,vec3(.3,.55,.15)); alb=mix(alb,tint*mix(vec3(1.),tint,.72)*(lum*1.9+.008)+alb*.09,min(cov*.76*uSubtle,.92));
        diffuseColor.rgb=alb; float gAO=mix(.55,1.,n.z)*mix(1.,.72,fo*(1.-far)); float gR=mix(mix(.93,.80,rk),.38,wet*.8);`,
      rough: 'float roughnessFactor=gR;',
      normal: `n.xy*=mix(1.,.35,far*(1.-rk)); vec3 gn=normalize(N0+vec3(n.x,0.,-n.y)*mix(.75,1.05,rk)+vec3(0.,0.,0.)); normal=normalize((viewMatrix*vec4(gn,0.)).xyz);`,
      emissive: `totalEmissiveRadiance+=uGl*mix(tint*tint*.75+tint*.25,vec3(1.),.01+.22*smoothstep(.85,1.5,line))*line*(.4+1.1*uSubtle);`,
      ao: 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*.6;',
    });
    this.idx = {};
  }
  index(n) {
    if (this.idx[n]) return this.idx[n]; const a = [], w = n + 1;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * w + i; a.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    const ring = [], sk = w * w; for (let i = 0; i < n; i++) ring.push(i); for (let j = 0; j < n; j++) ring.push(j * w + n); for (let i = n; i > 0; i--) ring.push(n * w + i); for (let j = n; j > 0; j--) ring.push(j * w);
    ring.forEach((q, i) => { const r = ring[(i + 1) % ring.length], s0 = sk + i, s1 = sk + (i + 1) % ring.length; a.push(q, r, s0, r, s1, s0); });
    return this.idx[n] = new THREE.BufferAttribute(new Uint16Array(a), 1);
  }
  build(key, d) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3, true)); g.setAttribute('cover', new THREE.BufferAttribute(d.cov, 4, true)); g.setIndex(this.index(d.n));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, d.min, 0), new THREE.Vector3(d.size, d.max, d.size)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, this.mat); m.position.set(d.x, 0, d.z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; m.userData.t = this.tick; this.group.add(m); this.chunks.set(key, m); if (d.size <= 128 && this.ground.edits.size) this.apply(m, d.x, d.z, d.x + d.size, d.z + d.size);
  }
  /** Player terrain edits on top of the generated chunk: heights, normals and bare soil. */
  apply(m, x0, z0, x1, z1) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.cover, G = this.ground, u = m.userData; let hit = false; const D = (x, z) => G.delta(Math.round(x), Math.round(z));
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) + m.position.x, z = P.getZ(i) + m.position.z; if (x < x0 - 1.5 || x > x1 + 1.5 || z < z0 - 1.5 || z > z1 + 1.5) continue; const d = D(x, z), gx = D(x + 1, z) - D(x - 1, z), gz = D(x, z + 1) - D(x, z - 1); if (!d && !gx && !gz && !u.base) continue;
      u.base ||= { y: P.array.slice(), n: N.array.slice() }; const y0 = u.base.y[i * 3 + 1], ny = u.base.n[i * 3 + 1] / 127 || 1, sx = -u.base.n[i * 3] / 127 / ny + gx / 2, sz = -u.base.n[i * 3 + 2] / 127 / ny + gz / 2, l = 127 / Math.hypot(sx, 1, sz); P.array[i * 3 + 1] = y0 + d; N.array[i * 3] = -sx * l; N.array[i * 3 + 1] = l; N.array[i * 3 + 2] = -sz * l; const k = Math.min(1, Math.abs(d) * 3); C.array[i * 4] = Math.max(C.array[i * 4], 235 * k); C.array[i * 4 + 1] *= 1 - k; hit = true; }
    if (hit) { P.needsUpdate = N.needsUpdate = C.needsUpdate = true; if (!u.wide) { u.wide = true; g.boundingBox.min.y -= 7; g.boundingBox.max.y += 7; g.boundingBox.getBoundingSphere(g.boundingSphere); } }
  }
  touch(b) { for (const [k, m] of this.chunks) { const [x, z, s] = k.split(',').map(Number); if (s <= 128 && x <= b.x1 + 1 && x + s >= b.x0 - 1 && z <= b.z1 + 1 && z + s >= b.z0 - 1) this.apply(m, b.x0, b.z0, b.x1, b.z1); } }
  /** Wanted leaves for the current focus. A parent stays visible until all its children have arrived. */
  update(x, z) {
    const want = [], R = 4096;
    const visit = (cx, cz, s) => {
      const dx = Math.max(Math.abs(x - cx - s / 2) - s / 2, 0), dz = Math.max(Math.abs(z - cz - s / 2) - s / 2, 0), key = `${cx},${cz},${s}`;
      this.request(key, cx, cz, s);
      if (s > 32 && Math.hypot(dx, dz) < s * this.k) {
        const h = s / 2, kids = [[cx, cz], [cx + h, cz], [cx, cz + h], [cx + h, cz + h]];
        const ready = kids.map(([a, b]) => { this.request(`${a},${b},${h}`, a, b, h); return this.chunks.has(`${a},${b},${h}`); }).every(Boolean);
        if (ready || !this.chunks.has(key)) { for (const [a, b] of kids) visit(a, b, h); return; }
      }
      want.push(key);
    };
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) visit(i * R, j * R, R);
    const set = new Set(want); for (const [k, m] of this.chunks) { m.visible = set.has(k); }
    this.tick++;
    if (this.chunks.size >  this.keep) for (const [k, m] of this.chunks) if (!m.visible && this.tick - m.userData.t > 40  /* every tile of the walk above counts as used, visible or not */ && +k.split(',')[2] < 1024) { this.group.remove(m); m.geometry.dispose(); this.chunks.delete(k); }
  }
  request(key, x, z, size) { const c = this.chunks.get(key); if (c) { c.userData.t = this.tick; return; } if (this.pending.has(key)) return; this.pending.add(key); this.src(x, z, size).then(d => { this.pending.delete(key); if (!this.dead) this.build(key, d); }); }
}
