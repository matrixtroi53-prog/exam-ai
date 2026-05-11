package com.examai.repository;

import com.examai.entity.StudentSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface StudentSessionRepository extends JpaRepository<StudentSession, UUID> {
    List<StudentSession> findByExamRoom_Id(UUID examRoomId);
    void deleteByExamRoom_Id(UUID examRoomId);
}