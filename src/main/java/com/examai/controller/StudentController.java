package com.examai.controller;

import com.examai.dto.*;
import com.examai.service.StudentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/student")
@RequiredArgsConstructor
public class StudentController {

    private final StudentService studentService;

    @PostMapping("/join")
    public ResponseEntity<JoinRoomResponse> join(@Valid @RequestBody JoinRoomRequest request) {
        return ResponseEntity.ok(studentService.joinRoom(request));
    }

    @PostMapping("/submit")
    public ResponseEntity<Void> submit(@Valid @RequestBody SubmitCodeRequest request) {
        studentService.submitCode(request);
        return ResponseEntity.ok().build();
    }
    @GetMapping("/session/{sessionId}")
    public ResponseEntity<JoinRoomResponse> getSession(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(studentService.getSession(sessionId));
    }
}