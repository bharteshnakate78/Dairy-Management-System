package in.dattadairy.api;

import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Role;
import in.dattadairy.repo.CenterRepository;
import in.dattadairy.repo.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {
    private final UserRepository users;
    private final CenterRepository centers;
    private final PasswordEncoder passwords;

    public AdminUserController(UserRepository users, CenterRepository centers, PasswordEncoder passwords) {
        this.users = users; this.centers = centers; this.passwords = passwords;
    }

    public record CreateUserRequest(@NotBlank String fullName, @Email @NotBlank String email,
                                    @NotBlank String password, @NotNull Role role, Long centerId) {}

    @GetMapping
    public List<Map<String,Object>> list() {
        return users.findAll().stream().map(u -> {
            Map<String,Object> row = new LinkedHashMap<>();
            row.put("id",u.getId()); row.put("fullName",u.getFullName()); row.put("email",u.getEmail());
            row.put("role",u.getRole()); row.put("centerId",u.getCenter()==null?null:u.getCenter().getId()); row.put("active",u.isActive());
            return row;
        }).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> create(@RequestBody @Valid CreateUserRequest request) {
        if (users.findByEmail(request.email()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email is already registered");
        if (request.role() == Role.SUPER_ADMIN && request.centerId() != null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Super Admin must not be assigned to a center");
        if (request.role() != Role.SUPER_ADMIN && request.centerId() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A center assignment is required for this role");
        var user = new AppUser(request.fullName().trim(), request.email().trim().toLowerCase(),
                passwords.encode(request.password()), request.role());
        if (request.centerId() != null) {
            var center = centers.findById(request.centerId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Center not found"));
            user.assignCenter(center);
        }
        user = users.save(user);
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("id",user.getId()); result.put("fullName",user.getFullName()); result.put("email",user.getEmail());
        result.put("role",user.getRole()); result.put("centerId",user.getCenter()==null?null:user.getCenter().getId());
        return result;
    }
}
