// 아직 적용하지 않은 마이그레이션만 실행한다.  →  npm run db:migrate
// 데이터를 지우지 않으므로 운영 DB에도 이 명령만 쓴다.
import { connect, dbName, ensureDatabase, migrate, runScript } from './migrator.js';

await runScript(async () => {
  await ensureDatabase();
  const conn = await connect();
  try {
    console.log(`${dbName()} 데이터베이스 마이그레이션`);
    const done = await migrate(conn);
    console.log(done.length ? `완료: ${done.length}개 적용` : '이미 최신 상태입니다.');
  } finally {
    await conn.end();
  }
});
