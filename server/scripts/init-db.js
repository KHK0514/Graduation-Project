// sql/schema.sql 을 실행해서 DB와 데모 데이터를 만든다.  →  npm run db:init
// 주의: 기존 ark_demo 테이블은 모두 지워지고 처음 상태로 돌아간다.
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const sql = await readFile(new URL('../sql/schema.sql', import.meta.url), 'utf8');
const conn = await mysql.createConnection({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  multipleStatements: true,
});
await conn.query(sql);
await conn.end();
console.log('ark_demo 데이터베이스를 만들었습니다. (테스트 사용자 1번, 120Wh, 동물 2마리)');
