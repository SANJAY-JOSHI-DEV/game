// Instanced plants. Grass and flowers wrap around the camera on the GPU; trees and rocks are
// binned by distance into full mesh / light mesh / baked impostor.
import * as THREE from 'three';
import { patch, U, GLSL } from './shared.js';

const FIELD_GLSL = /* glsl */`
float fieldH(vec2 p){ return texture2D(uFieldH,(p+256.5)/513.).r; }
vec4 fieldC(vec2 p){ return texture2D(uFieldC,(p+256.5)/513.); }
vec2 gust(vec2 p){ float a=texture2D(uNoise,p*.011-uTime*uWind.xy*.045*uWind.z).r,b=texture2D(uNoise,p*.05-uTime*uWind.xy*.13).g; return uWind.xy*uWind.z*((a-.32)*1.5+(b-.5)*.5); }`;
const VHEAD = `uniform vec3 uWind; ${GLSL} ${FIELD_GLSL}`;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Ambient + back-lit translucency for thin leaves; Lambert has no image-based ambient of its own. */
const LEAF_LIGHT = (ao, tr) => /* glsl */`
  { vec3 vd=normalize(cameraPosition-vW); float bk=pow(max(dot(-vd,uSunDir),0.),3.)*${tr}; reflectedLight.directDiffuse*=(1.+bk)*mix(.35,1.,${ao});
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(uAmbGnd,uAmbSky,.5+.5*vNy)*${ao}; }`;

export class Grass {
  constructor(scene) { this.scene = scene; this.uni = { uC: { value: new THREE.Vector4(0, 0, 40, 1) } }; }
  /** tufts = instance count, R = half size of the wrapped square */
  set(tufts, R, blades) {
    this.dispose(); if (!tufts) return; const r = rng(77), pos = [], idx = [], bl = [];
    for (let b = 0; b < blades; b++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * .17, h = .62 + r() * .5, w = .012 + r() * .008, lean = .18 + r() * .5, yaw = r() * 6.283, k = pos.length / 3, sd = r();
      for (const [t, s] of [[0, -1], [0, 1], [.5, -1], [.5, 1], [1, 0]]) { pos.push(s * w * (t === .5 ? .85 : 1), t * h, 0); bl.push(Math.cos(a) * d, Math.sin(a) * d, yaw, lean + sd * .001); }
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
    }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('blade', new THREE.Float32BufferAttribute(bl, 4)); g.setIndex(idx);
    const o = new Float32Array(tufts * 4), n = Math.ceil(Math.sqrt(tufts)); for (let i = 0; i < tufts; i++) { o[i * 4] = ((i % n) + r()) / n; o[i * 4 + 1] = (((i / n) | 0) + r()) / n; o[i * 4 + 2] = r(); o[i * 4 + 3] = r(); }
    g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = tufts; this.uni.uC.value.z = R;
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.userData.uniforms = this.uni;
    patch(m, {
      key: 'grass', vertHead: `attribute vec4 off,blade; uniform vec4 uC; varying vec3 vG; varying vec3 vB; varying float vNy; ${VHEAD}`,
      vert: /* glsl */`
        float L=uC.z*2.; vec2 w=off.xy*L; w+=floor((uC.xy-w)/L+.5)*L; float ca=cos(off.z*6.283),sa=sin(off.z*6.283); vec2 rt=mat2(ca,sa,-sa,ca)*blade.xy; vec2 root=w+rt;
        vec4 cv=fieldC(root); float dd=length((root-uC.xy)/uC.z); float keep=smoothstep(1.,.72,dd)*smoothstep(off.w*.42,off.w*.42+.22,cv.a)*step(abs(root.x),255.)*step(abs(root.y),255.);
        float H=(.20+.26*cv.a)*(.75+.5*off.w)*keep*(.75+.5*texture2D(uNoise,root*.043).a); float t=position.y; float yw=blade.z+off.z*6.283; vec2 dr=vec2(cos(yw),sin(yw));
        float wide=1.+smoothstep(6.,34.,distance(root,cameraPosition.xz))*2.6;
        vec2 bend=dr*blade.w*t*t*H+gust(root)*t*t*H*.75; vec2 away=root-uRun.xz; float rd=length(away); bend+=away/max(rd,.05)*smoothstep(.75,.1,rd)*t*H*1.1; float press=1.-.55*smoothstep(.6,.1,rd);
        transformed=vec3(root.x+bend.x-dr.y*position.x*wide,fieldH(root)-.03+t*H*press*(1.-.25*dot(bend,bend)/max(H*H,.01)),root.y+bend.y+dr.x*position.x*wide); if(keep<.02)transformed=vec3(0.,-99.,0.);
        vG=vec3(t,off.w,cv.g); vec3 tn;float tc,tl; territory(root,tn,tc,tl); vB=tn*max(tc,min(tl,1.)*.6); vNy=.8;`,
      head: 'varying vec3 vG; varying vec3 vB; varying float vNy; uniform vec4 uC;',
      map: /* glsl */`{ vec3 gt=grassTint(vW.xz); vec3 b0=vec3(.034,.052,.014),b1=vec3(.165,.205,.055); vec3 c=mix(b0,b1,vG.x)*gt*(.72+.62*vG.y); c=mix(c,vec3(.24,.19,.085)*(.35+.65*vG.x),step(.86,vG.y)*.75);
        float o=max(vB.r,max(vB.g,vB.b)); float l=dot(c,vec3(.3,.55,.15)); if(o>.01)c=mix(c,(vB/o)*(l*2.2+.008)+c*.18,min(o,1.)*.74); diffuseColor.rgb=c; }`,
      normal: 'normal=normalize((viewMatrix*vec4(normalize(vec3(uWind.x*.0,1.,0.)),0.)).xyz);'.replace('uWind.x*.0', '0.'),
      ao: LEAF_LIGHT('(.35+.65*vG.x)', '1.6*vG.x'),
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.scene.add(this.mesh);
  }
  update(cam, dir) { const c = this.uni.uC.value, k = c.z * .72, l = Math.hypot(dir.x, dir.z) || 1; c.x = cam.x + dir.x / l * k; c.y = cam.z + dir.z / l * k; }
  dispose() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } }
}

