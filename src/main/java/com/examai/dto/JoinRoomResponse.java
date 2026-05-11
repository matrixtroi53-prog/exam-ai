package com.examai.dto;
import java.util.List;
import java.util.UUID;

public record JoinRoomResponse(
        UUID sessionId,
        String studentName,
        String roomTitle,
        String language,
        String rules,
        String criteria,
        int durationMinutes,
        long remainingSeconds, // ✅ int→long, Minutes→Seconds
        List<String> questions
) {}