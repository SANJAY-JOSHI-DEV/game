// River, lake, plateau stream and waterfall: flowing normals, depth absorption, foam, sky and optional planar reflection.
import * as THREE from 'three';
import { U, GLSL } from './shared.js';
import { finished } from '../app/gpu.js';
import { SKY } from './atmosphere.js';
import { FALLS, LAKE, SPRING, SPRING_Y, TERRACE, pondY, riverX, riverW } from '../core/world.js';
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export class Water {
  constructor(scene) {
    this.scene = scene; this.uni = { ...U, uRefl: { value: null }, uReflOn: { value: 0 }, uTexM: { value: new THREE.Matrix4() }, uFine: { value: 1 } };
    const mat = this.mat = new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false,
      vertexShader: 'uniform mat4 uTexM; varying vec3 vW; varying vec4 vP; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vP=uTexM*vec4(vW,1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: /* glsl */`varying vec3 vW; varying vec4 vP; uniform sampler2D uRefl; uniform float uReflOn,uFine; ${GLSL} ${SKY}
      void main(){ vec3 v=cameraPosition-vW; float d=length(v); v/=d; vec2 p=vW.xz; float up=step(20.,vW.y),pond=step(2.,vW.y)*(1.-up); float lake=smoothstep(150.,110.,distance(p,vec2(${LAKE.x}.,${LAKE.z}.)))*(1.-up); vec2 f=mix(mix(vec2(.05,.32),vec2(.03,.02),lake),vec2(.75,-.12),up)*uTime*(1.-.9*pond);
        vec2 a=texture2D(uNoise,(p-f)*.055).rg+texture2D(uNoise,(p*1.0-f*1.35).yx*.13).ba-1.; vec2 b=uFine*(texture2D(uNoise,(p-f*1.8)*.37).rb-.5); vec2 rp=uFine*(texture2D(uNoise,(p-f*2.3).yx*.93+.4).ga-.5)*smoothstep(38.,6.,d); vec3 n=normalize(vec3((a*.15+b*.17+rp*.10)*mix(1.,.30,smoothstep(20.,400.,d))*(1.+uRain),1.).xzy);
        float in1=inWin(p); float dep=in1>.5?max(0.,vW.y-fieldH(p)):2.2;
        float F=.02+.86*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 rc=min(sky(r),vec3(6.));
        if(uReflOn>.5&&up<.5&&pond<.5){ vec4 t=vP; t.xy+=n.xz*vec2(.07,.16)*t.w; vec4 m=texture2DProj(uRefl,t); rc=mix(rc,m.rgb,.94); }
        vec3 am=mix(vec3(dot(uAmbSky,vec3(.3,.5,.2))),uAmbSky,.45); float mur=texture2D(uNoise,(p-f*.4)*.017).b; vec3 deep=mix(vec3(.052,.050,.026),mix(vec3(.022,.034,.022),vec3(.015,.032,.030),max(lake,up)),smoothstep(.15,1.7,dep))*(.8+.5*mur)*(am*1.5+uSunCol*.30*max(uSunDir.y,0.));  /* silt in the shallows, green-brown below */ vec3 c=mix(deep,rc,F);
        vec3 h=normalize(v+uSunDir); c+=uSunCol*pow(max(dot(n,h),0.),420.)*2.6; c+=lampLight(vW,vec3(0.,1.,0.))*.04;
        float fm=texture2D(uNoise,(p-f*.8)*.21).r*texture2D(uNoise,(p-f*1.2)*.63).g; float edge=smoothstep(.34,.02,dep+.10*sin(uTime*.9+p.y*.6)+.16*(texture2D(uNoise,p*.09+uTime*.01).b-.5)); float swirl=(1.-lake)*(1.-up)*(1.-pond)*smoothstep(.66,.84,texture2D(uNoise,(p-f*.9)*vec2(.045,.012)).r)*.35; float pl=distance(p,vec2(${FALLS.x + 9}.,${FALLS.z}.)); float ch=(1.-up)*smoothstep(17.,3.,pl+4.*fm); float foam=clamp(in1*edge*smoothstep(.13,.36,fm)*.85+swirl*smoothstep(.20,.40,fm)+ch*(.35+1.3*fm)+up*smoothstep(.22,.40,fm)*.45,0.,1.); c=mix(c,(uAmbSky+uSunCol*.28*uSunDir.y)*.75,foam);
        float al=clamp(1.-exp(-dep*1.55)+F*.8,0.,1.)*smoothstep(0.,.10,dep); gl_FragColor=vec4(aerial(c,vW),max(al,foam*.8));
        ${OUT}}`,
    });
    this.group = new THREE.Group(); scene.add(this.group); const add = (g, m, o = 8) => { const e = new THREE.Mesh(g, m); e.renderOrder = o; this.group.add(e); return e; };
    this.mesh = add(new THREE.PlaneGeometry(1500, 9000).rotateX(-Math.PI / 2).translate(142, 0, 0), mat);
    // plateau stream: a wide ribbon, the carved bed decides its visible shore
    const [sx, sz] = FALLS.spring, dx = FALLS.x - sx, dz = FALLS.z - sz, L = Math.hypot(dx, dz), P = [], I = [], N = 40; for (let i = 0; i <= N; i++) { const q = i / N, k = Math.min(q, 1), x = sx + dx * k + 6 * Math.sin(k * 9) * (1 - k) * k * 4, z = sz + dz * k + 9 * Math.sin(k * 7) * (1 - k) * k * 4, w = q < .16 ? 13 : 6 - 4.2 * Math.min(1, Math.max(0, (q - .9) / .06)); for (const s of [-1, 1]) P.push(x - dz / L * s * w, FALLS.y - .02, z + dx / L * s * w); if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); add(g, mat).material.side = THREE.DoubleSide;
    { const c = add(new THREE.CircleGeometry(5.6, 32).rotateX(-Math.PI / 2), mat); c.position.set(SPRING.x, SPRING_Y(), SPRING.z); }   // hot spring
    // falling sheets: a ballistic curve from the lip to the pool, three layers
    const fp = [], fu = [], fi = [], hN = 22, wN = 10; const sheet = (x, y, z, dx, dz, W, T, v = 1) => { for (const [ly, off, sp] of [[0, 0, 1], [1, .5, 1.12], [2, 1, .9]]) { const b = fp.length / 3; for (let i = 0; i <= hN; i++) for (let j = 0; j <= wN; j++) { const t = i / hN * T, s = j / wN * 2 - 1, f = -.8 + off * v + (.5 + 1.9 * sp) * t * v + .5 * Math.cos(s * 3 + ly) * t * .4 * v, l = s * W * (1 + .17 * t + ly * .1); fp.push(x + dx * f - dz * l, y - .05 - 4.905 * t * t, z + dz * f + dx * l); fu.push(j / wN + ly * .37, t, ly); if (i < hN && j < wN) { const q = b + i * (wN + 1) + j; fi.push(q, q + 1, q + wN + 1, q + wN + 1, q + 1, q + wN + 2); } } } };
    sheet(FALLS.x, FALLS.y, FALLS.z, 1, 0, 2.9, 2.28); this.spots = [{ x: FALLS.x + 5, y: .4, z: FALLS.z, dx: 1, dz: 0, w: 9 }];
    // two springs break out of the rock below the terrace and fall into small ponds
    for (const f of TERRACE.falls) { const y = TERRACE.y - 1.1, p = pondY(f), T = Math.sqrt((y - p) / 4.905); sheet(f.x + f.dx * 3.8, y, f.z + f.dz * 3.8, f.dx, f.dz, 1.9, T, .8); const c = add(new THREE.CircleGeometry(8.4, 40).rotateX(-Math.PI / 2), mat); c.position.set(f.px, p, f.pz); this.spots.push({ x: f.x + f.dx * 9.5, y: p + .3, z: f.z + f.dz * 9.5, dx: f.dx, dz: f.dz, w: 5 }); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('a', new THREE.Float32BufferAttribute(fu, 3)); fg.setIndex(fi);
    this.fall = add(fg, new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 a; varying vec3 vA,vW; void main(){ vA=a; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vA,vW; ${GLSL} void main(){ float u=vA.x,t=vA.y; float n=texture2D(uNoise,vec2(u*.55,t*.16-uTime*.33)).r*.6+texture2D(uNoise,vec2(u*1.9+.3,t*.33-uTime*.62)).g*.4; float s=texture2D(uNoise,vec2(u*4.1,t*.12-uTime*.45)).b; float e=smoothstep(0.,.14,fract(u-vA.z*.37))*smoothstep(1.,.86,fract(u-vA.z*.37)); float al=e*smoothstep(.26,.62,n+.22*s+.10*t)*(.92-.18*vA.z); vec3 c=(uAmbSky*.55+uSunCol*(.05+.07*max(uSunDir.x,0.)+.04*uSunDir.y))*(.35+.75*s); c=mix(vec3(.05,.11,.11)*uAmbSky*2.,c,smoothstep(.1,.7,n+t*.25)); gl_FragColor=vec4(aerial(c,vW),al);\n${OUT}}` }), 9); this.fall.frustumCulled = true;
    this.cam = new THREE.PerspectiveCamera(); this.plane = new THREE.Plane(); this.q = new THREE.Vector4();
  }
  setQuality({ reflect, fine }) { this.age = 99; const on = reflect > 0; this.uni.uReflOn.value = 0; this.on = on; this.uni.uFine.value = fine ? 1 : 0; if (this.rt && (!on || this.rt.width !== reflect)) { this.rt.dispose(); this.rt = null; } if (on && !this.rt) this.rt = new THREE.WebGLRenderTarget(reflect, reflect, { type: THREE.HalfFloatType, samples: 0 }); this.uni.uRefl.value = this.rt?.texture || null; }
  /** Metres to the closest open water at y = 0. */
  near(p) { return Math.min(Math.abs(p.x - riverX(p.z)) - riverW(p.z), Math.hypot(p.x - LAKE.x, p.z - LAKE.z) - LAKE.r); }
  /** Spray where the fall hits the pool. */
