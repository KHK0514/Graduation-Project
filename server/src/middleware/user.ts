/**
 * 요청한 사용자 식별.
 * 데모 단계: 로그인이 없어 X-User-Id 헤더(없으면 1번)를 그대로 쓴다.
 * 2단계(REQ-F-12)에서 이 미들웨어를 토큰 인증 미들웨어로 바꾸고 X-User-Id는 제거한다.
 * 라우터는 userIdOf(req)만 쓰므로 그때 라우터 코드는 바꾸지 않아도 된다.
 */
import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors.js';

export const demoUser: RequestHandler = (req, _res, next) => {
  const raw = req.header('X-User-Id') ?? '1';
  const id = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id <= 0) {
    return next(new AppError(400, 'INVALID_USER', 'X-User-Id가 올바르지 않습니다.'));
  }
  req.userId = id;
  next();
};

export function userIdOf(req: Request): number {
  if (!req.userId) throw new AppError(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  return req.userId;
}
