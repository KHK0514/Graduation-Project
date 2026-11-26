// 개발용 초기화: DB를 지우고 → 마이그레이션 전체 적용 → 개발용 시드 입력.  →  npm run db:reset
// 데모의 db:init 을 대신한다. 모든 데이터가 지워지므로 운영 환경(NODE_ENV=production)에서는 실행하지 않는다.
import { readFile } from 'node:fs/promises';
import { DEV_SEED_FILE, connect, dbName, ensureDatabase, migrate, runScript } from './migrator.js';

await runScript(async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('NODE_ENV=production 에서는 db:reset 을 실행할 수 없습니다. 운영 DB는 db:migrate 만 사용하세요.');
  }
  const name = dbName();

  const admin = await connect({ withDatabase: false });
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
  } finally {
    await admin.end();
  }
  await ensureDatabase();

  const conn = await connect();
  try {
    console.log(`${name} 데이터베이스 초기화`);
    await migrate(conn);
    await conn.query(await readFile(DEV_SEED_FILE, 'utf8'));
    console.log('완료: 테스트 사용자 1번, 120Wh, 동물 2마리');
  } finally {
    await conn.end();
  }
});
