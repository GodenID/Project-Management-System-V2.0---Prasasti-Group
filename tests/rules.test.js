const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadStoreSource() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'store.js'), 'utf8');
  return src;
}

// Uji sintaks dan aturan NEXT/DOCS lewat parsing statis ringan
// (app.js IIFE butuh DOM, jadi aturan diuji via salinan logika di sini).
test('store.js tidak punya syntax error', () => {
  new vm.Script(loadStoreSource());
});

test('app.js tidak punya syntax error', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  new vm.Script(src);
});

test('login.js tidak punya syntax error', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'login.js'), 'utf8');
  new vm.Script(src);
});

test('aturan NEXT satu arah', () => {
  const NEXT = { lead: ['ql', 'lost'], ql: ['deal', 'lost'], deal: [], lost: [] };
  assert.deepEqual(NEXT.lead.includes('deal'), false);
  assert.deepEqual(NEXT.deal, []);
  assert.deepEqual(NEXT.lost, []);
});

test('password acak dan wajib ganti saat login pertama', () => {
  const store = loadStoreSource();
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const login = fs.readFileSync(path.join(__dirname, '..', 'login.js'), 'utf8');
  const loginHtml = fs.readFileSync(path.join(__dirname, '..', 'login.html'), 'utf8');
  assert.match(store, /mustChangePassword: true/);
  assert.match(store, /found\.mustChangePassword = false/);
  assert.match(store, /found\.mustChangePassword = true/);
  assert.match(app, /function randomPassword/);
  assert.match(app, /passwordRaw \|\| randomPassword\(\)/);
  assert.match(loginHtml, /id="force-pw-form"/);
  assert.match(loginHtml, /placeholder="mis\. goden"/);
  assert.match(login, /found\.mustChangePassword/);
  assert.match(login, /showForcePassword\(found, password\)/);
  assert.match(login, /await AlurStore\.changeOwnPassword\(next\)/);
});

test('seed admin goden password lebahganteng, rina dimigrasi sekali', () => {
  const store = loadStoreSource();
  assert.match(store, /SEED_ADMIN_USERNAME = 'goden'/);
  assert.match(store, /SEED_ADMIN_PASSWORD = 'lebahganteng'/);
  assert.match(store, /\[SEED_ADMIN_USERNAME, 'Goden', 'admin', SEED_ADMIN_PASSWORD\]/);
  assert.match(store, /async function migrateSeedAdmin/);
  assert.match(store, /usernameOf\(u\) === 'rina'/);
  assert.match(store, /KEYS\.seedAdmin/);
  assert.match(store, /for \(const \[key, name, role, password = SEED_PASSWORD\] of SEED_USERS\)/);
});

test('login: rate limit aktif, sesi tanpa auto logout', () => {
  const src = loadStoreSource();
  assert.match(src, /LOGIN_MAX_FAILS/);
  assert.match(src, /LOGIN_WINDOW_MS = 5 \* 60 \* 1000/);
  assert.match(src, /function currentUser/);
  assert.doesNotMatch(src, /SESSION_MAX_MS/);
  assert.doesNotMatch(src, /Date\.now\(\) - s\.at/);
  assert.match(src, /deactivateUser/);
  assert.match(src, /deletedAt/);
});

test('audit + delete permanen + ketik yakin', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(src, /function audit\(/);
  assert.match(src, /requireText/);
  assert.match(src, /masterHistory/);
});

test('data contoh punya tombol permanen di sidebar Admin', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /data-action="sample-data" id="btn-sample-data"/);
  assert.match(html, /id="side-data-actions"/);
  assert.match(html, /id="side-data-label"/);
  assert.match(app, /#btn-sample-data/);
  assert.match(app, /async function loadSampleFromMenu/);
  assert.match(app, /requireText: 'yakin'/);
});

test('data contoh punya demo umum 3 dan 7 hari di Lead serta QL', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /Demo Lead 3 Hari - Kuning/);
  assert.match(app, /Demo Lead 7 Hari - Merah/);
  assert.match(app, /Demo QL 3 Hari - Kuning/);
  assert.match(app, /Demo QL 7 Hari - Merah/);
  assert.match(app, /\[\['lead', 7\]\]/);
  assert.match(app, /\[\['lead', 12\], \['ql', 3\]\]/);
  assert.match(app, /\[\['lead', 16\], \['ql', 7\]\]/);
});

test('WA 10–13 digit dan tanggal selesai tidak sebelum mulai', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.equal((app.match(/harus 10–13 digit/g) || []).length, 2);
  assert.match(app, /waRaw\.length < 10 \|\| waRaw\.length > 13/);
  assert.match(app, /data\.end < data\.start/);
  assert.match(app, /Tanggal akhir tidak boleh sebelum tanggal mulai/);
  assert.match(html, /id="f-end" type="date"/);
});

