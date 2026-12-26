package com.stockview.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.util.Date;
import java.util.Map;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private final SecretKey key;

    public JwtService(@Value("${app.jwt.secret}") String secret) {
        try {
            this.key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("JWT_SECRET must be a base64-encoded key of at least 32 bytes");
        }
    }

    public String createToken(String userId) {
        var now = new Date();
        return Jwts.builder()
                .claim("user", Map.of("id", userId))
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 5L * 24 * 60 * 60 * 1000))
                .signWith(key)
                .compact();
    }

    public String getUserId(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        Object userClaim = claims.get("user");
        if (!(userClaim instanceof Map<?, ?> user) || !(user.get("id") instanceof String userId)) {
            throw new IllegalArgumentException("Invalid token");
        }
        return userId;
    }
}
