// Physically motivated sky dome with lit clouds, sun light, image-based ambient and time of day.
import * as THREE from 'three';
import { U, GLSL } from './shared.js';

const c = (r, g, b) => [r, g, b];
export const TIMES = {
  morning: { label: 'Morning', el: 17, az: 118, sun: c(5.6, 4.0, 2.55), zen: c(.12, .27, .62), hor: c(.74, .74, .72), glow: c(1.5, 1.02, .58), lit: c(1.75, 1.45, 1.2), dark: c(.42, .47, .58), fog: .00052, exp: 1.35, stars: 0 },
  noon: { label: 'Noon', el: 56, az: 150, sun: c(6.6, 6.0, 5.1), zen: c(.10, .27, .70), hor: c(.62, .80, 1.0), glow: c(1.1, 1.1, 1.0), lit: c(2.0, 1.95, 1.85), dark: c(.55, .62, .74), fog: .00030, exp: 1.22, stars: 0 },
  golden: { label: 'Golden hour', el: 24, az: 232, sun: c(7.4, 4.7, 2.45), zen: c(.12, .24, .52), hor: c(.72, .63, .56), glow: c(2.0, 1.08, .42), lit: c(1.9, 1.25, .78), dark: c(.36, .37, .46), fog: .00050, exp: 1.45, stars: 0 },
  sunset: { label: 'Sunset', el: 5, az: 246, sun: c(4.6, 1.75, .60), zen: c(.075, .12, .30), hor: c(.52, .33, .30), glow: c(2.2, .72, .20), lit: c(1.7, .66, .34), dark: c(.20, .17, .25), fog: .00060, exp: 1.9, stars: .15 },
  night: { label: 'Night', el: 38, az: 210, sun: c(.34, .46, .78), zen: c(.006, .012, .034), hor: c(.030, .044, .078), glow: c(.05, .07, .12), lit: c(.10, .13, .20), dark: c(.012, .017, .032), fog: .00055, exp: 3.6, stars: 1 },
};

export const WEATHER = {
  clear: { label: 'Clear', cloud: .47, soft: .24, sun: 1, sky: 1, grey: 0, fog: 1, exp: 1, rain: 0 },
  cloudy: { label: 'Cloudy', cloud: .30, soft: .26, sun: .5, sky: .86, grey: .55, fog: 1.5, exp: 1.18, rain: 0 },
  mist: { label: 'Mist', cloud: .36, soft: .3, sun: .42, sky: .9, grey: .6, fog: 7, exp: 1.12, rain: 0 },
  rain: { label: 'Rain', cloud: .14, soft: .24, sun: .16, sky: .62, grey: .85, fog: 3.2, exp: 1.5, rain: 1 },
};

const SKY = /* glsl */`
float cfbm(vec2 p){ return texture2D(uNoise,p*.105).r*.60+texture2D(uNoise,p*.31+.13).g*.27+texture2D(uNoise,p*.97-.21).b*.13; }
vec3 sky(vec3 r){
  float y=max(r.y,0.),s=max(dot(r,uSunDir),0.); vec3 c=mix(haze(r),uZen,1.-exp(-y*3.4)); c+=uGlow*(pow(s,9.)*.22+pow(s,90.)*.55)*(1.-.6*y);
  if(uStars>0.&&r.y>0.){ vec2 q=r.xz/(1.+r.y)*190.; vec2 i=floor(q); float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5); c+=uStars*step(.9955,h)*smoothstep(.42,.05,length(fract(q)-.5))*(.25+h*.4)*smoothstep(.02,.3,r.y); }
  vec3 sc=uSunCol/max(max(uSunCol.r,uSunCol.g),uSunCol.b); c+=uDisc*sc*(smoothstep(.99945,.99985,s)*22.+pow(s,900.)*2.)*max(uSunCol.g*.22,.12);
  if(r.y>.015&&uCloudQ>.5){ vec2 p=r.xz/(r.y+.16)*1.15+uTime*.0035; p+=.35*(texture2D(uNoise,p*.04).ba-.5); float n=cfbm(p),n2=uCloudQ>1.5?cfbm(p+uSunDir.xz*.20):n-.02; float cov=smoothstep(uCloud.x,uCloud.x+uCloud.y,n);
    float lit=clamp(.55+(n-n2)*3.2-(cov*.38),0.,1.); vec3 cc=mix(uCloudDark,uCloudLit,lit)+uGlow*pow(s,14.)*(1.-cov)*1.1; c=mix(c,mix(cc,haze(r),smoothstep(.22,.03,r.y)*.75),cov*smoothstep(.015,.16,r.y)*.94); }
  return c; }`;
export { SKY };

