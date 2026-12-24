// The off-road cars: one own model at three detail levels, drawn as core/car.js moves them (body, springs, wheels).
import * as THREE from 'three';
import { surf } from './water.js';
import { U, patch } from './shared.js';
import { CAR, TYPES, stance, typeOf, lockAt } from '../core/car.js';
import { binary, tiles } from '../assets.js';
const lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Paint colours (linear): olive, sand, slate blue, brick, white, graphite. */
export const PAINT = [[.115, .135, .070], [.47, .33, .175], [.075, .135, .205], [.30, .050, .028], [.66, .65, .60], [.045, .048, .054]];
/** What differs between the closed car and the open pickup. seat: the driver's root, right-hand side; wheel: hub of the steering wheel, rim: its radius; hip: middle of the driver's hips, floor: height of the soles, feet: how far forward the ankles are; door: hinge line, left and right of the middle and forward. */
const BODY = [{ seat: new THREE.Vector3(-.36, .33, -.17), wheel: [-.36, 1.13, .235], rim: .19, hip: [-.36, .955, -.17], floor: .63, feet: .50, spring: .52, door: [.790, .648] }, { seat: new THREE.Vector3(-.36, .28, -.21), wheel: [-.36, 1.09, .19], rim: .182, hip: [-.36, .895, -.225], floor: .57, feet: .44, spring: .58, door: [.768, .505] }], M = new THREE.Matrix4(), V = new THREE.Vector3();
const LEVELS = { low: [0, 26, 90], medium: [0, 34, 130], high: [16, 60, 190], ultra: [32, 95, 260] };

