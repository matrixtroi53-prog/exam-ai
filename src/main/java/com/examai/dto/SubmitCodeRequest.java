// SubmitCodeRequest.java
package com.examai.dto;
import jakarta.validation.constraints.*;
import java.util.UUID;
public record SubmitCodeRequest(@NotNull UUID sessionId, @NotBlank String code) {}