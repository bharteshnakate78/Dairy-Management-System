
package in.dattadairy.api;

import in.dattadairy.domain.AdvanceAccountTransaction;
import in.dattadairy.domain.AdvanceAccountTransaction.TransactionType;
import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Center;
import in.dattadairy.domain.Member;
import in.dattadairy.repo.AdvanceAccountTransactionRepository;
import in.dattadairy.repo.CenterRepository;
import in.dattadairy.repo.MemberRepository;
import in.dattadairy.security.CenterAccessService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/advances")
public class AdvanceController {

    private final AdvanceAccountTransactionRepository transactions;
    private final MemberRepository members;
    private final CenterRepository centers;
    private final CenterAccessService access;

    public AdvanceController(
            AdvanceAccountTransactionRepository transactions,
            MemberRepository members,
            CenterRepository centers,
            CenterAccessService access) {

        this.transactions = transactions;
        this.members = members;
        this.centers = centers;
        this.access = access;
    }

    public record AdvanceRequest(
            Long centerId,
            Long memberId,
            BigDecimal amount,
            LocalDate transactionDate,
            String note) {
    }

    private void validateAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Amount must be greater than zero");
        }
    }

    private Center lockCenter(Long centerId) {
        return centers.findLockedById(centerId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Center not found"));
    }

    private Member validateMember(
            Long memberId,
            Long centerId) {

        Member member = members.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found"));

        if (member.getCenter() == null
                || !centerId.equals(member.getCenter().getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Member does not belong to this center");
        }

        return member;
    }

    private BigDecimal calculateOutstanding(
            Long centerId,
            Long memberId) {

        List<AdvanceAccountTransaction> rows =
                transactions.findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
                        centerId, memberId);

        BigDecimal balance = BigDecimal.ZERO;

        for (AdvanceAccountTransaction row : rows) {
            BigDecimal amount = row.getAmount();

            switch (row.getTransactionType()) {
                case ADVANCE_GIVEN, ADJUSTMENT_DEBIT ->
                    balance = balance.add(amount);

                case CASH_RECOVERY,
                     MILK_SETTLEMENT_DEDUCTION,
                     ADJUSTMENT_CREDIT ->
                    balance = balance.subtract(amount);
            }
        }

        return balance.max(BigDecimal.ZERO);
    }

    private Map<String, Object> response(
            String message,
            AdvanceAccountTransaction transaction,
            BigDecimal outstanding) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("message", message);
        result.put("transactionId", transaction.getId());
        result.put("memberId", transaction.getMember().getId());
        result.put("transactionType",
                transaction.getTransactionType().name());
        result.put("amount", transaction.getAmount());
        result.put("transactionDate", transaction.getTransactionDate());
        result.put("note", transaction.getNote());
        result.put("outstandingBalance", outstanding);

        return result;
    }

    @PostMapping("/give")
    @Transactional
    public Map<String, Object> giveAdvance(
            @RequestBody AdvanceRequest request,
            Authentication authentication) {

        if (request == null || request.memberId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Member is required");
        }

        validateAmount(request.amount());

        AppUser user = access.currentUser(authentication);

        Long centerId = access.requireCenter(
                user, request.centerId());

        Center center = lockCenter(centerId);

        Member member = validateMember(
                request.memberId(), centerId);

        if (!member.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot give advance to an inactive member");
        }

        LocalDate date = request.transactionDate() != null
                ? request.transactionDate()
                : LocalDate.now();

        AdvanceAccountTransaction transaction =
                new AdvanceAccountTransaction(
                        center,
                        member,
                        null,
                        TransactionType.ADVANCE_GIVEN,
                        request.amount(),
                        date,
                        request.note(),
                        user.getId());

        transactions.saveAndFlush(transaction);

        BigDecimal outstanding =
                calculateOutstanding(centerId, member.getId());

        return response(
                "Advance given successfully",
                transaction,
                outstanding);
    }

    @PostMapping("/recover")
    @Transactional
    public Map<String, Object> recoverAdvance(
            @RequestBody AdvanceRequest request,
            Authentication authentication) {

        if (request == null || request.memberId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Member is required");
        }

        validateAmount(request.amount());

        AppUser user = access.currentUser(authentication);

        Long centerId = access.requireCenter(
                user, request.centerId());

        Center center = lockCenter(centerId);

        Member member = validateMember(
                request.memberId(), centerId);

        BigDecimal outstanding =
                calculateOutstanding(centerId, member.getId());

        if (request.amount().compareTo(outstanding) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Recovery amount cannot exceed outstanding advance: "
                            + outstanding);
        }

        LocalDate date = request.transactionDate() != null
                ? request.transactionDate()
                : LocalDate.now();

        AdvanceAccountTransaction transaction =
                new AdvanceAccountTransaction(
                        center,
                        member,
                        null,
                        TransactionType.CASH_RECOVERY,
                        request.amount(),
                        date,
                        request.note(),
                        user.getId());

        transactions.saveAndFlush(transaction);

        BigDecimal newOutstanding =
                calculateOutstanding(centerId, member.getId());

        return response(
                "Advance recovery recorded successfully",
                transaction,
                newOutstanding);
    }

    @GetMapping("/balance")
    @Transactional(readOnly = true)
    public Map<String, Object> getBalance(
            @RequestParam Long centerId,
            @RequestParam Long memberId,
            Authentication authentication) {

        AppUser user = access.currentUser(authentication);

        Long authorizedCenterId =
                access.requireCenter(user, centerId);

        Member member = validateMember(
                memberId, authorizedCenterId);

        BigDecimal outstanding =
                calculateOutstanding(
                        authorizedCenterId, memberId);

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("centerId", authorizedCenterId);
        result.put("memberId", member.getId());
        result.put("memberName", member.getFullName());
        result.put("outstandingBalance", outstanding);

        return result;
    }

    @GetMapping("/transactions")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> getTransactions(
            @RequestParam Long centerId,
            @RequestParam Long memberId,
            Authentication authentication) {

        AppUser user = access.currentUser(authentication);

        Long authorizedCenterId =
                access.requireCenter(user, centerId);

        validateMember(memberId, authorizedCenterId);

        return transactions
                .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
                        authorizedCenterId, memberId)
                .stream()
                .map(row -> {
                    Map<String, Object> item =
                            new LinkedHashMap<>();

                    item.put("id", row.getId());
                    item.put("transactionType",
                            row.getTransactionType().name());
                    item.put("amount", row.getAmount());
                    item.put("transactionDate",
                            row.getTransactionDate());
                    item.put("note", row.getNote());

                    return item;
                })
                .toList();
    }
}
