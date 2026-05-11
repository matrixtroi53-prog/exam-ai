package com.examai.dto;
import com.examai.entity.StudentSession;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record SubmissionView(
        UUID sessionId, String studentName, LocalDateTime startedAt,
        LocalDateTime submittedAt, String codeContent, Integer aiScore,
        String aiFeedback, BigDecimal plagiarismScore, Boolean redFlag,
        String redFlagReason, Integer teacherScore // ✅ əlavə edildi
) {
    public static SubmissionView from(StudentSession s) {
        var w = s.getWork();
        return new SubmissionView(
                s.getId(), s.getStudentName(), s.getStartedAt(),
                s.getSubmittedAt(),
                w != null ? w.getCodeContent()     : null,
                w != null ? w.getAiScore()         : null,
                w != null ? w.getAiFeedback()      : null,
                w != null ? w.getPlagiarismScore() : null,
                w != null ? w.getRedFlag()         : null,
                w != null ? w.getRedFlagReason()   : null,
                w != null ? w.getTeacherScore()    : null  // ✅ əlavə edildi
        );
    }
}