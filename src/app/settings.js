// Every player setting: one schema, used by the menu, by saving and by the systems that read it.
const on = [[false, 'Off'], [true, 'On']];
const range = (sec, id, label, def, min, max, step, unit = '', help) => ({ sec, id, label, type: 'range', def, min, max, step, unit, help });
const pick = (sec, id, label, def, options, help) => ({ sec, id, label, type: 'pick', def, options, help });
const flip = (sec, id, label, def, help) => ({ sec, id, label, type: 'pick', def, options: on, help });
const act = (sec, id, label, help) => ({ sec, id, label, type: 'action', help });
export const SECTIONS = [['controls', 'Controls'], ['camera', 'Camera'], ['graphics', 'Graphics'], ['fps', 'FPS & Performance'], ['audio', 'Audio'], ['gameplay', 'Gameplay'], ['access', 'Accessibility'], ['language', 'Language'], ['reset', 'Reset']];

/** px = target pixels per CSS pixel; the menu shows it as a share of the screen's own resolution. */
export const PRESETS = {
  low: { px: 1.3, tex: 512, aniso: 1, shadow: 1024, shadowDist: 24, aa: 'fxaa', ao: false, reflect: 0, view: 300, ground: 1.1, trees: .7, grass: .35, grassDist: 15, plants: .3, sway: true, water: 'simple', clouds: 'simple', parts: .4, bloom: .5, mblur: 0, dof: false, grade: true, chars: 'low', charShadow: 'near', env: .7 },
  medium: { px: 1.7, tex: 512, aniso: 4, shadow: 1536, shadowDist: 34, aa: 'msaa2', ao: false, reflect: 0, view: 420, ground: 1.35, trees: .85, grass: .5, grassDist: 18, plants: .5, sway: true, water: 'full', clouds: 'full', parts: .7, bloom: .8, mblur: 0, dof: false, grade: true, chars: 'medium', charShadow: 'near', env: .85 },
  high: { px: 2.1, tex: 1024, aniso: 8, shadow: 2048, shadowDist: 46, aa: 'msaa4', ao: false, reflect: 512, view: 600, ground: 1.7, trees: 1, grass: 1, grassDist: 25, plants: 1, sway: true, water: 'full', clouds: 'full', parts: 1, bloom: 1, mblur: 0, dof: false, grade: true, chars: 'high', charShadow: 'all', env: 1 },
  ultra: { px: 2.5, tex: 1024, aniso: 8, shadow: 3072, shadowDist: 62, aa: 'msaa4', ao: true, reflect: 768, view: 850, ground: 2.1, trees: 1, grass: 1.5, grassDist: 32, plants: 1.4, sway: true, water: 'full', clouds: 'full', parts: 1, bloom: 1, mblur: 0, dof: false, grade: true, chars: 'high', charShadow: 'all', env: 1.15 },
  super: { px: 3, tex: 1024, aniso: 16, shadow: 4096, shadowDist: 80, aa: 'msaa4', ao: true, reflect: 1024, view: 1200, ground: 2.5, trees: 1, grass: 2.1, grassDist: 40, plants: 1.8, sway: true, water: 'full', clouds: 'full', parts: 1.3, bloom: 1, mblur: .5, dof: false, grade: true, chars: 'high', charShadow: 'all', env: 1.3 },
  extreme: { px: 4, tex: 1024, aniso: 16, shadow: 4096, shadowDist: 110, aa: 'msaa8', ao: true, reflect: 1024, view: 1700, ground: 3, trees: 1, grass: 3, grassDist: 50, plants: 2.4, sway: true, water: 'full', clouds: 'full', parts: 1.5, bloom: 1, mblur: .5, dof: true, grade: true, chars: 'high', charShadow: 'all', env: 1.5 },
};
const G = 'graphics';
export const SCHEMA = [
  pick('controls', 'move', 'Movement mode', 'stick', [['stick', 'Virtual Joystick'], ['tilt', 'Phone Tilt']], 'Phone Tilt uses the motion sensor. If the sensor is blocked or missing, the joystick comes back by itself.'),
  range('controls', 'stickSize', 'Joystick size', 1, .7, 1.5, .05, '×'), range('controls', 'stickAlpha', 'Joystick opacity', .8, .2, 1, .05, '%'),
  pick('controls', 'stickMode', 'Joystick placement', 'fixed', [['fixed', 'Stays in place'], ['float', 'Under the thumb']]), range('controls', 'moveSens', 'Movement sensitivity', 1, .5, 2, .05, '×', 'Higher values reach full speed with less thumb travel.'),
  pick('controls', 'sprint', 'Sprint button', 'hold', [['hold', 'Hold'], ['toggle', 'Tap on / off']]),
  range('controls', 'tiltSens', 'Tilt sensitivity', 1, .4, 2.5, .05, '×'), range('controls', 'tiltDead', 'Tilt dead zone', 4, 1, 12, .5, '°'), range('controls', 'tiltMax', 'Tilt for full speed', 18, 8, 40, 1, '°'), range('controls', 'tiltSmooth', 'Tilt smoothing', .5, 0, 1, .05, '%'),
  act('controls', 'calibrate', 'Calibrate tilt', 'Hold the phone the way you like to play, then press Calibrate. That position becomes "stand still".'), act('controls', 'layout', 'Move the buttons', 'Drag the joystick and buttons where you want them.'), act('controls', 'layoutReset', 'Reset button positions'),
  pick('camera', 'camStick', 'Camera control', 'stick', [['stick', 'Right stick + drag'], ['drag', 'Drag only']], 'The right stick turns the camera while the left one walks. Dragging anywhere on the picture works too.'), range('camera', 'stickLook', 'Right stick speed', 1, .4, 2.5, .05, '×'), range('camera', 'camSens', 'Look sensitivity', 1, .3, 3, .05, '×'), range('camera', 'camSpeed', 'Vertical look speed', .8, .3, 1.5, .05, '×'), flip('camera', 'invertY', 'Invert vertical look', false), flip('camera', 'invertX', 'Invert horizontal look', false),
  range('camera', 'dist', 'Distance', 4.4, 2.4, 11, .1, 'm'), range('camera', 'height', 'Height', .35, -.3, 1.2, .05, 'm'), range('camera', 'shoulder', 'Shoulder offset', .3, -1, 1, .05, 'm'), range('camera', 'fov', 'Field of view', 60, 45, 80, 1, '°'), range('camera', 'follow', 'Follow while moving', .5, 0, 1, .05, '%', 'How strongly the camera turns behind you as you move. At 0% it only turns when you drag.'), range('camera', 'camSmooth', 'Smoothing', .4, 0, 1, .05, '%'), act('camera', 'recentre', 'Recentre now'),
  { sec: G, id: 'preset', label: 'Preset', type: 'preset', def: 'auto' },
  range(G, 'scale', 'Render resolution', .6, .3, 1.5, .05, '%', 'Share of the screen\'s own resolution. The biggest effect on speed.'), pick(G, 'aa', 'Anti-aliasing', 'msaa2', [['off', 'Off'], ['fxaa', 'FXAA'], ['msaa2', 'MSAA 2×'], ['msaa4', 'MSAA 4×'], ['msaa8', 'MSAA 8×']]),
  pick(G, 'tex', 'Texture quality', 512, [[256, 'Low'], [512, 'Medium'], [1024, 'High']]), pick(G, 'aniso', 'Texture filtering', 4, [[1, 'Basic'], [2, '2×'], [4, '4×'], [8, '8×'], [16, '16×']]),
  pick(G, 'shadow', 'Shadow quality', 1536, [[0, 'Off'], [1024, 'Low'], [1536, 'Medium'], [2048, 'High'], [3072, 'Ultra'], [4096, 'Max']]), range(G, 'shadowDist', 'Shadow distance', 34, 16, 120, 2, 'm'), pick(G, 'charShadow', 'Character shadows', 'near', [['off', 'Off'], ['near', 'Near only'], ['all', 'All']]),
  flip(G, 'ao', 'Ambient occlusion', false, 'Soft contact shading in corners and under objects.'), pick(G, 'reflect', 'Water reflections', 0, [[0, 'Sky only'], [512, 'Medium'], [768, 'High'], [1024, 'Max']]), pick(G, 'water', 'Water detail', 'full', [['simple', 'Simple'], ['full', 'Full']]),
  range(G, 'view', 'View distance', 420, 200, 1800, 20, 'm'), range(G, 'ground', 'Terrain detail', 1.35, .8, 3, .05, '×'), range(G, 'trees', 'Tree density', .85, .3, 1, .05, '%'), range(G, 'grass', 'Grass density', .5, 0, 3, .05, '×'), range(G, 'grassDist', 'Grass distance', 18, 10, 55, 1, 'm'), range(G, 'plants', 'Plant density', .5, 0, 2.5, .05, '×'), flip(G, 'sway', 'Foliage movement', true), range(G, 'env', 'Prop and building distance', .85, .4, 1.6, .05, '×'),
  pick(G, 'chars', 'Character detail', 'medium', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'How far away other characters keep full animation.'), pick(G, 'clouds', 'Clouds', 'full', [['off', 'Off'], ['simple', 'Simple'], ['full', 'Full']]), range(G, 'parts', 'Particles and rain', .7, 0, 1.5, .05, '×'),
  range(G, 'bloom', 'Bloom', .8, 0, 1.6, .05, '×'), flip(G, 'grade', 'Colour grading', true), range(G, 'mblur', 'Motion blur', 0, 0, 1, .05, '%'), flip(G, 'dof', 'Depth of field', false),
  { sec: 'fps', id: 'fps', label: 'Target FPS', type: 'pick', def: 'auto', options: [['auto', 'Auto'], [30, '30'], [60, '60'], [80, '80'], [90, '90'], [120, '120'], [144, '144'], [165, '165'], [180, '180'], [240, '240']], help: 'This is a limit, not a promise. A browser never draws faster than the screen refreshes, and heavy graphics can stay below the target.' },
  flip('fps', 'adapt', 'Adaptive resolution', true, 'Lowers the render resolution for a moment when the frame rate falls below the target.'), flip('fps', 'saver', 'Battery saver', false, 'Limits to 30 FPS and lowers the resolution.'), pick('fps', 'stats', 'Performance display', 'off', [['off', 'Off'], ['fps', 'FPS'], ['full', 'Full details']], 'Values are measured in this browser. A web page cannot read the phone\'s temperature or GPU load.'),
  flip('audio', 'mute', 'Mute everything', false), range('audio', 'vol', 'Master volume', .8, 0, 1, .05, '%'), range('audio', 'volEnv', 'Environment', .7, 0, 1, .05, '%'), range('audio', 'volFx', 'Effects', .9, 0, 1, .05, '%'), range('audio', 'volUi', 'Interface', .6, 0, 1, .05, '%'),
  { sec: 'gameplay', id: 'time', label: 'Time of day', type: 'pick', def: 'cycle', options: [['cycle', 'World clock'], ['morning', 'Morning'], ['noon', 'Noon'], ['golden', 'Golden hour'], ['sunset', 'Sunset'], ['night', 'Night']] }, pick('gameplay', 'weather', 'Weather', 'auto', [['auto', 'Changing'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['mist', 'Mist'], ['rain', 'Rain']]),
  range('gameplay', 'bots', 'Computer players (bots)', 7, 0, 12, 1, '', 'Bots play by the same rules as you and always carry a BOT label.'), range('gameplay', 'tint', 'Claimed land tint', 1, .4, 2, .1, '×'), pick('gameplay', 'autoCam', 'Automatic recentre', 'move', [['off', 'Off'], ['move', 'While moving']]), flip('gameplay', 'hints', 'Control hints', true), flip('gameplay', 'prompts', 'Interaction prompts', true), pick('gameplay', 'hud', 'HUD', 'full', [['full', 'Full'], ['small', 'Essential only']]), flip('gameplay', 'names', 'Player names', true), flip('gameplay', 'bubbles', 'Speech bubbles', true, 'Shows what people and bots nearby say above their heads.'), flip('gameplay', 'goals', 'Goals', true), flip('gameplay', 'buzz', 'Vibration', true),
  range('access', 'ui', 'Interface size', 1, .8, 1.4, .05, '×'), range('access', 'text', 'Text size', 1, .85, 1.4, .05, '×'), flip('access', 'contrast', 'High contrast', false), flip('access', 'calm', 'Reduced motion', false, 'No camera shake, motion blur or animated menus.'), flip('access', 'left', 'Left-handed layout', false, 'Joystick on the right, action buttons on the left.'),
  { sec: 'language', id: 'lang', label: 'Language', type: 'pick', def: 'en', options: [['en', 'English']], help: 'The game is in English. More languages can be added later.' },
  act('reset', 'resetAll', 'Reset all settings', 'Your world, land and buildings stay as they are.'), act('reset', 'wipe', 'Delete my world', 'Erases your land, buildings and character on this device. This cannot be undone.'),
];
export const BY = Object.fromEntries(SCHEMA.map(s => [s.id, s])), GFX = SCHEMA.filter(s => s.sec === G && s.id !== 'preset').map(s => s.id);
const LEVELS = ['low', 'medium', 'high'];
const valid = (s, v) => s.type === 'range' ? Number.isFinite(v) && v >= s.min - 1e-6 && v <= s.max + 1e-6 : s.type === 'pick' ? s.options.some(o => o[0] === v) : s.type === 'preset' ? v === 'auto' || v === 'custom' || !!PRESETS[v] : false;

export class Settings {
  constructor(store, device) {
    this.store = store; this.device = device; this.v = {}; this.subs = []; let old = {}; try { old = JSON.parse(store.get('settings') || '{}') || {}; } catch { /* damaged save */ }
    for (const s of SCHEMA) if (s.type !== 'action') this.v[s.id] = valid(s, old[s.id]) ? old[s.id] : s.def; this.layout = old.layout && typeof old.layout === 'object' ? old.layout : {}; if (this.v.preset !== 'custom') this.fill(this.v.preset);
  }
  get(id) { return this.v[id]; }
  on(fn) { this.subs.push(fn); }
  resolved(name) { const p = PRESETS[name === 'auto' ? this.device.level : name], o = { ...p }; delete o.px; const dpr = this.device.dpr; o.scale = Math.round(Math.min(name === 'extreme' ? (dpr < 2 ? 1.5 : 1) : 1, Math.max(dpr <= 1 ? .7 : .3, p.px / dpr)) * 20) / 20; if (o.aa === 'msaa8' && this.device.samples < 8) o.aa = 'msaa4'; return o; }
  fill(name) { Object.assign(this.v, this.resolved(name)); }
  set(id, val, quiet) {
    const s = BY[id]; if (!s || !valid(s, val)) return false; if (this.v[id] === val) return true; const ch = [id]; this.v[id] = val; if (id === 'preset' && val !== 'custom') { this.fill(val); ch.push(...GFX); } else if (GFX.includes(id) && this.v.preset !== 'custom') { this.v.preset = 'custom'; ch.push('preset'); } if (!quiet) this.save(); for (const f of this.subs) f(ch, this.v); return true;
  }
  /** Automatic graphics only: one level lighter, remembered for the next visit. */
  lighter() { const i = LEVELS.indexOf(this.device.level); if (this.v.preset !== 'auto' || i < 1) return false; this.device.level = LEVELS[i - 1]; this.store.set('level', this.device.level); this.fill('auto'); for (const f of this.subs) f(['preset', ...GFX], this.v); return true; }
  reset(sec) { const ch = []; for (const s of SCHEMA) if (s.type !== 'action' && (!sec || s.sec === sec)) { this.v[s.id] = s.def; ch.push(s.id); } if (!sec || sec === 'graphics') this.fill('auto'); if (!sec || sec === 'controls') { this.layout = {}; ch.push('layout'); } this.save(); for (const f of this.subs) f(ch, this.v); }
  save() { this.store.set('settings', JSON.stringify({ ...this.v, layout: this.layout })); }
}
/** Rough first guess of what this device can do; the player can always change it. */
export function guessLevel(gl) {
  const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '', a = +(/Adreno.*?(\d{3})/.exec(n) || [])[1], m = +(/Mali-G(\d+)/.exec(n) || [])[1], x = +(/Immortalis-G(\d+)/.exec(n) || [])[1];
  if (/SwiftShader|llvmpipe/i.test(n)) return 'low'; if (a) return a >= 730 ? 'high' : a >= 610 ? 'medium' : 'low'; if (x) return 'high'; if (m) return m >= 710 ? 'high' : m >= 57 && m !== 61 || m === 52 ? 'medium' : 'low'; if (/Apple|NVIDIA|Radeon|GeForce/i.test(n)) return 'high'; return (navigator.deviceMemory || 4) >= 6 ? 'medium' : 'low';
}