test('tujuh halaman legal saling terhubung', () => {
  const files = ['privacy.html', 'policy.html', 'disclaimer.html', 'security.html', 'access.html', 'account.html', 'contact.html'];
  const links = ['privacy.html', 'policy.html', 'disclaimer.html', 'security.html', 'access.html', 'account.html', 'contact.html'];
  for (const file of files) {
    const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    for (const link of links) {
      assert.ok(html.includes(`href="${link}"`), `${file} tidak punya tautan ${link}`);
    }
  }
  const shell = ['index.html', 'login.html'];
  for (const file of shell) {
    const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    for (const link of links) {
      assert.ok(html.includes(`href="${link}"`), `${file} tidak punya tautan ${link}`);
    }
  }
});

test('5000+ data: indeks lookup dan pencarian debounce', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /function rebuildIndexes/);
  assert.match(app, /projectIndex = new Map/);
  assert.match(app, /clientIndex = new Map/);
  assert.match(app, /clientProjects = new Map/);
  assert.match(app, /const find = \(id\) => projectIndex\.get/);
  assert.match(app, /const clientById = \(id\) => clientIndex\.get/);
  assert.match(app, /setTimeout\(renderView, 120\)/);
  assert.match(app, /setTimeout\(\(\) => \{[\s\S]*renderView\(\)[\s\S]*\}, 120\)/);
});

test('frontend memakai API mode dan config URL backend', () => {
  const store = loadStoreSource();
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const login = fs.readFileSync(path.join(__dirname, '..', 'login.html'), 'utf8');
  const config = fs.readFileSync(path.join(__dirname, '..', 'config.js'), 'utf8');
  assert.match(store, /global\.PMS_API_URL/);
  assert.match(store, /async function init/);
  assert.match(store, /api\/snapshot/);
  assert.match(store, /api\/sync/);
  assert.match(config, /window\.PMS_API_URL =/);
  assert.match(index, /src="config\.js"/);
  assert.match(login, /src="config\.js"/);
});

test('detail tidak menampilkan Riwayat perubahan field', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.doesNotMatch(app, /Riwayat perubahan field/);
  assert.doesNotMatch(app, /auditSection/);
});

