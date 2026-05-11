package com.examai.service;

import com.examai.dto.*;
import com.examai.entity.*;
import com.examai.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
@RequiredArgsConstructor
public class StudentService {

    private final ExamRoomRepository examRoomRepository;
    private final StudentSessionRepository sessionRepository;
    private final StudentWorkRepository workRepository;
    private final AiService aiService;

    @Transactional
    public JoinRoomResponse joinRoom(JoinRoomRequest request) {
        ExamRoom room = examRoomRepository.findByRoomCode(request.roomCode())
                .orElseThrow(() -> new IllegalArgumentException("Yanlış otaq kodu."));

        if (room.getStatus() != ExamRoom.Status.ACTIVE)
            throw new IllegalStateException("Bu otaq aktiv deyil və ya bağlanıb.");

        StudentSession session = StudentSession.builder()
                .examRoom(room)
                .studentName(request.studentName())
                .isBlocked(false)
                .build();
        sessionRepository.save(session);

        StudentWork work = StudentWork.builder()
                .session(session)
                .redFlag(false)
                .build();
        workRepository.save(work);

        // ✅ Qoşulanda da remainingSeconds düzgün hesablanır
        long remainingSeconds = calculateRemainingSeconds(room);

        return new JoinRoomResponse(
                session.getId(),
                session.getStudentName(),
                room.getTitle(),
                room.getLanguage(),
                room.getRules(),
                room.getCriteria(),
                room.getDurationMinutes(),
                remainingSeconds,
                room.getQuestions()
        );
    }

    @Transactional
    public void submitCode(SubmitCodeRequest request) {
        StudentSession session = sessionRepository.findById(request.sessionId())
                .orElseThrow(() -> new IllegalArgumentException("Sessiya tapılmadı."));

        if (session.getIsBlocked())
            throw new IllegalStateException("Vaxt bitib, təkrar göndərmə mümkün deyil.");

        session.setIsBlocked(true);
        session.setSubmittedAt(LocalDateTime.now());
        sessionRepository.save(session);

        StudentWork work = workRepository.findBySessionId(session.getId())
                .orElseThrow(() -> new IllegalStateException("İş tapılmadı."));

        work.setCodeContent(request.code());
        workRepository.save(work);

        ExamRoom room = session.getExamRoom();
        UUID workId = work.getId();
        String code = request.code();
        String criteria = room.getCriteria();
        String language = room.getLanguage();

        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        aiService.evaluateAsync(workId, code, criteria, language);
                    }
                }
        );
    }

    public JoinRoomResponse getSession(UUID sessionId) {
        StudentSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Session tapılmadı."));
        ExamRoom room = session.getExamRoom();

        // ✅ activatedAt-dan hesabla — dəqiq saniyə qalır
        long remainingSeconds = calculateRemainingSeconds(room);

        return new JoinRoomResponse(
                session.getId(),
                session.getStudentName(),
                room.getTitle(),
                room.getLanguage(),
                room.getRules(),
                room.getCriteria(),
                room.getDurationMinutes(),
                remainingSeconds,
                room.getQuestions()
        );
    }

    // ✅ Köməkçi metod — activatedAt-dan qalan saniyəni hesabla
    private long calculateRemainingSeconds(ExamRoom room) {
        if (room.getActivatedAt() == null) {
            // Hələ aktivləşməyibsə tam müddəti qaytar
            return room.getDurationMinutes() * 60L;
        }
        long secondsPassed = ChronoUnit.SECONDS.between(
                room.getActivatedAt(),
                LocalDateTime.now()
        );
        long totalSeconds = room.getDurationMinutes() * 60L;
        return Math.max(totalSeconds - secondsPassed, 0);
    }
}