export class Atmosphere {
  constructor(renderer, scene) {
    this.scene = scene; this.exposure = 1; this.name = null;
    const mat = new THREE.ShaderMaterial({
      uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD;\n${GLSL}\n${SKY}\nvoid main(){ vec3 r=normalize(vD); vec3 c=sky(r); if(r.y<0.) c=haze(r); gl_FragColor=vec4(min(c,vec3(40.)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
    // environment capture: the same dome above a dark green ground
    this.envScene = new THREE.Scene(); const d2 = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), mat); d2.frustumCulled = false; this.envScene.add(d2);
    this.gnd = new THREE.MeshBasicMaterial({ color: 0x2a3014 }); this.envScene.add(new THREE.Mesh(new THREE.CircleGeometry(58, 32).rotateX(-Math.PI / 2).translate(0, -1.2, 0), this.gnd));
    this.pmrem = new THREE.PMREMGenerator(renderer); this.renderer = renderer;
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.intensity = .88; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .05; this.sun.shadow.camera.layers.enable(2); /* layer 2: things that only cast shadows */ scene.add(this.sun, this.sun.target);
    this.right = new THREE.Vector3(); this.up = new THREE.Vector3();
  }
  setShadow(size, radius) {
    const s = this.sun.shadow; this.radius = radius; this.size = size; s.mapSize.set(size, size);
    if (!size) { this.sun.castShadow = false; s.mapSize.set(512, 512); this.size = 512; return; } this.sun.castShadow = true;
    Object.assign(s.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: 260 }); s.camera.updateProjectionMatrix();
    if (s.map) { s.map.dispose(); s.map = null; }
  }
  /** Fixed time of day by name, or `hour` 0..24 for the moving world clock. */
  set(name, weather = 'clear', hour = null) {
    let t, moon = name === 'night', dim = 1; if (hour === null) t = { ...TIMES[name] };
    else { const K = [[-3.4, 'night'], [4.6, 'night'], [7, 'morning'], [10.5, 'noon'], [14, 'noon'], [17.2, 'golden'], [19.2, 'sunset'], [20.6, 'night'], [28.6, 'night']]; let i = 0; while (K[i + 1][0] <= hour) i++; let f = (hour - K[i][0]) / (K[i + 1][0] - K[i][0]); const A = TIMES[K[i][1]], B = TIMES[K[i + 1][1]], sw = (K[i][1] === 'night') !== (K[i + 1][1] === 'night'); f = f * f * (3 - 2 * f); t = {}; for (const k in A) t[k] = k === 'label' ? A[k] : Array.isArray(A[k]) ? A[k].map((v, q) => v + (B[k][q] - v) * f) : A[k] + (B[k] - A[k]) * f;
      moon = K[f > .5 ? i + 1 : i][1] === 'night'; if (sw) { const n = f < .5 ? A : B; t.el = n === TIMES.night ? 38 : 5 + 4 * Math.abs(.5 - f); t.az = n.az; t.sun = [...n.sun]; dim = Math.abs(f - .5) * 2; } if (moon) t.az = 210; }
    const w = WEATHER[weather] || WEATHER.clear, grey = c => { const l = c[0] * .3 + c[1] * .5 + c[2] * .2; return c.map(v => (v + (l - v) * w.grey) * w.sky); }; t.sun = t.sun.map(v => v * w.sun * dim); for (const k of ['zen', 'hor', 'glow', 'lit', 'dark']) t[k] = grey(t[k]); t.glow = t.glow.map(v => v * (1 - .7 * w.grey)); t.fog *= w.fog; t.stars *= 1 - w.grey; U.uCloud.value.x = w.cloud; U.uCloud.value.y = w.soft; this.rain = w.rain; U.uRain.value = w.rain; this.blow = weather === 'rain' ? 1.5 : weather === 'mist' ? .45 : weather === 'cloudy' ? 1.2 : .85;
    this.night = Math.max(0, Math.min(1, 1 - (t.zen[2] - .034) / .20)) * (t.sun[1] < 2.4 ? 1 : 0); const e = t.el * Math.PI / 180, a = t.az * Math.PI / 180;
    U.uSunDir.value.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
    U.uSunCol.value.set(...t.sun); U.uZen.value.set(...t.zen); U.uHor.value.set(...t.hor); U.uGlow.value.set(...t.glow); U.uCloudLit.value.set(...t.lit); U.uCloudDark.value.set(...t.dark);
    U.uFog.value.x = t.fog; U.uStars.value = t.stars; this.exposure = t.exp * w.exp; U.uGl.value = 1 / this.exposure;
    this.sun.color.setRGB(1, 1, 1); this.sun.color.r = t.sun[0]; this.sun.color.g = t.sun[1]; this.sun.color.b = t.sun[2];
    const v = Math.sin(e), z = U.uZen.value, h = U.uHor.value;
    U.uAmbSky.value.copy(z).multiplyScalar(.80).addScaledVector(h, .55); U.uAmbGnd.value.set(.10, .085, .05).multiply(U.uSunCol.value).multiplyScalar(.34 * v + .07).addScaledVector(h, .11);
    const key = `${name}|${weather}|${hour === null ? '' : Math.round(hour * 3)}`; if (key !== this.key) { this.key = key; this.gnd.color.setRGB(.05, .058, .022).multiply(new THREE.Color(t.sun[0] * v + h.x, t.sun[1] * v + h.y, t.sun[2] * v + h.z)); U.uDisc.value = 0; const old = this.env; this.env = this.pmrem.fromScene(this.envScene, .02, .1, 100); U.uDisc.value = 1; this.scene.environment = this.env.texture; this.scene.environmentIntensity = 1.25; old?.dispose(); }
  }
  update(dt, focus) {
    U.uTime.value += dt; const wd = U.uWind.value, wt = (this.sway ?? 1) * this.blow; wd.z += (wt - wd.z) * (this.sway ? Math.min(1, dt * .25) : 1); const s = this.sun, d = U.uSunDir.value, tex = 2 * this.radius / this.size;   // snap to texels: no shimmering edges
    this.right.set(d.z, 0, -d.x).normalize(); this.up.crossVectors(d, this.right);
    const a = Math.round(focus.dot(this.right) / tex) * tex, b = Math.round(focus.dot(this.up) / tex) * tex, k = focus.dot(d);
    s.target.position.set(0, 0, 0).addScaledVector(this.right, a).addScaledVector(this.up, b).addScaledVector(d, k); s.position.copy(s.target.position).addScaledVector(d, 130); s.target.updateMatrixWorld();
  }
}
