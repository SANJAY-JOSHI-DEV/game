// Instanced plants. Grass and flowers wrap around the camera on the GPU; trees and rocks are
// binned by distance into full mesh / light mesh / baked impostor.
import { uHole, HOLE_GLSL } from './holemask.js';
import * as THREE from 'three';
import { patch, U, GLSL } from './shared.js';
import { TERRACE, TILE, forage, decorTile } from '../core/world.js';
import { landmarks } from '../core/landmarks.js';
import { tkey } from '../core/ground.js';

const VHEAD = GLSL;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Ambient + back-lit translucency for thin leaves; Lambert has no image-based ambient of its own. */
const LEAF_LIGHT = (ao, tr) => /* glsl */`
  { vec3 vd=normalize(cameraPosition-vW); float bk=pow(max(dot(-vd,uSunDir),0.),3.)*${tr}; reflectedLight.directDiffuse*=(1.+bk*vec3(1.25,1.,.45))*mix(.25,1.12,${ao});
    vec3 am=mix(uAmbGnd,uAmbSky,.5+.5*vNy); reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(dot(am,vec3(.3,.5,.2))),am,.55)*${ao}; }`;

/** Square patches of plants on a fixed world grid. Only patches inside the picture are drawn, each at the detail its distance needs. */
class Patches {
  constructor(scene, ground, size, order) { this.scene = scene; this.ground = ground; this.S = size; this.order = order; this.l = []; this.hs = new Map(); this.uni = { uC: { value: new THREE.Vector4(0, 0, 40, 1) } }; this.group = new THREE.Group(); scene.add(this.group); }
  /** geo = one plain geometry per detail level, ends = distance (m) at which each level gives way to the next. */
  level(geo, end, max, mat) { const g = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('cell', a); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = this.order; m.visible = false; this.group.add(m); this.l.push({ m, g, a, end, max }); }
  get mesh() { return this.l.length ? this.group : null; }
  height(i, j) { const k = i * 65536 + j; let h = this.hs.get(k); if (h === undefined) { if (this.hs.size > 6000) this.hs.clear(); h = this.ground.raw((i + .5) * this.S, (j + .5) * this.S); this.hs.set(k, h); } return h; }
  update(cam, dir, fr) {
    if (!this.l.length) return; const S = this.S, R = this.uni.uC.value.z, c = this.uni.uC.value, rad = S * .71 + 1.6, n = Math.ceil(R / S) + 1, cx = Math.floor(cam.x / S), cz = Math.floor(cam.z / S), hit = this.hit ||= [], pool = this.pool ||= []; c.x = cam.x; c.y = cam.z; hit.length = 0;
    for (let i = cx - n; i <= cx + n; i++) for (let j = cz - n; j <= cz + n; j++) { const x = (i + .5) * S, z = (j + .5) * S, dx = x - cam.x, dz = z - cam.z, d = Math.sqrt(dx * dx + dz * dz); if (d > R + S * .71) continue; ball.center.set(x, this.height(i, j) + .4, z); ball.radius = rad; if (!fr.intersectsSphere(ball)) continue; const e = pool[hit.length] ||= [.5, 0, 0]; e[0] = d; e[1] = i; e[2] = j; hit.push(e); }
    hit.sort(near1); const cnt = this.cnt ||= []; for (let q = 0; q < this.l.length; q++) cnt[q] = 0; for (let e = 0; e < hit.length; e++) { const d = hit[e][0], i = hit[e][1], j = hit[e][2]; let q = 0; while (q < this.l.length - 1 && d > this.l[q].end) q++; const L = this.l[q]; if (cnt[q] >= L.max) continue; const o = cnt[q]++ * 4, A = L.a.array, h = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0; A[o] = i * S; A[o + 1] = j * S; A[o + 2] = h % 8; A[o + 3] = (h >>> 5) % 997 / 997; }
    for (let q = 0; q < this.l.length; q++) { const L = this.l[q]; L.g.instanceCount = cnt[q]; L.m.visible = cnt[q] > 0; if (cnt[q]) { L.a.clearUpdateRanges(); L.a.addUpdateRange(0, cnt[q] * 4); L.a.needsUpdate = true; } }
  }
  /** The material stays: making it again would build its shader again in the middle of play. */
  dispose() { for (const L of this.l) { this.group.remove(L.m); L.g.dispose(); } this.l = []; }
}
const ball = new THREE.Sphere(), near1 = (a, b) => a[0] - b[0];
/** Turns and mirrors a patch so that neighbours never look alike: cell = corner x, corner z, one of 8 turns, a random number. */
const CELL_GLSL = S => `vec2 turn(vec2 p){ p-=${S / 2}.; if(cell.z>3.5)p.x=-p.x; float k=mod(cell.z,4.); if(k>2.5)p=vec2(p.y,-p.x); else if(k>1.5)p=-p; else if(k>.5)p=vec2(-p.y,p.x); return p+${S / 2}.+cell.xy; }`;

