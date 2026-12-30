/* Works out the slow parts of a map on a thread of its own. Started by maps.js */
'use strict';
const { parentPort } = require('worker_threads'), { worlds } = require('./world'), { pack } = require('./bots');
parentPort.on('message', id => { const [data, buffers] = pack(id); worlds.clear(); parentPort.postMessage(data, buffers); });
