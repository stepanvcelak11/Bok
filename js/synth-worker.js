import { render } from './synth.js';
onmessage = e => { const [l, r] = render(e.data).map(c => c.slice()); postMessage([e.data, l, r], [l.buffer, r.buffer]); };
