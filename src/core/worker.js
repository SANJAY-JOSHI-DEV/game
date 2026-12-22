import { jobs } from './chunks.js';
onmessage = ({ data: { id, job, args } }) => { const r = jobs[job](args), t = []; for (const k in r) if (r[k]?.buffer) t.push(r[k].buffer); postMessage({ id, r }, t); };
