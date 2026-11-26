import type { NextFunction, Request, Response } from 'express';

/** async 핸들러의 반환값을 JSON으로 응답하고, 오류는 Express 오류 처리기로 넘긴다 */
export const h =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res)
      .then((body) => res.json(body))
      .catch(next);
