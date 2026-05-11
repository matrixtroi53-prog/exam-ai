package com.examai.dto;
import com.examai.entity.ExamRoom;
import java.time.LocalDateTime;
import java.util.UUID;

public record ExamRoomResponse(
        UUID id, String roomCode, String title, String language,
        String rules, String criteria, int durationMinutes,
        String status, LocalDateTime createdAt, LocalDateTime activatedAt
) {
    public static ExamRoomResponse from(ExamRoom r) {
        return new ExamRoomResponse(
                r.getId(), r.getRoomCode(), r.getTitle(),
                r.getLanguage(), r.getRules(), r.getCriteria(),
                r.getDurationMinutes(), r.getStatus().name(),
                r.getCreatedAt(), r.getActivatedAt() // ✅ əlavə edildi
        );
    }
}