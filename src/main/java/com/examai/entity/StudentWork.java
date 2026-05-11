package com.examai.entity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "student_works")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class StudentWork {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private StudentSession session;

    @Column(name = "code_content", columnDefinition = "TEXT")
    private String codeContent;

    @Column(name = "ai_score")
    private Integer aiScore;

    @Column(name = "ai_feedback", columnDefinition = "TEXT")
    private String aiFeedback;

    @Column(name = "plagiarism_score", precision = 5, scale = 2)
    private BigDecimal plagiarismScore;

    @Column(name = "red_flag", nullable = false)
    private Boolean redFlag;

    @Column(name = "red_flag_reason", columnDefinition = "TEXT")
    private String redFlagReason;

    @Column(name = "evaluated_at")
    private LocalDateTime evaluatedAt;

    // ✅ Müəllimin qiyməti — AI qiymətinə təsiri yoxdur
    @Column(name = "teacher_score")
    private Integer teacherScore;

    @PrePersist
    protected void onCreate() {
        if (this.redFlag == null) this.redFlag = false;
    }
}