const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('src/institution-usage.js','utf8');new vm.Script(s);
const pure=s.slice(s.indexOf('function q71percent('),s.indexOf('function q71notice('));
const c=vm.createContext({});vm.runInContext(pure+';globalThis.t={q71percent,q71level}',c);
assert.equal(c.t.q71percent(3900,50000),7.8);assert.equal(c.t.q71level(69.9),'normal');assert.equal(c.t.q71level(70),'warning');assert.equal(c.t.q71level(90),'critical');
const html=fs.readFileSync('dist/index.html','utf8');assert.ok(html.includes('function q71owner')&&html.includes('function q71wrap')&&html.includes('function q71open')&&(html.includes('V6.5.73')||html.includes('V6.5.74')));
console.log('Usage thresholds and integrated screen verified');