mist(fx, cam, dt, k) { let S0 = null, d = 170; for (const s of this.spots) { const q = Math.hypot(cam.x - s.x, cam.z - s.z); if (q < d) { d = q; S0 = s; } } if (!S0 || k <= 0) return; this.acc = (this.acc || 0) + dt * 26 * k; const A = U.uAmbSky.value, S = U.uSunCol.value, c = { x: A.x * .8 + S.x * .10, y: A.y * .8 + S.y * .10, z: A.z * .8 + S.z * .10 }, r = () => Math.random() - .5; while (this.acc > 1) { this.acc--; const f = r() * 5, l = r() * S0.w, v = 1.6 + r() * 3; fx.emit(S0.x + S0.dx * f - S0.dz * l, S0.y, S0.z + S0.dz * f + S0.dx * l, S0.dx * v + r() * 2, 1.5 + Math.random() * 2.6, S0.dz * v + r() * 2, .35, c, 1, .16, 2.2 + Math.random() * 1.5, 2.2 + Math.random() * 1.6); } }
  /** Whether this frame draws the mirror picture: only near open water that is in view, and every second or third frame. Between two pictures the last one stays pinned to the world. */
  plan(camera, fast) {
    const p = camera.position; if (!this.rt || p.y > 46 || this.near(p) > 90) { this.uni.uReflOn.value = 0; this.age = 99; return false; } const f = camera.matrixWorld.elements, m = this.eye ||= { x: 0, z: 0, a: 0 }, a = Math.atan2(f[8], f[10]), jump = Math.hypot(p.x - m.x, p.z - m.z) > 3 || Math.abs(Math.sin(a - m.a)) > .25; if (++this.age < (fast ? 3 : 2) && !jump) return false; this.age = 0; m.x = p.x; m.z = p.z; m.a = a; return true;
  }
  /** Mirror pass. `hide` lists objects that are too small or too costly to matter in a reflection. */
  reflect(renderer, camera, hide) {
    const p = camera.position; this.uni.uReflOn.value = 1; const c = this.cam; c.projectionMatrix.copy(camera.projectionMatrix); c.far = camera.far;
    const d = camera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z).negate(); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.updateMatrixWorld();
    this.uni.uTexM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -.05, 0)).applyMatrix4(c.matrixWorldInverse); const P = this.plane, e = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(P.normal.x) + e[8]) / e[0], (Math.sign(P.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const k = 2 / (P.normal.x * q.x + P.normal.y * q.y + P.normal.z * q.z + P.constant * q.w); e[2] = P.normal.x * k; e[6] = P.normal.y * k; e[10] = P.normal.z * k + 1; e[14] = P.constant * k; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o && o.visible); hide.forEach(o => o && (o.visible = false)); this.group.visible = false; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const t = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, c); finished(renderer, this.rt); renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = au; this.group.visible = true; hide.forEach((o, i) => o && (o.visible = vis[i]));
  }
}
