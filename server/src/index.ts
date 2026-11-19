import 'dotenv/config';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { AppError } from './arkService.js';
import { api, debug } from './routes.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '50kb' }));

// 요청 로그 (시연 중 무슨 일이 일어나는지 터미널에서 보기 좋게)
app.use((req, _res, next) => {
  if (req.path !== '/api/health') console.log(`${new Date().toLocaleTimeString('ko-KR')}  ${req.method} ${req.path}`);
  next();
});

app.use('/api', api);
if (process.env.ENABLE_DEBUG_API !== 'false') {
  app.use('/api/debug', debug);
  console.log('⚠ 시연용 API(/api/debug/*) 활성화됨');
}

app.use((_req, res) => res.status(404).json({ code: 'NOT_FOUND', message: '없는 주소입니다.' }));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) return res.status(err.status).json({ code: err.code, message: err.message });
  console.error(err);
  res.status(500).json({ code: 'SERVER_ERROR', message: '서버 오류가 발생했습니다.' });
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`방주 데모 서버 실행 중: http://localhost:${port}/api/health`);
});
