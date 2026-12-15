package in.dattadairy.api;

import in.dattadairy.security.CenterAccessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/staff-finance")
public class StaffFinanceController {
    private final JdbcTemplate db;
    private final CenterAccessService access;

    public StaffFinanceController(JdbcTemplate db, CenterAccessService access) {
        this.db = db;
        this.access = access;
    }

    public record EmployeeRequest(@NotNull Long centerId, @NotBlank String employeeCode, @NotBlank String fullName,
            String mobile, @NotBlank String jobTitle, @NotNull LocalDate joiningDate,
            @NotNull @DecimalMin("0.00") BigDecimal monthlySalary) {
    }

    public record AttendanceRequest(@NotNull Long centerId, @NotNull Long employeeId,
            @NotNull LocalDate attendanceDate, @NotBlank String status, String note) {
    }

    public record SalaryRequest(@NotNull Long centerId, @NotNull Long employeeId, @NotBlank String salaryMonth,
            @NotNull @DecimalMin("0.00") BigDecimal basicAmount, @NotNull @DecimalMin("0.00") BigDecimal additions,
            @NotNull @DecimalMin("0.00") BigDecimal deductions, @NotNull @DecimalMin("0.00") BigDecimal advanceRecovery,
            @NotNull @DecimalMin("0.00") BigDecimal paidAmount, LocalDate paymentDate, String paymentMode,
            String note) {
    }

    public record ExpenseRequest(@NotNull Long centerId, @NotNull LocalDate expenseDate, @NotBlank String category,
            @NotBlank String description, @NotNull @DecimalMin(value = "0.01") BigDecimal amount,
            @NotBlank String paymentMode, String referenceNo) {
    }

    public record CashRequest(@NotNull Long centerId, @NotNull LocalDate transactionDate,
            @NotBlank String accountType, @NotBlank String direction, @NotBlank String category,
            @NotBlank String description, @NotNull @DecimalMin(value = "0.01") BigDecimal amount,
            @NotBlank String paymentMode, String referenceNo) {
    }

    private Long center(Authentication auth, Long requested) {
        return access.requireCenter(access.currentUser(auth), requested);
    }

