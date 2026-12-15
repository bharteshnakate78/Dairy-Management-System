
package in.dattadairy.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;

import java.util.Arrays;
import java.util.List;

@Configuration
public class SecurityConfig {

        @Bean
        PasswordEncoder passwordEncoder() {
                return new BCryptPasswordEncoder();
        }

        @Bean
        SecurityFilterChain filterChain(
                        HttpSecurity http,
                        JwtFilter jwt,
                        @Value("${app.cors.origins}") String origins) throws Exception {

                http.csrf(csrf -> csrf.disable())

                                .cors(cors -> cors.configurationSource(request -> {
                                        var config = new CorsConfiguration();

                                        config.setAllowedOrigins(
                                                        Arrays.stream(origins.split(","))
                                                                        .map(String::trim)
                                                                        .filter(s -> !s.isEmpty())
                                                                        .toList());

                                        config.setAllowedMethods(List.of(
                                                        "GET", "POST", "PUT", "PATCH",
                                                        "DELETE", "OPTIONS"));

                                        config.setAllowedHeaders(List.of(
                                                        "Authorization", "Content-Type"));

                                        config.setAllowCredentials(true);

                                        return config;
                                }))

                                .sessionManagement(session -> session.sessionCreationPolicy(
                                                SessionCreationPolicy.STATELESS))

                                .authorizeHttpRequests(auth -> auth

                                                // Public login endpoints
                                                .requestMatchers(
                                                                "/actuator/health",
                                                                "/api/auth/login",
                                                                "/api/auth/sub-user-login")
                                                .permitAll()

                                                // Super Admin APIs
                                                .requestMatchers("/api/admin/**")
                                                .hasRole("SUPER_ADMIN")

                                                // All authenticated users can request their permitted centers.
                                                // CenterController returns all centers only to SUPER_ADMIN.
                                                .requestMatchers(HttpMethod.GET, "/api/centers")
                                                .authenticated()

                                                // Center creation, update, deactivation and account management.
                                                .requestMatchers("/api/centers/**")
                                                .hasRole("SUPER_ADMIN")

                                                .requestMatchers(
                                                                HttpMethod.POST,
                                                                "/api/dairy-companies/companies/**",
                                                                "/api/dairy-companies/shipments/**",
                                                                "/api/dairy-companies/payments/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN",
                                                                "ACCOUNTANT")

                                                .requestMatchers(
                                                                HttpMethod.PUT,
                                                                "/api/dairy-companies/companies/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN")

                                                .requestMatchers(
                                                                HttpMethod.POST,
                                                                "/api/rate-chart/**",
                                                                "/api/members/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN")

                                                .requestMatchers(
                                                                "/api/delivery/**",
                                                                "/api/inventory/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN",
                                                                "ACCOUNTANT",
                                                                "COLLECTION_OPERATOR")

                                                .requestMatchers(
                                                                "/api/staff-finance/**",
                                                                "/api/accounting/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN",
                                                                "ACCOUNTANT")

                                                .requestMatchers("/api/settlements/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN",
                                                                "ACCOUNTANT")

                                                .requestMatchers(
                                                                HttpMethod.POST,
                                                                "/api/sales/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN",
                                                                "COLLECTION_OPERATOR",
                                                                "ACCOUNTANT")

                                                .requestMatchers(
                                                                HttpMethod.POST,
                                                                "/api/collections/**")
                                                .hasAnyRole(
                                                                "SUPER_ADMIN",
                                                                "CENTER_ADMIN",
                                                                "COLLECTION_OPERATOR")

                                                // All remaining APIs require authentication.
                                                .anyRequest().authenticated())

                                .addFilterBefore(
                                                jwt,
                                                UsernamePasswordAuthenticationFilter.class);

                return http.build();
        }
}
