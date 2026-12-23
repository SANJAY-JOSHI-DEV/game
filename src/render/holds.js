// Draws the ready-made houses (models by tools/holds): one mesh for everything solid, one for panes, one for cloth, one for the mill wheel.
// Near places load when you come closer than LOAD metres; from afar all stand there with a few hundred triangles each.
import * as THREE from 'three';
import { U, patch, colorOf } from './shared.js';
import { model, textureArray } from '../assets.js';
import { unpack } from './unpack.js';
import { HOLDS, PLANS, toWorld, holdRay } from '../core/holds.js';

const LOAD = 170, DROP = 300, NEAR = 34, MID = 105, N = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** Texture of a corner: layers 0-9 are the kit sheets, 16-28 the sheets of assets/holds, 30 plain, 32 glass, 40 flag. */
const HEAD = `precision highp sampler2DArray; uniform sampler2DArray uKA,uKN,uHA,uHN; uniform vec3 uFlag; uniform float uOwn,uNight; varying vec4 vT; varying vec2 vK; flat varying vec3 vL;`;
const VHEAD = 'attribute vec4 _l; varying vec4 vT; varying vec2 vK; flat varying vec3 vL; uniform float uTime; uniform vec3 uWind; uniform vec4 uPole;';
const VERT = `vT=vec4(color.rgb*color.rgb*4.,color.a); vK=uv*20.; vL=_l.xyz; { float s=_l.y/255.; if(s>0.){ vec3 w=(modelMatrix*vec4(transformed,1.)).xyz; float t=uTime;
  if(_l.x>39.5&&_l.z<.5){ float a=vK.x,g=.75+.25*sin(t*.37+uPole.x); vec2 d=vec2(transformed.x-uPole.x,transformed.z-uPole.y); float r=length(d); vec2 e=uPole.zw,n=vec2(-e.y,e.x); float q=sin(a*7.5-t*4.2+vK.y*1.1)*.17*a+sin(a*3.1-t*2.3+vK.y*2.)*.13*a; transformed.xz=uPole.xy+e*(r*(1.-.05*a*a))+n*q; transformed.y+=-a*a*(1.-g)*.8+.03*sin(a*9.-t*4.2)*a; }
  else { vec2 e=normalize(uWind.xy+1e-4); float q=(.45+.55*sin(t*1.7+w.x*.55+w.z*.4))*.22+.07*sin(t*4.1+w.x*3.+w.y*2.5); vec3 m=vec3(e.x,0.,e.y)*q*s*uWind.z; transformed+=(vec4(m,0.)*modelMatrix).xyz/dot(modelMatrix[0].xyz,modelMatrix[0].xyz); } } }`;
const MAP = `float kl=floor(vL.x+.5),pt=0.; vec3 kn=vec3(.5,.5,.7); { vec3 c=vec3(1.);
  if(kl<9.5){ c=texture(uKA,vec3(vK,kl)).rgb; c=c*c*(c*.305+.695); kn=texture(uKN,vec3(vK,kl)).rgb; c*=mix(.62,1.06,kn.b); }
  else if(kl<29.){ float h=kl-16.; c=texture(uHA,vec3(vK,h)).rgb; c=c*c*(c*.305+.695); kn=texture(uHN,vec3(vK,h)).rgb; c*=mix(.66,1.08,kn.b); if(h==2.)pt=1.-clamp((c.r-c.b*1.05)*9.,0.,1.); }
  if(kl==2.)c=mix(vec3(.50,.47,.41),c,.38); vec3 t=vT.rgb; if(kl==18.)t=mix(vec3(.9,.86,.8),t,pt); float g=texture2D(uNoise,vW.xz*.19+vW.y*.23).r,h=texture2D(uNoise,(vW.xz+vW.yy)*.043).g;
  diffuseColor.rgb=c*t*mix(1.,.74+.52*h,step(kl,29.)); diffuseColor.rgb*=mix(.80,1.,vT.a)*1.10;
  float wet=smoothstep(.60,.80,g+.10*(1.-vT.a))*step(.35,vT.a)*.42; if(kl==0.||kl==5.||kl==6.||kl==8.||kl==19.||kl==16.||kl==25.||kl==26.) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.062,.020)*(.5+kn.b),wet*(kl==16.?.45:kl>24.?(vL.z>.5?0.:.6):1.));
  if(kl>39.){ vec2 q=vK; float b=step(q.y,.09)+step(.91,q.y); vec2 m=abs((q-vec2(.42,.5))*vec2(1.65,1.)); float d=m.x+m.y; float e=step(d,.30)-step(d,.20)+step(d,.11); diffuseColor.rgb=mix(uFlag,uOwn>.5?vec3(.82,.78,.68):uFlag*.62,clamp(b+e,0.,1.)*.92)*(.90+.10*texture2D(uNoise,q*vec2(1.3,.8)).r); }
  if(kl==32.) diffuseColor.rgb=vec3(.02,.02,.018); diffuseColor.rgb*=1.-.32*uRain*step(.6,vT.a)*step(kl,39.); }`;