export class Grass extends Patches {
  constructor(scene, ground) { super(scene, ground, 4, 1); }
  /** density = blades per square metre at your feet, R = reach (m). Further out fewer, wider blades cover the same ground; beyond that the ground itself carries the waves. */
  set(density, R) {
    this.dispose(); if (density < 1) return; const r = rng(77), S = 4, N = Math.round(density * S * S), B = []; this.uni.uC.value.z = R;
    while (B.length < N) { // tussocks of different size, with loose blades between them
      const x = r() * S, z = r() * S, big = r(), n = big < .4 ? 1 : 3 + Math.round(big * 12), H = .74 + big * .34; for (let i = 0; i < n && B.length < N; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (.03 + .13 * big), y = r() * 6.283; B.push([x + Math.cos(a) * d, z + Math.sin(a) * d, n > 1 ? a + (r() - .5) * 1.6 : y, .20 + r() * r() * .75, H * (.62 + r() * .52), r()]); }
    }
    for (let i = B.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[B[i], B[j]] = [B[j], B[i]]; }
    const r0 = Math.min(5.8, R * .2), r1 = Math.min(18, R * .55), f1 = .25, f2 = .10; (this.uni.uLod ||= { value: new THREE.Vector4() }).value.set(r0 - 3.2, r1 - 3.2, f1, f2);
    const m = this.mat || new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); this.uni.uHole = uHole; m.userData.uniforms = this.uni;
    if (!this.mat) patch(this.mat = m, {
      key: 'grass3', vertHead: `attribute vec4 cell; attribute vec4 blade; attribute vec2 wild; uniform vec4 uC,uLod; varying vec4 vG; varying vec3 vB; varying vec2 vL; varying vec3 vGn; varying vec3 vGc; ${VHEAD} ${CELL_GLSL(S)} ${HOLE_GLSL}`,
      vert: /* glsl */`
        vec2 root=turn(blade.xy); float dd=distance(root,uC.xy),t=position.y; vec4 cv=fieldC(root); cv.a*=1.-.92*smoothstep(.25,.75,worn(cv.r,root));
        // blades leave one by one with distance, the rest widen
        float keepN=dd<uLod.y?mix(1.,uLod.z,smoothstep(2.,uLod.x,dd)):mix(uLod.z,uLod.w,smoothstep(uLod.y-4.,uLod.y,dd)); keepN=min(keepN,mix(1.,uLod.z,smoothstep(2.,uLod.x,dd))); keepN*=smoothstep(1.,.62,dd/uC.z);
        float rk=position.z,rnd=fract(wild.y+cell.w),keep=smoothstep(keepN,keepN*.82,rk)*smoothstep(rnd*.5,rnd*.5+.22,cv.a)*smoothstep(1.1,2.6,distance(root,cameraPosition.xz)); // nothing right in front of the lens
        if(keep<.03||dugAt(root)){ transformed=vec3(0.,-99.,0.); vG=vec4(0.); vB=vec3(0.); vL=vec2(0.); vGn=vec3(0.,1.,0.); vGc=vec3(0.); }
        else {
          vec4 fine=texture2D(uNoise,root*.21+.3); vec3 tn;float tc,tl; territory(root,tn,tc,tl); float tall=meadow(root,cv,tc); float H=(.10+.60*tall)*wild.x*keep*(.72+.5*fine.r)*(1.-.7*smoothstep(.05,.30,tl));
          float head=step(.92,fract(rnd*13.7))*step(.34,tall); H*=1.+.26*head;                                      // some stalks carry seeds above the rest
          float yw=blade.z+cell.z*1.5708; vec2 dr=vec2(cos(yw),sin(yw)); float wide=(1.+.7*(1.-t))*.0027*(.7+.6*rnd)*(1.+min(dd*.125,5.)); wide*=1.+head*(t>.6&&t<.9?1.1:-.5);
          // the stem is an arc: its angle at the tip is the length of b, its direction the way it lies. Springy return: each blade swings a little behind the gust.
          float g=gustAt(root-uWind.xy*rnd*.9),sw=sin(uTime*(3.1+1.7*rnd)+rnd*40.+dot(root,uWind.xy)*1.3); vec2 side=vec2(-uWind.y,uWind.x);
          vec2 b=dr*blade.w+uWind.xy*(g*1.65+sw*(.05+.17*g))+side*sin(uTime*2.3+rnd*71.)*.10*(g+.15); vec2 away=root-uRun.xz; float rd=length(away),pr=smoothstep(.95*uRun.w,.12,rd); b=mix(b,away/max(rd,.05)*1.35,pr*.85);
          float th=max(length(b),.02)*(.55+.55*tall+.35*pr); vec2 bd=normalize(b+1e-4); float a=th*t; vec2 arc=vec2(1.-cos(a),sin(a))/th*H;   // (over, up)
          transformed=vec3(root.x+bd.x*arc.x-dr.y*position.x*wide,fieldH(root)-.03+arc.y,root.y+bd.y*arc.x+dr.x*position.x*wide);
          vec3 c=meadowGreen(root)*(.70+.60*rnd); c=mix(c,vec3(.120,.165,.055),fine.g*.45); float straw=step(.93,fract(rnd*7.31)); c=mix(c,vec3(.200,.190,.080),straw*.7); c=mix(c,vec3(.185,.165,.080),head*smoothstep(.55,.72,t)); vGc=c*(1.-.45*cv.g);
          float lie=smoothstep(.18,.95,g)*(1.-pr); vG=vec4(t,rnd,smoothstep(.35,.95,dd/uC.z),lie); vB=tn; vL=vec2(min(stain(tc,dd),.8),(tl+tc*wave(root))*(.3+.7*uSubtle)); vGn=normalize(vec3(bd.x*sin(a)*-.55-dr.y*position.x*.7,1.,bd.y*sin(a)*-.55+dr.x*position.x*.7));
        }`,
      head: 'varying vec4 vG; varying vec3 vB; varying vec2 vL; varying vec3 vGn; varying vec3 vGc;',
      // dark at the root, bright at the tip; where the gust lays the blades over they show their pale backs
      map: /* glsl */`{ vec3 c=vGc*mix(.26,1.28,vG.x*(.45+.55*vG.x)); c=mix(c,vGc*.86,vG.z); c=c*mix(.74,1.62,vG.w)+vec3(.018,.024,.012)*vG.w*vG.x; float l=dot(c,vec3(.3,.55,.15)); c=mix(c,vB*mix(vec3(1.),vB,.62)*(l*2.3+.008)+c*.11,vL.x); diffuseColor.rgb=c; }`,
      emissive: 'totalEmissiveRadiance+=uGl*mix(vB*vB*.6+vB*.4,vec3(1.),.03)*vL.y*(.08+.42*vG.x);',
      normal: 'vec3 gN=normalize(vGn); normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
      // light through the blade from behind, and the soft shine of a waxy surface
      ao: `{ vec3 vd=normalize(cameraPosition-vW); float a=.45+.55*vG.x,bk=pow(max(dot(-vd,uSunDir),0.),3.)*1.5*vG.x; vec3 sun=reflectedLight.directDiffuse; reflectedLight.directDiffuse*=(1.+bk*vec3(1.1,1.,.6))*a; vec3 h=normalize(vd+uSunDir); reflectedLight.directDiffuse+=sun*pow(max(dot(gN,h),0.),22.)*(.5+.9*vG.w)*vG.x*(1.-.6*vG.z);
        vec3 am=mix(uAmbGnd,uAmbSky,.5+.5*gN.y); reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(dot(am,vec3(.3,.5,.2))),am,.5)*a; }`,
    });
    const rows = [[[0, 1], [.36, .92], [.70, .74], [1, 0]], [[0, 1], [.55, .8], [1, 0]], [[0, 1], [1, 0]]], mk = (n, l) => { const pos = [], bl = [], wi = [], idx = [], Q = rows[l]; for (let i = 0; i < n; i++) { const b = B[i], k = pos.length / 3; Q.forEach(([t, w], j) => { for (const s of w ? [-1, 1] : [0]) { pos.push(s * w, t, i / N); bl.push(b[0], b[1], b[2], b[3]); wi.push(b[4], b[5]); } const a = k + j * 2; if (j + 2 < Q.length) idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); else if (j + 1 < Q.length) idx.push(a, a + 1, a + 2); }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('blade', new THREE.Float32BufferAttribute(bl, 4)); g.setAttribute('wild', new THREE.Float32BufferAttribute(wi, 2)); g.setIndex(idx); return g; };
    this.level(mk(N, 0), r0, 60, m); this.level(mk(Math.ceil(N * f1), 1), r1, 200, m); this.level(mk(Math.ceil(N * f2), 2), 1e9, 1200, m);
  }
}

