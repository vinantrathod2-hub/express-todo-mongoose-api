const { spawn } = require('child_process');
const path = require('path');

const PORT = Number(process.env.VERIFY_PORT) || 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SERVER_PATH = path.resolve(__dirname, '..', 'server.js');

function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function waitForServer(timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) return;
    } catch {
      // Server not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Server did not become ready within ${timeoutMs}ms`);
}

function startServerProcess() {
  const child = spawn(process.execPath, [SERVER_PATH], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (chunk) => process.stdout.write(`[server] ${chunk}`));
  child.stderr.on('data', (chunk) => process.stderr.write(`[server:err] ${chunk}`));

  return child;
}

async function stopServerProcess(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null) child.kill('SIGKILL');
      resolve();
    }, 3000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

async function request(method, urlPath, body) {
  const options = {
    method,
    headers: {},
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(`${BASE_URL}${urlPath}`, options);
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function run() {
  let server = null;
  let createdId = null;

  try {
    console.log('1) Starting server (instance #1)...');
    server = startServerProcess();
    await waitForServer();

    console.log('2) Creating a todo via POST /api/todos...');
    const created = await request('POST', '/api/todos', { title: 'Verify MongoDB persistence' });
    assert(created.status === 201, `Expected 201, got ${created.status}`);
    assert(created.data._id, 'Created todo must have an _id');
    assert(created.data.title === 'Verify MongoDB persistence', 'Title mismatch');
    assert(created.data.completed === false, 'Default completed must be false');
    createdId = created.data._id;

    console.log('3) Checking validation and error responses...');
    const missingTitle = await request('POST', '/api/todos', {});
    assert(missingTitle.status === 400, `Expected 400 for missing title, got ${missingTitle.status}`);

    const badId = await request('GET', '/api/todos/not-an-id');
    assert(badId.status === 400, `Expected 400 for invalid ID, got ${badId.status}`);

    const notFound = await request('GET', '/api/todos/000000000000000000000000');
    assert(notFound.status === 404, `Expected 404 for unknown ID, got ${notFound.status}`);

    console.log('4) Stopping server (instance #1)...');
    await stopServerProcess(server);
    server = null;

    console.log('5) Restarting server (instance #2)...');
    server = startServerProcess();
    await waitForServer();

    console.log('6) Confirming todo persisted across restart...');
    const fetched = await request('GET', `/api/todos/${createdId}`);
    assert(fetched.status === 200, `Expected 200 after restart, got ${fetched.status}`);
    assert(fetched.data.title === 'Verify MongoDB persistence', 'Persisted title mismatch');

    console.log('7) Updating todo and checking filtered list...');
    const updated = await request('PUT', `/api/todos/${createdId}`, { completed: true });
    assert(updated.status === 200, `Expected 200 on PUT, got ${updated.status}`);
    assert(updated.data.completed === true, 'Completed should be true after update');

    const filtered = await request('GET', '/api/todos?completed=true');
    assert(filtered.status === 200, `Expected 200 on filtered GET, got ${filtered.status}`);
    assert(
      filtered.data.some((todo) => todo._id === createdId),
      'Updated todo should appear in completed=true list'
    );

    console.log('8) Cleaning up test todo via DELETE...');
    const deleted = await request('DELETE', `/api/todos/${createdId}`);
    assert(deleted.status === 200, `Expected 200 on DELETE, got ${deleted.status}`);
    createdId = null;

    const afterDelete = await request('GET', '/api/todos/000000000000000000000000');
    assert(afterDelete.status === 404, 'Expected 404 after delete');

    console.log('Persistence verification passed!');
  } finally {
    if (server && createdId) {
      try {
        await request('DELETE', `/api/todos/${createdId}`);
      } catch {
        // Best-effort cleanup
      }
    }
    await stopServerProcess(server);
  }
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
