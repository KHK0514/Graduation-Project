// 마이그레이션 공통 코드. migrate.js(운영·개발)와 reset-db.js(개발 전용)가 함께 쓴다.
//
// 동작
//  - sql/migrations/NNN_이름.sql 을 번호 순서대로, 아직 적용하지 않은 것만 실행한다.
//  - 적용한 파일은 TB_SCHEMA_MIGRATIONS 에 버전·체크섬과 함께 기록한다.
//  - 이미 적용한 파일의 내용이 바뀌었으면(체크섬 불일치) 멈춘다. 기존 마이그레이션은 수정하지 않는 규칙을 지키기 위함.
//  - 주의: MySQL은 CREATE/ALTER 같은 DDL을 롤백하지 못한다. 실행 중 실패하면 일부만 적용된 상태로 남으므로,
//    오류 내용을 보고 직접 정리한 뒤 다시 실행한다. 그래서 마이그레이션 파일 하나에는 관련된 변경만 작게 넣는다.
import 'dotenv/config';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const MIGRATIONS_DIR = new URL('../sql/migrations/', import.meta.url);
export const DEV_SEED_FILE = new URL('../sql/seed/dev_seed.sql', import.meta.url);

/** DB 이름은 SQL 식별자로 바로 쓰이므로 영문·숫자·_ 만 허용 */
export function dbName() {
  const name = process.env.DB_NAME ?? 'ark_demo';
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`DB_NAME에는 영문·숫자·_ 만 쓸 수 있습니다: ${name}`);
  return name;
}

export function connect({ withDatabase = true } = {}) {
  return mysql.createConnection({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: withDatabase ? dbName() : undefined,
    multipleStatements: true, // 파일 하나에 여러 문장
    timezone: 'Z',
  });
}

export async function ensureDatabase() {
  const conn = await connect({ withDatabase: false });
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName()}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await conn.end();
  }
}

/** 줄바꿈(CRLF/LF)이 팀원 PC마다 달라도 같은 체크섬이 나오게 맞춘 뒤 계산 */
const checksum = (sql) => createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');

async function listMigrations() {
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  const seen = new Set();
  const result = [];
  for (const file of files) {
    const m = /^(\d{3})_[A-Za-z0-9_-]+\.sql$/.exec(file);
    if (!m) throw new Error(`마이그레이션 파일 이름은 001_설명.sql 형식이어야 합니다: ${file}`);
    if (seen.has(m[1])) throw new Error(`같은 번호의 마이그레이션이 두 개 있습니다: ${m[1]}`);
    seen.add(m[1]);
    const sql = await readFile(new URL(file, MIGRATIONS_DIR), 'utf8');
    result.push({ version: m[1], file, sql, checksum: checksum(sql) });
  }
  return result;
}

/** 아직 적용하지 않은 마이그레이션을 실행하고, 적용한 파일 이름 목록을 돌려준다 */
export async function migrate(conn, log = console.log) {
  await conn.query(`CREATE TABLE IF NOT EXISTS TB_SCHEMA_MIGRATIONS (
    version    VARCHAR(10)  PRIMARY KEY,
    file_name  VARCHAR(200) NOT NULL,
    checksum   CHAR(64)     NOT NULL,
    applied_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);

  const [rows] = await conn.query('SELECT version, file_name, checksum FROM TB_SCHEMA_MIGRATIONS');
  const applied = new Map(rows.map((r) => [r.version, r]));
  const migrations = await listMigrations();

  for (const m of migrations) {
    const a = applied.get(m.version);
    if (a && a.checksum !== m.checksum) {
      throw new Error(
        `이미 적용된 ${m.file}의 내용이 바뀌었습니다. 기존 마이그레이션은 수정하지 말고 새 번호 파일을 만드세요.`,
      );
    }
  }

  const done = [];
  for (const m of migrations) {
    if (applied.has(m.version)) continue;
    log(`  적용: ${m.file}`);
    await conn.query(m.sql);
    await conn.query('INSERT INTO TB_SCHEMA_MIGRATIONS (version, file_name, checksum) VALUES (?, ?, ?)', [
      m.version,
      m.file,
      m.checksum,
    ]);
    done.push(m.file);
  }
  return done;
}

/** 스크립트 공통 실행: 오류를 한국어 한 줄로 보여 주고 종료 코드 1 */
export async function runScript(main) {
  try {
    await main();
  } catch (e) {
    console.error(`실패: ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  }
}
