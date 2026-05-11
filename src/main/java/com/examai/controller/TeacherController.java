package com.examai.controller;

import com.examai.dto.*;
import com.examai.entity.Teacher;
import com.examai.repository.TeacherRepository;
import com.examai.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.file.*;
import java.util.Map;

@RestController
@RequestMapping("/api/teacher")
@RequiredArgsConstructor
public class TeacherController {

    private final ExamRoomService examRoomService;
    private final StudentService studentService;
    private final TeacherRepository teacherRepository;

    @PostMapping("/rooms")
    public ResponseEntity<ExamRoomResponse> createRoom(@Valid @RequestBody CreateRoomRequest req) {
        return ResponseEntity.ok(examRoomService.createRoom(req));
    }

    @GetMapping("/rooms")
    public ResponseEntity<List<ExamRoomResponse>> getMyRooms() {
        return ResponseEntity.ok(examRoomService.getMyRooms());
    }

    @GetMapping("/rooms/{roomId}")
    public ResponseEntity<ExamRoomResponse> getRoom(@PathVariable UUID roomId) {
        return ResponseEntity.ok(examRoomService.getRoom(roomId));
    }

    @PatchMapping("/rooms/{roomId}/activate")
    public ResponseEntity<ExamRoomResponse> activate(@PathVariable UUID roomId) {
        return ResponseEntity.ok(examRoomService.activateRoom(roomId));
    }

    @PatchMapping("/rooms/{roomId}/close")
    public ResponseEntity<ExamRoomResponse> close(@PathVariable UUID roomId) {
        return ResponseEntity.ok(examRoomService.closeRoom(roomId));
    }

    @DeleteMapping("/rooms/{roomId}")
    public ResponseEntity<Void> deleteRoom(@PathVariable UUID roomId) {
        examRoomService.deleteRoom(roomId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/rooms/{roomId}/submissions")
    public ResponseEntity<List<SubmissionView>> getSubmissions(@PathVariable UUID roomId) {
        // DÜZGÜN — ExamRoomService və ya StudentService-ə köçür
        return ResponseEntity.ok(examRoomService.getAllSubmissions(roomId));
    }

    @GetMapping("/profile")
    public ResponseEntity<AuthResponse> getProfile() {
        String email = (String) SecurityContextHolder.getContext()
                .getAuthentication().getPrincipal();
        Teacher teacher = teacherRepository.findByEmail(email).orElseThrow();
        return ResponseEntity.ok(new AuthResponse(
                null,
                teacher.getFullName(),
                teacher.getEmail(),
                teacher.getAvatarUrl()
        ));
    }

    @PatchMapping("/profile")
    public ResponseEntity<AuthResponse> updateProfile(@RequestBody UpdateProfileRequest req) {
        String email = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        Teacher teacher = teacherRepository.findByEmail(email).orElseThrow();
        if (req.fullName() != null && !req.fullName().isBlank())
            teacher.setFullName(req.fullName());
        teacherRepository.save(teacher);
        return ResponseEntity.ok(new AuthResponse(
                null,
                teacher.getFullName(),
                teacher.getEmail(),
                teacher.getAvatarUrl()  // ← bu əlavə edilməlidi
        ));
    }
    @PatchMapping("/rooms/{roomId}/submissions/{sessionId}/score")
    public ResponseEntity<?> saveTeacherScore(
            @PathVariable UUID roomId,
            @PathVariable UUID sessionId,
            @RequestBody Map<String, Integer> body) {
        examRoomService.saveTeacherScore(sessionId, body.get("score"));
        return ResponseEntity.ok().build();
    }
    @PostMapping("/profile/avatar")
    public ResponseEntity<Map<String, String>> uploadAvatar(
            @RequestParam("file") MultipartFile file) throws IOException {
        String email = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        Teacher teacher = teacherRepository.findByEmail(email).orElseThrow();
        String fileName = UUID.randomUUID() + "_" + file.getOriginalFilename();
        Path uploadDir = Path.of("uploads/avatars");
        Files.createDirectories(uploadDir);
        Files.copy(file.getInputStream(), uploadDir.resolve(fileName),
                StandardCopyOption.REPLACE_EXISTING);
        String avatarUrl = "/uploads/avatars/" + fileName;
        teacher.setAvatarUrl(avatarUrl);
        teacherRepository.save(teacher);
        return ResponseEntity.ok(Map.of("avatarUrl", avatarUrl));
    }
}