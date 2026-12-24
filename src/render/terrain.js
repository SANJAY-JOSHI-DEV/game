// Streamed terrain: a quadtree of chunks built in a worker, fine near the runner, coarse to the horizon.
import * as THREE from 'three';
import { uHole, HOLE_GLSL, dugIn, dugCount } from './holemask.js';
import { patch, U } from './shared.js';

export const GROUND = /* glsl */`
uniform mediump sampler2DArray uGA,uGN;
void addLayer(float l,float w,vec2 uv,vec2 dx,vec2 dy,inout vec3 a,inout vec3 n,inout float s){
  if(w<.02)return; vec3 m=textureGrad(uGN,vec3(uv,l),dx,dy).rgb; float k=w*(.18+m.b*m.b); a+=textureGrad(uGA,vec3(uv,l),dx,dy).rgb*k; n+=vec3(m.rg*2.-1.,m.b)*k; s+=k; }
/** Without the bumps, for what lies further away than anyone can see them. */
void farLayer(float l,float w,vec2 uv,vec2 dx,vec2 dy,inout vec3 a,inout vec3 n,inout float s){ if(w<.02)return; vec3 c=textureGrad(uGA,vec3(uv,l),dx,dy).rgb; float h=clamp(dot(c,vec3(.5,.7,.2)),.3,1.),k=w*(.18+h*h); a+=c*k; n+=vec3(0.,0.,.62)*k; s+=k; }`;

