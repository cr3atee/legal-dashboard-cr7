const assert = require('assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { EventEmitter } = require('events');
const sqlite3 = require('sqlite3').verbose();
const { ensureSchema, handleApiRequest } = require('../server/sqliteApi.cjs');
const { ensureCaseCreationUniqueness } = require('../server/caseCreationUniqueness.cjs');
const { ensureGeneralCaseNumberSchema } = require('../server/generalCaseNumberRoute.cjs');

async function main() {
  const dbPath = path.join(os.tmpdir(), `legal-dashboard-controlled-create-${Date.now()}.sqlite`);
  const token = `regression-${Date.now()}`;

  try {
    await ensureSchema(dbPath);
    await runSql(dbPath, 'CREATE TABLE IF NOT EXISTS emergency_fund (id INTEGER PRIMARY KEY AUTOINCREMENT, general_case_id INTEGER DEFAULT 0)');
    await runSql(dbPath, 'CREATE TABLE IF NOT EXISTS registry (id INTEGER PRIMARY KEY AUTOINCREMENT, general_case_id INTEGER DEFAULT 0)');
    await ensureGeneralCaseNumberSchema(dbPath);
    await ensureCaseCreationUniqueness(dbPath);
    await runSql(dbPath, 'INSERT INTO app_sessions (token, user_id, full_name, is_admin, role_level, permissions_json, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [
      token,
      1,
      'Администратор',
      1,
      4,
      '[]',
      '2999-12-31T23:59:59.000Z'
    ]);

    const first = await postJson(dbPath, token, '/api/controlled-cases', {
      case_number: '1/2026',
      plaintiff: 'Истец 1',
      defendant: 'Ответчик 1',
      subject: 'Первичное дело',
      representative: 'Исполнитель 1',
      result: '',
      court_case_number: 'A1',
      court: 'Арбитражный суд'
    });
    assert.strictEqual(first.status, 201, 'first controlled create should return 201');
    assert.ok(first.body?.general_case_id, 'first controlled create should return linked general_case_id');

    let counts = await getCounts(dbPath);
    assert.deepStrictEqual(counts, { general: 1, controlled: 1 }, 'first create should insert one general and one controlled row');

    const linked = await postJson(dbPath, token, '/api/controlled-cases', {
      general_case_id: first.body.general_case_id,
      case_number: '1/2026',
      plaintiff: 'Истец 1',
      defendant: 'Ответчик 1',
      subject: 'Обновлённое дело',
      representative: 'Исполнитель 2',
      result: 'Первая правка',
      court_case_number: 'A1',
      court: 'Арбитражный суд'
    });
    assert.strictEqual(linked.status, 200, 'linked controlled update should return 200');

    counts = await getCounts(dbPath);
    assert.deepStrictEqual(counts, { general: 1, controlled: 1 }, 'reusing general_case_id must not create extra rows');

    const duplicate = await postJson(dbPath, token, '/api/controlled-cases', {
      case_number: '1/2026',
      plaintiff: 'Истец 2',
      defendant: 'Ответчик 2',
      subject: 'Дубликат',
      representative: 'Исполнитель 3',
      result: '',
      court_case_number: 'A2',
      court: 'Арбитражный суд'
    });
    assert.strictEqual(duplicate.status, 409, 'genuine duplicate must return 409');
    assert.strictEqual(duplicate.body?.error, 'duplicate_general_case_number', 'duplicate must surface the real conflict code');

    counts = await getCounts(dbPath);
    assert.deepStrictEqual(counts, { general: 1, controlled: 1 }, 'failed duplicate insert must not leave partial rows');

    console.log('controlled-case regression ok');
  } finally {
    try { fs.unlinkSync(dbPath); } catch {}
  }
}

function postJson(dbPath, token, routePath, body) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = 'POST';
    req.headers = {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json'
    };
    const res = {
      headersSent: false,
      writableEnded: false,
      destroyed: false,
      statusCode: 0,
      bodyText: '',
      writeHead(status, headers = {}) {
        this.headersSent = true;
        this.statusCode = status;
        this.headers = headers;
      },
      end(chunk = '') {
        this.writableEnded = true;
        this.bodyText = String(chunk || '');
        try {
          resolve({
            status: this.statusCode,
            body: this.bodyText ? JSON.parse(this.bodyText) : {}
          });
        } catch (error) {
          reject(error);
        }
      },
      destroy() {
        this.destroyed = true;
      }
    };

    const feedBodyWhenReady = () => {
      if (!req.listenerCount('data')) {
        setImmediate(feedBodyWhenReady);
        return;
      }
      const payload = Buffer.from(JSON.stringify(body || {}), 'utf8');
      req.emit('data', payload);
      req.emit('end');
    };
    setImmediate(feedBodyWhenReady);

    handleApiRequest(req, res, new URL(`http://localhost${routePath}`), dbPath).catch(reject);
  });
}

async function getCounts(dbPath) {
  const general = await getValue(dbPath, 'SELECT COUNT(*) AS count FROM general_cases');
  const controlled = await getValue(dbPath, 'SELECT COUNT(*) AS count FROM controlled_cases');
  return { general, controlled };
}

function getValue(dbPath, sql) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath);
    db.get(sql, [], (error, row) => {
      db.close();
      if (error) reject(error);
      else resolve(Number(row?.count || 0));
    });
  });
}

function runSql(dbPath, sql, params = []) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath);
    db.run(sql, params, function onRun(error) {
      db.close();
      if (error) reject(error);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