const ROUGH = 'float roughnessFactor=kl==32.?.12:kl==20.?.52:kl==21.?.62:kl==18.?mix(.92,.62,pt):kl>39.?.85:kl==30.?.78:mix(.97,.80,kn.b); roughnessFactor*=1.-.38*uRain*step(.6,vT.a);';
const NORMAL = `if(kl<29.){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vK),s1=dFdy(vK); vec3 Q=normal,a=cross(q1,Q),b=cross(Q,q0),T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float d=max(dot(T,T),dot(B,B)),sc=d==0.?0.:inversesqrt(d); vec2 xy=(kn.xy*2.-1.)*1.1; normal=normalize(T*sc*xy.x+B*sc*xy.y+Q); }`;
const FLAME = '{ float f=.75+.25*sin(uTime*11.)*sin(uTime*7.3+1.); if(kl==32.) totalEmissiveRadiance+=vL.z>2.5?vec3(1.,.30,.05)*uOwn*(1.4+2.2*uNight)*f:vec3(1.,.55,.20)*uOwn*(.35+5.*uNight); if(kl>39.) totalEmissiveRadiance+=uFlag*.05; }';
const AO = 'reflectedLight.indirectDiffuse*=(.62+.75*vT.a); reflectedLight.indirectSpecular*=vT.a*vT.a;';

