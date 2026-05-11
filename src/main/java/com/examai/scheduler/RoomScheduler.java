package com.examai.scheduler;

import com.examai.entity.ExamRoom;
import com.examai.repository.ExamRoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class RoomScheduler {

    private final ExamRoomRepository examRoomRepository;

    // Hər 30 saniyədə bir yoxla
    @Scheduled(fixedDelay = 30000)
    public void autoCloseExpiredRooms() {
        List<ExamRoom> activeRooms = examRoomRepository.findByStatus(ExamRoom.Status.ACTIVE);

        for (ExamRoom room : activeRooms) {
            if (room.getActivatedAt() == null) continue;

            LocalDateTime closeTime = room.getActivatedAt()
                    .plusMinutes(room.getDurationMinutes());

            if (LocalDateTime.now().isAfter(closeTime)) {
                room.setStatus(ExamRoom.Status.CLOSED);
                examRoomRepository.save(room);
                log.info("Sinif avtomatik bağlandı: {} ({})", room.getTitle(), room.getRoomCode());
            }
        }
    }
}