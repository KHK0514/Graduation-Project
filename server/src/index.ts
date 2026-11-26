import 'dotenv/config';
import { createApp } from './app.js';

// 시연용 API는 명시적으로 true일 때만 켠다 (CLAUDE.md 5.6). 데모는 값이 없으면 켜져 있었다.
const enableDebugApi = process.env.ENABLE_DEBUG_API === 'true';
const app = createApp({ enableDebugApi });
if (enableDebugApi) console.log('⚠ 시연용 API(/api/debug/*) 활성화됨');

const port = Number(process.env.PORT ?? 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`방주 서버 실행 중: http://localhost:${port}/api/health`);
});
