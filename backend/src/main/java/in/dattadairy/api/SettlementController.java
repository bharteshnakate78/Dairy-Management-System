
package in.dattadairy.api;

import in.dattadairy.domain.AdvanceAccountTransaction;
import in.dattadairy.domain.AdvanceAccountTransaction.TransactionType;
import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Center;
import in.dattadairy.domain.FeedAccountTransaction;
import in.dattadairy.domain.Member;
import in.dattadairy.domain.MemberSettlement;
import in.dattadairy.domain.MilkCollection;
import in.dattadairy.domain.Settlement;

import in.dattadairy.repo.AdvanceAccountTransactionRepository;
import in.dattadairy.repo.CenterRepository;
import in.dattadairy.repo.CollectionRepository;
import in.dattadairy.repo.FeedAccountTransactionRepository;
import in.dattadairy.repo.MemberSettlementRepository;
import in.dattadairy.repo.SettlementRepository;

import in.dattadairy.security.CenterAccessService;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/settlements")
public class SettlementController {

        private static final BigDecimal ZERO = BigDecimal.ZERO;

        private final CollectionRepository collections;
        private final CenterRepository centers;
        private final SettlementRepository settlements;
        private final MemberSettlementRepository memberSettlements;
        private final FeedAccountTransactionRepository feedTransactions;
        private final AdvanceAccountTransactionRepository advanceTransactions;
        private final CenterAccessService access;

        public SettlementController(
                        CollectionRepository collections,
                        CenterRepository centers,
                        SettlementRepository settlements,
                        MemberSettlementRepository memberSettlements,
                        FeedAccountTransactionRepository feedTransactions,
                        AdvanceAccountTransactionRepository advanceTransactions,
                        CenterAccessService access) {

                this.collections = collections;
                this.centers = centers;
                this.settlements = settlements;
                this.memberSettlements = memberSettlements;
                this.feedTransactions = feedTransactions;
                this.advanceTransactions = advanceTransactions;
                this.access = access;
        }

        private BigDecimal safe(BigDecimal value) {
                return value == null ? ZERO : value;
        }

        private void validateCycle(LocalDate from, LocalDate to) {

                if (from == null || to == null
                                || to.isBefore(from)
                                || !YearMonth.from(from).equals(YearMonth.from(to))) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Settlement dates must be within the same calendar month");
                }

                int day = from.getDayOfMonth();
                LocalDate expectedTo;

                if (day == 1) {
                        expectedTo = from.withDayOfMonth(10);
                } else if (day == 11) {
                        expectedTo = from.withDayOfMonth(20);
                } else if (day == 21) {
                        expectedTo = YearMonth.from(from).atEndOfMonth();
                } else {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Settlement must start on day 1, 11 or 21");
                }

