const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

test('report the first reading and increases, but always answer explicit sync', () => {
  const messages = [];
  let sensor;
  let onMessage;
  class Pedometer extends EventTarget {
    constructor() { super(); sensor = this; }
    start() {}
    stop() {}
  }
  const self = {
    Pedometer,
    addEventListener(type, callback) { if (type === 'message') onMessage = callback; },
    postMessage({ type, data }) { messages.push([type, data.steps]); }
  };
  runInNewContext(readFileSync(join(__dirname, '..', 'background-worker.js'), 'utf8'), { self, Pedometer });
  const send = (type, data) => onMessage({ data: { type, data } });
  function read(count) {
    sensor.cumulativeStepCount = count;
    sensor.dispatchEvent(new Event('reading'));
  }

  send('startTracking', { baseline: 0 });
  for (const count of [NaN, 0, 0, 1, 0, 1, 2]) read(count);
  send('syncSteps');
  send('syncSteps');
  send('stopTracking');
  send('startTracking', { baseline: 2 });
  read(1);
  read(2);
  send('startTracking', { baseline: 9 });
  read(2);
  read(2);
  send('syncSteps');
  assert.deepEqual(messages, [
    ['trackingStarted', undefined], ['stepUpdate', 0], ['stepUpdate', 1], ['stepUpdate', 2],
    ['stepsSynced', 2], ['stepsSynced', 2], ['trackingStarted', undefined], ['stepUpdate', 2],
    ['stepUpdate', 9], ['stepsSynced', 9]
  ]);
});
