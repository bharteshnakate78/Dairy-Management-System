package in.dattadairy.security;

import in.dattadairy.domain.AppUser;
import in.dattadairy.repo.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
public class JwtFilter extends OncePerRequestFilter {

    private static final Logger log =
            LoggerFactory.getLogger(JwtFilter.class);

    private final JwtService jwt;
    private final UserRepository users;

    public JwtFilter(JwtService jwt, UserRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest req,
            HttpServletResponse res,
            FilterChain chain
    ) throws ServletException, IOException {

        String header = req.getHeader("Authorization");

        if (header == null || !header.startsWith("Bearer ")) {
            chain.doFilter(req, res);
            return;
        }

        try {
            String token = header.substring(7).trim();

            var claims = jwt.parse(token);
            String identity = claims.getSubject();

            if (identity == null || identity.isBlank()) {
                log.warn("JWT subject is missing for {}", req.getRequestURI());
                SecurityContextHolder.clearContext();
            } else {
                AppUser user = users
                        .findByUsernameOrEmail(identity, identity)
                        .orElse(null);

                if (user == null) {
                    log.warn("JWT user not found for {}", req.getRequestURI());
                    SecurityContextHolder.clearContext();

                } else if (!user.isActive()) {
                    log.warn("Inactive user attempted access: {}", user.getId());
                    SecurityContextHolder.clearContext();

                } else {
                    var authentication =
                            new UsernamePasswordAuthenticationToken(
                                    identity,
                                    null,
                                    List.of(
                                            new SimpleGrantedAuthority(
                                                    "ROLE_" + user.getRole().name()
                                            )
                                    )
                            );

                    authentication.setDetails(user.getId());

                    SecurityContextHolder.getContext()
                            .setAuthentication(authentication);
                }
            }

        } catch (Exception e) {
            log.warn(
                    "JWT authentication failed for {} {}: {}",
                    req.getMethod(),
                    req.getRequestURI(),
                    e.getMessage()
            );

            SecurityContextHolder.clearContext();
        }

        chain.doFilter(req, res);
    }
}