// CreateRoomRequest.java
package com.examai.dto;

import jakarta.validation.constraints.*;

import java.util.List;

public record CreateRoomRequest(

        @NotBlank(message = "Başlıq boş ola bilməz")
        String title,

        @NotBlank(message = "Dil seçilməlidir")
        String language,

        @NotBlank(message = "Qaydalar qeyd olunmalıdır")
        String rules,

        @NotBlank(message = "Qiymətləndirmə meyarları qeyd olunmalıdır")
        String criteria,

        // ✅ İndi:
        @Min(1) @Max(300)
        int durationMinutes,
        // FIX: @NotEmpty silindi — suallar məcburi deyil
        List<String> questions
) {}