/** 없는 주소와 오류를 { code, message } 형식으로 응답 (CLAUDE.md 5.6) */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../errors.js';

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', message: '없는 주소입니다.' });
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ code: err.code, message: err.message });
    return;
  }
  // express.json()의 본문 오류: 데모는 형식이 깨진 JSON에도 500을 돌려줬다
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ code: 'INVALID_JSON', message: '요청 본문이 올바른 JSON 형식이 아닙니다.' });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ code: 'PAYLOAD_TOO_LARGE', message: '요청 본문이 너무 큽니다.' });
    return;
  }
  console.error(err);
  res.status(500).json({ code: 'SERVER_ERROR', message: '서버 오류가 발생했습니다.' });
};
