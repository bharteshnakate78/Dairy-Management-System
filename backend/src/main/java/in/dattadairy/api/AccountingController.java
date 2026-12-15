package in.dattadairy.api;

import in.dattadairy.domain.AppUser;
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
@RequestMapping("/api/accounting")
public class AccountingController {
    private final JdbcTemplate db;
    private final CenterAccessService access;

    public AccountingController(JdbcTemplate db, CenterAccessService access) {
        this.db = db;
        this.access = access;
    }

    public record JournalLine(@NotBlank String accountCode,
            @NotNull @DecimalMin("0.00") BigDecimal debit,
            @NotNull @DecimalMin("0.00") BigDecimal credit,
            String narration) {
    }

    public record JournalRequest(@NotNull Long centerId, @NotNull LocalDate entryDate,
            @NotBlank String voucherType, @NotBlank String voucherNo,
            @NotBlank String description, List<@Valid JournalLine> lines) {
    }

    public record PaymentRequest(@NotNull Long centerId, @NotNull LocalDate paymentDate,
            @NotBlank String direction, @NotBlank String paymentMode,
            @NotBlank String counterAccountCode,
            @NotNull @DecimalMin(value = "0.01") BigDecimal amount,
            @NotBlank String narration, String referenceNo,
            String partyType, Long partyId) {
    }

    private AppUser user(Authentication auth) {
        return access.currentUser(auth);
    }

    private Long center(Authentication auth, Long requested) {
        return access.requireCenter(user(auth), requested);
    }

