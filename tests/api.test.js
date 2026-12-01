'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const BASE = String(process.env.PMS_TEST_API_URL || '').replace(/\/$/, '');
const TOKEN = String(process.env.PMS_TEST_TOKEN || '');
const DOC_HOST = String(process.env.PMS_TEST_DOC_HOST || 'docs.prasastigroup.id');
const enabled = Boolean(BASE && TOKEN);
const skip = !enabled && 'set PMS_TEST_API_URL dan PMS_TEST_TOKEN untuk uji API';

// sslip.io memakai sertifikat self-signed. Hanya untuk sesi uji opt-in.
if (enabled) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

async function api(path, { method = 'GET', body, token = TOKEN } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

test('GET /health mengembalikan status ok', { skip }, async () => {
  const res = await api('/health', { token: '' });
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
  assert.equal(res.data.db, 'ok');
});

test('token API diterima, tanpa token ditolak', { skip }, async () => {
  const ok = await api('/api/auth/me');
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.role, 'admin');
  const no = await api('/api/auth/me', { token: '' });
  assert.equal(no.status, 401);
  assert.equal(no.data.message, 'Bearer token wajib.');
});

test('snapshot mengembalikan syncRev dan daftar project', { skip }, async () => {
  const res = await api('/api/snapshot');
  assert.equal(res.status, 200);
  assert.equal(typeof res.data.syncRev, 'number');
  assert.ok(Array.isArray(res.data.projects));
  assert.ok(Array.isArray(res.data.users));
});

test('sync menolak baseRev yang sudah kedaluwarsa', { skip }, async () => {
  const snap = await api('/api/snapshot');
  const res = await api('/api/sync', {
    method: 'POST',
    body: { baseRev: Number(snap.data.syncRev) + 999, projects: [], clients: [] },
  });
  assert.equal(res.status, 409);
  assert.match(res.data.message, /Data berubah/);
});

test('project bisa dibuat lalu dihapus lewat API', { skip }, async () => {
  const name = `TEST-API-${Date.now()}`;
  const created = await api('/api/projects', { method: 'POST', body: { name } });
  assert.equal(created.status, 201);
  const id = created.data.id;
  try {
    const snap = await api('/api/snapshot');
    assert.ok(snap.data.projects.some((p) => p.id === id && p.name === name));
  } finally {
    const deleted = await api('/api/projects/delete', { method: 'POST', body: { ids: [id] } });
    assert.equal(deleted.status, 200);
  }
  const after = await api('/api/snapshot');
  assert.equal(after.data.projects.some((p) => p.id === id), false);
});

test('berkas bisa diunggah, dibuka, lalu dihapus lewat API', { skip }, async () => {
  const name = `TEST-FILE-${Date.now()}`;
  const project = await api('/api/projects', { method: 'POST', body: { name } });
  const projectId = project.data.id;
  let fileId = '';
  try {
    const pre = await api('/api/files/presign', {
      method: 'POST',
      body: { projectId, slot: 'quotation', name: 'uji.txt', size: 4, type: 'text/plain' },
    });
    assert.equal(pre.status, 200);
    fileId = pre.data.id;
    const put = await fetch(pre.data.url, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: 'uji' });
    assert.ok(put.ok);
    const confirm = await api('/api/files/confirm', {
      method: 'POST',
      body: {
        id: fileId, key: pre.data.key, rev: pre.data.rev, projectId,
        slot: 'quotation', name: 'uji.txt', size: 4, type: 'text/plain',
      },
    });
    assert.equal(confirm.status, 200);
    const linked = await api(`/api/files/${fileId}/url`);
    assert.equal(linked.status, 200);
    assert.equal(new URL(linked.data.url).hostname, DOC_HOST);
    const opened = await fetch(linked.data.url);
    assert.equal(opened.status, 200);
    assert.equal(await opened.text(), 'uji');
    const deleted = await api('/api/files/delete', { method: 'POST', body: { ids: [fileId] } });
    assert.equal(deleted.status, 200);
    fileId = '';
  } finally {
    if (fileId) await api('/api/files/delete', { method: 'POST', body: { ids: [fileId] } });
    await api('/api/projects/delete', { method: 'POST', body: { ids: [projectId] } });
  }
});
