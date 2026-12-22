// HDR scene target -> bloom mip chain -> filmic grade. Low quality skips all of this.
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.tri.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.tri);
    const m = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = m({ t: { value: null }, e: { value: new THREE.Vector2() }, first: { value: 0 } }, 'uniform sampler2D t; uniform vec2 e; uniform float first; vec3 g(vec2 o){ vec3 c=texture2D(t,u+o*e).rgb; if(first>.5){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,2.4,l); c/=1.+.12*l; } return c; } void main(){ gl_FragColor=vec4(g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625,1.); }');
    this.upm = m({ t: { value: null }, e: { value: new THREE.Vector2() }, k: { value: 1 } }, 'uniform sampler2D t; uniform vec2 e; uniform float k; void main(){ vec3 c=texture2D(t,u).rgb*4.; c+=(texture2D(t,u+vec2(e.x,0.)).rgb+texture2D(t,u-vec2(e.x,0.)).rgb+texture2D(t,u+vec2(0.,e.y)).rgb+texture2D(t,u-vec2(0.,e.y)).rgb)*2.; c+=texture2D(t,u+e).rgb+texture2D(t,u-e).rgb+texture2D(t,u+vec2(e.x,-e.y)).rgb+texture2D(t,u+vec2(-e.x,e.y)).rgb; gl_FragColor=vec4(c/16.*k,1.); }'); this.upm.blending = THREE.CustomBlending; this.upm.blendSrc = this.upm.blendDst = THREE.OneFactor; this.upm.transparent = true;
    this.fin = m({ t: { value: null }, b: { value: null }, x: { value: 1 }, bk: { value: .55 }, sat: { value: 1.12 }, e: { value: new THREE.Vector2() }, hurt: { value: 0 }, sh: { value: .22 } }, /* glsl */`
      uniform sampler2D t,b; uniform float x,bk,sat,hurt,sh; uniform vec2 e;
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
      void main(){ vec3 c=texture2D(t,u).rgb; vec3 n=(texture2D(t,u+vec2(e.x,0.)).rgb+texture2D(t,u-vec2(e.x,0.)).rgb+texture2D(t,u+vec2(0.,e.y)).rgb+texture2D(t,u-vec2(0.,e.y)).rgb)*.25; vec3 d=c-n; c+=d*sh/(1.+4.*abs(d)); c=max(c,0.)+texture2D(b,u).rgb*bk; c*=x*.92;
        c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=mix(c*vec3(.955,.99,1.045),c*vec3(1.035,1.,.955),smoothstep(.05,.7,l)); vec2 q=u-.5; c*=1.-dot(q,q)*(.42+hurt*1.2); c.r+=hurt*dot(q,q)*.35;
        c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
    this.b = [];
  }
  resize(w, h, samples) {
    this.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples }); let a = w >> 1, c = h >> 1;
    for (let i = 0; i < 6 && Math.min(a, c) > 6; i++) { this.b.push(new THREE.WebGLRenderTarget(a, c, o)); a >>= 1; c >>= 1; }
  }
  dispose() { this.rt?.dispose(); this.b.forEach(x => x.dispose()); this.b = []; this.rt = null; }
  pass(m, target) { this.tri.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  render(scene, camera, exposure, hurt = 0) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera); const ac = r.autoClear, sa = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; let s = this.rt; const D = this.down.uniforms;
    for (const [i, b] of this.b.entries()) { D.t.value = s.texture; D.e.value.set(1 / s.width, 1 / s.height); D.first.value = i ? 0 : 1; this.pass(this.down, b); s = b; }
    for (let i = this.b.length - 1; i > 0; i--) { const v = this.upm.uniforms; v.t.value = this.b[i].texture; v.e.value.set(1 / this.b[i].width, 1 / this.b[i].height); v.k.value = .85; this.pass(this.upm, this.b[i - 1]); }
    const F = this.fin.uniforms; F.t.value = this.rt.texture; F.b.value = this.b[0].texture; F.x.value = exposure; F.hurt.value = hurt; F.e.value.set(1 / this.rt.width, 1 / this.rt.height); this.pass(this.fin, null); r.autoClear = ac; r.shadowMap.autoUpdate = sa;
  }
}