    private void validRange(LocalDate from, LocalDate to) {
        if (from == null || to == null || to.isBefore(from) || from.isBefore(LocalDate.of(2000, 1, 1)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid report date range");
    }

    @GetMapping("/accounts")
    public List<Map<String, Object>> accounts(@RequestParam(required = false) Long centerId, Authentication auth) {
        Long c = center(auth, centerId);
        return db.queryForList(
                "select id,center_id centerId,account_code accountCode,account_name accountName,account_group accountGroup,normal_balance normalBalance from accounting_accounts where center_id=? and active=true order by account_group,account_code",
                c);
    }

    @PostMapping("/journals")
    @Transactional
    public Map<String, Object> createJournal(@Valid @RequestBody JournalRequest r, Authentication auth) {
        AppUser u = user(auth);
        Long c = access.requireCenter(u, r.centerId());
        if (r.lines() == null || r.lines().size() < 2)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least two journal lines are required");
        BigDecimal debit = r.lines().stream().map(JournalLine::debit).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal credit = r.lines().stream().map(JournalLine::credit).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (debit.signum() <= 0 || debit.compareTo(credit) != 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Journal must have equal non-zero debit and credit totals");
        String voucher = r.voucherNo().trim();
        if (db.queryForObject("select count(*) from journal_entries where center_id=? and voucher_no=?", Integer.class,
                c, voucher) > 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Voucher number already exists in this center");
        Long journalId;
        try {
            db.update(
                    "insert into journal_entries(center_id,entry_date,voucher_type,voucher_no,description,source_module,created_by) values(?,?,?,?,?,'MANUAL',?)",
                    c, r.entryDate(), r.voucherType().trim().toUpperCase(Locale.ROOT), voucher, r.description().trim(),
                    u.getId());
            journalId = db.queryForObject("select last_insert_id()", Long.class);
        } catch (org.springframework.dao.DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Voucher number already exists", ex);
        }
        for (JournalLine line : r.lines()) {
            if ((line.debit().signum() > 0) == (line.credit().signum() > 0))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Each line must contain either debit or credit, not both");
            Long accountId = db.query(
                    "select id from accounting_accounts where center_id=? and account_code=? and active=true",
                    rs -> rs.next() ? rs.getLong(1) : null, c, line.accountCode().trim().toUpperCase(Locale.ROOT));
            if (accountId == null)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Unknown account code: " + line.accountCode());
            db.update("insert into journal_lines(journal_entry_id,account_id,debit,credit,narration) values(?,?,?,?,?)",
                    journalId, accountId, line.debit(), line.credit(), line.narration());
        }
        return journal(journalId);
    }

    @PostMapping("/payments")
    @Transactional
    public Map<String, Object> postPayment(@Valid @RequestBody PaymentRequest r, Authentication auth) {
        AppUser u = user(auth);
        Long c = access.requireCenter(u, r.centerId());
        String direction = r.direction().trim().toUpperCase(Locale.ROOT);
        String mode = r.paymentMode().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("RECEIPT", "PAYMENT").contains(direction))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "direction must be RECEIPT or PAYMENT");
        if (!Set.of("CASH", "BANK", "UPI", "CHEQUE").contains(mode))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid payment mode");
        String sourceCode = (mode.equals("CASH") ? "CASH" : "BANK");
        String counter = r.counterAccountCode().trim().toUpperCase(Locale.ROOT);
        Long sourceId = accountId(c, sourceCode);
        Long counterId = accountId(c, counter);
        if (sourceId.equals(counterId))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Source and counter accounts must differ");
        String voucher = "PAY-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        db.update(
                "insert into journal_entries(center_id,entry_date,voucher_type,voucher_no,description,source_module,created_by) values(?,?,?,?,?,'PAYMENT',?)",
                c, r.paymentDate(), direction, voucher, r.narration(), u.getId());
        Long jid = db.queryForObject("select last_insert_id()", Long.class);
        boolean receipt = direction.equals("RECEIPT");
        db.update("insert into journal_lines(journal_entry_id,account_id,debit,credit,narration) values(?,?,?,?,?)",
                jid, receipt ? sourceId : counterId, receipt ? r.amount() : r.amount(), BigDecimal.ZERO, r.narration());
        db.update("insert into journal_lines(journal_entry_id,account_id,debit,credit,narration) values(?,?,?,?,?)",
                jid, receipt ? counterId : sourceId, BigDecimal.ZERO, r.amount(), r.narration());
        if (r.partyType() != null && !r.partyType().isBlank() && r.partyId() != null) {
            String partyType = r.partyType().trim().toUpperCase(Locale.ROOT);
            if (!Set.of("MEMBER", "CUSTOMER", "FEED_PARTY", "EMPLOYEE").contains(partyType))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid partyType");
            db.update(
                    "insert into party_ledger_entries(center_id,party_type,party_id,entry_date,reference_type,reference_id,debit,credit,narration,journal_entry_id) values(?,?,?,?,?,?,?,?,?,?)",
                    c, partyType, r.partyId(), r.paymentDate(), direction, jid,
                    receipt ? BigDecimal.ZERO : r.amount(), receipt ? r.amount() : BigDecimal.ZERO, r.narration(), jid);
        }
        return journal(jid);
    }

    private Long accountId(Long centerId, String code) {
        List<Long> ids = db.query(
                "select id from accounting_accounts where center_id=? and account_code=? and active=true",
                (rs, n) -> rs.getLong(1), centerId, code);
        if (ids.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account not configured: " + code);
        return ids.get(0);
    }

    @GetMapping("/journals")
    public List<Map<String, Object>> journals(@RequestParam(required = false) Long centerId,
            @RequestParam LocalDate from, @RequestParam LocalDate to, Authentication auth) {
        validRange(from, to);
        Long c = center(auth, centerId);
        return db.queryForList(
                "select j.id,j.center_id centerId,j.entry_date entryDate,j.voucher_type voucherType,j.voucher_no voucherNo,j.description,j.source_module sourceModule,coalesce(sum(l.debit),0) totalDebit,coalesce(sum(l.credit),0) totalCredit from journal_entries j join journal_lines l on l.journal_entry_id=j.id where j.center_id=? and j.entry_date between ? and ? group by j.id order by j.entry_date desc,j.id desc",
                c, from, to);
    }

    @GetMapping("/party-ledger")
    public Map<String, Object> partyLedger(@RequestParam Long centerId, @RequestParam String partyType,
            @RequestParam Long partyId, @RequestParam LocalDate from, @RequestParam LocalDate to, Authentication auth) {
        validRange(from, to);
        Long c = center(auth, centerId);
        String type = partyType.toUpperCase(Locale.ROOT);
        if (!Set.of("MEMBER", "CUSTOMER", "FEED_PARTY", "EMPLOYEE").contains(type))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid partyType");
        List<Map<String, Object>> rows = db.queryForList(
                "select entry_date entryDate,reference_type referenceType,reference_id referenceId,debit,credit,narration from party_ledger_entries where center_id=? and party_type=? and party_id=? and entry_date between ? and ? order by entry_date,id",
                c, type, partyId, from, to);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("centerId", c);
        result.put("partyType", type);
        result.put("partyId", partyId);
        result.put("entries", rows);
        result.put("totalDebit", db.queryForObject(
                "select coalesce(sum(debit),0) from party_ledger_entries where center_id=? and party_type=? and party_id=? and entry_date between ? and ?",
                BigDecimal.class, c, type, partyId, from, to));
        result.put("totalCredit", db.queryForObject(
                "select coalesce(sum(credit),0) from party_ledger_entries where center_id=? and party_type=? and party_id=? and entry_date between ? and ?",
                BigDecimal.class, c, type, partyId, from, to));
        return result;
    }

    @GetMapping("/trial-balance")
    public List<Map<String, Object>> trialBalance(@RequestParam(required = false) Long centerId,
            @RequestParam LocalDate from, @RequestParam LocalDate to, Authentication auth) {
        validRange(from, to);
        Long c = center(auth, centerId);
        return db.queryForList(
                "select a.account_code accountCode,a.account_name accountName,a.account_group accountGroup,coalesce(sum(case when j.id is not null then l.debit else 0 end),0) debit,coalesce(sum(case when j.id is not null then l.credit else 0 end),0) credit from accounting_accounts a left join journal_lines l on l.account_id=a.id left join journal_entries j on j.id=l.journal_entry_id and j.entry_date between ? and ? where a.center_id=? and a.active=true group by a.id order by a.account_group,a.account_code",
                from, to, c);
    }

    @GetMapping("/profit-loss")
    public Map<String, Object> profitLoss(@RequestParam(required = false) Long centerId, @RequestParam LocalDate from,
            @RequestParam LocalDate to, Authentication auth) {
        validRange(from, to);
        Long c = center(auth, centerId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("centerId", c);
        out.put("from", from);
        out.put("to", to);
        out.put("income", sumByGroup(c, from, to, "INCOME"));
        out.put("expenses", sumByGroup(c, from, to, "EXPENSE"));
        BigDecimal income = (BigDecimal) out.get("income"), expenses = (BigDecimal) out.get("expenses");
        out.put("netProfit", income.subtract(expenses));
        return out;
    }

    @GetMapping("/super-admin/consolidated")
    public Map<String, Object> consolidated(@RequestParam LocalDate from, @RequestParam LocalDate to,
            Authentication auth) {
        AppUser u = user(auth);
        if (!access.isSuperAdmin(u))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Super Admin access required");
        validRange(from, to);
        List<Map<String, Object>> centers = db.queryForList(
                "select c.id centerId,c.name centerName,c.center_type centerType,coalesce(sum(case when j.id is not null and a.account_group='INCOME' then l.credit-l.debit else 0 end),0) income,coalesce(sum(case when j.id is not null and a.account_group='EXPENSE' then l.debit-l.credit else 0 end),0) expenses from centers c left join accounting_accounts a on a.center_id=c.id left join journal_lines l on l.account_id=a.id left join journal_entries j on j.id=l.journal_entry_id and j.entry_date between ? and ? group by c.id order by c.name",
                from, to);
        BigDecimal income = BigDecimal.ZERO, expenses = BigDecimal.ZERO;
        for (Map<String, Object> row : centers) {
            income = income.add(new BigDecimal(row.get("income").toString()));
            expenses = expenses.add(new BigDecimal(row.get("expenses").toString()));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("from", from);
        out.put("to", to);
        out.put("centers", centers);
        out.put("totalIncome", income);
        out.put("totalExpenses", expenses);
        out.put("netProfit", income.subtract(expenses));
        return out;
    }

    private BigDecimal sumByGroup(Long center, LocalDate from, LocalDate to, String group) {
        return db.queryForObject(
                "select coalesce(sum(case when a.account_group='INCOME' then l.credit-l.debit else l.debit-l.credit end),0) from accounting_accounts a join journal_lines l on l.account_id=a.id join journal_entries j on j.id=l.journal_entry_id where a.center_id=? and a.account_group=? and j.entry_date between ? and ?",
                BigDecimal.class, center, group, from, to);
    }

    private Map<String, Object> journal(Long id) {
        Map<String, Object> h = db.queryForMap(
                "select id,center_id centerId,entry_date entryDate,voucher_type voucherType,voucher_no voucherNo,description from journal_entries where id=?",
                id);
        h.put("lines", db.queryForList(
                "select a.account_code accountCode,a.account_name accountName,l.debit,l.credit,l.narration from journal_lines l join accounting_accounts a on a.id=l.account_id where l.journal_entry_id=? order by l.id",
                id));
        return h;
    }
}
