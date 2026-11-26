/**
 * 요청 검증 미들웨어 (CLAUDE.md 5.6: 요청 본문은 라우터 진입 시 타입·범위까지 검증)
 *
 * zod 스키마로 body·params를 검사하고, 통과하면 req.body를 검증된 값(기본값 채움)으로 바꾼다.
 * 실패하면 400 INVALID_REQUEST + 어떤 항목이 왜 틀렸는지 한국어로 알려 준다.
 * 서비스 계층은 검증된 값만 받는다고 가정하므로 같은 검사를 반복하지 않는다.
 */
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors.js';

z.config(z.locales.ko()); // zod 기본 오류 문장을 한국어로

function parseOr400<T extends z.ZodType>(schema: T, value: unknown, where: string): z.infer<T> {
  const r = schema.safeParse(value);
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const field = issue.path.length ? issue.path.join('.') : where;
  throw new AppError(400, 'INVALID_REQUEST', `요청 값이 올바르지 않습니다 (${field}): ${issue.message}`);
}

export function validate(schemas: { body?: z.ZodType; params?: z.ZodType }): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.body) req.body = parseOr400(schemas.body, req.body ?? {}, 'body');
      // params는 문자열 그대로 두고 형식만 검사한다 (Express 타입이 문자열 사전이므로)
      if (schemas.params) parseOr400(schemas.params, req.params, 'params');
      next();
    } catch (e) {
      next(e);
    }
  };
}

/** URL 경로의 양의 정수 ID (예: /animals/:id) */
export const IdParams = z.object({ id: z.string().regex(/^[1-9]\d{0,14}$/, 'ID는 양의 정수여야 합니다.') });
