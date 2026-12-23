// All files share one page: the same top-level name twice stops the game from starting. node test/names.js
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="js\/(\w+)\.js/g)].map(m => m[1]), sw = fs.readFileSync(path.join(root, '../sw.js'), 'utf8'); let bad = 0; const ctx = vm.createContext({});
const names = {}; for (const f of files) { const src = fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'); let all = src; try { new vm.Script(src, { filename: f }); } catch (e) { bad++; console.log('FAILED', f, e.message); }
  if (!sw.includes(`skyward/js/${f}.js`)) { bad++; console.log('FAILED', f, 'is not saved for playing offline (sw.js)'); } }
try { new vm.Script(files.map(f => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8').replace(/^'use strict';/, '')).join('\n;\n')); } catch (e) { bad++; console.log('FAILED', e.message); }
for (const m of html.matchAll(/href="(css\/\w+\.css)/g)) if (!sw.includes('skyward/' + m[1])) { bad++; console.log('FAILED', m[1], 'is not saved for playing offline (sw.js)'); }
console.log(bad ? bad + ' problems' : files.length + ' files, no clashes, all saved for offline'); process.exitCode = bad ? 1 : 0;
