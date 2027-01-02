/* Reads every script without running it. Finds names that don't exist, names declared twice, scripts index.html or the server lists that
   aren't there, and scripts nobody loads.
   node server/testnames.js */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
// Node has a JavaScript parser of its own, but keeps it behind a flag
if (!process.execArgv.includes('--expose-internals')) { if (require.main === module) process.exit(require('child_process').spawnSync(process.execPath, ['--expose-internals', __filename], { stdio: 'inherit' }).status); throw new Error('Needs --expose-internals'); }
const acorn = require('internal/deps/acorn/acorn/dist/acorn'), parse = src => acorn.parse(src, { ecmaVersion: 'latest', allowReturnOutsideFunction: true });

// Every name a pattern declares
function declared(p, out = []) {
  if (!p) return out; if (p.type === 'Identifier') out.push(p.name); else if (p.type === 'ObjectPattern') for (const q of p.properties) declared(q.type === 'RestElement' ? q.argument : q.value, out);
  else if (p.type === 'ArrayPattern') for (const q of p.elements) declared(q, out); else if (p.type === 'AssignmentPattern') declared(p.left, out); else if (p.type === 'RestElement') declared(p.argument, out); return out;
}
const kids = n => Object.keys(n).flatMap(k => k === 'type' ? [] : Array.isArray(n[k]) ? n[k].filter(c => c?.type) : n[k]?.type ? [n[k]] : []);
/* Calls use(name, node, writing, scopes) for everything mentioned. Each scope is a Map from a name to where it's declared */
function walk(tree, use) {
  const scopes = [], isFn = n => /Function/.test(n.type);
  const vars = (n, S) => { for (const c of kids(n)) { if (isFn(c)) continue; if (c.type === 'VariableDeclaration' && c.kind === 'var') for (const d of c.declarations) for (const k of declared(d.id)) S.set(k, d); vars(c, S); } };
  const hoist = (body, S) => { for (const s of body) { if (s.type === 'VariableDeclaration') for (const d of s.declarations) for (const k of declared(d.id)) S.set(k, d); if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) S.set(s.id.name, s); } };
  const pattern = (p, write) => { if (!p) return; if (p.type === 'Identifier') use(p.name, p, write, scopes); else if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.computed) visit(q.key); pattern(q.type === 'RestElement' ? q.argument : q.value, write); } else if (p.type === 'ArrayPattern') for (const q of p.elements) pattern(q, write); else if (p.type === 'AssignmentPattern') { pattern(p.left, write); visit(p.right); } else if (p.type === 'RestElement') pattern(p.argument, write); else visit(p); };
  function visit(n) {
    if (!n) return;
    if (isFn(n)) { const S = new Map(); if (n.id && n.type === 'FunctionExpression') S.set(n.id.name, n); S.set('arguments', n); for (const p of n.params) for (const k of declared(p)) S.set(k, p); if (n.body.type === 'BlockStatement') vars(n.body, S); scopes.push(S); for (const p of n.params) pattern(p, 'declare'); if (n.body.type === 'BlockStatement') { const B = new Map(); hoist(n.body.body, B); scopes.push(B); n.body.body.forEach(visit); scopes.pop(); } else visit(n.body); scopes.pop(); return; }
    switch (n.type) {
      case 'Program': { const S = new Map(); vars(n, S); hoist(n.body, S); scopes.push(S); n.body.forEach(visit); scopes.pop(); return; }
      case 'BlockStatement': case 'StaticBlock': { const S = new Map(); hoist(n.body, S); scopes.push(S); n.body.forEach(visit); scopes.pop(); return; }
      case 'SwitchStatement': { visit(n.discriminant); const S = new Map(); hoist(n.cases.flatMap(c => c.consequent), S); scopes.push(S); for (const c of n.cases) { visit(c.test); c.consequent.forEach(visit); } scopes.pop(); return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const S = new Map(), d = n.init || n.left; if (d?.type === 'VariableDeclaration') hoist([d], S); scopes.push(S); if (n.type === 'ForStatement') { visit(n.init); visit(n.test); visit(n.update); } else { if (d.type === 'VariableDeclaration') visit(d); else pattern(d, true); visit(n.right); } visit(n.body); scopes.pop(); return; }
      case 'CatchClause': { const S = new Map(); for (const k of declared(n.param)) S.set(k, n); scopes.push(S); visit(n.body); scopes.pop(); return; }
      case 'VariableDeclarator': pattern(n.id, 'declare'); visit(n.init); return;
      case 'AssignmentExpression': pattern(n.left, true); visit(n.right); return;
      case 'UpdateExpression': pattern(n.argument, true); return;
      case 'MemberExpression': visit(n.object); if (n.computed) visit(n.property); return;
      case 'Property': case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) visit(n.key); visit(n.value); return;
      case 'LabeledStatement': visit(n.body); return; case 'BreakStatement': case 'ContinueStatement': return;
      case 'Identifier': use(n.name, n, false, scopes); return;
      default: kids(n).forEach(visit);
    }
  }
  visit(tree);
}
// What a piece of code uses that it doesn't declare
function wants(node) { const out = new Map(); walk(node, (k, n, write, scopes) => { if (write !== 'declare' && !scopes.some(S => S.has(k))) { const was = out.get(k); out.set(k, { n: was?.n || n, write: was?.write || !!write }); } }); return out; }
module.exports = { acorn, parse, walk, wants, declared, kids };

