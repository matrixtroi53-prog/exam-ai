// LoginRequest.java
package com.examai.dto;
import jakarta.validation.constraints.*;
public record LoginRequest(
        @Email @NotBlank String email,
        @NotBlank String password
) {}