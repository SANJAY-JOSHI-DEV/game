// What phone graphics chips need to hear. They draw a picture in small squares inside the chip; every picture that is read from or written to
// memory without need costs time and heat. three.js only says so in one headset browser, so it is said here for every device.
/** Shadow maps: depth only. The colour picture beside it is never looked at, so it is neither written, loaded nor stored. */
export function shadowsDepthOnly(r) {
  const gl = r.getContext(), S = r.shadowMap, draw = S.render, C = r.state.buffers.color, none = () => {}, list = [gl.COLOR_ATTACHMENT0];
  const drop = lights => { for (const l of lights) { const f = l.shadow?.map && r.properties.get(l.shadow.map).__webglFramebuffer; if (f && !Array.isArray(f)) { r.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, list); } } r.setRenderTarget(r.getRenderTarget()); };
  S.render = function (lights, scene, camera) {
    if (!S.enabled || !S.autoUpdate && !S.needsUpdate || !lights.length) return; drop(lights); const set = C.setMask; set.call(C, false); C.setMask = none;
    try { draw.call(S, lights, scene, camera); } finally { C.setMask = set; set.call(C, true); } drop(lights);
  };
}
/** After a picture is finished and its samples are merged: the single samples and the depth are not needed again. `keep`: something still reads the depth. */
export function finished(r, rt, keep = false) {
  const gl = r.getContext(), p = r.properties.get(rt), f = rt.samples > 0 ? p.__webglMultisampledFramebuffer : p.__webglFramebuffer; if (!f || Array.isArray(f) || !rt.samples && keep) return;
  r.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.invalidateFramebuffer(gl.FRAMEBUFFER, rt.samples > 0 ? both(gl) : depth(gl));
}
let B = null, D = null; const both = gl => B ||= [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT], depth = gl => D ||= [gl.DEPTH_ATTACHMENT];
/** The picture that is set now will be covered completely: what it held before need not be loaded. */
let A = null; export function covered(r) { const gl = r.getContext(); gl.invalidateFramebuffer(gl.FRAMEBUFFER, A ||= [gl.COLOR_ATTACHMENT0]); }