if (require.main === module) {
  let bad = 0; const wrong = (...a) => { console.log('FAIL ', ...a); bad++; };
  // lobby.js fetches the pictures itself, once they're wanted
  const page = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script[^>]*src="([^"?]+)/g)].map(m => m[1]).concat('js/data/pictures.js'), names = new Map(), trees = new Map();
  for (const f of page) { let src; try { src = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { wrong(f, 'is in index.html but isn\u2019t there'); continue; }
    try { const t = parse(src); trees.set(f, t); for (const s of t.body) for (const k of s.type === 'VariableDeclaration' ? s.declarations.flatMap(d => declared(d.id)) : s.id ? [s.id.name] : []) { if (names.has(k)) wrong(k, 'is in both', names.get(k), 'and', f); names.set(k, f); } } catch (e) { wrong(f, e.message); } }
  // What browsers have
  const BROWSER = 'window document navigator location localStorage performance requestAnimationFrame setTimeout clearTimeout setInterval clearInterval addEventListener matchMedia devicePixelRatio innerWidth innerHeight AudioContext OfflineAudioContext Worker Blob URL Image WebSocket ResizeObserver MessageChannel Option DataView TextEncoder TextDecoder fetch console getComputedStyle screen atob btoa self caches crypto Event'.split(' ');
  for (const [f, t] of trees) for (const [k, { n }] of wants(t)) if (!names.has(k) && !BROWSER.includes(k) && !(k in globalThis)) wrong(`${f}: ${k} doesn\u2019t exist`, '(line ' + fs.readFileSync(path.join(ROOT, f), 'utf8').slice(0, n.start).split('\n').length + ')');
  const every = fs.readdirSync(path.join(ROOT, 'js'), { recursive: true }).map(f => 'js/' + f.replace(/\\/g, '/')).filter(f => f.endsWith('.js') && !f.includes('photos')), asked = every.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('');
  for (const f of every) if (!page.includes(f) && !asked.includes(path.basename(f))) wrong(f, 'is never loaded');
  for (const f of ['world.js', 'horde.js']) for (const [, k] of fs.readFileSync(path.join(__dirname, f), 'utf8').matchAll(/'((?:core|data|world|game|net)\/[a-z]+)'/g)) if (!trees.has(`js/${k}.js`)) wrong(`server/${f} wants ${k}`, 'which the page doesn\u2019t load');
  console.log(bad ? `${bad} wrong` : `All fine: ${page.length} scripts, ${names.size} names`); process.exit(bad ? 1 : 0);
}