/** Ferns, flowers, bushes, tall and dry grass, ivy, dead twigs: one draw call from one atlas. */
export class Flora {
  constructor(scene, map) { this.scene = scene; this.map = map; this.uni = { uC: { value: new THREE.Vector4(0, 0, 60, 1) } }; }
  set(count, R, a2c) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh = null; } if (!count) return;
    const pos = [], uv = [], idx = []; for (let q = 0; q < 3; q++) { const a = q * 2.094 + .3, c = Math.cos(a), s = Math.sin(a), k = pos.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const o = -.12 + y * .22; pos.push(c * x * .5 - s * o, y, s * x * .5 + c * o); uv.push(x * .5 + .5, y); } idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const r = rng(501), o = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) o[i] = r(); g.setAttribute('off', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = count; this.uni.uC.value.z = R;
    const m = new THREE.MeshLambertMaterial({ map: this.map, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: a2c }); m.userData.uniforms = this.uni;
    patch(m, {
      key: 'flora', vertHead: `attribute vec4 off; uniform vec4 uC; varying vec3 vF; varying float vNy; ${VHEAD}`,
      vert: /* glsl */`
        float L=uC.z*2.; vec2 w=off.xy*L; w+=floor((uC.xy-w)/L+.5)*L; vec2 cell=floor(w*.23); float clump=texture2D(uNoise,w*.017+.21).b,sel=texture2D(uNoise,w*.0061+.63).r; vec4 cv=fieldC(w); float dd=length((w-uC.xy)/uC.z);
        float k; float sz; float dens;                                          // choose species from habitat
        if(cv.g>.35){ k=off.z<.56?0.:off.z<.62?1.:off.z<.84?6.:7.; sz=k==0.?1.05:k==7.?.75:.62; dens=.85; }
        else { k=off.z<.30?3.:off.z<.52?5.:off.z<.80?4.:off.z<.93?2.:1.; sz=k==4.?.52:k==2.?1.25:k==1.?.5:.72; dens=k==4.?smoothstep(.45,.62,sel):.62; if(k==2.)dens*=.45; }
        float keep=smoothstep(1.,.80,dd)*step(off.w,smoothstep(.40,.68,clump)*dens)*step(cv.r,.35)*step(cv.b,.4)*step(max(abs(w.x),abs(w.y)),255.); float y0=fieldH(w); keep*=step(.55,y0);
        float S=sz*(.65+.7*fract(off.w*7.3+off.z*3.1)); float a=off.w*50.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 q=R*position.xz*S; vec2 bn=gust(w)*position.y*position.y*S*.35; vec2 aw=w-uRun.xz; float rd=length(aw); bn+=aw/max(rd,.05)*smoothstep(.9,.2,rd)*position.y*S*.5;
        transformed=keep<.5?vec3(0.,-99.,0.):vec3(w.x+q.x+bn.x,y0-.04+position.y*S*(k==6.?.55:.95),w.y+q.y+bn.y); vMapUv=(vec2(mod(k,4.),k<4.?1.:0.)+vec2(uv.x*.98+.01,uv.y*.97+.015))*vec2(.25,.5); vF=vec3(position.y,off.z,1.-step(3.5,k)*step(k,4.5)); vNy=.7;`,
      head: 'varying vec3 vF; varying float vNy; uniform vec4 uC;',
      map: `#include <map_fragment>\n{ vec2 px=vMapUv*vec2(2048.,1024.); float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); diffuseColor.a*=1.+mip*.28; vec3 tn;float tc,tl; territory(vW.xz,tn,tc,tl); diffuseColor.rgb*=1.25; float l=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,min(l,.16)*tn*1.8+diffuseColor.rgb*.16,tc*.55*vF.z); }`,
      normal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);', ao: LEAF_LIGHT('(.40+.60*vF.x)', '1.5'),
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.scene.add(this.mesh);
  }
  update(cam, dir) { const c = this.uni.uC.value, k = c.z * .7, l = Math.hypot(dir.x, dir.z) || 1; c.x = cam.x + dir.x / l * k; c.y = cam.z + dir.z / l * k; }
}

