CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE teachers (
                          id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          full_name     VARCHAR(150)        NOT NULL,
                          email         VARCHAR(255) UNIQUE NOT NULL,
                          password_hash VARCHAR(255)        NOT NULL,
                          created_at    TIMESTAMP           NOT NULL DEFAULT NOW()
);

CREATE TABLE exam_rooms (
                            id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                            teacher_id       UUID         NOT NULL REFERENCES teachers(id),
                            room_code        VARCHAR(10)  UNIQUE NOT NULL,
                            title            VARCHAR(255) NOT NULL,
                            language         VARCHAR(50)  NOT NULL DEFAULT 'Java',
                            rules            TEXT,
                            criteria         TEXT,
                            duration_minutes INT          NOT NULL DEFAULT 60,
                            status           VARCHAR(20)  NOT NULL DEFAULT 'DRAFT',
                            created_at       TIMESTAMP    NOT NULL DEFAULT NOW(),
                            CONSTRAINT chk_status CHECK (status IN ('DRAFT','ACTIVE','CLOSED'))
);

CREATE TABLE student_sessions (
                                  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                                  exam_room_id  UUID         NOT NULL REFERENCES exam_rooms(id),
                                  student_name  VARCHAR(150) NOT NULL,
                                  started_at    TIMESTAMP    NOT NULL DEFAULT NOW(),
                                  submitted_at  TIMESTAMP,
                                  is_blocked    BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE student_works (
                               id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                               session_id       UUID    NOT NULL REFERENCES student_sessions(id),
                               code_content     TEXT,
                               ai_score         INT,
                               ai_feedback      TEXT,
                               plagiarism_score DECIMAL(5,2),
                               red_flag         BOOLEAN NOT NULL DEFAULT FALSE,
                               red_flag_reason  TEXT,
                               evaluated_at     TIMESTAMP,
                               CONSTRAINT chk_score CHECK (ai_score IS NULL OR (ai_score >= 0 AND ai_score <= 100))
);

CREATE INDEX idx_exam_rooms_teacher ON exam_rooms(teacher_id);
CREATE INDEX idx_sessions_exam_room ON student_sessions(exam_room_id);
CREATE INDEX idx_works_session       ON student_works(session_id);
CREATE INDEX idx_exam_rooms_code     ON exam_rooms(room_code);