/** Ferns, flowers, bushes, tall and dry grass, ivy, dead twigs: cards from one atlas. */
export class Flora extends Patches {
  constructor(scene, map, ground) { super(scene, ground, 8, 3); this.map = map; }
  set(count, R) {
    this.dispose(); if (!count) return; const S = 8, N = Math.max(1, Math.round(count * S * S / (4 * R * R))); this.uni.uC.value.z = R;
    const r = rng(501), P = Array.from({ length: N }, () => [r(), r(), r(), r()]), mk = cards => { const pos = [], uv = [], of = [], idx = []; for (const p of P) for (let q = 0; q < cards; q++) { const a = q * (cards > 2 ? 2.094 : 1.571) + .3, c = Math.cos(a), s = Math.sin(a), k = pos.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const o = -.12 + y * .22; pos.push(c * x * .5 - s * o, y, s * x * .5 + c * o); uv.push(x * .5 + .5, y); of.push(...p); } idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('off', new THREE.Float32BufferAttribute(of, 4)); g.setIndex(idx); return g; };
    // alpha to coverage stays on without multisampling as well: the edge is cut at the same place, and one shader serves both
    const m = this.mat || new THREE.MeshLambertMaterial({ map: this.map, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: true }); m.userData.uniforms = this.uni;
    if (!this.mat) patch(this.mat = m, {
      key: 'flora2', vertHead: `const vec2 SZ[8]=vec2[8](vec2(1.25,.66),vec2(.80,.64),vec2(1.35,1.65),vec2(1.05,.72),vec2(.66,.52),vec2(1.0,.70),vec2(.62,.30),vec2(.62,.46)); attribute vec4 cell; attribute vec4 off; uniform vec4 uC; varying vec3 vF; varying vec3 vP2; varying float vNy; ${VHEAD} ${CELL_GLSL(S)}`,
      vert: /* glsl */`
        vec2 w=turn(off.xy*${S}.); vec2 od=fract(off.zw+vec2(cell.w,cell.w*7.77)); float clump=texture2D(uNoise,w*.017+.21).b,sel=texture2D(uNoise,w*.0061+.63).r; vec4 cv=fieldC(w); float dd=length((w-uC.xy)/uC.z);
        float te=distance(w,vec2(${TERRACE.x}.,${TERRACE.z}.)),tb=smoothstep(47.,40.,te); clump=max(clump+tb*.10,smoothstep(9.5,6.,te));
        float k; float dens;                                          // choose species from habitat
        if(cv.g>.35){ k=od.x<.52?0.:od.x<.64?1.:od.x<.88?6.:od.x<.94?2.:0.; dens=k==2.?.4:.85; }
        else { k=od.x<.30?3.:od.x<.62?4.:od.x<.98?7.:3.; dens=k==4.?.8*smoothstep(.45,.62,sel):k==7.?.75*smoothstep(.45,.62,texture2D(uNoise,w*.0123+.37).g+tb*.07):.45; }
        float keep=smoothstep(1.,.80,dd)*step(od.y,smoothstep(.40,.68,clump)*dens)*step(cv.r,.35)*step(cv.b,.4),y0=fieldH(w); keep*=step(.55,y0);
        if(keep<.5){ transformed=vec3(0.,-99.,0.); vF=vP2=vec3(0.); vMapUv=vec2(0.); } else {
        float S=(.62+.76*fract(od.y*7.3+od.x*3.1))*smoothstep(.5,.8,keep); vec2 sz=SZ[int(k)]*S; vec3 t0;float t1,t2; territory(w,t0,t1,t2); if(cv.g<=.35)sz*=mix(.8,1.55,meadow(w,cv,t1)); float a=od.y*50.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 q=R*position.xz*sz.x; vec2 bn=gust(w)*position.y*position.y*sz.y*.4; vec2 aw=w-uRun.xz; float rd=length(aw); bn+=aw/max(rd,.05)*smoothstep(.9*uRun.w,.2,rd)*position.y*sz.y*.6;
        transformed=vec3(w.x+q.x+bn.x,y0-.04+position.y*sz.y,w.y+q.y+bn.y); vMapUv=(vec2(mod(k,4.),k<4.?1.:0.)+vec2(uv.x*.98+.01,uv.y*.97+.015))*vec2(.25,.5); vP2=(k==2.?vec3(.52,.62,.40):k==5.?vec3(1.):k==3.?vec3(.62,.76,.46):k==7.?vec3(.60,.70,.46):vec3(.92))*(.78+.44*fract(od.y*31.)); vF=vec3(position.y,k==7.?1.:0.,1.-step(3.5,k)*step(k,4.5)); } vNy=.7;`,
      head: 'varying vec3 vF; varying vec3 vP2; varying float vNy; uniform vec4 uC;',
      map: `#include <map_fragment>\n{ vec2 px=vMapUv*vec2(2048.,1024.); float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); diffuseColor.a*=1.+mip*.28; vec3 tn;float tc,tl; territory(vW.xz,tn,tc,tl); diffuseColor.rgb*=vP2; float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,min(l,.16)*tn*mix(vec3(1.),tn,.6)*2.+diffuseColor.rgb*.14,min(stain(tc,distance(vW,cameraPosition)),.7)*vF.z); }`,
      normal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);', ao: LEAF_LIGHT('(.40+.60*vF.x)', '1.5'),
    });
    this.level(mk(3), 22, 60, m); this.level(mk(2), 1e9, 700, m);
  }
}

