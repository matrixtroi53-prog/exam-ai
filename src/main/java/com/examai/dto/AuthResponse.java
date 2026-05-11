// AuthResponse.java
// AuthResponse.java
package com.examai.dto;

public record AuthResponse(
        String token,
        String fullName,
        String email,
        String avatarUrl
) {}