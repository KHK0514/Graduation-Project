/**
 * API 오류. 오류 처리 미들웨어가 { code, message } 형식으로 바꿔 응답한다 (CLAUDE.md 5.6).
 *  - status: 400 잘못된 요청 / 401 인증 필요 / 404 없음 / 409 현재 상태에서 불가 / 500 서버 오류
 *  - code: UPPER_SNAKE, message: 사용자에게 보여 줄 한국어 문장
 */
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
