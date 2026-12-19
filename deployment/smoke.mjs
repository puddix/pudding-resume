// Run against a local Compose stack with Node.js 22+.
import assert from 'node:assert/strict';

const base = process.argv[2] || 'http://127.0.0.1:8080';
const html = '<!doctype html><meta charset="utf-8"><div class="resume-paper" style="width:420px;height:80px">布丁简历 · Docker</div>';

async function request(path, body) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(90000),
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });
  assert.ok(response.ok, `${path} returned HTTP ${response.status}`);
  return response;
}

assert.equal((await (await request('/api/health')).json()).status, 'ok');
assert.match(await (await request('/editor')).text(), /id="root"/);

const job = await (await request('/api/resumes/export/pdf/jobs', { html })).json();
const stream = await request(job.events_url);
assert.match(stream.headers.get('content-type'), /^text\/event-stream/);
const events = (await stream.text()).split(/\r?\n/)
  .filter(line => line.startsWith('data:'))
  .map(line => JSON.parse(line.slice(5)));
assert.ok(events.some(event => event.type === 'progress'));
const done = events.at(-1);
assert.equal(done.type, 'complete', done.message);

const pdf = await request(done.download_url);
assert.equal(Buffer.from(await pdf.arrayBuffer()).toString('ascii', 0, 5), '%PDF-');
const png = await request('/api/resumes/export/png', { html });
assert.equal(Buffer.from(await png.arrayBuffer()).toString('hex', 0, 8), '89504e470d0a1a0a');
console.log('SPA, API, PDF progress and download, and PNG export passed.');
