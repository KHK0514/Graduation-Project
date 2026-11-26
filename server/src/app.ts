/**
 * Express 앱 구성. 서버 실행(index.ts)과 분리해서, 테스트에서 DB 없이 앱만 띄워 검증할 수 있게 한다.
 */
import cors from 'cors';
import express from 'express';
import { errorHandler, notFound } from './middleware/error.js';
import { demoUser } from './middleware/user.js';
import { arkRouter } from './routes/ark.js';
import { debugRouter } from './routes/debug.js';
import { metaRouter } from './routes/meta.js';

export interface AppOptions {
  /** 시연용 /api/debug/* 등록 여부 */
  enableDebugApi: boolean;
  /** 요청 로그 출력 여부 (테스트에서는 끔) */
  logRequests?: boolean;
}

export function createApp({ enableDebugApi, logRequests = true }: AppOptions) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '50kb' }));

  if (logRequests) {
    // 요청 로그 (시연 중 무슨 일이 일어나는지 터미널에서 보기 좋게)
    app.use((req, _res, next) => {
      if (req.path !== '/api/health') console.log(`${new Date().toLocaleTimeString('ko-KR')}  ${req.method} ${req.path}`);
      next();
    });
  }

  app.use('/api', metaRouter);
  if (enableDebugApi) app.use('/api/debug', demoUser, debugRouter);
  app.use('/api', demoUser, arkRouter); // 2단계에서 demoUser → 토큰 인증 미들웨어로 교체

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