/** Objects on this layer appear in the shadow map and nowhere else. */
export const SHADOW_ONLY = 2;
const KINDS = ['oakA', 'oakB', 'oakC', 'birch', 'young', 'pine', 'fir', 'dead'], NK = KINDS.length, VIEWS = 4, CELL = 256;
/** The world knows six kinds of tree; two of them come in two shapes. */
const shape = t => t.kind === 'oakB' && Math.abs(t.x * 7.3 + t.z * 3.1) % 1 < .5 ? 'oakC' : t.kind === 'pine' && Math.abs(t.x * 5.7 + t.z * 2.3) % 1 < .6 ? 'fir' : t.kind;
const SHRUBS = ['berry', 'bush'], WOODY = [...KINDS, ...SHRUBS];
/** How far things of the forest floor are drawn (m); everything else 60. */
const REACH = { log: 110, stones: 90, stump: 75, mushroom: 40, toadstool: 34, twigs: 42, roots: 46, giant: 420, dam: 260, roofrock: 420, siderock: 420, menhirA: 360, menhirB: 360, lintel: 360, slab: 200, berry: 75, bush: 80 };
/** Many different shapes with one material in one draw call. Place i of every list is the same thing in the world, so near, light and shadow lists share one set of matrices. */
class Many {
  constructor(scene, mat, geos, cap, order, cast, share) {
    let v = 0, n = 0; for (const k in geos) { v += geos[k].attributes.position.count; n += geos[k].index.count; } const B = this.m = new THREE.BatchedMesh(cap, v, n, mat); this.id = {}; this.info = {};
    for (const k in geos) { this.id[k] = B.addGeometry(geos[k]); const q = B._geometryInfo[this.id[k]]; this.info[k] = [q.start, q.count]; } const g0 = this.id[Object.keys(geos)[0]]; for (let i = 0; i < cap; i++) B.addInstance(g0);
    B.perObjectFrustumCulled = B.sortObjects = B.frustumCulled = false; B._updateDrawParameters = () => { }; B._multiDrawBytesPerElement = B.geometry.index.array.BYTES_PER_ELEMENT; if (share) B._matricesTexture = share.m._matricesTexture; this.mats = B._matricesTexture.image.data;
    B.renderOrder = order; B.castShadow = !!cast; B.receiveShadow = !cast; if (cast) B.layers.set(SHADOW_ONLY); this.cap = cap; this.n = 0; scene.add(B); B.visible = false; B.matrixAutoUpdate = false;
  }
  begin() { this.n = 0; }
  put(k, i) { const q = this.info[k], B = this.m, n = this.n; if (n >= this.cap || !q) return; B._multiDrawStarts[n] = q[0] * B._multiDrawBytesPerElement; B._multiDrawCounts[n] = q[1]; B._indirectTexture.image.data[n] = i; this.n++; }
  end() { const B = this.m; B._multiDrawCount = this.n; B.visible = this.n > 0; if (this.n) B._indirectTexture.needsUpdate = true; }
}
/** How a tree moves: the trunk leans with the gust, limbs follow later and swing on their own, leaves tremble fast. */
const SWAY = leaf => /* glsl */`
  mat4 IM=mat4(1.);
  #ifdef USE_BATCHING
  IM=batchingMatrix;
  #endif
  #ifdef USE_INSTANCING
  IM=instanceMatrix;
  #endif
  { vec3 ip=IM[3].xyz; vec2 at=(IM*vec4(position,1.)).xz; float cs=dot(IM[0].xyz,IM[0].xyz),tr=fract(ip.x*.137+ip.z*.071),ph=color.b,e=length(position.xz)*sqrt(cs),g0=gustAt(ip.xz-uWind.xy*2.),g1=gustAt(at-uWind.xy*(2.5+4.*ph));
    vec3 wd=vec3(uWind.x,0.,uWind.y),mv=wd*color.r*(g0*(.62+.16*sin(uTime*(1.2+.5*tr)+tr*40.))+.03*sin(uTime*.8+tr*17.)); mv+=wd*e*g1*(.13+.045*sin(uTime*(1.9+.8*ph)+ph*44.)); mv.y+=e*(sin(uTime*(1.5+.7*ph)+ph*63.)*.020*(.25+g1)-.045*g1); mv+=vec3(-wd.z,0.,wd.x)*e*g1*.035*sin(uTime*2.6+ph*29.);
    ${leaf ? 'float ft=uTime*(7.+3.*fract(ph*7.)); mv+=vec3(sin(ft+position.y*9.+ph*60.),cos(ft*1.13+position.x*8.),sin(ft*.91+position.z*9.))*.042*color.a*(.18+g1);' : ''} transformed+=transpose(mat3(IM))*mv/cs; vGu=g1; }`;