const KINDS = ['oakA', 'oakB', 'pine'], VIEWS = 4, CELL = 256;
export class Trees {
  constructor(scene, renderer, items, geo, tex) {
    this.scene = scene; this.items = items; this.geo = geo; this.last = new THREE.Vector2(1e9, 0); this.lodScale = 1;
    const wind = amp => /* glsl */`
      vec3 ip=vec3(instanceMatrix[3]); vec2 gw=gust(ip.xz); float sw=color.r; vec3 mv=vec3(gw.x,0.,gw.y)*sw*${amp}; mv+=vec3(sin(uTime*2.7+color.b*40.),sin(uTime*3.1+color.b*70.)*.6,cos(uTime*2.3+color.b*55.))*.035*sw*uWind.z; float cy=length(vec3(instanceMatrix[0])); vec3 rx=vec3(instanceMatrix[0])/cy,rz=vec3(instanceMatrix[2])/cy; transformed+=vec3(dot(mv,rx),mv.y,dot(mv,rz)); vA=color.g; vP=color.b; vI=fract(ip.x*.137+ip.z*.071);`;
    const vh = `attribute vec4 color; varying float vA,vP,vI,vNy; ${VHEAD}`;
    this.leaf = patch(new THREE.MeshLambertMaterial({ map: tex.leaf, side: THREE.DoubleSide, alphaTest: .42 }), {
      key: 'leaf', vertHead: vh, vert: wind('.5') + 'vNy=normal.y;', head: 'uniform sampler2D uLN; varying float vA,vP,vI,vNy;',
      map: '#include <map_fragment>\n{ vec2 px=vMapUv*1024.; float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); diffuseColor.a*=1.+mip*.30; } diffuseColor.rgb*=mix(vec3(.98,1.08,.86),vec3(1.34,1.20,.80),vI)*(.92+.2*vP);',
      normal: 'normal=normalize(normal+vec3((texture2D(uLN,vMapUv).xy*2.-1.)*.75,0.));', ao: LEAF_LIGHT('mix(.30,1.,vA*vA)', '1.7'),
    });
    this.leaf.userData.uniforms = { uLN: { value: tex.leafN } };
    this.bark = patch(new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkN, roughness: .95 }), { key: 'bark', vertHead: vh, vert: wind('.5'), head: 'varying float vA,vP,vI;', map: '#include <map_fragment>\n{ float moss=smoothstep(.45,.75,texture2D(uNoise,vW.xz*.9+vW.y*.35).r)*smoothstep(2.6,.2,vW.y-0.); diffuseColor.rgb*=vec3(2.0,1.85,1.65)*mix(.5,1.,vA); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.075,.02),moss*.55); }', ao: 'reflectedLight.indirectDiffuse*=vA;' });
    this.rock = patch(new THREE.MeshStandardMaterial({ roughness: .92 }), {
      key: 'rock', vertHead: 'attribute vec4 color; varying float vA; varying vec3 vL; varying vec3 vWN;', vert: 'vA=color.g; vL=(mat3(instanceMatrix)*position); vWN=normalize(mat3(instanceMatrix)*normal);', head: 'varying float vA; varying vec3 vL; varying vec3 vWN; uniform mediump sampler2DArray uGA,uGN;',
      map: /* glsl */`vec3 rb=pow(abs(vWN),vec3(5.)); rb/=rb.x+rb.y+rb.z; vec3 ru=vL*.42; vec3 rc=texture(uGA,vec3(ru.zy,3.)).rgb*rb.x+texture(uGA,vec3(ru.xz,3.)).rgb*rb.y+texture(uGA,vec3(ru.xy,3.)).rgb*rb.z; rc=rc*rc*(rc*.305+.695); vec3 rn=texture(uGN,vec3(ru.zy,3.)).rgb*rb.x+texture(uGN,vec3(ru.xz,3.)).rgb*rb.y+texture(uGN,vec3(ru.xy,3.)).rgb*rb.z;
        float ms=smoothstep(.42,.72,texture2D(uNoise,vW.xz*.11+vL.y*.07).r+.35*(vWN.y-.55)+.15*(rn.b-.5)); rc=mix(rc,vec3(.050,.066,.018)*(.6+.9*rn.b),ms*.85); diffuseColor.rgb=rc*mix(.35,1.,vA);`,
      normal: 'normal=normalize((viewMatrix*vec4(normalize(vWN+(rn.xzy*2.-1.)*vec3(.6,0.,-.6)),0.)).xyz);', ao: 'reflectedLight.indirectDiffuse*=vA; reflectedLight.indirectSpecular*=vA;',
    });
    this.rock.userData.uniforms = tex.ground;
    this.near = {}; const cap = { 0: 60, 1: 700 };
    for (const k of KINDS) for (const l of [0, 1]) for (const p of ['b', 'l']) { const m = new THREE.InstancedMesh(geo[`${k}_${p}${l}`], p === 'b' ? this.bark : this.leaf, cap[l]); this.prep(m); this.near[k + l + p] = m; }
    for (let i = 0; i < 3; i++) for (const l of [0, 1]) { const m = new THREE.InstancedMesh(geo[`rock${i}_${l}`], this.rock, l ? 500 : 80); this.prep(m); this.near['rock' + i + l] = m; }
    // leaf shadows need the cut-out too
    this.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.leaf, alphaTest: .35, side: THREE.DoubleSide });
    for (const k in this.near) if (k.endsWith('l')) this.near[k].customDepthMaterial = this.leafDepth;
    for (const it of items) it.m = new THREE.Matrix4().compose(new THREE.Vector3(it.x, it.y - .05, it.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.yaw), new THREE.Vector3(it.scale, it.scale, it.scale));
    this.trees = items.filter(i => !i.kind.startsWith('rock')); this.rocks = items.filter(i => i.kind.startsWith('rock')); this.bake(renderer);
  }
  prep(m) { m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); }
  /** Renders each tree from four sides into an albedo + normal atlas used beyond the mesh range. */
  bake(r) {
    const W = CELL * VIEWS, H = CELL * KINDS.length, o = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace };
    this.rtA = new THREE.WebGLRenderTarget(W, H, o); this.rtN = new THREE.WebGLRenderTarget(W, H, o); const S = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60); this.dim = [];
    const mk = (map, leaf, n) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map } }, vertexShader: 'attribute vec4 color; varying vec2 u; varying vec3 n; varying float a,p; void main(){ u=uv; n=mat3(modelMatrix)*normal; a=color.g; p=color.b; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D map; varying vec2 u; varying vec3 n; varying float a,p; void main(){ vec4 c=texture2D(map,u); ${leaf ? 'if(c.a<.4)discard;' : ''} ${n ? 'gl_FragColor=vec4(normalize(n)*.5+.5,1.);' : `c.rgb*=${leaf ? '(.92+.2*p)*mix(.30,1.,a*a)' : '1.7*a'}; gl_FragColor=vec4(sqrt(c.rgb),1.);`} }` });
    const old = r.getRenderTarget(), cc = new THREE.Color(), ca = r.getClearAlpha(); r.getClearColor(cc); const ac = r.autoClear; r.autoClear = false;
    for (const [rt, n] of [[this.rtA, 0], [this.rtN, 1]]) {
      r.setRenderTarget(rt); r.setClearColor(n ? new THREE.Color().setRGB(.5, .85, .5, THREE.LinearSRGBColorSpace) : new THREE.Color().setRGB(.24, .28, .14, THREE.LinearSRGBColorSpace), 0); r.clear();
      const mb = mk(this.bark.map, 0, n), ml = mk(this.leaf.map, 1, n);
      KINDS.forEach((k, j) => {
        const gb = this.geo[k + '_b0'], gl = this.geo[k + '_l0']; gl.computeBoundingBox(); const b = gl.boundingBox, w = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z) * 1.02, h = b.max.y * 1.01; this.dim[j] = new THREE.Vector2(w, h);
        const G = new THREE.Group(); G.add(new THREE.Mesh(gb, mb), new THREE.Mesh(gl, ml)); S.add(G); Object.assign(cam, { left: -w, right: w, top: h, bottom: 0 }); cam.updateProjectionMatrix(); cam.position.set(0, 0, 30); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld();
        for (let v = 0; v < VIEWS; v++) { G.rotation.y = v * Math.PI / 2; G.updateMatrixWorld(true); rt.viewport.set(v * CELL + 2, j * CELL + 2, CELL - 4, CELL - 4); r.setRenderTarget(rt); r.render(S, cam); } S.remove(G);
      });
      rt.viewport.set(0, 0, W, H);
    }
    r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const n = this.trees.length;
    this.ia = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.ib = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('ia', this.ia); g.setAttribute('ib', this.ib);
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.alphaTest = .38; m.userData.uniforms = { uIA: { value: this.rtA.texture }, uIN: { value: this.rtN.texture }, uDim: { value: this.dim }, uCam: this.uCam = { value: new THREE.Vector3() } };
    patch(m, {
      key: 'impostor', vertHead: 'attribute vec4 ia; attribute vec2 ib; uniform vec2 uDim[3]; uniform vec3 uCam; varying vec2 vI; varying vec4 vR; varying float vNy;',
      vert: `int kd=int(ib.x+.5); vec2 to=normalize(uCam.xz-ia.xz); vec3 rt=vec3(to.y,0.,-to.x); vec2 sz=uDim[kd]*ia.w; transformed=ia.xyz+rt*position.x*sz.x+vec3(0.,position.y*sz.y,0.); float an=atan(to.x,to.y)-ib.y; float v=mod(floor(-an/1.5708+.5),4.); vI=(vec2(v,ib.x)+vec2(position.x*.5+.5,position.y)*.98+.01)/vec2(4.,3.); vR=vec4(to,fract(ia.x*.137+ia.z*.071),ib.x); vNy=.5;`,
      head: 'varying vec2 vI; varying vec4 vR; varying float vNy; uniform sampler2D uIA,uIN;',
      map: '{ vec4 t=texture2D(uIA,vI); vec2 px=vI*vec2(1024.,768.); float mip=max(0.,.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))))); diffuseColor=vec4(t.rgb*t.rgb*mix(vec3(.98,1.08,.86),vec3(1.34,1.20,.80),vR.z),t.a*(1.+mip*.22)); }',
      normal: '{ vec3 q=texture2D(uIN,vI).xyz*2.-1.; vec3 nn=normalize(vec3(vR.y,0.,-vR.x)*q.x+vec3(0.,1.,0.)*(q.y+.15)+vec3(vR.x,0.,vR.y)*q.z); normal=normalize((viewMatrix*vec4(nn,0.)).xyz); }',
      ao: LEAF_LIGHT('1.', '1.2'),
    });
    this.imp = new THREE.Mesh(g, m); this.imp.frustumCulled = false; this.scene.add(this.imp);
  }
  setQuality({ a2c, treeShadow, lod }) { this.leaf.alphaToCoverage = this.imp.material.alphaToCoverage = a2c; this.leaf.needsUpdate = this.imp.material.needsUpdate = true; this.lodScale = lod; this.last.x = 1e9; for (const k in this.near) this.near[k].castShadow = treeShadow; }
  update(cam) {
    this.uCam.value.copy(cam); if (Math.hypot(cam.x - this.last.x, cam.z - this.last.y) < 1.5) return; this.last.set(cam.x, cam.z);
    const n = {}; for (const k in this.near) n[k] = 0; const s = this.lodScale, d0 = 24 * s, d1 = 78 * s; let q = 0; const A = this.ia.array, B = this.ib.array;
    const put = (k, m) => { const im = this.near[k]; if (n[k] < im.instanceMatrix.count) m.toArray(im.instanceMatrix.array, n[k]++ * 16); };
    for (const t of this.trees) {
      const d = Math.hypot(t.x - cam.x, t.z - cam.z);
      if (d < d1) { const l = d < d0 ? 0 : 1; put(t.kind + l + 'b', t.m); put(t.kind + l + 'l', t.m); }
      else { A[q * 4] = t.x; A[q * 4 + 1] = t.y - .1; A[q * 4 + 2] = t.z; A[q * 4 + 3] = t.scale; B[q * 2] = KINDS.indexOf(t.kind); B[q * 2 + 1] = t.yaw; q++; }
    }
    for (const t of this.rocks) { const d = Math.hypot(t.x - cam.x, t.z - cam.z); if (d < 260) put(t.kind + (d < 30 * s ? 0 : 1), t.m); }
    for (const k in this.near) { this.near[k].count = n[k]; this.near[k].instanceMatrix.needsUpdate = true; }
    this.imp.geometry.instanceCount = q; this.ia.needsUpdate = this.ib.needsUpdate = true;
  }
}
