package in.dattadairy.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey key;
    private final long expiry;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expiry
    ) {
        if (secret == null ||
                secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                    "JWT_SECRET must be at least 32 bytes"
            );
        }

        if (expiry <= 0) {
            throw new IllegalStateException(
                    "JWT expiration must be greater than zero"
            );
        }

        this.key = Keys.hmacShaKeyFor(
                secret.getBytes(StandardCharsets.UTF_8)
        );

        this.expiry = expiry;
    }

    public String generate(String identity, String role, Long id) {

        if (identity == null || identity.isBlank()) {
            throw new IllegalArgumentException("JWT identity is required");
        }

        if (role == null || role.isBlank()) {
            throw new IllegalArgumentException("JWT role is required");
        }

        if (id == null) {
            throw new IllegalArgumentException("JWT user ID is required");
        }

        Date now = new Date();
        Date expiration = new Date(now.getTime() + expiry);

        return Jwts.builder()
                .subject(identity)
                .claim("role", role)
                .claim("uid", id)
                .issuedAt(now)
                .expiration(expiration)
                .signWith(key)
                .compact();
    }

    public Claims parse(String token) {

        if (token == null || token.isBlank()) {
            throw new IllegalArgumentException("JWT token is required");
        }

        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isTokenValid(String token) {
        try {
            Claims claims = parse(token);

            return claims.getSubject() != null
                    && !claims.getSubject().isBlank()
                    && claims.getExpiration() != null
                    && claims.getExpiration().after(new Date());

        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}