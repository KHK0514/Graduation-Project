// Express Request에 로그인 사용자 ID를 붙인다.
// 지금은 데모 미들웨어(middleware/user.ts)가 채우고, 2단계에서 토큰 인증 미들웨어가 같은 자리를 채운다.
declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

export {};
