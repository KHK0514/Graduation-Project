-- 001: 데모 스키마를 정식 마이그레이션으로 옮김 (설계 보고서 3.5절 중 데모에 쓰던 테이블)
--
-- 규칙 (CLAUDE.md 5.4)
--  - 이 파일은 한 번 적용되면 수정하지 않는다. 스키마 변경은 002_... 새 파일로.
--  - DB 생성·DROP·데이터 INSERT는 넣지 않는다. 개발용 데이터는 sql/seed/dev_seed.sql.
--  - 전력 컬럼은 0.01Wh 단위 정수(1Wh = 100), 시각은 UTC DATETIME(3).

CREATE TABLE TB_USER (
  user_id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  nickname          VARCHAR(20)  NOT NULL,
  region_code       VARCHAR(20)  NULL COMMENT '기상청 격자 코드 K{nx}_{ny} (좌표 미저장)',
  weather_type      ENUM('CLEAR','CLOUDY','RAIN','SNOW','HEAT','ALERT') NOT NULL DEFAULT 'CLEAR'
                    COMMENT '데모용 현재 날씨. 3단계에서 TB_WEATHER_LOG로 대체',
  total_steps       BIGINT       NOT NULL DEFAULT 0,
  last_settled_at   DATETIME(3)  NOT NULL COMMENT '소모 정산이 끝난 시각 (1unit 미만 자투리는 이월)',
  last_step_sync_at DATETIME(3)  NOT NULL COMMENT '인정된 걸음 구간의 끝',
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE TB_ARK (
  ark_id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT NOT NULL UNIQUE,
  current_energy BIGINT NOT NULL,
  max_energy     BIGINT NOT NULL DEFAULT 20000,
  status         ENUM('NORMAL','LOW_POWER','BLACKOUT') NOT NULL DEFAULT 'NORMAL',
  power_saving   BOOLEAN NOT NULL DEFAULT FALSE,
  blackout_since DATETIME(3) NULL,
  CONSTRAINT fk_ark_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE TB_ANIMAL_DICT (
  animal_id   BIGINT PRIMARY KEY,
  name        VARCHAR(30) NOT NULL,
  description TEXT,
  rarity      ENUM('COMMON','RARE','LEGENDARY') NOT NULL,
  sprite_path VARCHAR(200) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE TB_USER_ANIMAL (
  user_animal_id   BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id          BIGINT NOT NULL,
  animal_id        BIGINT NOT NULL,
  state            ENUM('ACTIVE','DORMANT','LEFT') NOT NULL DEFAULT 'ACTIVE',
  affinity         INT NOT NULL DEFAULT 0,
  acquired_at      DATETIME(3) NOT NULL,
  state_changed_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_user_animal (user_id, animal_id),
  CONSTRAINT fk_ua_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_ua_animal FOREIGN KEY (animal_id) REFERENCES TB_ANIMAL_DICT(animal_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 도감: 동물이 떠나도 기록은 영구 유지 (회원 탈퇴 시에만 삭제)
CREATE TABLE TB_CODEX (
  user_id             BIGINT NOT NULL,
  animal_id           BIGINT NOT NULL,
  first_discovered_at DATETIME(3) NOT NULL,
  PRIMARY KEY (user_id, animal_id),
  CONSTRAINT fk_codex_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_codex_animal FOREIGN KEY (animal_id) REFERENCES TB_ANIMAL_DICT(animal_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 걸음 동기화 이력: 같은 사용자가 같은 요청 ID를 다시 보내면 이전 결과를 그대로 돌려준다 (멱등 처리)
-- PK를 (user_id, request_id)로 둔다: 데모는 request_id 단독 PK라 다른 사용자와 ID가 겹치면 500 오류가 났다.
CREATE TABLE TB_STEP_SYNC (
  user_id        BIGINT NOT NULL,
  request_id     VARCHAR(64) NOT NULL,
  from_time      DATETIME(3) NULL,
  to_time        DATETIME(3) NULL,
  raw_steps      INT NOT NULL DEFAULT 0,
  accepted_steps INT NOT NULL DEFAULT 0,
  reject_reason  VARCHAR(100) NULL,
  result_json    JSON NOT NULL,
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, request_id),
  INDEX idx_sync_user (user_id, created_at),
  INDEX idx_sync_created (created_at) COMMENT '90일 지난 기록 삭제 배치용 (REQ-N-04)',
  CONSTRAINT fk_sync_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE TB_ENERGY_LOG (
  log_id     BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  type       ENUM('STEP','MANUAL','CONSUME','INJECT','WAKE') NOT NULL,
  amount     BIGINT NOT NULL COMMENT '증감량(±), 0.01Wh 단위',
  created_at DATETIME(3) NOT NULL,
  INDEX idx_energy_user (user_id, type, created_at),
  CONSTRAINT fk_energy_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
