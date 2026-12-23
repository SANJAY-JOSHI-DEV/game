// Plans of the ready-made houses as JSON for build.py: node tools/holds/plan.mjs > plan.json
import { PLANS, THINGS, path } from '../../src/core/holds.js';
for (const id in PLANS) path(id);
console.log(JSON.stringify({ plans: PLANS, things: THINGS }));