const VERTS = 33 * 33 + 128, INDICES = 32 * 32 * 6 + 128 * 6 + 16 * 16 * 6 + 64 * 6, SLOTS = 440, M = new THREE.Matrix4();
export class Terrain {
  constructor(scene, chunkSource, arrays, ground) {
    this.scene = scene; this.ground = ground; this.src = chunkSource; this.chunks = new Map(); this.pending = new Set(); this.k = 1.5; this.soft = 1; this.keep = 420; this.tick = 0; this.group = new THREE.Group(); scene.add(this.group); this.free = [];
    const uni = { uGA: { value: arrays.a }, uGN: { value: arrays.n }, uHole }, mk = dug => { const m = new THREE.MeshLambertMaterial(); m.userData.uniforms = uni; return patch(m, {
      key: 'terrain4' + (dug ? 'D' : ''), lamps: true, vertHead: 'attribute vec4 cover; varying vec4 vC; varying vec3 vN;', vert: 'vC=cover; vN=normal;',
      head: `uniform sampler2D uWaveT; uniform float uUnder; varying vec4 vC; varying vec3 vN; ${GROUND} ${dug ? HOLE_GLSL : ''}`,
      map: /* glsl */`${dug ? 'if(dugAt(vW.xz)) discard;' : ''}
        vec3 N0=normalize(vN),a=vec3(0.),n=vec3(0.),alb; float s=0.; float dist=distance(cameraPosition,vW); Spots sp=spots(vW.xz); vec4 mac=sp.a;
        float rk=clamp(vC.b+(mac.g-.5)*.5*step(.04,vC.b),0.,1.),dirt=worn(vC.r,sp),fo=vC.g*(1.-rk),gr=max(0.,1.-dirt-fo-rk); dirt*=1.-rk;
        float far=smoothstep(18.,34.,dist); vec2 p=vW.xz*.5; float sub=max(0.,-vW.y)*step(-7.,vW.y),cau=0.;
        if(sub>.01&&dist<55.){ float ml=clamp(log2(dist*.16),0.,4.),m1=smoothstep(55.,25.,dist); vec4 k1=textureLod(uWaveT,vW.xz*.15+uTime*vec2(.031,.017),ml),k2=textureLod(uWaveT,vW.zx*.19-uTime*vec2(.019,.034),ml); /* seen through moving water: the bed sways, and the sun draws a bright net on it */ p+=(k1.rg-.5)*min(sub,1.2)*.16*m1*(1.-uUnder); cau=pow(max(0.,1.-abs(k1.b-k2.a)*3.6),5.)*m1*smoothstep(.02,.5,sub)*exp(-sub*.32); }
        vec2 dx=dFdx(p),dy=dFdy(p),q=mat2(.80,.60,-.60,.80)*vW.xz*.083,ex=dFdx(q),ey=dFdy(q);
        // stones: pebbles along the water, scree below the rock and on worn tracks
        float shore=0.,peb=0.,scr=0.,hn=mac.r*.5+sp.c.b*.5; if(vW.y<3.4&&vW.y>-7.){ shore=smoothstep(2.3+hn,.7,vW.y)*smoothstep(-7.,-2.6,vW.y); peb=clamp(shore*smoothstep(.30,.52,hn+.25*smoothstep(.9,-.3,vW.y)),0.,1.); }
        scr=clamp(max(4.*rk*(1.-rk)*smoothstep(.40,.60,hn),smoothstep(.93,.80,N0.y)*smoothstep(60.,170.,vW.y)*(1.-rk)),0.,1.); float ow=1.-max(peb,scr); dirt*=ow; fo*=ow; gr*=ow;
        if(far<1.){ float w=1.-far; addLayer(0.,gr*w,p,dx,dy,a,n,s); addLayer(1.,dirt*w,p,dx,dy,a,n,s); addLayer(2.,fo*w,p,dx,dy,a,n,s); addLayer(4.,peb*w,p*1.15,dx*1.15,dy*1.15,a,n,s); addLayer(5.,scr*w,p*.8,dx*.8,dy*.8,a,n,s); }
        if(far>0.){ farLayer(0.,gr*far,q,ex,ey,a,n,s); farLayer(1.,dirt*far,q,ex,ey,a,n,s); farLayer(2.,fo*far,q,ex,ey,a,n,s); farLayer(4.,peb*far,q*1.7,ex*1.7,ey*1.7,a,n,s); farLayer(5.,scr*far,q,ex,ey,a,n,s); }
        if(rk>.02){ vec3 b=pow(abs(N0),vec3(6.)); b/=b.x+b.y+b.z; vec3 r=vW*mix(.21,.021,smoothstep(120.,900.,dist)); vec3 rx=dFdx(r),ry=dFdy(r); float w=rk;
          if(b.x>.12)addLayer(3.,w*b.x,r.zy,rx.zy,ry.zy,a,n,s); if(b.y>.12)addLayer(3.,w*b.y,r.xz,rx.xz,ry.xz,a,n,s); if(b.z>.12)addLayer(3.,w*b.z,r.xy,rx.xy,ry.xy,a,n,s); }
        a/=max(s,1e-4); n/=max(s,1e-4); alb=a*a*(a*.305+.695);                                   // sRGB -> linear
        if(gr>.02){ // meadow: the colour of the blades, and the same gusts that move them, out to the horizon
          float l=dot(alb,vec3(.3,.55,.15)),gk=smoothstep(10.,34.,dist),gw=0.,cb=.5; if(dist>12.){ gw=gustFar(vW.xz)*smoothstep(12.,40.,dist)*(1.-.75*smoothstep(500.,1100.,dist)); vec4 t1=texture2D(uNoise,vW.xz*.31+.17),t2=texture2D(uNoise,vec2(dot(vW.xz,uWind.xy)*.09,dot(vW.xz,vec2(-uWind.y,uWind.x))*.15)); cb=t1.g*.45+t1.b*.20+t2.r*.35; }
          vec3 g=meadowGreen(sp)*mix(1.05,.45+l*5.,mix(.85,.45,gk))*mix(1.,.50+1.0*cb,far); g*=mix(.70,.87,smoothstep(6.,30.,dist)); g=mix(g*mix(1.,.80,gk),g*mix(1.2,1.62,gk)+vec3(.014,.018,.009)*gk,smoothstep(.18,.95,gw)); g=mix(g,vec3(dot(g,vec3(.3,.55,.15)))*vec3(1.16,1.02,.62),far*(.18+.55*smoothstep(.40,.66,sp.a.g*.6+sp.b.b*.4)))*mix(1.,.74+.52*smoothstep(.3,.7,sp.b.g),far); alb=mix(alb,g,gr); } alb*=mix(vec3(1.),vec3(.86,.83,.76)*(.62+.66*mac.b),dirt);
        // forest floor: leaves of many years, darker damp hollows, cushions of moss; from afar only the crowns above it
        if(fo>.02){ vec4 lt=mix(texture2D(uNoise,vW.xz*.27),vec4(.5),far); float l=dot(alb,vec3(.3,.55,.15)),h=n.z; vec3 litter=mix(vec3(l)*vec3(1.12,1.,.78),alb,.60)*mix(1.10,1.80,lt.r); float ms=smoothstep(.50,.66,sp.b.g*.75+lt.b*.25+(h-.5)*.18); vec3 moss=vec3(.062,.092,.018)*(.45+1.25*h)*(.7+.6*lt.g); alb=mix(alb,mix(litter,moss,ms*.86),fo);
          vec3 canopy=mix(vec3(.020,.034,.012),vec3(.060,.085,.024),sp.b.r*sp.b.g*2.2); alb=mix(alb,canopy,fo*smoothstep(uTreeFar*.72,uTreeFar*1.1,dist)*.92); }
        alb*=(.80+.40*sp.c.r)*mix(1.,.84+.32*sp.c.b,1.-far);
        if(shore>.01){ float sn=(1.-peb)*shore*dirt; alb=mix(alb,vec3(.30,.255,.185)*(.7+.6*n.z),sn*.75); }   // sand between the pebbles
        float wet=max(smoothstep(1.1,.05,vW.y)*step(-6.,vW.y),uRain*(.35+.5*dirt)); alb*=1.-.55*wet;
        if(sub>0.) alb*=exp(-sub*vec3(.62,.20,.24))*(1.+cau*(1.6+uUnder)*min(1.,uSunCol.g*.25)*max(uSunDir.y,.15));
        float snow=smoothstep(360.,520.,vW.y+(mac.r-.5)*170.)*smoothstep(.55,.80,N0.y); alb=mix(alb,vec3(.72,.76,.82),snow);
        vec3 tint;float cov,line; territory(vW.xz,tint,cov,line); if(cov+line>.001){ line+=cov*wave(vW.xz); float lum=dot(alb,vec3(.3,.55,.15)); alb=mix(alb,tint*mix(vec3(1.),tint,.72)*(lum*1.9+.008)+alb*.09,min(stain(cov,dist),.8)); }
        diffuseColor.rgb=alb; float gAO=mix(.55,1.,n.z)*mix(1.,.72,fo*(1.-far));`,
      normal: `n.xy*=mix(1.,.35,far*(1.-rk)); vec3 gn=normalize(N0+vec3(n.x,0.,-n.y)*mix(.75,1.05,rk)); normal=normalize((viewMatrix*vec4(gn,0.)).xyz);`,
      emissive: `totalEmissiveRadiance+=uGl*(tint*tint*.75+tint*.25)*line*(.4+1.1*uSubtle);`, ambient: true,
      // a wet surface mirrors the sky and the sun
      ao: 'reflectedLight.indirectDiffuse*=gAO*mix(1.,1.18,fo); if(wet>.02){ vec3 vd=normalize(cameraPosition-vW),h=normalize(vd+uSunDir); float f=.03+.5*pow(1.-max(dot(gn,vd),0.),5.); reflectedLight.indirectDiffuse+=wet*(uHor*f*.8+uSunCol*(pow(max(dot(gn,h),0.),60.)*.10)); }',
    }); };
    this.mat = mk(false); this.dugMat = mk(true); this.dug = new Map(); this.idx = {};
  }
  /** Which corners make up the triangles of a tile. `e` = 2 or 4: only every second or fourth row and column inside, for tiles that are as good as smooth without the rest. With `m` a second, coarser set for the mirror picture follows behind. */
  index(n, e, m) {
    if (m) { const key = n * 64 + e * 8 + m; if (this.idx[key]) return this.idx[key]; const A = this.index(n, e).array, B = this.index(n, m).array, C = new Uint16Array(A.length + B.length); C.set(A); C.set(B, A.length); const r = this.idx[key] = new THREE.BufferAttribute(C, 1); r.main = A.length; return r; }
    const key = n * 8 + e; if (this.idx[key]) return this.idx[key]; const a = [], w = n + 1;
    for (let j = 0; j < n; j += e) for (let i = 0; i < n; i += e) { const q = j * w + i, r = q + e, s = q + w * e, t = s + e; a.push(q, s, r, r, s, t); }
    const ring = [], sk = w * w; for (let i = 0; i < n; i++) ring.push(i); for (let j = 0; j < n; j++) ring.push(j * w + n); for (let i = n; i > 0; i--) ring.push(n * w + i); for (let j = n; j > 0; j--) ring.push(j * w);
    ring.forEach((q, i) => { if (i % e) return; const r = ring[(i + e) % ring.length], s0 = sk + i, s1 = sk + (i + e) % ring.length; a.push(q, r, s0, r, s1, s0); });
    return this.idx[key] = new THREE.BufferAttribute(new Uint16Array(a), 1);
  }
  /** How far the coarse version of a tile is off, in parts of its size. */
  bend(d, e) {
    const n = d.n, w = n + 1, P = d.pos, y = (i, j) => P[(j * w + i) * 3 + 1], h = e / 2; let m = 0; for (let j = 0; j <= n; j += e) for (let i = h; i < n; i += e) m = Math.max(m, Math.abs(y(i, j) - (y(i - h, j) + y(i + h, j)) / 2)); for (let j = h; j < n; j += e) for (let i = 0; i <= n; i += e) m = Math.max(m, Math.abs(y(i, j) - (y(i, j - h) + y(i, j + h)) / 2)); return m / d.size;
  }
  build(key, d) {
    const small = d.size < 100, lim = this.soft * (d.size > 900 ? .022 : d.size > 300 ? .016 : small ? 0 : .0095), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3, true)); g.setAttribute('cover', new THREE.BufferAttribute(d.cov, 4, true)); g.setIndex(this.index(d.n, small || this.bend(d, 2) > lim ? 1 : this.bend(d, 4) > lim ? 2 : 4, small ? 2 : 4));
    g.boundingBox = new THREE.Box3(new THREE.Vector3(0, d.min, 0), new THREE.Vector3(d.size, d.max, d.size)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const slot = this.free.pop() ?? this.slot(g), B = this.batch; B.setGeometryAt(slot, g); B.setMatrixAt(slot, M.makeTranslation(d.x, 0, d.z)); B.setVisibleAt(slot, false); const q = B._geometryInfo[slot], fine = [q.start, g.index.main], rough = [q.start + g.index.main, q.count - g.index.main], flat = small && this.bend(d, 2) < this.soft * (d.size > 40 ? .0045 : .0012); [q.start, q.count] = flat ? rough : fine;
    const v = B._geometryInfo[slot].vertexStart, V = d.pos.length / 3, part = (n, k) => B.geometry.attributes[n].array.subarray(v * k, (v + V) * k), m = { slot, v, V, x: d.x, z: d.z, pos: part('position', 3), nor: part('normal', 3), cov: part('cover', 4), t: this.tick, on: false, size: d.size, fine, rough, now: flat ? rough : fine }; this.chunks.set(key, m); if (d.size <= 128 && this.ground.edits.size) this.apply(m, d.x, d.z, d.x + d.size, d.z + d.size);
  }
  /** All tiles live in one buffer and are drawn with one call. Every slot has room for the finest tile, so any slot fits any tile. */
  slot(g) {
    if (!this.batch) { const B = this.batch = new THREE.BatchedMesh(SLOTS, SLOTS * VERTS, SLOTS * INDICES, this.mat); B.receiveShadow = true; B.frustumCulled = false; B.renderOrder = 1; B.matrixAutoUpdate = false; this.group.add(B); this.size = SLOTS; this.used = 0; }
    const B = this.batch; if (this.used === this.size) { this.size += SLOTS >> 1; B.setInstanceCount(this.size); B.setGeometrySize(this.size * VERTS, this.size * INDICES); const A = B.geometry.attributes; for (const c of this.chunks.values()) { c.pos = A.position.array.subarray(c.v * 3, (c.v + c.V) * 3); c.nor = A.normal.array.subarray(c.v * 3, (c.v + c.V) * 3); c.cov = A.cover.array.subarray(c.v * 4, (c.v + c.V) * 4); } }
    this.used++; return B.addInstance(B.addGeometry(g, VERTS, INDICES));
  }
  /** The mirror picture is small and full of ripples: it gets the coarse triangles. */
  mirror(on) { for (const m of this.chunks.values()) if (m.on && m.now !== m.rough) this.range(m, on ? m.rough : m.now); }
  range(m, r) { const q = this.batch._geometryInfo[m.slot]; q.start = r[0]; q.count = r[1]; }
  /** Player terrain edits on top of the generated chunk: heights, normals and bare soil. */
  apply(m, x0, z0, x1, z1) {
    const P = m.pos, N = m.nor, C = m.cov, G = this.ground; let hit = false; const D = (x, z) => G.delta(Math.round(x), Math.round(z));
    for (let i = 0; i < m.V; i++) { const x = P[i * 3] + m.x, z = P[i * 3 + 2] + m.z; if (x < x0 - 1.5 || x > x1 + 1.5 || z < z0 - 1.5 || z > z1 + 1.5) continue; const d = D(x, z), gx = D(x + 1, z) - D(x - 1, z), gz = D(x, z + 1) - D(x, z - 1); if (!d && !gx && !gz && !m.base) continue;
      m.base ||= { y: P.slice(), n: N.slice() }; const y0 = m.base.y[i * 3 + 1], ny = m.base.n[i * 3 + 1] / 127 || 1, sx = -m.base.n[i * 3] / 127 / ny + gx / 2, sz = -m.base.n[i * 3 + 2] / 127 / ny + gz / 2, l = 127 / Math.hypot(sx, 1, sz); P[i * 3 + 1] = y0 + d; N[i * 3] = -sx * l; N[i * 3 + 1] = l; N[i * 3 + 2] = -sz * l; const k = Math.min(1, Math.abs(d) * 3); C[i * 4] = Math.max(C[i * 4], 235 * k); C[i * 4 + 1] *= 1 - k; hit = true; }
    if (hit) { if (m.now !== m.fine) this.range(m, m.now = m.fine); /* dug ground needs every corner */ const A = this.batch.geometry.attributes; for (const [a, k] of [[A.position, 3], [A.normal, 3], [A.cover, 4]]) { a.addUpdateRange(m.v * k, m.V * k); a.needsUpdate = true; } if (!m.wide) { m.wide = true; const b = this.batch._geometryInfo[m.slot]; if (b.boundingSphere) b.boundingSphere.radius += 7; if (b.boundingBox) { b.boundingBox.min.y -= 7; b.boundingBox.max.y += 7; } } }
  }
  touch(b) { for (const m of this.chunks.values()) { const { x, z } = m, s = m.size; if (s <= 128 && x <= b.x1 + 1 && x + s >= b.x0 - 1 && z <= b.z1 + 1 && z + s >= b.z0 - 1) this.apply(m, b.x0, b.z0, b.x1, b.z1); } }
  /** Wanted leaves for the current focus. A parent stays visible until all its children have arrived. */
  update(x, z) {
    const want = [], R = 4096;
    const visit = (cx, cz, s) => {
      const dx = Math.max(Math.abs(x - cx - s / 2) - s / 2, 0), dz = Math.max(Math.abs(z - cz - s / 2) - s / 2, 0), key = `${cx},${cz},${s}`;
      this.request(key, cx, cz, s);
      if (s > 32 && Math.hypot(dx, dz) < s * this.k * (s === 64 ? .72 : s > 600 ? .85 : 1)) {
        const h = s / 2, kids = [[cx, cz], [cx + h, cz], [cx, cz + h], [cx + h, cz + h]];
        const ready = kids.map(([a, b]) => { this.request(`${a},${b},${h}`, a, b, h); return this.chunks.has(`${a},${b},${h}`); }).every(Boolean);
        if (ready || !this.chunks.has(key)) { for (const [a, b] of kids) visit(a, b, h); return; }
      }
      want.push(key);
    };
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) visit(i * R, j * R, R);
    const set = new Set(want); for (const [k, m] of this.chunks) { const v = set.has(k); if (v !== m.on) { m.on = v; this.show(m); } }
    this.tick++;
    if (this.chunks.size >  this.keep) for (const [k, m] of this.chunks) if (!m.on && this.tick - m.t > 40  /* every tile of the walk above counts as used, visible or not */ && +k.split(',')[2] < 1024) { this.free.push(m.slot); this.chunks.delete(k); }
    this.open();
  }
  /** A surface that can have holes costs the graphics chip its early depth test. So only tiles with something dug out are drawn that way, on their own, from the same buffers. */
  show(m) {
    const d = m.on && m.size <= 128 && dugIn(m.x, m.z, m.size); this.batch.setVisibleAt(m.slot, m.on && !d); let e = this.dug.get(m);
    if (!d) { if (e) { this.group.remove(e); this.dug.delete(m); } return; } const B = this.batch, q = B._geometryInfo[m.slot]; if (e && e.src === B.geometry) return; if (e) this.group.remove(e);
    const g = new THREE.BufferGeometry(); for (const k in B.geometry.attributes) g.setAttribute(k, B.geometry.attributes[k]); g.setIndex(B.geometry.index); g.setDrawRange(q.start, q.count); e = new THREE.Mesh(g, this.dugMat); e.src = B.geometry; e.position.set(m.x, 0, m.z); e.frustumCulled = false; e.receiveShadow = true; e.renderOrder = 1; this.group.add(e); this.dug.set(m, e);
  }
  /** After digging or filling: which tiles have holes now. */
  open() { if (this.holes === dugCount()) return; this.holes = dugCount(); for (const m of this.chunks.values()) if (m.on && m.size <= 128) this.show(m); }

  request(key, x, z, size) { const c = this.chunks.get(key); if (c) { c.t = this.tick; return; } if (this.pending.has(key)) return; this.pending.add(key); this.src(x, z, size).then(d => { this.pending.delete(key); if (!this.dead) this.build(key, d); }); }
}
