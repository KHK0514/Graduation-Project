-- 개발·시연용 데이터 (npm run db:reset 이 마이그레이션 직후 실행). 운영 DB에는 넣지 않는다.
-- 테스트 사용자 1명(user_id = 1), 120Wh, 동물 3종 중 2마리 보유.
-- 동물 도감 20종 시드는 4단계에서 별도 파일로 추가한다.

INSERT INTO TB_ANIMAL_DICT (animal_id, name, description, rarity, sprite_path) VALUES
  (1, '수달',       '물가를 지키던 작은 사냥꾼. 방주의 물탱크 근처를 좋아한다.', 'COMMON',    'otter.png'),
  (2, '산양',       '바위 절벽을 오르던 산의 주인. 방주의 환기구 위에서 잠든다.', 'RARE',      'goral.png'),
  (3, '반달가슴곰', '가슴의 흰 반달 무늬가 특징. 아직 발견되지 않았다.',          'LEGENDARY', 'bear.png');

INSERT INTO TB_USER (user_id, nickname, last_settled_at, last_step_sync_at)
VALUES (1, '탐색자', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO TB_ARK (user_id, current_energy, max_energy, status)
VALUES (1, 12000, 20000, 'NORMAL');  -- 120Wh로 시작

INSERT INTO TB_USER_ANIMAL (user_id, animal_id, state, acquired_at, state_changed_at) VALUES
  (1, 1, 'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  (1, 2, 'ACTIVE', UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

INSERT INTO TB_CODEX (user_id, animal_id, first_discovered_at) VALUES
  (1, 1, UTC_TIMESTAMP(3)),
  (1, 2, UTC_TIMESTAMP(3));