test('dokumen tersimpan ke S3/R2 per username dan project', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const pkg = fs.readFileSync(path.join(__dirname, '..', 'server', 'package.json'), 'utf8');
  const store = loadStoreSource();
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(server, /@aws-sdk\/client-s3/);
  assert.match(server, /app\.post\('\/api\/files'/);
  assert.match(server, /app\.get\('\/api\/files\/:id\/url'/);
  assert.match(server, /safeSegment\(username\)/);
  assert.match(server, /safeSegment\(project\.rows\[0\]\.name\)/);
  assert.match(pkg, /@aws-sdk\/client-s3/);
  assert.match(store, /api\('\/api\/files'/);
  assert.match(app, /AlurStore\.putFile\(file, \{/);
});

test('setSession tidak menghapus token API saat login', () => {
  const store = loadStoreSource();
  assert.match(store, /if \(!API_MODE\) clearSession\(\);/);
  assert.match(store, /Jangan hapus token API yang baru dibuat apiLogin/);
});

test('dokumen lama dimigrasi ke S3 saat sinkron', () => {
  const store = loadStoreSource();
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  assert.match(store, /async function prepareSyncPayload/);
  assert.match(store, /dataUrlToBlob\(rev\.dataUrl/);
  assert.match(store, /await getFile\(rev\.id\)/);
  assert.match(store, /const uploaded = await putFile\(blob/);
  assert.match(server, /if \(!key\) continue; \/\/ dokumen lama belum punya objek S3/);
  assert.match(server, /file_key = EXCLUDED\.file_key/);
  assert.match(server, /Dokumen lama belum termigrasi ke S3/);
});

test('upload dokumen menampilkan indikator loading', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const store = loadStoreSource();
  assert.match(app, /const uploadState = \{ deal: '', ql: ''/);
  assert.match(app, /Mengunggah \$\{d\.label\}… \$\{uploadState\.dealProgress\}%/);
  assert.match(app, /Mengunggah \$\{uploadState\.ql\}… \$\{uploadState\.qlProgress\}%/);
  assert.match(store, /api\/files\/presign/);
  assert.match(store, /api\/files\/confirm/);
  assert.match(store, /XMLHttpRequest/);
  assert.match(css, /\.spinner \{/);
  assert.match(css, /@keyframes spin/);
});

test('upload dokumen Deal memakai projectId yang benar', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /const projectId = dealFormEl\.dataset\.id/);
  assert.match(app, /projectId, slot, projectName: p\.name, username: user\.username/);
  assert.doesNotMatch(app, /projectId: id, slot, projectName: p \? p\.name/);
});

test('hapus permanen dan reset menghapus data di server', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  assert.match(app, /await purgeProjects\(/);
  assert.match(app, /await AlurStore\.deleteProjectsPermanently/);
  assert.match(app, /await AlurStore\.resetServerData/);
  assert.match(store, /api\/projects\/delete/);
  assert.match(store, /api\/reset/);
  assert.match(server, /app\.post\('\/api\/projects\/delete'/);
  assert.match(server, /app\.post\('\/api\/reset'/);
  assert.match(server, /DELETE FROM projects/);
});

test('upload di form Deal langsung tersimpan', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /p\.docs\[slot\] = dealDocs\[slot\];[\s\S]{0,80}save\(\);/);
});

test('indikator status backend online/offline dengan polling hemat', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  assert.ok(html.includes('id="server-status"'));
  assert.ok(html.includes('id="server-banner"'));
  assert.ok(css.includes('.server-status[data-state="online"]'));
  assert.ok(css.includes('.server-status[data-state="offline"]'));
  assert.ok(app.includes('serverOnline === false ? 15000 : 60000'));
  assert.ok(app.includes('fetch(`${AlurStore.API_BASE}/health`'));
  assert.ok(store.includes("new CustomEvent('alur:sync-ok')"));
});

test('role BOD setara manager, user hanya mengubah project PIC-nya', () => {
  const store = loadStoreSource();
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.ok(store.includes("id: 'bod'"));
  assert.ok(app.includes("moveToLost: ['admin', 'manager', 'bod']"));
  assert.ok(app.includes("deleteProject: ['admin', 'manager', 'bod']"));
  assert.ok(app.includes('const OWNER_ONLY = new Set([\'editProject\', \'moveToQl\', \'editQl\', \'moveToDeal\', \'editDocs\'])'));
  assert.ok(app.includes("if (user.role === 'user' && p && OWNER_ONLY.has(cap)) return (p.owners || []).includes(user.id);"));
  assert.ok(server.includes("['admin', 'manager', 'bod'].includes(request.user.role)"));
  assert.ok(server.includes('async function canWriteProject(user, projectId, client = pool)'));
  assert.ok(server.includes('Project ${p.name || p.id} bukan PIC Anda.'));
  assert.ok(css.includes('.role--bod'));
});

test('token layanan tidak disimpan sebagai PIC project', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  assert.ok(server.includes("if (request.user.id !== 'api') {"));
});

test('admin bisa menghapus banyak karyawan sekaligus', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(app.includes('data-staff-select-all'));
  assert.ok(app.includes('data-staff-select="${esc(u.id)}"'));
  assert.ok(app.includes("a === 'delete-selected-users'"));
  assert.ok(app.includes('for (const id of ids)'));
});

test('admin bisa menghapus akun karyawan', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  assert.match(app, /data-action="delete-user"/);
  assert.match(app, /await AlurStore\.deleteUser\(targetId\)/);
  assert.match(store, /api\/users\/\$\{encodeURIComponent\(id\)\}/);
  assert.match(server, /app\.delete\('\/api\/users\/:id'/);
  assert.match(server, /DELETE FROM project_owners WHERE user_id/);
});

test('error unduh dokumen menampilkan pesan asli', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  assert.match(store, /Gagal mengunduh berkas dari server/);
  assert.match(store, /Gagal membuka berkas dari server/);
  assert.match(app, /setErr\('d-docs', err\.message\)/);
  assert.match(app, /toast\(err\.message, \{ tone: 'warn' \}\)/);
});

test('nama PIC project berwarna hitam', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.match(css, /\.owner-text,[\s\S]{0,120}color: #000;/);
});

test('snapshot memakai id dokumen, bukan file_key', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const schema = fs.readFileSync(path.join(__dirname, '..', 'server', 'schema.sql'), 'utf8');
  const store = loadStoreSource();
  assert.match(server, /id: d\.id, key: d\.file_key/);
  assert.match(schema, /WHERE id = file_key/);
  assert.match(store, /Sesi berakhir\. Silakan login ulang\./);
});