    private void employeeExists(Long employeeId, Long centerId) {
        Integer n = db.queryForObject("select count(*) from employees where id=? and center_id=? and active=true",
                Integer.class, employeeId, centerId);
        if (n == null || n == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Active employee not found in this center");
    }

    @PostMapping("/employees")
    public Map<String, Object> addEmployee(@Valid @RequestBody EmployeeRequest r, Authentication auth) {
        Long c = center(auth, r.centerId());
        db.update(
                "insert into employees(center_id,employee_code,full_name,mobile,job_title,joining_date,monthly_salary) values(?,?,?,?,?,?,?)",
                c, r.employeeCode().trim(), r.fullName().trim(), r.mobile(), r.jobTitle().trim(), r.joiningDate(),
                r.monthlySalary());
        return employee(db.queryForMap("select * from employees where id=last_insert_id()"));
    }

    @GetMapping("/employees")
    public List<Map<String, Object>> employees(@RequestParam(required = false) Long centerId, Authentication auth) {
        Long c = center(auth, centerId);
        return db.queryForList("select * from employees where center_id=? order by active desc,full_name", c).stream()
                .map(this::employee).toList();
    }

    @PutMapping("/employees/{id}/status")
    public Map<String, Object> employeeStatus(@PathVariable Long id, @RequestParam Long centerId,
            @RequestParam boolean active, Authentication auth) {
        Long c = center(auth, centerId);
        int n = db.update("update employees set active=? where id=? and center_id=?", active, id, c);
        if (n == 0)
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found");
        return employee(db.queryForMap("select * from employees where id=?", id));
    }

    @PostMapping("/attendance")
    public Map<String, Object> attendance(@Valid @RequestBody AttendanceRequest r, Authentication auth) {
        Long c = center(auth, r.centerId());
        employeeExists(r.employeeId(), c);
        String status = r.status().toUpperCase(Locale.ROOT);
        if (!Set.of("PRESENT", "ABSENT", "HALF_DAY", "LEAVE").contains(status))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid attendance status");
        db.update(
                "insert into employee_attendance(center_id,employee_id,attendance_date,status,note) values(?,?,?,?,?) on duplicate key update status=values(status),note=values(note)",
                c, r.employeeId(), r.attendanceDate(), status, r.note());
        return db.queryForMap(
                "select a.*,e.full_name employee_name from employee_attendance a join employees e on e.id=a.employee_id where a.employee_id=? and a.attendance_date=?",
                r.employeeId(), r.attendanceDate());
    }

    @GetMapping("/attendance")
    public List<Map<String, Object>> attendance(@RequestParam Long centerId, @RequestParam LocalDate from,
            @RequestParam LocalDate to, Authentication auth) {
        Long c = center(auth, centerId);
        if (to.isBefore(from))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid date range");
        return db.queryForList(
                "select a.*,e.employee_code,e.full_name employee_name from employee_attendance a join employees e on e.id=a.employee_id where a.center_id=? and a.attendance_date between ? and ? order by a.attendance_date desc,e.full_name",
                c, from, to);
    }

    @PostMapping("/salary")
    @Transactional
    public Map<String, Object> salary(@Valid @RequestBody SalaryRequest r, Authentication auth) {
        Long c = center(auth, r.centerId());
        employeeExists(r.employeeId(), c);
        if (!r.salaryMonth().matches("\\d{4}-(0[1-9]|1[0-2])"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "salaryMonth must be YYYY-MM");
        BigDecimal net = r.basicAmount().add(r.additions()).subtract(r.deductions()).subtract(r.advanceRecovery());
        if (net.signum() < 0 || r.paidAmount().compareTo(net) > 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid net or paid amount");
        db.update(
                "insert into salary_payments(center_id,employee_id,salary_month,basic_amount,additions,deductions,advance_recovery,net_amount,paid_amount,payment_date,payment_mode,note) values(?,?,?,?,?,?,?,?,?,?,?,?) on duplicate key update basic_amount=values(basic_amount),additions=values(additions),deductions=values(deductions),advance_recovery=values(advance_recovery),net_amount=values(net_amount),paid_amount=values(paid_amount),payment_date=values(payment_date),payment_mode=values(payment_mode),note=values(note)",
                c, r.employeeId(), r.salaryMonth(), r.basicAmount(), r.additions(), r.deductions(), r.advanceRecovery(),
                net, r.paidAmount(), r.paymentDate(), r.paymentMode(), r.note());
        return db.queryForMap(
                "select s.*,e.full_name employee_name from salary_payments s join employees e on e.id=s.employee_id where s.employee_id=? and s.salary_month=?",
                r.employeeId(), r.salaryMonth());
    }

    @GetMapping("/salary")
    public List<Map<String, Object>> salaries(@RequestParam Long centerId, @RequestParam(required = false) String month,
            Authentication auth) {
        Long c = center(auth, centerId);
        if (month != null)
            return db.queryForList(
                    "select s.*,e.employee_code,e.full_name employee_name from salary_payments s join employees e on e.id=s.employee_id where s.center_id=? and s.salary_month=? order by e.full_name",
                    c, month);
        return db.queryForList(
                "select s.*,e.employee_code,e.full_name employee_name from salary_payments s join employees e on e.id=s.employee_id where s.center_id=? order by s.salary_month desc,e.full_name",
                c);
    }

    @PostMapping("/expenses")
    public Map<String, Object> expense(@Valid @RequestBody ExpenseRequest r, Authentication auth) {
        Long c = center(auth, r.centerId());
        db.update(
                "insert into dairy_expenses(center_id,expense_date,category,description,amount,payment_mode,reference_no) values(?,?,?,?,?,?,?)",
                c, r.expenseDate(), r.category(), r.description(), r.amount(), r.paymentMode(), r.referenceNo());
        return db.queryForMap("select * from dairy_expenses where id=last_insert_id()");
    }

    @GetMapping("/expenses")
    public List<Map<String, Object>> expenses(@RequestParam Long centerId, @RequestParam LocalDate from,
            @RequestParam LocalDate to, Authentication auth) {
        Long c = center(auth, centerId);
        if (to.isBefore(from))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid date range");
        return db.queryForList(
                "select * from dairy_expenses where center_id=? and expense_date between ? and ? order by expense_date desc,id desc",
                c, from, to);
    }

    @PostMapping("/cashbook")
    public Map<String, Object> cashbook(@Valid @RequestBody CashRequest r, Authentication auth) {
        Long c = center(auth, r.centerId());
        String account = r.accountType().toUpperCase(Locale.ROOT), direction = r.direction().toUpperCase(Locale.ROOT),
                mode = r.paymentMode().toUpperCase(Locale.ROOT);
        if (!Set.of("CASH", "BANK").contains(account) || !Set.of("IN", "OUT").contains(direction)
                || !Set.of("CASH", "UPI", "BANK", "CHEQUE").contains(mode))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Invalid cashbook account, direction or payment mode");
        db.update(
                "insert into cashbook_transactions(center_id,transaction_date,account_type,direction,category,description,amount,payment_mode,reference_no) values(?,?,?,?,?,?,?,?,?)",
                c, r.transactionDate(), account, direction, r.category(), r.description(), r.amount(), mode,
                r.referenceNo());
        return db.queryForMap("select * from cashbook_transactions where id=last_insert_id()");
    }

    @GetMapping("/cashbook")
    public List<Map<String, Object>> cashbook(@RequestParam Long centerId, @RequestParam LocalDate from,
            @RequestParam LocalDate to, Authentication auth) {
        Long c = center(auth, centerId);
        if (to.isBefore(from))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid date range");
        return db.queryForList(
                "select * from cashbook_transactions where center_id=? and transaction_date between ? and ? order by transaction_date desc,id desc",
                c, from, to);
    }

    @GetMapping("/summary")
    public Map<String, Object> summary(@RequestParam Long centerId, @RequestParam LocalDate from,
            @RequestParam LocalDate to, Authentication auth) {
        Long c = center(auth, centerId);
        if (to.isBefore(from))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid date range");
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("salaryNet", scalar(
                "select coalesce(sum(net_amount),0) from salary_payments where center_id=? and salary_month between ? and ?",
                c, from.toString().substring(0, 7), to.toString().substring(0, 7)));
        out.put("salaryPaid", scalar(
                "select coalesce(sum(paid_amount),0) from salary_payments where center_id=? and salary_month between ? and ?",
                c, from.toString().substring(0, 7), to.toString().substring(0, 7)));
        out.put("expenses", scalar(
                "select coalesce(sum(amount),0) from dairy_expenses where center_id=? and expense_date between ? and ?",
                c, from, to));
        out.put("cashIn", scalar(
                "select coalesce(sum(amount),0) from cashbook_transactions where center_id=? and transaction_date between ? and ? and direction='IN'",
                c, from, to));
        out.put("cashOut", scalar(
                "select coalesce(sum(amount),0) from cashbook_transactions where center_id=? and transaction_date between ? and ? and direction='OUT'",
                c, from, to));
        return out;
    }

    private Object scalar(String sql, Object... args) {
        return db.queryForObject(sql, Object.class, args);
    }

    private Map<String, Object> employee(Map<String, Object> x) {
        Map<String, Object> m = new LinkedHashMap<>(x);
        m.put("centerId", m.remove("center_id"));
        m.put("employeeCode", m.remove("employee_code"));
        m.put("fullName", m.remove("full_name"));
        m.put("jobTitle", m.remove("job_title"));
        m.put("joiningDate", m.remove("joining_date"));
        m.put("monthlySalary", m.remove("monthly_salary"));
        return m;
    }
}