                if (!expectedTo.equals(to)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Use complete settlement cycle: 1-10, 11-20 or 21-month-end");
                }
        }

        private Center getLockedCenter(Long centerId) {

                return centers.findLockedById(centerId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));
        }

        private Map<Long, List<MilkCollection>> getMemberCollections(
                        Long centerId,
                        LocalDate from,
                        LocalDate to) {

                return collections
                                .findByCenter_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
                                                centerId, from, to)
                                .stream()
                                .collect(Collectors.groupingBy(
                                                row -> row.getMember().getId(),
                                                LinkedHashMap::new,
                                                Collectors.toList()));
        }

        private BigDecimal getGrossAmount(List<MilkCollection> rows) {

                return rows.stream()
                                .map(row -> safe(row.getTotalAmount()))
                                .reduce(ZERO, BigDecimal::add);
        }

        private BigDecimal getLitres(List<MilkCollection> rows) {

                return rows.stream()
                                .map(row -> safe(row.getLitres()))
                                .reduce(ZERO, BigDecimal::add);
        }

        private BigDecimal getFeedOutstanding(Long centerId, Long memberId) {

                List<FeedAccountTransaction> rows = feedTransactions
                                .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
                                                centerId, memberId);

                BigDecimal balance = ZERO;

                for (FeedAccountTransaction row : rows) {

                        BigDecimal amount = safe(row.getAmount());

                        switch (row.getTransactionType()) {

                                case SALE_DEBIT, ADJUSTMENT_DEBIT ->
                                        balance = balance.add(amount);

                                case CASH_PAYMENT,
                                                MILK_SETTLEMENT_DEDUCTION,
                                                ADJUSTMENT_CREDIT ->
                                        balance = balance.subtract(amount);
                        }
                }

                return balance.max(ZERO);
        }

        private BigDecimal getAdvanceOutstanding(Long centerId, Long memberId) {

                List<AdvanceAccountTransaction> rows = advanceTransactions
                                .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
                                                centerId, memberId);

                BigDecimal balance = ZERO;

                for (AdvanceAccountTransaction row : rows) {

                        BigDecimal amount = safe(row.getAmount());

                        switch (row.getTransactionType()) {

                                case ADVANCE_GIVEN, ADJUSTMENT_DEBIT ->
                                        balance = balance.add(amount);

                                case CASH_RECOVERY,
                                                MILK_SETTLEMENT_DEDUCTION,
                                                ADJUSTMENT_CREDIT ->
                                        balance = balance.subtract(amount);
                        }
                }

                return balance.max(ZERO);
        }

        private Map<String, Object> buildMemberPreview(
                        Member member,
                        List<MilkCollection> rows,
                        Long centerId) {

                BigDecimal gross = getGrossAmount(rows);
                BigDecimal litres = getLitres(rows);

                BigDecimal feedOutstanding = getFeedOutstanding(centerId, member.getId());

                // 1. Deduct cattle-feed dues first.
                BigDecimal feedDeduction = gross.min(feedOutstanding);

                BigDecimal remainingAfterFeed = gross.subtract(feedDeduction).max(ZERO);

                BigDecimal remainingFeedBalance = feedOutstanding.subtract(feedDeduction).max(ZERO);

                // 2. Advance is shown separately.
                // Actual advance deduction is entered by Admin.
                BigDecimal advanceOutstanding = getAdvanceOutstanding(centerId, member.getId());

                BigDecimal advanceDeduction = ZERO;

                // 3. Never allow negative payable.
                BigDecimal netPayable = remainingAfterFeed.subtract(advanceDeduction).max(ZERO);

                Map<String, Object> item = new LinkedHashMap<>();

                item.put("memberId", member.getId());
                item.put("memberCode", member.getMemberCode());
                item.put("memberName", member.getFullName());
                item.put("litres", litres);
                item.put("grossAmount", gross);

                item.put("feedOutstandingBalance", feedOutstanding);
                item.put("feedDeduction", feedDeduction);
                item.put("remainingFeedBalance", remainingFeedBalance);

                item.put("advanceOutstandingBalance", advanceOutstanding);
                item.put("advanceDeduction", advanceDeduction);

                item.put("remainingAfterFeed", remainingAfterFeed);
                item.put("netPayable", netPayable);

                return item;
        }

        @GetMapping("/preview")
        @Transactional(readOnly = true)
        public Map<String, Object> preview(
                        @RequestParam(required = false) Long centerId,
                        @RequestParam LocalDate from,
                        @RequestParam LocalDate to,
                        Authentication auth) {

                AppUser user = access.currentUser(auth);

                Long authorizedCenterId = access.requireCenter(user, centerId);

                validateCycle(from, to);

                centers.findById(authorizedCenterId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                boolean alreadyFinalized = settlements.existsByCenter_IdAndPeriodFromAndPeriodTo(
                                authorizedCenterId, from, to);

                Map<Long, List<MilkCollection>> grouped = getMemberCollections(authorizedCenterId, from, to);

                List<Map<String, Object>> memberRows = new ArrayList<>();

                BigDecimal totalLitres = ZERO;
                BigDecimal totalGross = ZERO;
                BigDecimal totalFeedDeduction = ZERO;
                BigDecimal totalRemainingFeed = ZERO;
                BigDecimal totalAdvanceOutstanding = ZERO;
                BigDecimal totalNetPayable = ZERO;

                for (List<MilkCollection> rows : grouped.values()) {

                        if (rows.isEmpty()) {
                                continue;
                        }

                        Member member = rows.get(0).getMember();

                        Map<String, Object> item = buildMemberPreview(member, rows, authorizedCenterId);

                        memberRows.add(item);

                        totalLitres = totalLitres.add(getLitres(rows));
                        totalGross = totalGross.add(getGrossAmount(rows));

                        totalFeedDeduction = totalFeedDeduction.add(
                                        (BigDecimal) item.get("feedDeduction"));

                        totalRemainingFeed = totalRemainingFeed.add(
                                        (BigDecimal) item.get("remainingFeedBalance"));

                        totalAdvanceOutstanding = totalAdvanceOutstanding.add(
                                        (BigDecimal) item.get("advanceOutstandingBalance"));

                        totalNetPayable = totalNetPayable.add(
                                        (BigDecimal) item.get("netPayable"));
                }

                Map<String, Object> result = new LinkedHashMap<>();

                result.put("centerId", authorizedCenterId);
                result.put("from", from);
                result.put("to", to);

                result.put("alreadyFinalized", alreadyFinalized);

                result.put("litres", totalLitres);
                result.put("grossAmount", totalGross);
                result.put("totalFeedDeduction", totalFeedDeduction);
                result.put("totalRemainingFeedBalance", totalRemainingFeed);
                result.put("totalAdvanceOutstanding", totalAdvanceOutstanding);
                result.put("totalNetPayable", totalNetPayable);

                result.put("memberCount", memberRows.size());
                result.put("members", memberRows);

                return result;
        }

        public record FinalizeRequest(
                        Long centerId,
                        LocalDate from,
                        LocalDate to,
                        Map<Long, BigDecimal> advanceDeductions) {
        }

        @PostMapping("/finalize")
        @Transactional
        public Map<String, Object> finalizeSettlement(
                        @RequestBody FinalizeRequest request,
                        Authentication auth) {

                if (request == null) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Request body is required");
                }

                AppUser user = access.currentUser(auth);

                Long centerId = access.requireCenter(user, request.centerId());

                validateCycle(request.from(), request.to());

                Center center = getLockedCenter(centerId);

                if (settlements.existsByCenter_IdAndPeriodFromAndPeriodTo(
                                centerId, request.from(), request.to())) {

                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Settlement already finalized");
                }

                Map<Long, List<MilkCollection>> grouped = getMemberCollections(centerId, request.from(), request.to());

                List<PendingSettlement> pendingRows = new ArrayList<>();

                Map<Long, BigDecimal> requestedDeductions = request.advanceDeductions() == null
                                ? Map.of()
                                : request.advanceDeductions();

                for (Long memberId : requestedDeductions.keySet()) {

                        if (!grouped.containsKey(memberId)) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Invalid member ID in advance deductions: " + memberId);
                        }
                }

                BigDecimal totalLitres = ZERO;
                BigDecimal totalGross = ZERO;
                BigDecimal totalFeedDeduction = ZERO;
                BigDecimal totalAdvanceDeduction = ZERO;
                BigDecimal totalNetPayable = ZERO;

                for (List<MilkCollection> rows : grouped.values()) {

                        if (rows.isEmpty()) {
                                continue;
                        }

                        Member member = rows.get(0).getMember();

                        BigDecimal gross = getGrossAmount(rows);
                        BigDecimal litres = getLitres(rows);

                        BigDecimal feedOutstanding = getFeedOutstanding(centerId, member.getId());

                        // FIRST: Feed deduction.
                        BigDecimal feedDeduction = gross.min(feedOutstanding);

                        BigDecimal remainingAfterFeed = gross.subtract(feedDeduction).max(ZERO);

                        BigDecimal advanceOutstanding = getAdvanceOutstanding(centerId, member.getId());

                        // SECOND: Advance deduction from remaining amount only.
                        BigDecimal advanceDeduction = safe(requestedDeductions.get(member.getId()));

                        if (advanceDeduction.compareTo(ZERO) < 0) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Advance deduction cannot be negative for "
                                                                + member.getFullName());
                        }

                        if (advanceDeduction.compareTo(remainingAfterFeed) > 0) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Advance deduction exceeds remaining milk amount for "
                                                                + member.getFullName());
                        }

                        if (advanceDeduction.compareTo(advanceOutstanding) > 0) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Advance deduction exceeds outstanding advance for "
                                                                + member.getFullName());
                        }

                        BigDecimal remainingFeedBalance = feedOutstanding.subtract(feedDeduction).max(ZERO);

                        BigDecimal netAmount = remainingAfterFeed.subtract(advanceDeduction).max(ZERO);

                        totalLitres = totalLitres.add(litres);
                        totalGross = totalGross.add(gross);
                        totalFeedDeduction = totalFeedDeduction.add(feedDeduction);
                        totalAdvanceDeduction = totalAdvanceDeduction.add(advanceDeduction);
                        totalNetPayable = totalNetPayable.add(netAmount);

                        pendingRows.add(new PendingSettlement(
                                        member,
                                        gross,
                                        feedDeduction,
                                        advanceDeduction,
                                        netAmount,
                                        remainingFeedBalance));
                }

                Settlement settlement = settlements.saveAndFlush(
                                new Settlement(
                                                center,
                                                request.from(),
                                                request.to(),
                                                totalLitres,
                                                totalGross));

                for (PendingSettlement row : pendingRows) {

                        MemberSettlement memberSettlement = new MemberSettlement(
                                        settlement,
                                        center,
                                        row.member(),
                                        request.from(),
                                        request.to(),
                                        row.gross(),
                                        row.feedDeduction(),
                                        row.advanceDeduction(),
                                        row.netAmount());

                        memberSettlements.save(memberSettlement);

                        // Save feed deduction in feed ledger.
                        if (row.feedDeduction().compareTo(ZERO) > 0) {

                                feedTransactions.save(
                                                new FeedAccountTransaction(
                                                                center,
                                                                row.member(),
                                                                null,
                                                                memberSettlement,
                                                                FeedAccountTransaction.TransactionType.MILK_SETTLEMENT_DEDUCTION,
                                                                row.feedDeduction(),
                                                                request.to(),
                                                                "Milk settlement feed deduction",
                                                                user.getId()));
                        }

                        // Save advance deduction in advance ledger.
                        if (row.advanceDeduction().compareTo(ZERO) > 0) {

                                advanceTransactions.save(
                                                new AdvanceAccountTransaction(
                                                                center,
                                                                row.member(),
                                                                memberSettlement,
                                                                TransactionType.MILK_SETTLEMENT_DEDUCTION,
                                                                row.advanceDeduction(),
                                                                request.to(),
                                                                "Milk settlement advance deduction",
                                                                user.getId()));
                        }
                }

                Map<String, Object> result = new LinkedHashMap<>();

                result.put("message", "Settlement finalized successfully");
                result.put("centerId", centerId);
                result.put("from", request.from());
                result.put("to", request.to());

                result.put("memberCount", pendingRows.size());
                result.put("litres", totalLitres);
                result.put("grossAmount", totalGross);
                result.put("feedDeduction", totalFeedDeduction);
                result.put("advanceDeduction", totalAdvanceDeduction);
                result.put("netPayable", totalNetPayable);

                return result;
        }

        private record PendingSettlement(
                        Member member,
                        BigDecimal gross,
                        BigDecimal feedDeduction,
                        BigDecimal advanceDeduction,
                        BigDecimal netAmount,
                        BigDecimal remainingFeedBalance) {
        }
}
