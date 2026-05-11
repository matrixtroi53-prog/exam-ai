ALTER TABLE teachers ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(255);

CREATE TABLE IF NOT EXISTS room_questions (
                                              room_id       UUID NOT NULL REFERENCES exam_rooms(id) ON DELETE CASCADE,
    question_text TEXT
    );