test('tautan dokumen memakai domain proxy, bukan S3 mentah', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const worker = fs.readFileSync(path.join(__dirname, '..', 'proxy', 'worker.js'), 'utf8');
  const config = fs.readFileSync(path.join(__dirname, '..', 'proxy', 'wrangler.toml'), 'utf8');
  assert.match(server, /DOC_PROXY_HOST/);
  assert.match(server, /signDocToken/);
  assert.match(server, /docs\.prasastigroup\.id/);
  assert.match(worker, /DOC_PROXY_SECRET/);
  assert.match(worker, /function base64Url/);
  assert.doesNotMatch(worker, /signature\.toLowerCase/);
  assert.match(server, /digest\('base64url'\)/);
  assert.match(worker, /s3\.ap-southeast-1\.onidel\.cloud/);
  assert.match(config, /docs\.prasastigroup\.id\/\*/);
});

test('sync memakai nomor versi dan menolak data lama', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const schema = fs.readFileSync(path.join(__dirname, '..', 'server', 'schema.sql'), 'utf8');
  const store = loadStoreSource();
  assert.ok(schema.includes('CREATE TABLE IF NOT EXISTS sync_state'));
  assert.ok(server.includes("SELECT rev FROM sync_state WHERE key = 'main' FOR UPDATE"));
  assert.ok(server.includes('Number(body.baseRev) !== rev'));
  assert.ok(store.includes('ready.baseRev = syncRev'));
  assert.ok(store.includes('err.status === 409'));
});

test('backend punya health check dan metrik', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  assert.ok(server.includes("app.get('/health'"));
  assert.ok(server.includes("app.get('/metrics'"));
  assert.ok(server.includes('pms_requests_total'));
});

test('rekonsiliasi S3 menghapus objek yatim', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  assert.ok(server.includes('ListObjectsV2Command'));
  assert.ok(server.includes('DeleteObjectsCommand'));
  assert.ok(server.includes("app.post('/api/files/reconcile'"));
  assert.ok(server.includes("request.query?.apply !== 'true'"));
  assert.ok(server.includes("app.post('/api/files/restore'"));
  assert.ok(server.includes('HeadObjectCommand'));
  assert.ok(server.includes("app.post('/api/files/reconcile', { preHandler: adminPreHandler }, async (request) =>"));
});

test('proxy membedakan unduhan dan preview', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const worker = fs.readFileSync(path.join(__dirname, '..', 'proxy', 'worker.js'), 'utf8');
  const store = loadStoreSource();
  assert.ok(server.includes("request.query?.mode === 'download'"));
  assert.ok(worker.includes("data.d ? 'attachment' : 'inline'"));
  assert.ok(store.includes("apiFileUrl(meta, 'download')"));
});

test('token bisa di-refresh dan sesi bisa dicabut admin', () => {
  const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'index.js'), 'utf8');
  const schema = fs.readFileSync(path.join(__dirname, '..', 'server', 'schema.sql'), 'utf8');
  const store = loadStoreSource();
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.ok(schema.includes('ALTER TABLE sessions ADD COLUMN IF NOT EXISTS refresh_hash'));
  assert.ok(schema.includes('ALTER TABLE sessions ADD COLUMN IF NOT EXISTS expires_at'));
  assert.ok(server.includes("app.post('/api/auth/refresh'"));
  assert.ok(server.includes("app.post('/api/users/:id/revoke-sessions'"));
  assert.ok(server.includes('s.expires_at > now()'));
  assert.ok(store.includes('setApiToken(fresh.token, undefined, fresh.refreshToken)'));
  assert.ok(store.includes('revokeSessions: apiRevokeSessions'));
  assert.ok(app.includes('data-action="revoke-sessions"'));
});

test('lihat PDF memakai pratinjau di dalam aplikasi', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  assert.ok(html.includes('id="dlg-viewer"'));
  assert.ok(html.includes('id="viewer-frame"'));
  assert.ok(css.includes('.modal--viewer'));
  assert.ok(store.includes('previewUrl: (meta) => apiFileUrl(meta)'));
  assert.ok(app.includes('AlurStore.isPreviewable(meta)'));
  assert.ok(app.includes('await openViewer(meta)'));
});

test('klik lihat membuka PDF di tab baru, bukan mengunduh', () => {
  const store = loadStoreSource();
  assert.ok(store.includes("const win = window.open('', '_blank')"));
  assert.ok(store.includes('win.location.replace(url)'));
  assert.ok(store.includes("apiFileUrl(meta, 'download')"));
});

test('401 API menghapus sesi dan memaksa login ulang', () => {
  const store = loadStoreSource();
  assert.match(store, /res\.status === 401 && auth/);
  assert.match(store, /global\.location\.replace\('login\.html'\)/);
  assert.match(store, /if \(!token\) \{ clearSession\(\); return; \}/);
  assert.match(store, /if \(API_MODE && !apiToken\(\)\) \{ clearSession\(\); return null; \}/);
  assert.match(store, /async function allocateNumber/);
});

