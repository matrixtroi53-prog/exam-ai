// RegisterRequest.java
package com.examai.dto;

import jakarta.validation.constraints.*;

public record RegisterRequest(
        @NotBlank String firstName,
        @NotBlank String lastName,
        @Email @NotBlank String email,
        @Size(min = 6) String password,
        String teacherCode  // müəllim deyilsə null ola bilər
) {}