import mysql, { type PoolConnection } from 'mysql2/promise';
import 'dotenv/config';

export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? '127.0.0.1', // Windows에서 localhost는 IPv6(::1)로 접속하다 실패할 수 있음
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'ark_demo',
  connectionLimit: 10,
  timezone: 'Z', // 모든 시각을 UTC로 주고받는다
  dateStrings: false,
});

export type Conn = PoolConnection;

/** 트랜잭션 안에서 fn 실행. 오류가 나면 전부 되돌린다. */
export async function withTx<T>(fn: (conn: Conn) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
