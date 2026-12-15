
package in.dattadairy.api;

import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Center;
import in.dattadairy.domain.Role;
import in.dattadairy.repo.CenterRepository;
import in.dattadairy.repo.UserRepository;
import in.dattadairy.security.CenterAccessService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/centers")
public class CenterController {

    private final CenterRepository repo;
    private final CenterAccessService access;
    private final JdbcTemplate db;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    public CenterController(
            CenterRepository repo,
            CenterAccessService access,
            JdbcTemplate db,
            UserRepository users,
            PasswordEncoder passwordEncoder
    ) {
        this.repo = repo;
        this.access = access;
        this.db = db;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
    }

    public record CenterRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Pattern(regexp = "COLLECTION|SALES") String centerType,
            @Size(max = 255) String address
    ) {}

    public record CreateCenterAccountRequest(
            @NotBlank @Size(max = 120) String name,
            @Email @Size(max = 180) String email,
            @Pattern(
                regexp = "^[A-Za-z0-9._-]{3,60}$",
                message = "Username must be 3 to 60 characters and contain only letters, numbers, dot, underscore or hyphen"
            ) String username,
            @NotBlank String password,
            @NotNull Role role
    ) {}

    public record AccountStatusRequest(boolean active) {}

    // SUPER_ADMIN gets all centers.
    // Other users get only their assigned center.
    @GetMapping
    @Transactional(readOnly = true)
    public List<Map<String, Object>> all(
            org.springframework.security.core.Authentication auth
    ) {
        AppUser user = access.currentUser(auth);

        List<Center> centers;

        if (access.isSuperAdmin(user)) {
            centers = repo.findAll();
        } else if (user.getCenter() != null) {
            centers = List.of(user.getCenter());
        } else {
            centers = List.of();
        }

        return centers.stream()
                .map(this::toMap)
                .toList();
    }

    // CREATE CENTER
    @PostMapping
    @Transactional
    public Map<String, Object> create(
            @RequestBody @Valid CenterRequest r
    ) {
        Center c = repo.save(new Center(
                r.name().trim(),
                r.centerType().trim().toUpperCase(Locale.ROOT),
                clean(r.address())
        ));

        db.update(
                "insert ignore into dairy_companies(center_id,company_name,active) values (?,'Gokul',true)",
                c.getId()
        );

        db.update(
                "insert into accounting_accounts(center_id,account_code,account_name,account_group,normal_balance) values"
                        + "(?,'CASH','Cash in Hand','ASSET','DEBIT'),"
                        + "(?,'BANK','Bank Account','ASSET','DEBIT'),"
                        + "(?,'CUSTOMER_RECEIVABLE','Customer Receivable','ASSET','DEBIT'),"
                        + "(?,'FEED_RECEIVABLE','Feed Customer Receivable','ASSET','DEBIT'),"
                        + "(?,'MEMBER_PAYABLE','Milk Producer Payable','LIABILITY','CREDIT'),"
                        + "(?,'SUPPLIER_PAYABLE','Supplier Payable','LIABILITY','CREDIT'),"
                        + "(?,'SALARY_PAYABLE','Salary Payable','LIABILITY','CREDIT'),"
                        + "(?,'OWNER_CAPITAL','Owner Capital','EQUITY','CREDIT'),"
                        + "(?,'MILK_SALES','Milk Sales','INCOME','CREDIT'),"
                        + "(?,'FEED_SALES','Cattle Feed Sales','INCOME','CREDIT'),"
                        + "(?,'OTHER_INCOME','Other Income','INCOME','CREDIT'),"
                        + "(?,'MILK_PURCHASE','Milk Purchase','EXPENSE','DEBIT'),"
                        + "(?,'FEED_PURCHASE','Cattle Feed Purchase','EXPENSE','DEBIT'),"
                        + "(?,'SALARY_EXPENSE','Salary Expense','EXPENSE','DEBIT'),"
                        + "(?,'OPERATING_EXPENSE','Operating Expenses','EXPENSE','DEBIT'),"
                        + "(?,'DELIVERY_EXPENSE','Delivery Expenses','EXPENSE','DEBIT')",
                c.getId(), c.getId(), c.getId(), c.getId(),
                c.getId(), c.getId(), c.getId(), c.getId(),
                c.getId(), c.getId(), c.getId(), c.getId(),
                c.getId(), c.getId(), c.getId(), c.getId()
        );

        return toMap(c);
    }

    // UPDATE CENTER
    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> update(
            @PathVariable Long id,
            @RequestBody @Valid CenterRequest r
    ) {
        Center center = getCenter(id);

        if (!center.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Inactive center cannot be edited"
            );
        }

        center.updateDetails(
                r.name().trim(),
                r.centerType().trim().toUpperCase(Locale.ROOT),
                clean(r.address())
        );

        return toMap(repo.save(center));
    }

    // DEACTIVATE CENTER
    @DeleteMapping("/{id}")
    @Transactional
    public Map<String, Object> deactivate(@PathVariable Long id) {

        Center center = getCenter(id);
        center.setActive(false);
        repo.save(center);

        users.findAllByCenter_Id(id)
                .forEach(user -> user.setActive(false));

        Map<String, Object> result =
                new LinkedHashMap<>(toMap(center));

        result.put(
                "message",
                "Center deactivated. Existing records have been preserved."
        );

        return result;
    }

    // GET ALL USERS OF ONE CENTER
    @GetMapping("/{id}/accounts")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getCenterAccounts(
            @PathVariable Long id
    ) {
        getCenter(id);

        return users.findAllByCenter_Id(id)
                .stream()
                .sorted(Comparator.comparing(AppUser::getId))
                .map(this::accountToMap)
                .toList();
    }

    // CREATE CENTER ADMIN / OPERATOR / ACCOUNTANT
    @PostMapping("/{id}/accounts")
    @Transactional
    public Map<String, Object> createCenterAccount(
            @PathVariable Long id,
            @RequestBody @Valid CreateCenterAccountRequest request
    ) {
        Center center = getCenter(id);

        if (!center.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot create an account for an inactive center"
            );
        }

        Role role = request.role();

        if (role != Role.CENTER_ADMIN
                && role != Role.COLLECTION_OPERATOR
                && role != Role.ACCOUNTANT) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This role cannot be created from center accounts"
            );
        }

        String password = request.password();
        AppUser user;

        // CENTER ADMIN: Email + password
        if (role == Role.CENTER_ADMIN) {

            if (request.email() == null || request.email().isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Email is required for Center Admin"
                );
            }

            if (password.length() < 8 || password.length() > 72) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Center Admin password must contain 8 to 72 characters"
                );
            }

            String email = request.email()
                    .trim()
                    .toLowerCase(Locale.ROOT);

            if (users.findByEmail(email).isPresent()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This email is already registered"
                );
            }

            user = new AppUser(
                    request.name().trim(),
                    email,
                    passwordEncoder.encode(password),
                    role
            );

        } else {
            // OPERATOR / ACCOUNTANT: Username + 2 to 4 character password

            if (request.username() == null
                    || request.username().isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Username is required for Operator and Accountant"
                );
            }

            if (password.length() < 2 || password.length() > 4) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Password must contain 2 to 4 characters"
                );
            }

            String username = request.username()
                    .trim()
                    .toLowerCase(Locale.ROOT);

            if (users.findByUsername(username).isPresent()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "This username is already registered"
                );
            }

            user = new AppUser(
                    username,
                    passwordEncoder.encode(password),
                    role
            );

            user.setFullName(request.name().trim());
        }

        user.assignCenter(center);
        user = users.save(user);

        Map<String, Object> result = accountToMap(user);
        result.put(
                "message",
                "Center Sub User account created successfully"
        );

        return result;
    }

    // ACTIVATE / DEACTIVATE CENTER USER
    @PatchMapping("/{id}/accounts/{userId}/status")
    @Transactional
    public Map<String, Object> updateAccountStatus(
            @PathVariable Long id,
            @PathVariable Long userId,
            @RequestBody @Valid AccountStatusRequest request
    ) {
        Center center = getCenter(id);

        AppUser user = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));

        if (user.getCenter() == null
                || !user.getCenter().getId().equals(center.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "This user does not belong to this center"
            );
        }

        if (user.getRole() == Role.SUPER_ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Super Admin status cannot be changed here"
            );
        }

        if (request.active() && !center.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot activate a user of an inactive center"
            );
        }

        user.setActive(request.active());

        return accountToMap(users.save(user));
    }

    private Center getCenter(Long id) {
        return repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Center not found"
                ));
    }

    private Map<String, Object> accountToMap(AppUser user) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", user.getId());
        result.put("name", user.getFullName());
        result.put("username", user.getUsername());
        result.put("email", user.getEmail());
        result.put("role", user.getRole().name());
        result.put("active", user.isActive());

        if (user.getCenter() != null) {
            result.put("centerId", user.getCenter().getId());
            result.put("centerName", user.getCenter().getName());
        }

        return result;
    }

    private Map<String, Object> toMap(Center center) {

        List<AppUser> centerUsers =
                users.findAllByCenter_Id(center.getId());

        long activeAccounts = centerUsers.stream()
                .filter(AppUser::isActive)
                .count();

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", center.getId());
        result.put("name", center.getName());
        result.put("centerType", center.getCenterType());
        result.put("address", Objects.toString(center.getAddress(), ""));
        result.put("active", center.isActive());
        result.put("hasAccount", !centerUsers.isEmpty());
        result.put("accountCount", centerUsers.size());
        result.put("activeAccountCount", activeAccounts);

        return result;
    }

    private String clean(String value) {
        return value == null || value.isBlank()
                ? null
                : value.trim();
    }
}
