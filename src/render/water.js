// River: flowing normals, depth absorption, shore foam, sky + optional planar reflection.
import * as THREE from 'three';
import { U, GLSL } from './shared.js';
import { SKY } from './atmosphere.js';
export class Water {
  constructor(scene) {
    this.scene = scene; this.uni = { ...U, uRefl: { value: null }, uReflOn: { value: 0 }, uTexM: { value: new THREE.Matrix4() } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false,
      vertexShader: 'uniform mat4 uTexM; varying vec3 vW; varying vec4 vP; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vP=uTexM*vec4(vW,1.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: /* glsl */`varying vec3 vW; varying vec4 vP; uniform sampler2D uRefl; uniform float uReflOn; ${GLSL} ${SKY}
      void main(){ vec3 v=cameraPosition-vW; float d=length(v); v/=d; vec2 p=vW.xz; vec2 f=vec2(.05,.32)*uTime;
        vec2 a=texture2D(uNoise,(p-f)*.055).rg+texture2D(uNoise,(p*1.0-f*1.35).yx*.13).ba-1.; vec2 b=texture2D(uNoise,(p-f*1.8)*.37).rb-.5; vec3 n=normalize(vec3((a*.16+b*.10)*mix(1.,.25,smoothstep(20.,400.,d)),1.).xzy);
        vec2 q=(p+256.5)/513.; float in1=step(max(abs(p.x),abs(p.y)),255.); float dep=in1>.5?max(0.,-texture2D(uFieldH,q).r):2.2;
        float F=.02+.98*pow(1.-max(dot(n,v),0.),5.); vec3 r=reflect(-v,n); r.y=abs(r.y); vec3 rc=min(sky(r),vec3(6.)); 
        if(uReflOn>.5){ vec4 t=vP; t.xy+=n.xz*t.w*.09; vec4 m=texture2DProj(uRefl,t); rc=mix(rc,m.rgb,.94); }
        vec3 deep=mix(vec3(.018,.055,.050),vec3(.012,.036,.044),smoothstep(.4,2.2,dep))*(uAmbSky*1.6+uSunCol*.24*max(uSunDir.y,0.)); vec3 c=mix(deep,rc,F);
        vec3 h=normalize(v+uSunDir); c+=uSunCol*pow(max(dot(n,h),0.),420.)*2.6;
        float fm=texture2D(uNoise,(p-f*.8)*.21).r*texture2D(uNoise,(p-f*1.2)*.63).g; float edge=smoothstep(.42,.02,dep+.12*sin(uTime*.9+p.y*.6)); float foam=in1*clamp(edge*smoothstep(.16,.42,fm)*.9,0.,1.); c=mix(c,(uAmbSky+uSunCol*.28*uSunDir.y)*.75,foam);
        float al=clamp(1.-exp(-dep*2.1)+F*.8,0.,1.)*smoothstep(0.,.10,dep); gl_FragColor=vec4(aerial(c,vW),max(al,foam*.8));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    const g = new THREE.PlaneGeometry(900, 9000, 1, 1).rotateX(-Math.PI / 2).translate(142, 0, 0); this.mesh = new THREE.Mesh(g, mat); this.mesh.renderOrder = 8; this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.cam = new THREE.PerspectiveCamera(); this.plane = new THREE.Plane(); this.q = new THREE.Vector4();
  }
  setReflection(on) { this.uni.uReflOn.value = on ? 1 : 0; if (on && !this.rt) this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 }); if (!on && this.rt) { this.rt.dispose(); this.rt = null; } this.uni.uRefl.value = this.rt?.texture || null; }
  /** Mirror pass. `hide` lists objects that are too small or too costly to matter in a reflection. */
  reflect(renderer, camera, hide) {
    if (!this.rt || camera.position.x < 20) return; const c = this.cam, p = camera.position; c.projectionMatrix.copy(camera.projectionMatrix); c.far = camera.far;
    const d = camera.getWorldDirection(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); c.position.set(p.x, -p.y, p.z); c.up.set(up.x, -up.y, up.z).negate(); c.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z); c.updateMatrixWorld();
    // handedness: a mirrored view keeps winding because we rotate instead of scaling, so flip u when sampling
    this.uni.uTexM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -.05, 0)).applyMatrix4(c.matrixWorldInverse); const P = this.plane, e = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(P.normal.x) + e[8]) / e[0], (Math.sign(P.normal.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const k = 2 / (P.normal.x * q.x + P.normal.y * q.y + P.normal.z * q.z + P.constant * q.w); e[2] = P.normal.x * k; e[6] = P.normal.y * k; e[10] = P.normal.z * k + 1; e[14] = P.constant * k; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const vis = hide.map(o => o && o.visible); hide.forEach(o => o && (o.visible = false)); this.mesh.visible = false; const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const t = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, c); renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = au; this.mesh.visible = true; hide.forEach((o, i) => o && (o.visible = vis[i]));
  }
}
