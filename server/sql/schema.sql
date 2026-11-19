-- 현실과 동기화된 디스토피아 생존게임 - 데모용 스키마 (MySQL 8)
-- 설계 보고서 3.5절의 테이블 중 데모에 필요한 것만 만든다.
-- 전력 관련 컬럼은 모두 0.01Wh 단위 정수 (1Wh = 100)
-- 시각은 모두 UTC로 저장한다.

CREATE DATABASE IF NOT EXISTS ark_demo DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ark_demo;

DROP TABLE IF EXISTS TB_ENERGY_LOG;
DROP TABLE IF EXISTS TB_STEP_SYNC;
DROP TABLE IF EXISTS TB_CODEX;
DROP TABLE IF EXISTS TB_USER_ANIMAL;
DROP TABLE IF EXISTS TB_ANIMAL_DICT;
DROP TABLE IF EXISTS TB_ARK;
DROP TABLE IF EXISTS TB_USER;

CREATE TABLE TB_USER (
  user_id           BIGINT AUTO_INCREMENT PRIMARY KEY,
  nickname          VARCHAR(20)  NOT NULL,
  region_code       VARCHAR(20)  NULL COMMENT '격자/행정구역 코드 (좌표 미저장)',
  weather_type      ENUM('CLEAR','CLOUDY','RAIN','SNOW','HEAT','ALERT') NOT NULL DEFAULT 'CLEAR'
                    COMMENT '데모용: 현재 지역 날씨 (본 개발에서는 TB_WEATHER_LOG로 대체)',
  total_steps       BIGINT       NOT NULL DEFAULT 0,
  last_settled_at   DATETIME(3)  NOT NULL,
  last_step_sync_at DATETIME(3)  NOT NULL,
  created_at        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE TABLE TB_ARK (
  ark_id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT NOT NULL UNIQUE,
  current_energy BIGINT NOT NULL,
  max_energy     BIGINT NOT NULL DEFAULT 20000,
  status         ENUM('NORMAL','LOW_POWER','BLACKOUT') NOT NULL DEFAULT 'NORMAL',
  power_saving   BOOLEAN NOT NULL DEFAULT FALSE,
  blackout_since DATETIME(3) NULL,
  CONSTRAINT fk_ark_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE
);

CREATE TABLE TB_ANIMAL_DICT (
  animal_id   BIGINT PRIMARY KEY,
  name        VARCHAR(30) NOT NULL,
  description TEXT,
  rarity      ENUM('COMMON','RARE','LEGENDARY') NOT NULL,
  sprite_path VARCHAR(200) NULL
);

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
);

-- 도감: 동물이 떠나도 기록은 영구 유지
CREATE TABLE TB_CODEX (
  user_id             BIGINT NOT NULL,
  animal_id           BIGINT NOT NULL,
  first_discovered_at DATETIME(3) NOT NULL,
  PRIMARY KEY (user_id, animal_id),
  CONSTRAINT fk_codex_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_codex_animal FOREIGN KEY (animal_id) REFERENCES TB_ANIMAL_DICT(animal_id)
);

-- 걸음 동기화 이력: 같은 요청 ID가 다시 오면 이전 결과를 그대로 돌려준다 (멱등 처리)
CREATE TABLE TB_STEP_SYNC (
  request_id     VARCHAR(64) PRIMARY KEY,
  user_id        BIGINT NOT NULL,
  from_time      DATETIME(3) NULL,
  to_time        DATETIME(3) NULL,
  raw_steps      INT NOT NULL DEFAULT 0,
  accepted_steps INT NOT NULL DEFAULT 0,
  reject_reason  VARCHAR(100) NULL,
  result_json    JSON NOT NULL,
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_sync_user (user_id, created_at),
  CONSTRAINT fk_sync_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE
);

CREATE TABLE TB_ENERGY_LOG (
  log_id     BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  type       ENUM('STEP','MANUAL','CONSUME','INJECT','WAKE') NOT NULL,
  amount     BIGINT NOT NULL COMMENT '증감량(±), 0.01Wh 단위',
  created_at DATETIME(3) NOT NULL,
  INDEX idx_energy_user (user_id, type, created_at),
  CONSTRAINT fk_energy_user FOREIGN KEY (user_id) REFERENCES TB_USER(user_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- 데모 데이터: 테스트 사용자 1명(user_id = 1), 동물 3종 중 2마리 보유
-- ---------------------------------------------------------------------------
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
