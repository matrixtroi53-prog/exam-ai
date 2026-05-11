package com.examai.repository;

import com.examai.entity.StudentWork;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface StudentWorkRepository extends JpaRepository<StudentWork, UUID> {
    Optional<StudentWork> findBySessionId(UUID sessionId);
    void deleteBySession_ExamRoom_Id(UUID examRoomId);
}