package com.examai.service;

import com.examai.dto.*;
import com.examai.entity.*;
import com.examai.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import com.examai.dto.SubmissionView;

@Service
@RequiredArgsConstructor
public class ExamRoomService {

    private final ExamRoomRepository examRoomRepository;
    private final TeacherRepository teacherRepository;
    private final StudentSessionRepository studentSessionRepository;
    private final StudentWorkRepository studentWorkRepository;

    private static final String LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final String DIGITS  = "0123456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional
    public ExamRoomResponse createRoom(CreateRoomRequest request) {
        Teacher teacher = getCurrentTeacher();
        ExamRoom room = ExamRoom.builder()
                .teacher(teacher).roomCode(generateUniqueCode())
                .title(request.title()).language(request.language())
                .rules(request.rules()).criteria(request.criteria())
                .durationMinutes(request.durationMinutes()).status(ExamRoom.Status.DRAFT)
                .questions(request.questions() != null ? request.questions() : new java.util.ArrayList<>())
                .build();
        return ExamRoomResponse.from(examRoomRepository.save(room));
    }

    public List<ExamRoomResponse> getMyRooms() {
        return examRoomRepository.findByTeacherId(getCurrentTeacher().getId())
                .stream().map(ExamRoomResponse::from).toList();
    }

    @Transactional
    public ExamRoomResponse activateRoom(UUID roomId) {
        ExamRoom room = findRoomByIdAndCheckOwner(roomId);
        if (room.getStatus() != ExamRoom.Status.DRAFT)
            throw new IllegalStateException("Yalnız DRAFT statuslu otaq aktivləşdirilə bilər.");
        room.setStatus(ExamRoom.Status.ACTIVE);
        room.setActivatedAt(LocalDateTime.now()); // ✅ aktivləşmə vaxtı yazılır
        return ExamRoomResponse.from(examRoomRepository.save(room));
    }

    @Transactional
    public ExamRoomResponse closeRoom(UUID roomId) {
        ExamRoom room = findRoomByIdAndCheckOwner(roomId);
        if (room.getStatus() != ExamRoom.Status.ACTIVE)
            throw new IllegalStateException("Yalnız ACTIVE statuslu otaq bağlana bilər.");
        room.setStatus(ExamRoom.Status.CLOSED);
        return ExamRoomResponse.from(examRoomRepository.save(room));
    }

    public ExamRoomResponse getRoom(UUID roomId) {
        return ExamRoomResponse.from(findRoomByIdAndCheckOwner(roomId));
    }

    private String generateUniqueCode() {
        String code; int attempts = 0;
        do {
            code = randomChars(LETTERS, 3) + "-" + randomChars(DIGITS, 3);
            if (++attempts > 20) throw new IllegalStateException("Unikal kod yaradıla bilmədi.");
        } while (examRoomRepository.existsByRoomCode(code));
        return code;
    }

    private String randomChars(String src, int count) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < count; i++) sb.append(src.charAt(RANDOM.nextInt(src.length())));
        return sb.toString();
    }

    private Teacher getCurrentTeacher() {
        String email = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return teacherRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalStateException("Müəllim tapılmadı."));
    }

    private ExamRoom findRoomByIdAndCheckOwner(UUID roomId) {
        ExamRoom room = examRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("Otaq tapılmadı."));
        if (!room.getTeacher().getId().equals(getCurrentTeacher().getId()))
            throw new IllegalStateException("Bu otaq sizə məxsus deyil.");
        return room;
    }

    @Transactional
    public void deleteRoom(UUID roomId) {
        ExamRoom room = findRoomByIdAndCheckOwner(roomId);
        studentWorkRepository.deleteBySession_ExamRoom_Id(roomId);
        studentSessionRepository.deleteByExamRoom_Id(roomId);
        examRoomRepository.delete(room);
    }

    public List<SubmissionView> getAllSubmissions(UUID roomId) {
        findRoomByIdAndCheckOwner(roomId);
        return studentSessionRepository.findByExamRoom_Id(roomId)
                .stream().map(SubmissionView::from).toList();
    }
    @Transactional
    public void saveTeacherScore(UUID sessionId, Integer score) {
        StudentSession session = studentSessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Sessiya tapılmadı."));
        StudentWork work = studentWorkRepository.findBySessionId(sessionId)
                .orElseThrow(() -> new IllegalStateException("İş tapılmadı."));
        work.setTeacherScore(score);
        studentWorkRepository.save(work);
    }
}