export class Holds {
  constructor(view) {
    this.view = view; this.group = new THREE.Group(); this.group.name = 'holds'; view.scene.add(this.group); this.list = HOLDS.map(h => ({ h, id: h.id, own: null, geo: null, busy: false, lod: -1, x: h.x, z: h.z, uni: { uFlag: { value: new THREE.Color(.62, .56, .44) }, uOwn: { value: 0 }, uPole: { value: new THREE.Vector4(0, 0, 1, 0) } } }));
    this.by = new Map(this.list.map(o => [o.id, o])); this.ready = this.load().catch(e => { console.warn('houses:', e.message); });
  }
  async load() {
    const v = this.view, an = Math.min(v.s.get('aniso'), v.aniso), [a, n, far] = await Promise.all([textureArray(N.map(i => `holds/${i}_a.webp`), 512, an), textureArray(N.map(i => `holds/${i}_n.webp`), 512, Math.min(4, an)), model('holds/far.glb')]);
    v.a.plain.push(a, n); const U0 = { uKA: { value: v.a.kitTex[0] }, uKN: { value: v.a.kitTex[1] }, uHA: { value: a }, uHN: { value: n }, uNight: this.night = { value: 0 } }, parts = {}; far.scene.updateMatrixWorld(true);
    far.scene.traverse(m => { if (m.isMesh) { const k = m.name.lastIndexOf('_'); (parts[m.name.slice(0, k)] ||= {})[m.name.slice(k + 1)] = m; } });
    for (const o of this.list) {
      const P = PLANS[o.id], uni = { ...U0, ...o.uni }, mk = (T, x, key, cut = {}) => { const m = new T({ vertexColors: false, ...x }); m.userData.uniforms = uni; return patch(m, { key: 'hold' + key, lamps: true, vertHead: VHEAD.replace('uniform float uTime; uniform vec3 uWind;', 'uniform float uTime; uniform vec3 uWind; attribute vec4 color;'), vert: VERT, head: HEAD, map: MAP, rough: ROUGH, normal: NORMAL, emissive: FLAME, ao: AO, ...cut }); };
      o.uni.uPole.value.set(P.flag[0], P.flag[1], 1, 0); o.root = new THREE.Group(); o.root.position.set(o.h.x, o.h.y, o.h.z); o.root.rotation.y = o.h.yaw; o.root.updateMatrixWorld(true); o.root.matrixAutoUpdate = false; this.group.add(o.root);
      o.mat = { solid: mk(THREE.MeshStandardMaterial, {}, 's'), cloth: mk(THREE.MeshStandardMaterial, { side: THREE.DoubleSide }, 'c'), glass: mk(THREE.MeshStandardMaterial, { transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: .06 }, 'g', { map: 'float kl=32.; float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.); diffuseColor=vec4(.05,.065,.07,mix(.30,.85,fr));', rough: 'float roughnessFactor=.07;', normal: '', ao: '', emissive: 'float gl=uOwn*uNight; diffuseColor.a=mix(diffuseColor.a,.42,gl); totalEmissiveRadiance+=vec3(1.,.40,.10)*gl*(.35+1.2*texture2D(uNoise,vK*.11).r)*.62;' }) }; o.mat.wheel = o.mat.solid; o.far = this.small(parts[o.id], o); this.show(o, 2);
      const l = [...P.rooms.map(r => [(r.u0 + r.u1) / 2, r.y + 1.9, (r.v0 + r.v1) / 2]), ...P.things.filter(t => t[0] === 'lamp').map(t => [t[1] + Math.sin(t[3]) * .36, (t[4] || 0) + 1.8, t[2] + Math.cos(t[3]) * .36])]; o.lamps = l.map(p => { const [x, z] = toWorld(o.id, p[0], p[2]); return [x, o.h.y + p[1], z]; });
      o.smoke = P.smoke ? [(([u, y, v]) => { const [x, z] = toWorld(o.id, u, v); return [x, o.h.y + y, z]; })(P.smoke)] : P.things.filter(t => t[0] === 'hearth' || t[0] === 'stove').map(([k, u, v, a]) => { const c = Math.cos(a), s = Math.sin(a), d = k === 'stove' ? [.12 * c - .12 * s, -.12 * s - .12 * c] : [0, 0], [x, z] = toWorld(o.id, u + d[0], v + d[1]), top = o.h.y + 20 - holdRay(x, o.h.y + 20, z, 0, -1, 0, 20); return [x, top + (k === 'stove' ? 1.05 : 1.25), z]; });
      if (o.own) this.paint(o);
    }
    const gl = v.renderer, was = gl.getRenderTarget(); if (v.post?.rt) gl.setRenderTarget(v.post.rt); try { this.group.traverse(m => { m.visible = true; }); await gl.compileAsync(this.group, v.camera, v.scene); } catch { /* compiled when first seen */ } finally { gl.setRenderTarget(was); for (const o of this.list) this.show(o, 2); }
    this.done = true;
  }
  mesh(k, g, o, m, range) {
    const x = new THREE.Mesh(g, o.mat[k]); x.matrixAutoUpdate = false; x.matrix.copy(m); if (k === 'wheel') { const W = PLANS[o.id].wheel; x.userData.base = m.clone(); x.userData.at = new THREE.Matrix4().makeTranslation(W.u, W.y, W.v); }
    x.receiveShadow = k !== 'glass'; x.castShadow = k === 'solid' || k === 'wheel'; x.renderOrder = k === 'glass' ? 3 : 0; x.userData.range = range;
    // The light sees the simpler version: its range is set just before the shadow map draws it.
    if (range.length > 1) { const s = range[1]; x.onBeforeShadow = () => g.setDrawRange(s[0], s[1]); x.onAfterShadow = () => { const q = range[Math.min(o.lod, 1)]; g.setDrawRange(q[0], q[1]); }; } x.visible = false; o.root.add(x); x.updateMatrixWorld(true); return x;
  }
  /** Meshes of the far version, which all stand in one file. */
  small(parts, o) { const out = {}; for (const k in parts) { const m = parts[k], g = m.geometry; if (k === 'cloth') { const a = g.attributes.position, f = new Float32Array(a.count * 3), t = new THREE.Vector3(); for (let j = 0; j < a.count; j++) t.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld).toArray(f, j * 3); g.setAttribute('position', new THREE.BufferAttribute(f, 3)); m.matrixWorld.identity(); } g.computeBoundingSphere(); if (k === 'cloth') g.boundingSphere.radius *= 1.3; out[k] = this.mesh(k, g, o, m.matrixWorld, [[0, g.index.count]]); } return out; }
  /** Meshes of the near versions, from the arrays of unpack.js: each detail level is a range of the index. */
  big(P, o) { const out = {}; for (const k in P) { const q = P[k], g = new THREE.BufferGeometry(); for (const a in q.at) g.setAttribute(a, new THREE.BufferAttribute(q.at[a].a, q.at[a].w, q.at[a].norm)); g.setIndex(new THREE.BufferAttribute(q.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...q.ball), q.ball[3] * (k === 'cloth' ? 1.3 : 1.02)); out[k] = this.mesh(k, g, o, new THREE.Matrix4().compose(new THREE.Vector3(...q.t), new THREE.Quaternion(), new THREE.Vector3(...q.s)), q.range); } return out; }
  /** Arrays of one place, unpacked beside the game. */
  arrays(id) {
    const url = new URL(`../../assets/holds/${id}.bin`, import.meta.url).href; if (this.worker === undefined) { this.wait = new Map(); try { const w = this.worker = new Worker(new URL('./unpack.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data }) => { const p = this.wait.get(data.id); this.wait.delete(data.id); data.r ? p?.[0](data.r) : p?.[1](new Error(data.e)); }; w.onerror = () => { this.worker = null; for (const [i, p] of this.wait) unpack(p[2]).then(p[0], p[1]); this.wait.clear(); }; } catch { this.worker = null; } }
    return this.worker ? new Promise((ok, no) => { this.wait.set(id, [ok, no, url]); this.worker.postMessage({ id, url }); }) : unpack(url);
  }
  show(o, lod) {
    o.lod = lod; for (const k in o.far) o.far[k].visible = lod === 2; for (const k in o.geo || {}) { const m = o.geo[k], r = m.userData.range[Math.min(lod, m.userData.range.length - 1)]; m.visible = lod < 2; if (lod < 2) m.geometry.setDrawRange(r[0], r[1]); }
  }
  async fetch(o) {
    o.busy = true; try { const P = await this.arrays(o.id), G = this.big(P, o); for (const k in G) { const m = G[k]; m.frustumCulled = false; m.castShadow = false; m.geometry.setDrawRange(0, 0); m.visible = true; await new Promise(r => (this.next ||= []).push(r)); m.visible = false; m.frustumCulled = true; m.castShadow = k === 'solid' || k === 'wheel'; } o.geo = G; o.fresh = true; /* one mesh a frame goes to the graphics chip, drawn with nothing in it */ } catch (e) { console.warn('house', o.id, e.message); o.wait = 600; } finally { o.busy = false; }
  }
  /** Owner of a place: flag in his colour, fire and lamps lit; null = free. */
  setHold(id, hex) { const o = this.by.get(id); if (!o || o.own === (hex ?? null)) return; o.own = hex ?? null; if (o.root) this.paint(o); }
  paint(o) { const c = o.uni.uFlag.value; if (o.own === null) c.setRGB(.62, .56, .44); else c.set(o.own); o.uni.uOwn.value = o.own === null ? 0 : 1; this.lit = null; }
  frame(dt, camera) {
    if (!this.done) return; const p = camera.position, view = this.view, n = view.sky?.night || 0, w = U.uWind.value, far = Math.max(260, (view.structs?.view || 420) * 1.6); this.night.value = Math.min(1, Math.max(0, n)); this.t = (this.t || 0) + dt; this.next?.shift()?.(); const own = view.sim.sys?.holds?.owner ? view.sim.sys.holds : null; if (own && (this.k = (this.k || 0) + 1) % 20 === 1) for (const o of this.list) { const id = own.owner(o.id), p = id && view.sim.get(id); this.setHold(o.id, p ? colorOf(p).css : null); }
    for (const o of this.list) {
      const d = Math.hypot(p.x - o.x, p.z - o.z); o.root.visible = d < far; if (!o.root.visible && !o.geo) continue;
      if (!o.geo && !o.busy && d < LOAD && !(o.wait-- > 0)) this.fetch(o); if (o.geo && d > DROP) { this.show(o, 2); for (const k in o.geo) { o.root.remove(o.geo[k]); o.geo[k].geometry.dispose(); } o.geo = null; continue; }
      const back = o.lod < 2 ? 1.08 : 1, lod = !o.geo || d > MID * back ? 2 : d > NEAR * (o.lod === 0 ? 1.12 : 1) ? 1 : 0; if (lod !== o.lod || o.fresh) { o.fresh = false; this.show(o, lod); view.sh.force = true; }
      if (d < 260) { const a = Math.atan2(w.y, w.x) + .22 * Math.sin(this.t * .31 + o.x) + .1 * Math.sin(this.t * .9), c = Math.cos(o.h.yaw), s = Math.sin(o.h.yaw), x = Math.cos(a), z = Math.sin(a); o.uni.uPole.value.z = x * c - z * s; o.uni.uPole.value.w = x * s + z * c; }
      if (o.own !== null && d < 150 && o.smoke?.length && (o.puff = (o.puff || 0) - dt) < 0 && view.fx) { o.puff = .34 / Math.max(.3, view.s.get('parts') ?? 1); const s = o.smoke[0], g = .9 + Math.random() * .2; view.fx.emit(s[0], s[1], s[2], w.x * .9 + (Math.random() - .5) * .25, 1.5 + Math.random() * .4, w.y * .9 + (Math.random() - .5) * .25, -.05, U.uHor.value, .62 * g, .34, 4.5 + Math.random() * 1.5, .42); }
      const W = (o.lod < 2 ? o.geo?.wheel : o.far.wheel); if (W && d < 260) { W.matrix.multiplyMatrices(W.userData.at, this.turn ||= new THREE.Matrix4()).multiply(W.userData.base); this.turn.makeRotationX(this.t * .42); W.updateMatrixWorld(true); }
    }
    const lit = n > .04; if (this.lit !== lit && view.structs) { this.lit = lit; for (const o of this.list) { if (lit && o.own !== null) view.structs.dynLamps.set('hold' + o.id, o.lamps); else view.structs.dynLamps.delete('hold' + o.id); } view.structs.lp = null; }
  }
}