/** How much metal flake each of the paints carries: olive, sand and white are plain colours, the others sparkle. */
const FLAKE = [.10, .20, .85, .60, .12, 1];
/** What a smooth surface mirrors: the sky of the scene, a line of trees along the horizon and the ground in front of the car. */
const REFLECT = /* glsl */`
vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness);
vec3 mirrored(vec3 n,float rough){
#ifdef USE_ENVMAP
  vec3 v=normalize(vViewPosition),r=reflect(-v,n),w=normalize((vec4(r,0.)*viewMatrix).xyz),e=getIBLRadiance(v,n,rough);
  vec2 a=w.xz/max(abs(w.x)+abs(w.z),.01); float t=textureLod(uNoise,a*.31+vW.xz*.0016,1.).r*.7+textureLod(uNoise,a*1.7+.3,1.).g*.3,h=.02+.42*t*t+.10*t,s=.02+rough*.5;
  vec3 far=uAmbSky*vec3(.13,.17,.085)*(.55+.9*t)+uHor*.05,near=uAmbGnd*vec3(.55,.52,.40)+uSunCol*max(uSunDir.y,0.)*mix(vec3(.018,.024,.008),vec3(.036,.030,.018),smoothstep(.3,.6,t));
  e=mix(e,far,smoothstep(h+s,h-s,w.y)); return mix(e,near*(.5+.9*t),smoothstep(.015+s,-.03-s,w.y));
#else
  return uAmbSky;
#endif
}`;
/** Colours, slopes and roughness come from two sheets of tiles (assets/vehicles/dhool.webp and dhool_n.webp); the kinds of surface are listed in tools/car/kit.py. */
function material(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); m.userData.uniforms = u;
  return patch(m, { key: 'car', lamps: true, vertHead: 'attribute vec2 _t; varying vec3 vT; attribute vec4 _c; attribute vec4 _d; attribute float _r; varying float vR; varying vec3 vC; varying vec4 vD; varying vec3 vO,vON;', vert: 'vR=_r; vC=_c.rgb*_c.rgb; vD=vec4(_d.xy,_d.z*25.5,_d.w); vO=position; vON=normal; vT=vec3(_t/1024.,floor(_c.a*255.+.5));',
    head: `uniform mediump sampler2DArray uSheet,uSlope; uniform float uFlake; varying vec3 vT; varying vec3 vC; varying vec4 vD; varying vec3 vO,vON; uniform vec3 uTint; uniform vec4 uLit,uDash; uniform vec2 uWear; varying float vR; float dirt=0.,shade=1.,spark=0.; vec3 slope=vec3(.5),glow=vec3(0.); bool is(float k){ return abs(vD.z-k)<.5; }
      vec4 tri(float s){ vec3 b=abs(vON); b/=b.x+b.y+b.z; return texture2D(uNoise,vO.zy*s)*b.x+texture2D(uNoise,vO.xz*s)*b.y+texture2D(uNoise,vO.xy*s)*b.z; }
      /** A round instrument: q = -1..1, right and down. Ticks, numbers of the scale as longer ticks, a red end, a needle. */
      vec4 dial(vec2 q,float at,float red){ float r=length(q),a=atan(q.x,-q.y)/2.356,t=a*.5+.5,w=fwidth(r)+.004; vec3 c=vec3(.012,.013,.014); float k=abs(fract(t*8.+.5)-.5)/8.*4.71*r,k2=abs(fract(t*40.+.5)-.5)/40.*4.71*r,in_=step(-.004,t)*step(t,1.004);
        float tick=max(smoothstep(.022+w,.022-w,k)*step(.60,r),smoothstep(.009+w,.009-w,k2)*step(.74,r))*step(r,.88)*in_; c=mix(c,t>red?vec3(.9,.06,.03):vec3(.86,.85,.78),tick); c=mix(c,vec3(.7,.05,.03),in_*step(red,t)*smoothstep(.905-w,.905+w,r)*step(r,.95)); c=mix(c,vec3(.25),smoothstep(.95,.97,r));
        float b=(clamp(at,0.,1.)*2.-1.)*2.356; vec2 d=vec2(sin(b),-cos(b)); float l=dot(q,d),e=abs(q.x*d.y-q.y*d.x),n=smoothstep(.030+w,.030-w,e+l*.018)*step(-.18,l)*step(l,.80); c=mix(c,vec3(1.,.24,.03),n); c=mix(c,vec3(.035),smoothstep(.13+w,.13-w,r)); return vec4(c,max(tick,n)); }${REFLECT}`,
    map: `{ vec3 at=vec3(vT.xy,floor(vT.z+.5)); vec3 st=texture(uSheet,at).rgb; slope=texture(uSlope,at).rgb; diffuseColor.rgb=vC*st*st*1.12; shade=vD.w; vec4 a=tri(.55),b=tri(3.7); bool paint=is(1.);
      if(paint) diffuseColor.rgb*=uTint*mix(vec3(.80),uTint/max(max(uTint.r,uTint.g),uTint.b)*.95,.30);
      // Mud flies up from the wheels in drops and dries along the sill; dust lies thin on level surfaces and thick in corners.
      vec4 e=tri(11.); float grime=a.g*.42+b.r*.30+e.g*.28,k=0.;
      if(vR<.5){ float arch=0.; for(int i=0;i<2;i++){ vec2 q=vO.zy-vec2(i==0?1.375:-1.315,.42); q.x=q.x*(q.x<0.?.72:1.25); arch=max(arch,smoothstep(1.0,.50,length(q))); } arch*=smoothstep(.52,.74,abs(vO.x));
        float low=smoothstep(1.0,.50,vO.y)*.9,d=max(low,arch*.95); k=smoothstep(.98-d*.62,1.20-d*.42,grime+.16)*(.30+.50*d)+smoothstep(.70,.78,e.r*.65+b.a*.35+d*.16)*smoothstep(.1,.5,d)*.5; k=max(k,d*d*.42*(.7+.6*e.b)); k=max(k,smoothstep(.55,1.,vON.y)*(.05+.16*smoothstep(.42,.66,a.b))); }
      else { float q=length(vO.yz); k=q>.385?.42+.35*smoothstep(.38,.62,grime):q>.215?.08+.34*smoothstep(.42,.66,grime):.05+.34*smoothstep(.48,.68,grime); }
      k=max(k,(1.-smoothstep(.20,.70,shade))*.45*step(vO.y,1.0+vR)); if(is(3.)||is(2.)||is(4.)||is(12.)) k*=.35; if(is(7.)) k*=.72; if(is(13.)||is(15.)) k*=.2; if(is(5.)||vD.z>8.5&&vD.z<18.) k*=is(14.)?.8:.10; dirt=clamp(k,0.,.92)*uWear.x*1.05;
      if(vD.z>15.5&&vD.z<17.5){ vec4 g=dial(vT.xy*2.-1.,is(16.)?uDash.x:uDash.y,is(16.)?1.1:.78); diffuseColor.rgb=g.rgb; glow=g.rgb*(.05+uLit.z*1.1)*(uLit.z>0.?1.:.0); dirt=0.; }
      if(is(9.)) glow=diffuseColor.rgb*(uLit.z>0.?.35+uLit.z*.35:0.);
      vec2 f=vT.xy*17.; spark=paint?uFlake*smoothstep(.62,.80,texture2D(uNoise,f).a)*smoothstep(1.4,.3,length(fwidth(f))*256.*.5):0.;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.165,.120,.078),vec3(.105,.070,.042),smoothstep(.4,.7,b.g))*(.72+.55*b.b),dirt*(1.-.35*uRain)); }`,
    rough: 'float roughnessFactor=vD.x+(slope.b-.5); if(is(1.)) roughnessFactor=.40-.08*uFlake; roughnessFactor=clamp(mix(roughnessFactor,.92,dirt)-uRain*.22*(1.-roughnessFactor*.5),.06,1.);',
    metal: 'float metalnessFactor=(is(1.)?.42*uFlake:vD.y)*(1.-dirt);',
    normal: `{ vec3 p1=dFdx(-vViewPosition),p2=dFdy(-vViewPosition); vec2 u1=dFdx(vT.xy),u2=dFdy(vT.xy); vec3 q2=cross(p2,normal),q1=cross(normal,p1),T=q2*u1.x+q1*u2.x,B=q2*u1.y+q1*u2.y; float k=max(dot(T,T),dot(B,B)); vec2 s=(slope.rg-.5)*2.; if(k>0.) normal=normalize(normal-(T*s.x+B*s.y)*inversesqrt(k)*(1.-dirt*.5)*(vD.z>14.5?0.:1.)*faceDirection); if(spark>0.) normal=normalize(normal+(texture2D(uNoise,vT.xy*17.+.37).rgb-.5)*spark*.5); }`,
    emissive: 'totalEmissiveRadiance+=glow; if(is(2.)) totalEmissiveRadiance+=vec3(1.,.028,.012)*diffuseColor.r*2.4*uLit.y; if(is(4.)) totalEmissiveRadiance+=vec3(1.,.32,.02)*diffuseColor.r*uLit.z*.9; if(is(12.)) totalEmissiveRadiance+=vec3(1.,.95,.86)*uDash.z*2.2; if(is(3.)) totalEmissiveRadiance+=vec3(1.,.93,.80)*uLit.x*(vO.y>1.7?.30:1.)*(.25+diffuseColor.g); if(is(15.)) totalEmissiveRadiance+=vec3(1.,.90,.74)*uLit.x*.16;',
    ao: `float lit=is(15.)?max(shade,.65):shade; reflectedLight.indirectDiffuse*=lit*1.25; reflectedLight.indirectSpecular*=mix(.2,1.,smoothstep(.2,.8,lit)); reflectedLight.directDiffuse*=.55+.45*lit; reflectedLight.directSpecular*=smoothstep(.1,.6,lit);
      if(is(1.)||is(13.)||is(15.)){ // clear coat over the paint, and bare chrome: a sharp picture of the surroundings and of the sun
        vec3 V=normalize(vViewPosition),N=normalize(normalize(vNormal)*faceDirection+(is(1.)?(tri(1.3).xyz-.5)*.022:vec3(0.))); float clean=1.-min(1.,dirt*1.35),nv=clamp(dot(N,V),0.,1.),F=(is(1.)?.085:.8)+(is(1.)?.915:.2)*pow(1.-nv,4.),open=mix(.12,1.,smoothstep(.15,.75,lit)); vec3 R=mirrored(N,.05);
        if(is(1.)){ float sun=0.;
#if NUM_DIR_LIGHTS > 0
          vec3 L=directionalLights[0].direction,H=normalize(L+V); float nl=clamp(dot(N,L),0.,1.),nh=clamp(dot(N,H),0.,1.),aa=.0011,q=nh*nh*(aa-1.)+1.; vec3 full=material.diffuseContribution*RECIPROCAL_PI*clamp(dot(normal,L),.02,1.)*directionalLights[0].color; float seen=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/max(dot(full,vec3(1.)),1e-4)/(.55+.45*lit),0.,1.); sun=min(aa/(3.14*q*q)*.25/max(nl*.5+nv*.5,.1),60.)*(.045+.955*pow(1.-clamp(dot(H,V),0.,1.),5.))*nl*smoothstep(.2,.8,seen);
          reflectedLight.directSpecular+=directionalLights[0].color*sun*clean;
#endif
          float c=F*clean*open; reflectedLight.directDiffuse*=1.-c; reflectedLight.indirectDiffuse*=1.-c; reflectedLight.indirectSpecular=reflectedLight.indirectSpecular*(1.-c)+R*c; }
        else reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,R*vC*(is(15.)?.8:1.)*mix(.35,1.,open),clean); }` });
}
/** Window glass and lamp covers: a dark tint one sees through, and over it the mirrored surroundings. */
function pane() {
  return patch(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .06, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide }), { key: 'carglass', vertHead: 'attribute vec4 _d; varying float vClear; varying vec3 vO;', vert: 'vClear=_d.y; vO=position;', head: 'varying float vClear; varying vec3 vO;' + REFLECT, map: 'float film=(1.-vClear)*(.05+.10*smoothstep(.35,.7,texture2D(uNoise,vO.zy*.9+vO.x*.4).g)); diffuseColor.rgb=vec3(.30,.25,.19);',
    ao: '{ vec3 V=normalize(vViewPosition); float F=.075+.925*pow(1.-clamp(abs(dot(normal,V)),0.,1.),5.); if(!gl_FrontFacing) F*=.35; float tint=mix(gl_FrontFacing?.36:.08,.05,vClear),A=clamp(tint+film+F,0.,1.); reflectedLight.directDiffuse*=film/A; reflectedLight.indirectDiffuse*=film/A; reflectedLight.directSpecular*=1./A; reflectedLight.indirectSpecular=mirrored(normal,.03)*F/A; diffuseColor.a=A; }' });
}
/** What the instruments show: speed, revs, reversing lamp. Without revs in the rules they follow the speed through four gears. */
function dash(u, c, top) { const v = Math.abs(c.v), g = [0, .24, .46, .70, 1.01], q = Math.min(1, v / top); let i = 0; while (i < 3 && q > g[i + 1]) i++; const r = c.rpm === undefined ? (c.driver ? .13 + .62 * (i ? .35 + .65 * (q - g[i]) / (g[i + 1] - g[i]) : q / g[1]) : 0) : c.rpm > 1.5 ? c.rpm / 6000 : c.rpm, d = u.uDash.value; d.x = v * 3.6 / 160; d.y += (Math.min(1, r) - d.y) * .2; d.z = c.driver && (c.v < -.15 || c.th < 0 && c.v < .3) ? 1 : 0; }
/** The light of the head lamps on the ground: one patch over the land in front of the driven car that makes whatever is seen through it brighter. Only drawn at night. */
class Beam {
  constructor(scene) {
    const X = 14, Z = 18, g = new THREE.BufferGeometry(), i = []; this.n = (X + 1) * (Z + 1); this.at = []; for (let z = 0; z <= Z; z++) for (let x = 0; x <= X; x++) { const d = 2.3 + 34 * (z / Z) ** 1.7; this.at.push([(x / X * 2 - 1) * (1.6 + d * 1.0), d]); if (x < X && z < Z) { const a = z * (X + 1) + x; i.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('p', new THREE.BufferAttribute(new Float32Array(this.at.flat()), 2)); g.setIndex(i);
    this.power = { value: 0 }; const m = new THREE.ShaderMaterial({ uniforms: { k: this.power }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec2 p; varying vec2 q; void main(){ q=p; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 q; uniform float k; void main(){ float l=0.; for(int i=0;i<2;i++){ float s=i==0?.5:-.5,z=q.y-1.7,a=(q.x-s-s*.06*z)/(z+.6); l+=exp(-a*a*14.)*.8+exp(-a*a*4.5)*.25; } float z=q.y-1.7; l*=smoothstep(.4,3.5,z)*smoothstep(33.,14.,z)/(1.+z*z*.0045); gl_FragColor=vec4(vec3(1.,.93,.80)*l*k,1.); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh);
  }
  /** c: the car whose lamps are on, x z dir where it is drawn, or nothing. */
  shine(land, night, x, z, dir) { this.mesh.visible = night > .05; if (!this.mesh.visible) return; this.power.value = night * 11; const a = this.mesh.geometry.attributes.position, s = Math.sin(dir), k = Math.cos(dir); this.at.forEach(([u, v], i) => { const X = x + u * k + v * s, Z = z - u * s + v * k; a.setXYZ(i, X, land.at(X, Z) + .45, Z); }); a.needsUpdate = true; }
}
/** Everything opaque of a car at one detail level as one mesh: each part is moved by its own "bone" (the object that
 *  moved it before), so a car is one draw for the picture and one for its shadow. Whatever casts a shadow comes first.
 *  Takes any list of parts, so another car model needs nothing here. */
function merge(parts) {
  const at = ['position', 'normal', '_c', '_d', '_t'], G = new THREE.BufferGeometry(); let V = 0, I = 0, cast = 0; for (const p of parts) { V += p.g.attributes.position.count; I += p.g.index.count; if (p.cast) cast += p.g.index.count; }
  for (const n of at) { const f = parts[0].g.attributes[n], a = new f.array.constructor(V * f.itemSize); let o = 0; for (const p of parts) { a.set(p.g.attributes[n].array, o); o += p.g.attributes[n].array.length; } G.setAttribute(n, new THREE.BufferAttribute(a, f.itemSize, f.normalized)); }
  const bone = new Uint8Array(V * 4), weight = new Uint8Array(V * 4), roll = new Uint8Array(V), index = new (V > 65535 ? Uint32Array : Uint16Array)(I); let v = 0, i = 0;
  for (const p of parts) { const n = p.g.attributes.position.count; for (let k = v; k < v + n; k++) { bone[k * 4] = p.bone; weight[k * 4] = 255; roll[k] = p.roll ? 1 : 0; } for (const x of p.g.index.array) index[i++] = x + v; v += n; }
  G.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true)); G.setAttribute('_r', new THREE.BufferAttribute(roll, 1)); G.setIndex(new THREE.BufferAttribute(index, 1)); G.userData.cast = cast; return G;
}
function shadowStart() { this.geometry.setDrawRange(0, this.geometry.userData.cast); }
function shadowEnd() { this.geometry.setDrawRange(0, Infinity); }
export class Cars {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.map = new Map(); this.geo = null; this.open = null; this.sheet = { value: null }; this.merged = []; this.level = 'medium';
    this.glass = pane(); this.slope = { value: null }; this.beam = new Beam(scene); const skin = Promise.all([tiles('vehicles/dhool.webp'), tiles('vehicles/dhool_n.webp')]).then(([a, b]) => { this.sheet.value = a; this.slope.value = b; }), get = () => Promise.all([binary('vehicles/offroad.bin'), skin]).then(([g]) => { this.geo = g; });
    this.ready = get().then(() => { this.late(); }).catch(() => { setTimeout(() => { this.ready = get().catch(() => {}); }, 4000); });
  }
  /** The open pickup arrives after the closed car; until then its place stays empty. */
  late() { return this.geo2 ||= binary('vehicles/dhool.bin').then(g => { this.open = g; }).catch(() => { setTimeout(() => { this.geo2 = null; }, 4000); }); }
  make(c) {
    const id = c.id, K = typeOf(c), T = K === TYPES[1], B = BODY[T ? 1 : 0], g = T ? this.open : this.geo, u = { uSheet: this.sheet, uSlope: this.slope, uTint: { value: new THREE.Vector3(...PAINT[c.tint % PAINT.length]) }, uLit: { value: new THREE.Vector4() }, uDash: { value: new THREE.Vector4() }, uFlake: { value: FLAKE[c.tint % PAINT.length] } }, body = material({ ...u, uWear: { value: new THREE.Vector2(.9, .62) } });
    const o = { K, B, root: new THREE.Group(), u, body, hull: [], wheels: [], axles: [], lod: -1, y: 0, p: 0, r: 0, spin: [0, 0, 0, 0], steer: 0, turn1: 0, acc: 0, lat: 0, bob: 0, vb: 0, vy0: 0, v0: 0, brake: 0, fresh: true, comp: [0, 0, 0, 0], puff: 0, dirty: true }; o.root.rotation.order = 'YXZ';
    // the places where parts sit; they are moved by ride() and carry the merged mesh with them
    const node = (parent, x = 0, y = 0, z = 0) => { const n = new THREE.Object3D(); n.position.set(x, y, z); parent.add(n); return n; };
    const hold = node(o.root, ...B.wheel); hold.rotation.x = -.42; const wheel = node(hold); wheel.rotation.order = 'ZYX'; o.turn = [wheel];
    const rolls = [], springs = [];
    K.hubs.forEach(([x, z], i) => { const hub = node(o.root, x, K.tyre, z), spin = node(hub), w = node(spin), s = node(o.root, x * B.spring); if (x < 0) w.rotation.y = Math.PI; rolls.push(w); springs.push(s); o.wheels.push({ hub, spin, sp: [s], x, z }); });
    for (const z of [K.hubs[0][1], K.hubs[2][1]]) o.axles.push({ h: node(o.root, 0, K.tyre, z) });
    o.doors = [node(o.root, B.door[0], 0, B.door[1]), node(o.root, -B.door[0], 0, B.door[1])]; /* left, right: rotation.y opens them, minus for the left one; updateMatrix() after it and o.dirty = true */ const bones = [o.root, ...rolls, wheel, ...springs, ...o.axles.map(a => a.h), ...o.doors], skeleton = o.skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), update = skeleton.update.bind(skeleton); skeleton.update = () => { if (o.dirty) { o.dirty = false; update(); } };
    for (let q = 0; q < 3; q++) {
      const G = this.merged[q + (T ? 3 : 0)] ||= merge([['body' + q, 0, true], ['doorL' + q, 12, true], ['doorR' + q, 13, true], ...[1, 2, 3, 4].map(b => ['wheel' + q, b, true, true]), ['trim' + q, 0], ['steer' + q, 5, false], ...(q < 2 ? [6, 7, 8, 9].map(b => ['spring' + q, b]) : []), ...(q < 2 ? [10, 11].map(b => ['axle' + q, b]) : [])].filter(([n]) => g[n]).map(([n, bone, cast, roll]) => ({ g: g[n], bone, cast, roll })));
      const m = new THREE.SkinnedMesh(G, body), h = new THREE.Group(), panes = [['body_glass' + q, 0], ['doorL_glass' + q, 12], ['doorR_glass' + q, 13]].filter(([n]) => g[n]), glass = panes.length && (this.merged[q + (T ? 9 : 6)] ||= merge(panes.map(([n, bone]) => ({ g: g[n], bone })))); m.onBeforeRender = () => { const c = this.sim.cars.get(id); if (c) dash(u, c, K.top[0]); }; m.bind(skeleton, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.onBeforeShadow = shadowStart; m.onAfterShadow = shadowEnd; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), CAR.len / 2 + .8); m.computeBoundingSphere = () => {}; h.add(m);
      if (glass) { const b = new THREE.SkinnedMesh(glass, this.glass); b.bind(skeleton, new THREE.Matrix4()); b.boundingSphere = m.boundingSphere; b.computeBoundingSphere = () => {}; b.renderOrder = 3; h.add(b); } h.visible = false; o.root.add(h); o.hull.push(h);
    }
    /* only what ride() moves is composed again: a parked car costs nothing */ o.root.traverse(n => { n.updateMatrix(); n.matrixAutoUpdate = false; });
    this.scene.add(o.root); this.map.set(c.id, o); return o;
  }
  drop(id) { const o = this.map.get(id); if (!o) return; this.scene.remove(o.root); o.body.dispose(); o.skeleton.dispose(); this.map.delete(id); }
  /** Moves every car near the camera. Returns nothing; `dust(x, y, z, k)` is called where tyres throw up dirt. */
  update(dt, k, cam, night, dust) {
    if (!this.geo) return; let lit = 90; this.beam.mesh.visible = false; const L = LEVELS[this.level] || LEVELS.medium, h = Math.min(dt, .05); for (const id of this.map.keys()) if (!this.sim.cars.has(id)) this.drop(id);
    for (const c of this.sim.cars.values()) {
      const x = lerp(c.px, c.x, k), z = lerp(c.pz, c.z, k), y = lerp(c.py, c.y, k), dir = c.pdir + wrap(c.dir - c.pdir) * k, d = Math.hypot(x - cam.x, z - cam.z, y - cam.y); if (d > L[2] + 60 || d > 420) { if (d > 460) this.drop(c.id); else if (this.map.has(c.id)) this.map.get(c.id).root.visible = false; continue; }
      if (typeOf(c) === TYPES[1] && !this.open) { this.late(); continue; } if (this.map.has(c.id) && this.map.get(c.id).K !== typeOf(c)) this.drop(c.id); const o = this.map.get(c.id) || this.make(c); if (!o.root.visible) o.fresh = true; o.root.visible = true; const lod = d < L[0] + (o.lod === 0 ? 1.5 : 0) ? 0 : d < L[1] + (o.lod === 1 ? 3 : 0) ? 1 : 2;
      if (lod !== o.lod) { o.lod = lod; o.hull.forEach((m, i) => { m.visible = i === lod; }); }
      const on = c.driver; if (on && night > .05 && d < lit) { lit = d; this.beam.shine(this.sim.g, night, x, z, dir); } const live = on || c.sink && c.sink < 1 || Math.abs(c.v) + Math.abs(c.s) > .02 || c.air || c.right || c.py !== c.y || c.proll !== c.roll || o.fresh || o.moving > 0; if (live) this.ride(o, c, h, x, y, z, dir, k); /* parked: nothing changes */ o.moving = on || c.air || c.right || Math.abs(c.v) > .02 || c.py !== c.y || c.proll !== c.roll ? 2 : (o.moving || 0) - h;
      const near = d < 60, br = c.brake && on ? 1 : 0; o.u.uLit.value.set(on ? .35 + night * 5 : 0, on ? br * 2.6 + night * .45 : 0, on ? .2 + night * .5 : 0, 0);
      if (near && dust && !c.air) { const slip = Math.max(c.slip, c.brake ? Math.abs(c.v) * .25 : 0), v = Math.abs(c.v) + c.slip; if (v > 3) { o.puff -= h * (v * .5 + slip * 3); while (o.puff < 0) { o.puff += 1; const w = o.wheels[2 + (Math.random() * 2 | 0)]; w.hub.getWorldPosition(V); dust(V.x, V.y - o.K.tyre + .05, V.z, clamp(v / 16 + slip / 6, .15, 1), dir, c.v); } } }
    }
  }
  /** The picture of what the rules worked out: body, springs, axles and wheels, between the last step and this one (k). */
  ride(o, c, h, x, y, z, dir, k) {
    o.dirty = true; const K = o.K, R = K.tyre, first = o.fresh; o.fresh = false; if (c.pitch === undefined) { const q = stance(this.sim, x, z, dir, y + .2, K); c.pitch = c.ppitch = q.pitch; c.roll = c.proll = q.roll; }
    o.p = lerp(c.ppitch, c.pitch, k); o.r = c.proll + wrap(c.roll - c.proll) * k; if (c.sink && c.sink < .6) { const w = surf(x, z); y += w * 1.5; o.p += w; } o.y = y; 
    // the picture of the steering is larger than the angle the tyres need: 32 degrees when slow, still 12 when fast, and the steering wheel turns up to one and a half times
    const full = clamp(c.steer / lockAt(K, c.v), -1, 1); o.turn1 = first ? full : o.turn1 + (full - o.turn1) * Math.min(1, h * 9); o.steer = o.turn1 * (.215 + .345 / (1 + (c.v / 9) ** 2));
    // what the driver feels: push from the engine and the brakes, the bend, bumps
    if (h > 0) { const e = Math.min(1, h * 6), q = 1 / h, up = (c.vy - o.vy0) * q; o.acc += (clamp((c.v - o.v0) * q, -14, 12) - o.acc) * e; o.lat += (clamp((c.wy || c.v * Math.tan(c.steer) / K.base) * c.v, -10, 10) - o.lat) * e; o.vb += (-o.bob * 190 - o.vb * 15 - clamp(up, -30, 30) * .22) * h; o.bob = clamp(o.bob + o.vb * h, -.035, .035); o.v0 = c.v; o.vy0 = c.vy; o.brake += ((c.brake ? 1 : 0) - o.brake) * Math.min(1, h * 10); }
    o.root.position.set(x, y, z); o.root.rotation.set(-o.p, dir, o.r); o.root.updateMatrix(); const yaw = c.v * Math.tan(c.steer) / K.base;
    o.wheels.forEach((w, i) => {
      o.comp[i] = R + clamp(lerp(c.pcomp[i], c.comp[i], k), -.13, .17); w.hub.position.y = o.comp[i]; w.hub.rotation.y = i < 2 ? o.steer : 0; const v = c.v + (i % 2 ? 1 : -1) * yaw * .76 + (c.spin || 0) * (c.v < 0 ? -1 : 1); o.spin[i] = (o.spin[i] + (c.hand && i > 1 ? 0 : v) * h / R) % 6.2832; w.spin.rotation.x = o.spin[i];
      for (const p of w.sp) { p.position.set(p.position.x, o.comp[i] + .05, w.z - .02); p.scale.y = Math.max(.12, .80 - o.comp[i]); p.updateMatrix(); } w.hub.updateMatrix(); w.spin.updateMatrix();
    });
    o.axles.forEach((a, j) => { const l = o.comp[j * 2], r = o.comp[j * 2 + 1]; a.h.position.y = (l + r) / 2; a.h.rotation.z = Math.atan2(l - r, K.track); }); for (const a of o.axles) a.h.updateMatrix(); for (const t of o.turn || []) { t.rotation.z = -o.steer / .56 * 9.42; t.updateMatrix(); }
  }
  /** Places a seated person: position and tilt of the driver's seat. */
  seat(id, root) { const o = this.map.get(id); if (!o) return false; o.root.updateMatrix(); root.position.copy(o.B.seat).applyMatrix4(o.root.matrix); root.quaternion.copy(o.root.quaternion); return o; }
  /** Fetches and compiles everything once, so the first car does not cause a pause. */
  at(id) { return this.map.get(id); }
}
