// JoinRoomRequest.java
package com.examai.dto;
import jakarta.validation.constraints.NotBlank;
public record JoinRoomRequest(@NotBlank String roomCode, @NotBlank String studentName) {}