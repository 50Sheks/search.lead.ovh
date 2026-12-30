/* Gets every map ready when the server starts. The slow parts, the heights of the ground and where bots can walk, are done by
   builder.js on other threads, so nobody already playing or sitting in a lobby is held up */
'use strict';
const { Worker } = require('worker_threads'), path = require('path'), os = require('os');
const { worldOf } = require('./world'), { unpack, navOf } = require('./bots');

// done(id) is called as each one is finished, in roughly the order they're given
function prepare(ids, done) {
  const queue = [...ids], made = new Set(), hands = Math.min(ids.length, Math.max(1, Math.min(3, (os.availableParallelism?.() || os.cpus().length) - 1)));
  const finish = id => { made.add(id); done(id); };
  const builder = () => new Promise(over => {
    let now = null; const w = new Worker(path.join(__dirname, 'builder.js'), { env: {} });
    const next = () => { now = queue.shift(); if (now) w.postMessage(now); else w.terminate(); };
    w.on('message', o => { unpack(o); finish(o.id); next(); }); w.on('error', e => console.error('map builder stopped:', e.message)); w.on('exit', () => over()); next();
  });
  const all = Promise.all(Array.from({ length: hands }, builder));
  for (const id of ids) worldOf(id, true);                // the quick part, before anybody's let in
  return all.then(() => { for (const id of ids) if (!made.has(id)) { worldOf(id); navOf(id); finish(id); } });        // in case a builder gave up
}
module.exports = { prepare };
