package in.dattadairy.api;

import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Role;
import in.dattadairy.repo.UserRepository;
import in.dattadairy.security.JwtService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

        private final UserRepository users;
        private final PasswordEncoder encoder;
        private final JwtService jwt;

        public AuthController(
                        UserRepository users,
                        PasswordEncoder encoder,
                        JwtService jwt) {
                this.users = users;
                this.encoder = encoder;
                this.jwt = jwt;
        }

        // Main Admin / Center Admin: Email + Password
        public record LoginRequest(
                        @Email @NotBlank String email,
                        @NotBlank String password) {
        }

        // Operator / Accountant: Username + 2 to 4 character password
        public record SubUserLoginRequest(
                        @NotBlank @Size(min = 3, max = 60) String username,

                        @NotBlank @Size(min = 2, max = 4, message = "Password must contain 2 to 4 characters") String password) {
        }

        @PostMapping("/login")
        public Map<String, Object> login(
                        @RequestBody @Valid LoginRequest request) {

                String email = request.email()
                                .trim()
                                .toLowerCase(Locale.ROOT);

                AppUser user = users.findByEmail(email)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.UNAUTHORIZED,
                                                "Invalid credentials"));

                if (!user.isActive()
                                || !encoder.matches(
                                                request.password(),
                                                user.getPasswordHash())) {

                        throw new ResponseStatusException(
                                        HttpStatus.UNAUTHORIZED,
                                        "Invalid credentials");
                }

                return createLoginResponse(user, user.getEmail());
        }

        // @PostMapping("/sub-user-login")
        // public Map<String, Object> subUserLogin(
        // @RequestBody @Valid SubUserLoginRequest request) {

        // String username = request.username()
        // .trim()
        // .toLowerCase(Locale.ROOT);

        // AppUser user = users.findByUsername(username)

        // .orElseThrow(() -> new ResponseStatusException(
        // HttpStatus.UNAUTHORIZED,
        // "Invalid username or password"));

        // boolean allowedRole = user.getRole() == Role.COLLECTION_OPERATOR
        // || user.getRole() == Role.ACCOUNTANT;

        // if (!user.isActive()
        // || !allowedRole
        // || user.getCenter() == null
        // || !user.getCenter().isActive()
        // || !encoder.matches(
        // request.password(),
        // user.getPasswordHash())) {

        // throw new ResponseStatusException(
        // HttpStatus.UNAUTHORIZED,
        // "Invalid username or password");
        // }

        // return createLoginResponse(user, user.getUsername());
        // }

        @PostMapping("/sub-user-login")
        public Map<String, Object> subUserLogin(
                        @RequestBody @Valid SubUserLoginRequest request) {

                String username = request.username()
                                .trim()
                                .toLowerCase(Locale.ROOT);

                AppUser user = users.findSubUserWithCenterByUsername(username)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.UNAUTHORIZED,
                                                "Invalid username or password"));

                boolean allowedRole = user.getRole() == Role.COLLECTION_OPERATOR
                                || user.getRole() == Role.ACCOUNTANT;

                if (!user.isActive()
                                || !allowedRole
                                || user.getCenter() == null
                                || !user.getCenter().isActive()
                                || !encoder.matches(
                                                request.password(),
                                                user.getPasswordHash())) {

                        throw new ResponseStatusException(
                                        HttpStatus.UNAUTHORIZED,
                                        "Invalid username or password");
                }

                return createLoginResponse(user, user.getUsername());
        }

        private Map<String, Object> createLoginResponse(
                        AppUser user,
                        String loginIdentity) {

                Map<String, Object> profile = new HashMap<>();

                profile.put("id", user.getId());
                profile.put("name", user.getFullName());
                profile.put("username", user.getUsername());
                profile.put("email", user.getEmail());
                profile.put("role", user.getRole().name());
                profile.put(
                                "centerId",
                                user.getCenter() == null
                                                ? null
                                                : user.getCenter().getId());

                Map<String, Object> response = new HashMap<>();

                response.put(
                                "token",
                                jwt.generate(
                                                loginIdentity,
                                                user.getRole().name(),
                                                user.getId()));

                response.put("user", profile);

                return response;
        }

        @GetMapping("/me")
        public Map<String, Object> me(
                        org.springframework.security.core.Authentication authentication) {

                AppUser user = users.findByUsernameOrEmail(
                                authentication.getName(),
                                authentication.getName())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.UNAUTHORIZED,
                                                "User not found"));

                Map<String, Object> result = new HashMap<>();

                result.put("id", user.getId());
                result.put("name", user.getFullName());
                result.put("username", user.getUsername());
                result.put("email", user.getEmail());
                result.put("role", user.getRole().name());
                result.put(
                                "centerId",
                                user.getCenter() == null
                                                ? null
                                                : user.getCenter().getId());

                return result;
        }
}