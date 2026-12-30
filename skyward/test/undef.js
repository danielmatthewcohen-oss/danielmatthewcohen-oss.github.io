// Names that are used but don't exist anywhere. In strict code they only crash once somebody taps that button. node test/undef.js
if (!process.execArgv.includes('--expose-internals')) { process.exitCode = require('child_process').spawnSync(process.execPath, ['--expose-internals', __filename], { stdio: 'inherit' }).status; return; }
const { parse } = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="js\/(\w+)\.js/g)].map(m => m[1]).concat('practice');
const BROWSER = new Set('window document navigator location localStorage sessionStorage performance console setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame innerWidth innerHeight devicePixelRatio matchMedia getComputedStyle addEventListener removeEventListener dispatchEvent Image Blob URL File FileReader FormData Worker OffscreenCanvas AudioContext webkitAudioContext HTMLElement Element Node Event CustomEvent PointerEvent ResizeObserver IntersectionObserver MutationObserver caches fetch crypto self importScripts postMessage onmessage alert confirm screen history visualViewport CSS structuredClone queueMicrotask TextEncoder TextDecoder btoa atob ClipboardItem createImageBitmap ImageData Path2D module require process global requestIdleCallback scrollTo CanvasRenderingContext2D bootFail'.split(' '));
const known = n => BROWSER.has(n) || n in globalThis || n === 'undefined' || n === 'arguments';
const trees = files.map(f => [f, parse(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', locations: true })]);
const names = (p, out) => { if (!p) return out; if (p.type === 'Identifier') out.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => names(q.type === 'RestElement' ? q.argument : q.value, out)); else if (p.type === 'ArrayPattern') p.elements.forEach(q => names(q, out)); else if (p.type === 'AssignmentPattern') names(p.left, out); else if (p.type === 'RestElement') names(p.argument, out); return out; };
const kids = n => { const L = []; for (const k in n) if (k !== 'loc') { const v = n[k]; if (Array.isArray(v)) L.push(...v.filter(q => q && q.type)); else if (v && v.type) L.push(v); } return L; };
function declared(list, out, fn) { // what these statements declare: let, const, class and function here, var from further in as well
  const vars = n => { if (!n || /Function|Class/.test(n.type)) return; if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(d => names(d.id, out)); kids(n).forEach(vars); };
  for (const n of list) { if (n.type === 'VariableDeclaration') n.declarations.forEach(d => names(d.id, out)); else if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') out.add(n.id.name); if (fn) vars(n); } return out;
}
const world = new Set(); for (const [, t] of trees) declared(t.body, world, true);
let bad = 0; const seen = new Set();
for (const [f, t] of trees) {
  const use = (n, sc) => { if (sc.some(s => s.has(n.name)) || world.has(n.name) || known(n.name)) return; const k = f + n.name + n.loc.start.line; if (seen.has(k)) return; seen.add(k); bad++; console.log(`FAILED ${f}.js:${n.loc.start.line} uses ${n.name}, which does not exist there`); };
  const pat = (p, sc) => { if (!p) return; if (p.type === 'AssignmentPattern') { walk(p.right, sc); pat(p.left, sc); } else if (p.type === 'ObjectPattern') p.properties.forEach(q => q.type === 'RestElement' ? pat(q.argument, sc) : (q.computed && walk(q.key, sc), pat(q.value, sc))); else if (p.type === 'ArrayPattern') p.elements.forEach(q => pat(q, sc)); else if (p.type === 'RestElement') pat(p.argument, sc); else if (p.type !== 'Identifier') walk(p, sc); };
  const walk = (n, sc) => {
    if (!n) return; if (n.type === 'Identifier') { if (!(sc.maybe && sc.maybe.has(n.name))) use(n, sc); return; }
    if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier') return;
    if (n.type === 'MemberExpression') { walk(n.object, sc); if (n.computed) walk(n.property, sc); return; }
    if (n.type === 'Property' || n.type === 'MethodDefinition' || n.type === 'PropertyDefinition') { if (n.computed) walk(n.key, sc); walk(n.value, sc); return; }
    if (n.type === 'LabeledStatement') return walk(n.body, sc); if (n.type === 'BreakStatement' || n.type === 'ContinueStatement') return;
    if (/Function/.test(n.type)) { const s = new Set(); n.params.forEach(p => names(p, s)); if (n.id) s.add(n.id.name); const in1 = [s, ...sc]; n.params.forEach(p => pat(p, in1)); if (n.body.type === 'BlockStatement') { const b = declared(n.body.body, new Set(), true); n.body.body.forEach(q => walk(q, [b, ...in1])); } else walk(n.body, in1); return; }
    if (n.type === 'BlockStatement' || n.type === 'StaticBlock') { const b = declared(n.body, new Set()); n.body.forEach(q => walk(q, [b, ...sc])); return; }
    if (n.type === 'SwitchStatement') { walk(n.discriminant, sc); const b = declared(n.cases.flatMap(c => c.consequent), new Set()); n.cases.forEach(c => { walk(c.test, [b, ...sc]); c.consequent.forEach(q => walk(q, [b, ...sc])); }); return; }
    if (n.type === 'ForStatement' || n.type === 'ForInStatement' || n.type === 'ForOfStatement') { const s = declared([n.init || n.left].filter(Boolean), new Set()), in1 = [s, ...sc]; kids(n).forEach(q => walk(q, in1)); return; }
    if (n.type === 'CatchClause') { const s = names(n.param, new Set()); return walk(n.body, [s, ...sc]); }
    if (n.type === 'VariableDeclaration') { n.declarations.forEach(d => { pat(d.id, sc); walk(d.init, sc); }); return; }
    if (n.type === 'ObjectPattern' || n.type === 'ArrayPattern' || n.type === 'AssignmentPattern') { const each = p => { if (!p) return; if (p.type === 'Identifier' || p.type === 'MemberExpression') walk(p, sc); else if (p.type === 'AssignmentPattern') { walk(p.right, sc); each(p.left); } else if (p.type === 'ObjectPattern') p.properties.forEach(q => each(q.argument || q.value)); else if (p.type === 'ArrayPattern') p.elements.forEach(each); else if (p.type === 'RestElement') each(p.argument); }; return each(n); }
    kids(n).forEach(q => walk(q, sc));
  };
  t.body.forEach(n => walk(n, []));
}
console.log(bad ? bad + ' names that do not exist' : files.length + ' files, every name that is used exists'); process.exitCode = bad ? 1 : 0;