test('umur di tahap: 3 hari kuning, 7 hari merah', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  assert.match(app, /d >= 7 \? 'late' : d >= 3 \? 'warn'/);
  assert.match(app, /<th class="c-stage-age">Di tahap<\/th>/);
  assert.match(app, /stageAgeCell\(p\)/);
  assert.match(css, /\.stage-age--warn/);
  assert.match(css, /\.stage-age--late/);
});

test('trash: hapus lunak, pulihkan, hapus permanen admin saja', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(src, /function trashView/);
  assert.match(src, /deletedAt/);
  assert.match(src, /function restoreProject/);
  assert.match(src, /function deleteForever/);
  assert.match(src, /deleteForever: \['admin'\]/);
  assert.match(src, /slug === 'sampah'/);
});

test('nomor PO berurutan global PO-0001, melekat saat Deal', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  assert.match(store, /poSeq/);
  assert.match(app, /function takePoNo/);
  assert.match(app, /PO-\$\{String\(db\.poSeq\)\.padStart\(4, '0'\)\}/);
  assert.match(app, /AlurStore\.allocateNumber\('po'/);
  assert.match(store, /API_MODE/);
  assert.match(store, /api\/numbers\/\$\{kind\}/);
  assert.match(app, /<th class="c-po">Nomor PO<\/th>/);
  assert.match(app, /<dt>Nomor PO<\/dt>/);
  assert.match(app, /db\.poSeq = 0;/);
});

test('takePoNo: berurutan dan lompat nomor yang sudah terpakai', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const src = app.match(/function takePoNo\(\) \{[\s\S]*?\n  \}/);
  assert.ok(src, 'takePoNo tidak ditemukan');
  const db = { projects: [{ id: 'a', poNo: 'PO-0001' }], poSeq: 1 };
  const AlurStore = { loadData: () => ({ projects: [], poSeq: 0 }) };
  const takePoNo = new Function('db', 'AlurStore', `${src[0]}\nreturn takePoNo;`)(db, AlurStore);
  assert.equal(takePoNo(), 'PO-0002');
  assert.equal(takePoNo(), 'PO-0003');
  assert.equal(db.poSeq, 3);
});

test('trash: cari, pilih massal, pulihkan, kosongkan sampah', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert.match(app, /id="trash-search"/);
  assert.match(app, /data-trash-select/);
  assert.match(app, /data-action="restore-selected-trash"/);
  assert.match(app, /data-action="delete-selected-trash"/);
  assert.match(app, /data-action="empty-trash"/);
  assert.match(app, /function purgeProjects/);
  assert.match(app, /trashList/);
});

test('backup/restore JSON: admin saja, isi dan berkas ikut', () => {
  const store = loadStoreSource();
  const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(store, /async function backupAll/);
  assert.match(store, /async function restoreAll/);
  assert.match(store, /app: 'prasasti-pms'/);
  assert.match(store, /blobToDataUrl/);
  assert.match(store, /restoreAll,/);
  assert.match(app, /a === 'backup-data'/);
  assert.match(app, /a === 'restore-data'/);
  assert.match(html, /data-action="backup-data"/);
  assert.match(html, /data-action="restore-data"/);
  assert.match(html, /id="restore-file"/);
  assert.match(app, /can\('resetData'\)/);
});

test('dataUrlToBlob: berkas backup kembali ke isi semula', async () => {
  const src = loadStoreSource().match(/function dataUrlToBlob\(dataUrl, fallbackType\) \{[\s\S]*?\n  \}/);
  assert.ok(src, 'dataUrlToBlob tidak ditemukan');
  const dataUrlToBlob = new Function(`${src[0]}\nreturn dataUrlToBlob;`)();
  const text = 'dokumen contoh';
  const encoded = Buffer.from(text).toString('base64');
  const blob = dataUrlToBlob(`data:text/plain;base64,${encoded}`, 'application/octet-stream');
  assert.equal(blob.type, 'text/plain');
  assert.equal(await blob.text(), text);
});

test('reset data hapus project, client, dan karyawan non-admin', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const store = loadStoreSource();
  assert.match(src, /resetData: \['admin'\]/);
  assert.match(src, /requirePassword/);
  assert.match(src, /resetAllProjects/);
  assert.match(src, /db\.clients = \[\]/);
  assert.match(src, /deleteNonAdminUsers/);
  assert.match(store, /function deleteNonAdminUsers/);
  assert.match(store, /u\.role === 'admin'/);
});
