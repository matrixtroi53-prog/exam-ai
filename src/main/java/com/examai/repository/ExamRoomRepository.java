package com.examai.repository;
import com.examai.entity.ExamRoom;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
public interface ExamRoomRepository extends JpaRepository<ExamRoom, UUID> {
    Optional<ExamRoom> findByRoomCode(String roomCode);
    List<ExamRoom> findByTeacherId(UUID teacherId);
    boolean existsByRoomCode(String roomCode);
    List<ExamRoom> findByStatus(ExamRoom.Status status); // ← bunu əlavə et
}