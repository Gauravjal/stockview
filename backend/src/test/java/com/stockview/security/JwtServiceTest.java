package com.stockview.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class JwtServiceTest {
    private final JwtService jwtService = new JwtService(
            Base64.getEncoder().encodeToString(new byte[32]));

    @Test
    void signsAndValidatesTheUserClaim() {
        String token = jwtService.createToken("user-123");

        assertEquals("user-123", jwtService.getUserId(token));
    }

    @Test
    void rejectsTamperedTokens() {
        String token = jwtService.createToken("user-123");
        String tampered = token.substring(0, token.lastIndexOf('.') + 1) + "invalid";

        assertThrows(RuntimeException.class, () -> jwtService.getUserId(tampered));
    }
}
