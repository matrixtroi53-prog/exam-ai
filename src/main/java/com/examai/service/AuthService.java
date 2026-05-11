package com.examai.service;

import com.examai.dto.*;
import com.examai.entity.Teacher;
import com.examai.repository.TeacherRepository;
import com.examai.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final TeacherRepository teacherRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    @Value("${app.teacher-registration-code}")
    private String validTeacherCode;

    public AuthResponse register(RegisterRequest request) {
        if (!validTeacherCode.equals(request.teacherCode()))
            throw new IllegalArgumentException("Müəllim kodu yanlışdır!");

        if (teacherRepository.existsByEmail(request.email()))
            throw new IllegalStateException("Bu email artıq qeydiyyatdan keçib.");

        String fullName = request.firstName() + " " + request.lastName();

        Teacher teacher = Teacher.builder()
                .fullName(fullName)
                .email(request.email())
                .passwordHash(passwordEncoder.encode(request.password()))
                .build();

        teacherRepository.save(teacher);

        return new AuthResponse(
                jwtUtil.generateToken(teacher.getEmail(), "TEACHER"),
                teacher.getFullName(),
                teacher.getEmail(),
                teacher.getAvatarUrl()
        );
    }  // ← bu bağlanan } çatışmırdı

    public AuthResponse login(LoginRequest request) {
        Teacher teacher = teacherRepository.findByEmail(request.email())
                .orElseThrow(() -> new IllegalArgumentException("Email və ya şifrə yanlışdır."));

        if (!passwordEncoder.matches(request.password(), teacher.getPasswordHash()))
            throw new IllegalArgumentException("Email və ya şifrə yanlışdır.");

        return new AuthResponse(
                jwtUtil.generateToken(teacher.getEmail(), "TEACHER"),
                teacher.getFullName(),
                teacher.getEmail(),
                teacher.getAvatarUrl()
        );
    }
}