/** A lighter crown for the middle distance: every n-th leaf card of the full one, enlarged, so the outline and the light stay the same. */
function thin(g, n, s) {
  const P = g.attributes.position, I = g.index.array, up = new Map(), at = [], idx = [], pos = [], find = v => { while (up.has(v)) v = up.get(v); return v; }, card = new Map(); // a card = the triangles that share corners
  for (let i = 0; i < I.length; i += 3) for (const b of [I[i + 1], I[i + 2]]) { const x = find(I[i]), y = find(b); if (x !== y) up.set(y, x); } for (let i = 0; i < I.length; i += 3) { const c = find(I[i]); card.get(c)?.push(i) ?? card.set(c, [i]); }
  let q = 0; for (const T of card.values()) { if (q++ % n) continue; const own = new Map(), m = [0, 0, 0]; for (const t of T) for (let i = 0; i < 3; i++) if (!own.has(I[t + i])) own.set(I[t + i], at.length + own.size); for (const v of own.keys()) { m[0] += P.getX(v) / own.size; m[1] += P.getY(v) / own.size; m[2] += P.getZ(v) / own.size; } for (const t of T) idx.push(own.get(I[t]), own.get(I[t + 1]), own.get(I[t + 2])); for (const v of own.keys()) { at.push(v); pos.push(m[0] + (P.getX(v) - m[0]) * s, m[1] + (P.getY(v) - m[1]) * s, m[2] + (P.getZ(v) - m[2]) * s); } }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const k of ['normal', 'uv', 'color']) { const a = g.attributes[k], z = a.itemSize, u8 = k === 'color', d = new (u8 ? Uint8Array : Float32Array)(at.length * z); at.forEach((v, i) => { for (let q = 0; q < z; q++) d[i * z + q] = a.getComponent(v, q) * (u8 ? 255 : 1); }); r.setAttribute(k, new THREE.BufferAttribute(d, z, u8)); } r.setIndex(idx); return r;
}
export class Trees {
  constructor(scene, renderer, sim, geo, tex) {
    this.scene = scene; this.sim = sim; this.geo = geo; this.last = new THREE.Vector2(1e9, 0); this.lodScale = 1; this.view = 400; this.density = 1; this.tiles = new Map(); this.c = [1e9, 1e9]; this.want = []; this.fallers = []; /** ids from forage() that have been picked: bushes stand without berries, mushrooms are gone. Change it, then call refresh(). */ this.picked = new Set();
    const vh = `attribute vec4 color; varying float vA,vP,vI,vNy,vGu; ${VHEAD}`, common = 'vA=color.g; vP=color.b; vI=fract(IM[3].x*.137+IM[3].z*.071);';
    this.leaf = patch(new THREE.MeshLambertMaterial({ map: tex.leaf, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: true }), {
      key: 'leaf2', vertHead: vh, vert: SWAY(true) + common + '{ vec3 cr=normalize(vec3(position.x,(position.y-5.)*.7+1.2,position.z)+1e-4); vNormal=normalize(normalMatrix*(mat3(IM)*normalize(mix(normal,cr,.35)))); } vNy=normal.y;', head: 'uniform sampler2D uLN; varying float vA,vP,vI,vNy,vGu; float far; vec4 leafN;',
      map: '{ vec4 t=texture2D(map,vMapUv,-.8); vec2 px=vMapUv*vec2(2048.,1024.); float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))-.8); vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); float fa=abs(dot(fn,normalize(vViewPosition))); far=smoothstep(.5,2.4,mip); leafN=texture2D(uNoise,(abs(dFdx(vW.x))>abs(dFdx(vW.z))?vW.xy:vW.zy+.5)*.62,-.8); t.a*=(1.+mip*.26)*smoothstep(.10,.42,fa)*mix(1.,.70+.45*leafN.g,far); diffuseColor*=t; diffuseColor.rgb*=mix(1.,.55+.95*leafN.r*(.55+.9*leafN.b),far)*mix(.60,1.12,vA); }\n{ float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)); float sp=texture2D(uNoise,vW.xz*.045+vW.y*.05).r; diffuseColor.rgb=mix(vec3(l)*vec3(1.06,1.,.72),diffuseColor.rgb,.74)*mix(vec3(.84,.92,.90),vec3(1.22,1.08,.80),vI*.65+sp*.35)*(.76+.48*vP)*(1.+.30*smoothstep(.35,1.,vGu)); }',
      normal: 'normal=normalize(normalize(vNormal)+vec3((texture2D(uLN,vMapUv).xy*2.-1.)*1.1*(1.-far)+(vec2(leafN.g,leafN.a)-.5)*1.8*far,.10));', ao: LEAF_LIGHT('mix(.20,1.,vA)', '2.1'),
    });
    this.leaf.userData.uniforms = { uLN: { value: tex.leafN } }; const BU = { uBA: { value: tex.bark[0] }, uBN: { value: tex.bark[1] } };
    this.bark = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'bark2', lamps: true, vertHead: vh + 'varying float vLy,vLa; varying vec2 vBu;', vert: SWAY(false) + common + 'vLy=position.y; vBu=uv; vLa=floor(color.a*4.+.5);', head: 'uniform mediump sampler2DArray uBA,uBN; varying float vA,vP,vI,vLy,vLa; varying vec2 vBu;',
      map: '{ vec3 b=texture(uBA,vec3(vBu,vLa)).rgb; b*=b*(b*.305+.695)*vec3(1.08,1.,.88); float broad=step(vLa,.5),nz=texture2D(uNoise,vW.xz*.9+vW.y*.35).r,moss=smoothstep(.42,.72,nz+.10*broad)*smoothstep(2.8,.1,vLy); if(vLa>.5&&vLa<1.5)b*=mix(vec3(.30,.27,.24),vec3(1.),smoothstep(.1,1.5,vLy+nz*1.2)); if(vLa>1.5&&vLa<2.5)b*=mix(vec3(1.),vec3(1.5,1.02,.72),smoothstep(3.,8.,vLy)); diffuseColor.rgb=b*mix(.45,1.05,vA)*(.82+.36*vI); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.058,.082,.018)*(.5+3.*dot(b,vec3(.33))),moss*(.30+.45*broad)); }',
      normal: '{ vec3 dp=dFdx(-vViewPosition),dq=dFdy(-vViewPosition); vec2 du=dFdx(vBu),dv=dFdy(vBu); vec3 a=cross(dq,normal),c=cross(normal,dp),T=a*du.x+c*dv.x,B=a*du.y+c*dv.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec3 q=texture(uBN,vec3(vBu,vLa)).xyz; vec2 nx=(q.xy*2.-1.)*1.25; normal=normalize(T*iv*nx.x+B*iv*nx.y+normal); diffuseColor.rgb*=.62+.55*q.z; }',
      ao: 'reflectedLight.indirectDiffuse*=vec3(1.45,1.32,1.15)*mix(.45,1.,vA); reflectedLight.indirectSpecular*=.2;' }); this.bark.userData.uniforms = BU;
    this.rock = patch(tex.rock.clone(), {
      key: 'rock2', lamps: true, vertHead: 'varying vec3 vWN;', vert: 'vWN=normalize(mat3(batchingMatrix)*normal);', head: 'varying vec3 vWN;',
      map: '#include <map_fragment>\n{ float ms=smoothstep(.45,.75,texture2D(uNoise,vW.xz*.11+vW.y*.07).r+.35*(vWN.y-.55)); float rl=dot(diffuseColor.rgb,vec3(.35,.5,.15)); vec3 rs=mix(diffuseColor.rgb,vec3(rl)*vec3(1.04,1.0,.93),.78)*2.6+.02; diffuseColor.rgb=mix(rs,vec3(.060,.082,.020)*(.5+5.*rl),ms*.62); }',
    });
    this.wild = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'wild', lamps: true, vertHead: 'attribute vec4 color; varying vec4 vT; varying vec3 vWN; varying vec2 vBu;', vert: 'vT=vec4(color.rgb*2.,floor(color.a*16.+.5)); vBu=uv; vWN=normalize(mat3(batchingMatrix)*normal);', head: 'uniform mediump sampler2DArray uBA,uBN; varying vec4 vT; varying vec3 vWN; varying vec2 vBu; vec3 wq;',
      map: '{ vec3 b=texture(uBA,vec3(vBu,vT.w)).rgb; b*=b*(b*.305+.695); wq=texture(uBN,vec3(vBu,vT.w)).xyz; float nz=texture2D(uNoise,vW.xz*.33+vW.y*.21).r,n2=texture2D(uNoise,vW.xz*1.9+vW.y).g; float ms=smoothstep(.52,.80,vWN.y*.55+nz*.62+.12*wq.z)*(vT.w<5.5&&abs(vT.w-4.)>.5?1.:0.); b*=vT.rgb*(.62+.55*wq.z); diffuseColor.rgb=mix(b,vec3(.060,.092,.016)*(.55+.9*n2)*(.35+.65*dot(vT.rgb,vec3(.33))),ms*.88); }',
      normal: '{ vec3 dp=dFdx(-vViewPosition),dq=dFdy(-vViewPosition); vec2 du=dFdx(vBu),dv=dFdy(vBu); vec3 a=cross(dq,normal),c=cross(normal,dp),T=a*du.x+c*dv.x,B=a*du.y+c*dv.y; float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); vec2 nx=(wq.xy*2.-1.)*1.2; normal=normalize(T*iv*nx.x+B*iv*nx.y+normal); }', ao: 'reflectedLight.indirectDiffuse*=vec3(1.3,1.2,1.05); reflectedLight.indirectSpecular*=.2;' }); this.wild.userData.uniforms = BU;
    // shadows sway with the tree, and leaf shadows need the cut-out too
    const depth = (o, leaf) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...o }), { key: 'treeDepth' + leaf, noFog: true, vertHead: `attribute vec4 color; varying float vGu; ${VHEAD}`, vert: SWAY(leaf) }); this.leafDepth = depth({ map: tex.leaf, alphaTest: .35, side: THREE.DoubleSide }, true); this.barkDepth = depth({}, false);
    // `near` is what the camera sees; `cast` draws shadows only (layer 2), with light crowns, also for trees outside the picture
    const gb = {}, gl = {}, cb = {}, cl = {}, gr = {}, gw = {}; for (const k of WOODY) { gb[k + 0] = geo[k + '_b0']; gb[k + 1] = geo[k + '_b1']; gl[k + 0] = geo[k + '_l0']; gl[k + 1] = thin(geo[k + '_l0'], k === 'fir' || k === 'pine' ? 2 : 3, k === 'fir' || k === 'pine' ? 1.3 : 1.62); cb[k + 0] = geo[k + '_b1']; cl[k + 0] = geo[k + '_l1']; cl[k + 1] = thin(geo[k + '_l1'], 2, 1.4); } for (let i = 0; i < 3; i++) for (const l of [0, 1]) gr[`rock${i}${l}`] = geo[`rock${i}_${l}`];
    for (const k in geo.wild) gw[k.replace('_', '')] = geo.wild[k];
    const cap = this.cap = 1600, S = this.scene, nb = new Many(S, this.bark, gb, cap, -2), M = this.many = { nb, nl: new Many(S, this.leaf, gl, cap, -1, false, nb), nr: new Many(S, this.rock, gr, cap, -2, false, nb), nw: new Many(S, this.wild, gw, cap, -2, false, nb), cw: new Many(S, this.wild, gw, cap, 0, true, nb), cb: new Many(S, this.bark, cb, cap, 0, true, nb), cl: new Many(S, this.leaf, cl, cap, 0, true, nb), cr: new Many(S, this.rock, gr, cap, 0, true, nb) }; M.cb.m.customDepthMaterial = this.barkDepth; M.cl.m.customDepthMaterial = this.leafDepth; this.cand = [];
    this.bake(renderer);
  }
  /** Renders each tree from four sides into an albedo + normal atlas used beyond the mesh range. */
  bake(r) {
    const W = CELL * VIEWS, H = CELL * KINDS.length, o = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace };
    this.rtA = new THREE.WebGLRenderTarget(W, H, o); this.rtN = new THREE.WebGLRenderTarget(W, H, o); const S = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60); this.dim = [];
    const mk = (map, leaf, n) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } }, vertexShader: 'attribute vec4 color; varying vec2 u; varying vec3 n; varying float a,p,l; void main(){ u=uv; n=mat3(modelMatrix)*normal; a=color.g; p=color.b; l=floor(color.a*4.+.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform ${leaf ? 'sampler2D' : 'mediump sampler2DArray'} map; varying vec2 u; varying vec3 n; varying float a,p,l; void main(){ vec4 c=${leaf ? 'texture2D(map,u)' : 'texture(map,vec3(u,l)); c.rgb*=c.rgb*(c.rgb*.305+.695)'}; ${leaf ? 'if(c.a<.4)discard;' : ''} ${n ? 'gl_FragColor=vec4(normalize(n)*.5+.5,1.);' : `c.rgb*=${leaf ? '(.76+.48*p)*mix(.30,1.1,a)' : 'a'}; gl_FragColor=vec4(sqrt(c.rgb),1.);`} }` });
    const old = r.getRenderTarget(), cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc); const ac = r.autoClear; r.autoClear = false;
    for (const [rt, n] of [[this.rtA, 0], [this.rtN, 1]]) {
      r.setRenderTarget(rt); r.setClearColor(n ? new THREE.Color().setRGB(.5, .85, .5, THREE.LinearSRGBColorSpace) : new THREE.Color().setRGB(.24, .28, .14, THREE.LinearSRGBColorSpace), 0); r.clear();
      const mb = mk(this.bark.userData.uniforms.uBA.value, 0, n), ml = mk(this.leaf.map, 1, n);
      KINDS.forEach((k, j) => {
        const gb = this.geo[k + '_b0'], gl = this.geo[k + '_l0']; gl.computeBoundingBox(); gb.computeBoundingBox(); const b = gl.boundingBox.clone().union(gb.boundingBox), w = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * 1.02, h = b.max.y * 1.01; this.dim[j] = new THREE.Vector2(w, h);
        const G = new THREE.Group(); G.add(new THREE.Mesh(gb, mb), new THREE.Mesh(gl, ml)); S.add(G); Object.assign(cam, { left: -w, right: w, top: h, bottom: 0 }); cam.updateProjectionMatrix(); cam.position.set(0, 0, 30); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld();
        for (let v = 0; v < VIEWS; v++) { G.rotation.y = v * Math.PI / 2; G.updateMatrixWorld(true); rt.viewport.set(v * CELL + 2, j * CELL + 2, CELL - 4, CELL - 4); r.setRenderTarget(rt); r.render(S, cam); } S.remove(G);
      });
      rt.viewport.set(0, 0, W, H);
    }
    r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const n = this.max = 14000;
    this.ia = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.ib = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('ia', this.ia); g.setAttribute('ib', this.ib);
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.alphaTest = .38; m.alphaToCoverage = true; m.userData.uniforms = { uIA: { value: this.rtA.texture }, uIN: { value: this.rtN.texture }, uDim: { value: this.dim }, uCam: this.uCam = { value: new THREE.Vector3() } };
    patch(m, {
      key: 'impostor', vertHead: VHEAD + `\nattribute vec4 ia; attribute vec2 ib; uniform vec2 uDim[${NK}]; uniform vec3 uCam; varying vec2 vI; varying vec4 vR; varying float vNy;`,
      vert: `int kd=int(ib.x+.5); vec2 to=normalize(uCam.xz-ia.xz); vec3 rt=vec3(to.y,0.,-to.x); vec2 sz=uDim[kd]*ia.w; transformed=ia.xyz+rt*position.x*sz.x+vec3(0.,position.y*sz.y,0.); float an=atan(to.x,to.y)-ib.y; float v=mod(floor(-an/1.5708+.5),4.); vI=(vec2(v,ib.x)+vec2(position.x*.5+.5,position.y)*.98+.01)/vec2(4.,${NK}.); vR=vec4(to,fract(ia.x*.137+ia.z*.071),ib.x); vNy=.5; float fd=smoothstep(uTreeFar,uTreeFar*.86,distance(ia.xz,uCam.xz)); transformed.y-=(1.-fd)*sz.y; transformed.xz+=uWind.xy*position.y*position.y*(.75*gustAt(ia.xz-uWind.xy*2.)+.10*sin(uTime*1.4+vR.z*40.));`,
      head: 'varying vec2 vI; varying vec4 vR; varying float vNy; uniform sampler2D uIA,uIN; vec4 leafN;',
      map: `{ vec4 t=texture2D(uIA,vI,-.6); t.rgb/=max(t.a,.12); leafN=texture2D(uNoise,vI*vec2(4.,${NK}.)*3.4+vR.z*7.,-.7); vec2 px=vI*vec2(${CELL * VIEWS}.,${CELL * NK}.); float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); diffuseColor=vec4(mix(vec3(dot(t.rgb*t.rgb,vec3(.3,.55,.15)))*vec3(1.05,1.,.62),t.rgb*t.rgb,.85)*mix(vec3(.84,.92,.90),vec3(1.22,1.08,.80),vR.z*.65+.17)*(.40+.82*leafN.r*(.55+.9*leafN.b)),t.a*(1.+mip*.22)*(.62+.72*leafN.g)); }`,
      normal: '{ vec4 qa=texture2D(uIN,vI); vec3 q=qa.xyz/max(qa.a,.12)*2.-1.; vec3 nn=normalize(vec3(vR.y,0.,-vR.x)*q.x+vec3(0.,1.,0.)*(q.y+.15)+vec3(vR.x,0.,vR.y)*q.z+vec3(leafN.g-.5,leafN.a-.5,leafN.r-.5)*1.3); normal=normalize((viewMatrix*vec4(nn,0.)).xyz); }',
      ao: LEAF_LIGHT('1.', '1.2'),
    });
    this.impMat = m; this.imp = new THREE.Mesh(g, m); this.imp.frustumCulled = false; this.imp.renderOrder = 2; this.scene.add(this.imp);
  }
  setQuality({ treeShadow, lod, view, density }) { this.lodScale = lod; this.density = density; if (view !== this.view) { this.view = view; this.c = [1e9, 1e9]; } U.uTreeFar.value = view; this.last.x = 1e9; this.shadows = treeShadow; if (!treeShadow) for (const k of ['cb', 'cl', 'cr', 'cw']) this.many[k].m.visible = false; }
  refresh() { this.last.x = 1e9; }
  mat(it) { return new THREE.Matrix4().compose(new THREE.Vector3(it.x, it.y - (it.kind[0] === 'r' ? .12 * it.scale : .05), it.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(it.lie ? 1.45 : 0, it.yaw, it.tilt || 0, 'YXZ')), new THREE.Vector3(it.scale, it.scale, it.scale)); }
  /** An entry for something that lies around. Its shapes are `<kind>0` near and, where there is one, `<kind>1` further off. */
  thing(t) { const k = t.kind, I = this.many.nw.info, leafy = SHRUBS.includes(k), far = leafy || I[k + 1] ? k + 1 : k + 0; return { t, wild: true, leafy, rock: false, k0: k + 0, k1: far, R: REACH[k] || 60, big: (REACH[k] || 0) > 150, r: k === 'giant' ? 24 : k === 'dam' ? 9 : k === 'roofrock' ? 7 : 3.2 * t.scale, h: k === 'roofrock' ? .5 : .8, d: 0, l: 0, k: '', id: t.of || t.id, m: this.mat(t) }; }
  /** The big finds of nature that stand in this tile. */
  finds(i, j) { this.nat ||= landmarks().props.filter(p => p.kind === 'wild').map(p => ({ kind: p.shape, x: p.x, z: p.z, yaw: p.yaw, scale: p.s, lie: p.lie, dy: p.dy || 0 })); return this.nat.filter(t => Math.floor(t.x / TILE) === i && Math.floor(t.z / TILE) === j).map(t => ({ ...t, y: this.sim.g.raw(t.x, t.z) + t.dy + (t.lie ? .35 : 0) })); }
  /** Loads the scattered trees and rocks of the tiles in view, a few tiles per frame, nearest first. */
  stream(x, z, budget) {
    const cx = Math.floor(x / TILE), cz = Math.floor(z / TILE), R = Math.ceil(this.view / TILE);
    if (cx !== this.c[0] || cz !== this.c[1]) { this.c = [cx, cz]; this.want = []; const keep = new Set(); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const d = Math.hypot(i, j); if (d > R + .7) continue; const k = tkey(cx + i, cz + j); keep.add(k); if (!this.tiles.has(k)) this.want.push([d, cx + i, cz + j, k]); } this.want.sort((a, b) => b[0] - a[0]); for (const k of this.tiles.keys()) if (!keep.has(k)) this.tiles.delete(k); if (this.sim.g.items.size > 900) for (const k of this.sim.g.items.keys()) if (!keep.has(k)) this.sim.g.items.delete(k); }
    let n = 0; while (this.want.length && n++ < budget) { const [, i, j, k] = this.want.pop(), T = this.sim.g.trees(i, j), l = T.filter(t => t.kind !== 'log').map((t, q) => ({ t, rock: t.kind[0] === 'r', kind: KINDS.indexOf(shape(t)), k0: shape(t) + '0', k1: shape(t) + '1', f: (q * .618) % 1, h: 0, r: 0, d: 0, l: 0, k: '', m: this.mat(t) })); for (const t of T) if (t.kind === 'log') l.push(this.thing(t)); for (const t of decorTile(i, j, T)) l.push(this.thing(t)); for (const t of forage(i, j)) l.push(this.thing({ ...t, y: this.sim.g.raw(t.x, t.z) })); for (const t of this.finds(i, j)) l.push(this.thing(t)); this.tiles.set(k, l); this.last.x = 1e9; } return this.want.length;
  }
  /** A cut tree topples away from the axe, then sinks into the ground. */
  fell(item, dir) {
    if (item.kind[0] === 'r' || item.kind === 'log') { this.refresh(); return; } const G = new THREE.Group(); for (const p of ['b', 'l']) { const m = new THREE.InstancedMesh(this.geo[`${shape(item)}_${p}0`], p === 'b' ? this.bark : this.leaf, 1); m.frustumCulled = false; m.castShadow = true; m.customDepthMaterial = p === 'l' ? this.leafDepth : this.barkDepth; G.add(m); } this.scene.add(G); this.fallers.push({ G, item, t: 0, axis: new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir)), v: 0, a: 0 }); this.refresh();
  }
  animate(dt) {
    for (const f of this.fallers) { f.t += dt; f.v += dt * (.25 + 2.6 * Math.sin(f.a)); f.a += f.v * dt; if (f.a > 1.5) { f.a = 1.5; if (f.v > .5 && !f.hit) { f.hit = true; this.onLand?.(f.item, f.axis); } f.v *= -.12; } f.sink = Math.max(0, f.t - 6) * .5; const M = this.mat(f.item), q = new THREE.Matrix4().makeRotationAxis(f.axis, f.a), p = f.item; M.premultiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).premultiply(q).premultiply(new THREE.Matrix4().makeTranslation(p.x, p.y - f.sink, p.z)); for (const m of f.G.children) { m.setMatrixAt(0, M); m.instanceMatrix.needsUpdate = true; } }
    this.fallers = this.fallers.filter(f => { if (f.t < 9) return true; this.scene.remove(f.G); f.G.children.forEach(m => m.dispose()); return false; });
  }
  /** Sorts what is around into meshes (this.cand) and far pictures; only needed after moving a little. */
  update(cam, budget = 2) {
    this.uCam.value.copy(cam); this.stream(cam.x, cam.z, budget); if (Math.hypot(cam.x - this.last.x, cam.z - this.last.y) < 1.5) return; this.last.set(cam.x, cam.z);
    const s = this.lodScale, d0 = 16 * s, d1 = 70 * s, V = this.view, gone = this.sim.gone, C = this.cand, A = this.ia.array, B = this.ib.array; let q = 0, full = 0; C.length = 0; const T = [...this.tiles].map(([k, l]) => { const i = Math.floor(k / 8192) - 4096, j = k - (i + 4096) * 8192 - 4096; return [Math.hypot((i + .5) * TILE - cam.x, (j + .5) * TILE - cam.z), l]; }).sort(near1);
    for (let e = 0; e < T.length; e++) { if (T[e][0] > V + TILE) break; const l = T[e][1]; for (let n = 0; n < l.length; n++) {
      const o = l[n], t = o.t, dx = t.x - cam.x, dz = t.z - cam.z, d = Math.sqrt(dx * dx + dz * dz); if (d > V) continue; if (o.wild) { if (d > o.R * (o.big ? 1 : Math.min(1.2, .4 + .6 * s)) || (o.id && gone.size && gone.has(o.id))) continue; o.d = d; o.k = d < (o.big ? 45 : 14) * s ? o.k0 : o.k1; C.push(o); continue; } if (gone.size && gone.has(t.id)) continue;
      if (o.rock) { if (d < Math.min(260, 60 + 110 * t.scale)) { o.d = d; o.k = t.kind + (d < 26 * s ? 0 : 1); o.r = 2.2 * t.scale; o.h = 0; C.push(o); } continue; }
      if (d < d1) { const v = this.dim[o.kind]; o.d = d; o.l = d < d0 ? 0 : 1; o.k = o.l ? o.k1 : o.k0; o.h = v.y * .5 * t.scale; o.r = Math.sqrt(v.x * v.x + v.y * v.y * .25) * t.scale + .5; C.push(o); continue; }
      if (d > 130 && o.f > this.density) continue; if (q < this.max) { A[q * 4] = t.x; A[q * 4 + 1] = t.y - .1; A[q * 4 + 2] = t.z; A[q * 4 + 3] = t.scale; B[q * 2] = o.kind; B[q * 2 + 1] = t.yaw; q++; }
    } }
    C.sort((a, b) => a.d - b.d); if (C.length > this.cap) C.length = this.cap; const X = this.many.nb; for (let i = 0; i < C.length; i++) C[i].m.toArray(X.mats, i * 16); X.m._matricesTexture.needsUpdate = true;
    this.stale = true; for (const a of [this.ia, this.ib]) { a.clearUpdateRanges(); a.addUpdateRange(0, q * a.itemSize); a.needsUpdate = true; } this.imp.geometry.instanceCount = q; this.count = q;
  }
  /** Every frame: only trees and rocks inside the picture, nearest first. `tall` ignores the upper and lower edge, for reflections. */
  cull(fr, tall) {
    const { nb, nl, nr, nw } = this.many, C = this.cand, P = this.picked; nb.begin(); nl.begin(); nr.begin(); nw.begin(); for (let q = 0; q < C.length; q++) { const o = C[q], t = o.t, y = t.y + o.h; let out = false; for (let i = 0; i < 5; i++) { if (tall && (i === 2 || i === 3)) continue; const p = fr.planes[i], n = p.normal; if (n.x * t.x + n.y * y + n.z * t.z + p.constant < -o.r) { out = true; break; } } if (out) continue; if (o.rock) nr.put(o.k, q); else if (o.wild && !o.leafy) { if (o.t.kind !== 'mushroom' || !P.has(o.id)) nw.put(o.k, q); } else { if (o.t.kind === 'berry' && o.d < 45 && !P.has(o.id)) nw.put('berries0', q); nb.put(o.k, q); nl.put(o.k, q); } } nb.end(); nl.end(); nr.end(); nw.end();
  }
  /** Before the shadow map is drawn: every tree whose shadow can fall into the square around `f` with half size R. */
  shade(f, R, sun) {
    if (!this.shadows) return; const { cb, cl, cr, cw } = this.many, C = this.cand; cb.begin(); cl.begin(); cr.begin(); cw.begin(); for (let q = 0; q < C.length; q++) { const o = C[q], t = o.t, x = t.x - f.x, y = t.y + o.h - f.y, z = t.z - f.z, k = x * sun.x + y * sun.y + z * sun.z; const a = x - sun.x * k, b = y - sun.y * k, c = z - sun.z * k, m = R * 1.3 + o.r; if (a * a + b * b + c * c > m * m) continue; if (o.rock) { cr.put(o.k, q); continue; } if (o.wild) { if (o.leafy) cl.put(o.k0, q); else if (o.k0 !== 'toadstool0' && o.k0 !== 'roots0' && (o.t.kind !== 'mushroom' || !this.picked.has(o.id))) cw.put(o.k1, q); continue; } cb.put(o.k0, q); cl.put(o.d < 20 ? o.k0 : o.k1, q); } cb.end(); cl.end(); cr.end(); cw.end();
  }
}
