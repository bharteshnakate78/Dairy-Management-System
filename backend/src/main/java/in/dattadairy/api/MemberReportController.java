
package in.dattadairy.api;

import in.dattadairy.domain.*;
import in.dattadairy.repo.*;
import in.dattadairy.security.CenterAccessService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/reports/member")
@Transactional(readOnly = true)
public class MemberReportController {

    private final MemberRepository members;
    private final CollectionRepository collections;
    private final FeedMovementRepository feedMovements;
    private final FeedAccountTransactionRepository feedTransactions;
    private final AdvanceAccountTransactionRepository advanceTransactions;
    private final MemberSettlementRepository settlements;
    private final CenterAccessService access;

    private static final BigDecimal ZERO = BigDecimal.ZERO;

    public MemberReportController(
            MemberRepository members,
            CollectionRepository collections,
            FeedMovementRepository feedMovements,
            FeedAccountTransactionRepository feedTransactions,
            AdvanceAccountTransactionRepository advanceTransactions,
            MemberSettlementRepository settlements,
            CenterAccessService access) {

        this.members = members;
        this.collections = collections;
        this.feedMovements = feedMovements;
        this.feedTransactions = feedTransactions;
        this.advanceTransactions = advanceTransactions;
        this.settlements = settlements;
        this.access = access;
    }

    private BigDecimal safe(BigDecimal value) {
        return value == null ? ZERO : value;
    }

    @GetMapping("/search")
    public Map<String, Object> searchMember(
            @RequestParam Long centerId,
            @RequestParam String memberCode,
            Authentication authentication) {

        Long effectiveCenter = authorizedCenter(authentication, centerId);

        Member member = members
                .findByCenter_IdAndMemberCode(
                        effectiveCenter,
                        memberCode.trim())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found"));

        return memberResponse(member);
    }

    @GetMapping
    public Map<String, Object> memberReport(
            @RequestParam Long centerId,
            @RequestParam String memberCode,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication authentication) {

        if (from == null || to == null || from.isAfter(to)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid date range");
        }

        Long effectiveCenter = authorizedCenter(authentication, centerId);

        Member member = members
                .findByCenter_IdAndMemberCode(
                        effectiveCenter,
                        memberCode.trim())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Member not found"));

        Long memberId = member.getId();

        // ---------------- MILK COLLECTIONS ----------------

        List<MilkCollection> milkRows = collections
                .findByMember_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
                        memberId, from, to);

        BigDecimal totalLitres = ZERO;
        BigDecimal milkAmount = ZERO;

        List<Map<String, Object>> milkList = new ArrayList<>();

        for (MilkCollection row : milkRows) {

            BigDecimal litres = safe(row.getLitres());
            BigDecimal amount = safe(row.getTotalAmount());

            totalLitres = totalLitres.add(litres);
            milkAmount = milkAmount.add(amount);

            Map<String, Object> item = new LinkedHashMap<>();

            item.put("id", row.getId());
            item.put("date", row.getCollectionDate());
            item.put("shift", row.getShift());
            item.put("milkType", row.getMilkType());
            item.put("litres", litres);
            item.put("fat", row.getFat());
            item.put("snf", row.getSnf());
            item.put("ratePerLitre", row.getRatePerLitre());
            item.put("amount", amount);

            milkList.add(item);
        }

        // ---------------- FEED SALES ----------------

        List<FeedMovement> sales = feedMovements
                .findByCenter_IdAndMember_IdAndMovementDateBetweenAndTypeOrderByMovementDateDescIdDesc(
                        effectiveCenter,
                        memberId,
                        from,
                        to,
                        FeedMovement.Type.SALE);

        BigDecimal feedSalesAmount = ZERO;
        BigDecimal feedSalesPaidAmount = ZERO;

        List<Map<String, Object>> feedList = new ArrayList<>();

        for (FeedMovement sale : sales) {

            BigDecimal total = safe(sale.getTotalAmount());
            BigDecimal paid = safe(sale.getPaidAmount());

            feedSalesAmount = feedSalesAmount.add(total);
            feedSalesPaidAmount = feedSalesPaidAmount.add(paid);

            Map<String, Object> item = new LinkedHashMap<>();

            item.put("id", sale.getId());
            item.put("invoiceNo", sale.getInvoiceNo());
            item.put("date", sale.getMovementDate());
            item.put("quantity", sale.getQuantity());
            item.put("unitRate", sale.getUnitRate());
            item.put("totalAmount", total);
            item.put("paidAmount", paid);
            item.put("note", sale.getNote());

            feedList.add(item);
        }

        // ---------------- PERIOD FEED LEDGER ----------------

        List<FeedAccountTransaction> periodTransactions = feedTransactions
                .findByCenter_IdAndMember_IdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(
                        effectiveCenter,
                        memberId,
                        from,
                        to);

        List<Map<String, Object>> transactionList = new ArrayList<>();

        BigDecimal periodCashPaid = ZERO;
        BigDecimal periodSettlementDeduction = ZERO;
        BigDecimal periodAdjustmentCredit = ZERO;
        BigDecimal periodAdjustmentDebit = ZERO;

        for (FeedAccountTransaction transaction : periodTransactions) {

            BigDecimal amount = safe(transaction.getAmount());

            switch (transaction.getTransactionType()) {

                case CASH_PAYMENT ->
                    periodCashPaid = periodCashPaid.add(amount);

                case MILK_SETTLEMENT_DEDUCTION ->
                    periodSettlementDeduction = periodSettlementDeduction.add(amount);

                case ADJUSTMENT_CREDIT ->
                    periodAdjustmentCredit = periodAdjustmentCredit.add(amount);

                case ADJUSTMENT_DEBIT ->
                    periodAdjustmentDebit = periodAdjustmentDebit.add(amount);

                case SALE_DEBIT -> {
                    // Sale debit is included in the transaction list.
                }
            }

            Map<String, Object> item = new LinkedHashMap<>();

            item.put("id", transaction.getId());
            item.put("date", transaction.getTransactionDate());
            item.put("type", transaction.getTransactionType());
            item.put("amount", amount);
            item.put("note", transaction.getNote());

            transactionList.add(item);
        }

        // ---------------- LIFETIME FEED BALANCE ----------------

        List<FeedAccountTransaction> ledger = feedTransactions
                .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
                        effectiveCenter,
                        memberId);

        BigDecimal outstanding = ZERO;
        BigDecimal lifetimeCashPaid = ZERO;
        BigDecimal lifetimeSettlementDeduction = ZERO;
        BigDecimal lifetimeAdjustmentCredit = ZERO;
        BigDecimal lifetimeAdjustmentDebit = ZERO;

        for (FeedAccountTransaction transaction : ledger) {

            BigDecimal amount = safe(transaction.getAmount());

            switch (transaction.getTransactionType()) {

                case SALE_DEBIT ->
                    outstanding = outstanding.add(amount);

                case ADJUSTMENT_DEBIT -> {
                    outstanding = outstanding.add(amount);
                    lifetimeAdjustmentDebit = lifetimeAdjustmentDebit.add(amount);
                }

                case CASH_PAYMENT -> {
                    outstanding = outstanding.subtract(amount);
                    lifetimeCashPaid = lifetimeCashPaid.add(amount);
                }

                case MILK_SETTLEMENT_DEDUCTION -> {
                    outstanding = outstanding.subtract(amount);
                    lifetimeSettlementDeduction = lifetimeSettlementDeduction.add(amount);
                }

                case ADJUSTMENT_CREDIT -> {
                    outstanding = outstanding.subtract(amount);
                    lifetimeAdjustmentCredit = lifetimeAdjustmentCredit.add(amount);
                }
            }
        }

        outstanding = outstanding.max(ZERO);

        // ---------------- PERIOD ADVANCE LEDGER ----------------

        List<AdvanceAccountTransaction> periodAdvanceTransactions = advanceTransactions
                .findByCenter_IdAndMember_IdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(
                        effectiveCenter,
                        memberId,
                        from,
                        to);

        List<Map<String, Object>> advanceTransactionList = new ArrayList<>();

        BigDecimal periodAdvanceGiven = ZERO;
        BigDecimal periodAdvanceRecovery = ZERO;
        BigDecimal periodAdvanceSettlementDeduction = ZERO;
        BigDecimal periodAdvanceAdjustmentCredit = ZERO;
        BigDecimal periodAdvanceAdjustmentDebit = ZERO;

        for (AdvanceAccountTransaction transaction : periodAdvanceTransactions) {

            BigDecimal amount = safe(transaction.getAmount());

            switch (transaction.getTransactionType()) {

                case ADVANCE_GIVEN ->
                    periodAdvanceGiven = periodAdvanceGiven.add(amount);

                case CASH_RECOVERY ->
                    periodAdvanceRecovery = periodAdvanceRecovery.add(amount);

                case MILK_SETTLEMENT_DEDUCTION ->
                    periodAdvanceSettlementDeduction = periodAdvanceSettlementDeduction.add(amount);

                case ADJUSTMENT_CREDIT ->
                    periodAdvanceAdjustmentCredit = periodAdvanceAdjustmentCredit.add(amount);

                case ADJUSTMENT_DEBIT ->
                    periodAdvanceAdjustmentDebit = periodAdvanceAdjustmentDebit.add(amount);
            }

            Map<String, Object> item = new LinkedHashMap<>();

            item.put("id", transaction.getId());
            item.put("date", transaction.getTransactionDate());
            item.put("type", transaction.getTransactionType());
            item.put("amount", amount);
            item.put("note", transaction.getNote());

            advanceTransactionList.add(item);
        }

        // ---------------- LIFETIME ADVANCE BALANCE ----------------

        List<AdvanceAccountTransaction> advanceLedger = advanceTransactions
                .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
                        effectiveCenter,
                        memberId);

        BigDecimal advanceOutstanding = ZERO;

        BigDecimal lifetimeAdvanceGiven = ZERO;
        BigDecimal lifetimeAdvanceRecovery = ZERO;
        BigDecimal lifetimeAdvanceSettlementDeduction = ZERO;
        BigDecimal lifetimeAdvanceAdjustmentCredit = ZERO;
        BigDecimal lifetimeAdvanceAdjustmentDebit = ZERO;

        for (AdvanceAccountTransaction transaction : advanceLedger) {

            BigDecimal amount = safe(transaction.getAmount());

            switch (transaction.getTransactionType()) {

                case ADVANCE_GIVEN -> {
                    advanceOutstanding = advanceOutstanding.add(amount);
                    lifetimeAdvanceGiven = lifetimeAdvanceGiven.add(amount);
                }

                case ADJUSTMENT_DEBIT -> {
                    advanceOutstanding = advanceOutstanding.add(amount);
                    lifetimeAdvanceAdjustmentDebit = lifetimeAdvanceAdjustmentDebit.add(amount);
                }

                case CASH_RECOVERY -> {
                    advanceOutstanding = advanceOutstanding.subtract(amount);
                    lifetimeAdvanceRecovery = lifetimeAdvanceRecovery.add(amount);
                }

                case MILK_SETTLEMENT_DEDUCTION -> {
                    advanceOutstanding = advanceOutstanding.subtract(amount);
                    lifetimeAdvanceSettlementDeduction = lifetimeAdvanceSettlementDeduction.add(amount);
                }

                case ADJUSTMENT_CREDIT -> {
                    advanceOutstanding = advanceOutstanding.subtract(amount);
                    lifetimeAdvanceAdjustmentCredit = lifetimeAdvanceAdjustmentCredit.add(amount);
                }
            }
        }

        advanceOutstanding = advanceOutstanding.max(ZERO);

        // ---------------- FINALIZED SETTLEMENTS ----------------

        List<MemberSettlement> settlementRows = settlements
                .findByCenter_IdAndMember_IdAndPeriodFromLessThanEqualAndPeriodToGreaterThanEqualOrderByPeriodFromDesc(
                        effectiveCenter,
                        memberId,
                        to,
                        from);

        List<Map<String, Object>> settlementList = new ArrayList<>();

        BigDecimal settlementGrossAmount = ZERO;
        BigDecimal settlementFeedDeduction = ZERO;
        BigDecimal settlementAdvanceDeduction = ZERO;
        BigDecimal netPayableAmount = ZERO;

        for (MemberSettlement settlement : settlementRows) {

            BigDecimal gross = safe(settlement.getGrossAmount());
            BigDecimal feedDeduction = safe(settlement.getFeedDeduction());
            BigDecimal advanceDeduction = safe(settlement.getAdvanceDeduction());
            BigDecimal netAmount = safe(settlement.getNetAmount());

            settlementGrossAmount = settlementGrossAmount.add(gross);

            settlementFeedDeduction = settlementFeedDeduction.add(feedDeduction);

            settlementAdvanceDeduction = settlementAdvanceDeduction.add(advanceDeduction);

            netPayableAmount = netPayableAmount.add(netAmount);

            Map<String, Object> item = new LinkedHashMap<>();

            item.put("id", settlement.getId());
            item.put("periodFrom", settlement.getPeriodFrom());
            item.put("periodTo", settlement.getPeriodTo());
            item.put("grossAmount", gross);
            item.put("feedDeduction", feedDeduction);
            item.put("advanceDeduction", advanceDeduction);
            item.put("netAmount", netAmount);
            item.put("status", settlement.getStatus());

            settlementList.add(item);
        }

        boolean hasFinalizedSettlement = !settlementRows.isEmpty();

        // ---------------- PENDING SETTLEMENT PREVIEW ----------------

        BigDecimal pendingFeedDeduction = ZERO;
        BigDecimal pendingAdvanceDeduction = ZERO;
        BigDecimal pendingNetPayable = ZERO;

        BigDecimal projectedFeedOutstanding = outstanding;
        BigDecimal projectedAdvanceOutstanding = advanceOutstanding;

        if (!hasFinalizedSettlement) {

            // Feed dues are deducted first.
            pendingFeedDeduction = milkAmount.min(outstanding);

            BigDecimal remainingAfterFeed = milkAmount.subtract(pendingFeedDeduction).max(ZERO);

            // Advance deduction is manual in Payments.
            // Therefore, do not assume an advance deduction here.
            pendingAdvanceDeduction = ZERO;

            pendingNetPayable = remainingAfterFeed;

            projectedFeedOutstanding = outstanding.subtract(pendingFeedDeduction).max(ZERO);

            projectedAdvanceOutstanding = advanceOutstanding;
        }

        // ---------------- SUMMARY ----------------

        Map<String, Object> summary = new LinkedHashMap<>();

        summary.put("milkCollectionCount", milkRows.size());
        summary.put("totalMilkLitres", totalLitres);
        summary.put("milkGrossAmount", milkAmount);

        summary.put("feedInvoiceCount", sales.size());
        summary.put("feedPurchaseAmount", feedSalesAmount);
        summary.put("feedSalesPaidAmount", feedSalesPaidAmount);

        summary.put("feedCashPaid", periodCashPaid);
        summary.put("feedMilkSettlementDeduction",
                periodSettlementDeduction);
        summary.put("feedAdjustmentCredit", periodAdjustmentCredit);
        summary.put("feedAdjustmentDebit", periodAdjustmentDebit);

        summary.put("feedOutstandingBalance", outstanding);

        summary.put("lifetimeFeedCashPaid", lifetimeCashPaid);
        summary.put("lifetimeFeedSettlementDeduction",
                lifetimeSettlementDeduction);
        summary.put("lifetimeFeedAdjustmentCredit",
                lifetimeAdjustmentCredit);
        summary.put("lifetimeFeedAdjustmentDebit",
                lifetimeAdjustmentDebit);

        // Advance period totals.
        summary.put("advanceGiven", periodAdvanceGiven);
        summary.put("advanceCashRecovery", periodAdvanceRecovery);
        summary.put("advanceMilkSettlementDeduction",
                periodAdvanceSettlementDeduction);
        summary.put("advanceAdjustmentCredit",
                periodAdvanceAdjustmentCredit);
        summary.put("advanceAdjustmentDebit",
                periodAdvanceAdjustmentDebit);

        // Actual lifetime Advance balance and totals.
        summary.put("advanceOutstandingBalance", advanceOutstanding);
        summary.put("lifetimeAdvanceGiven", lifetimeAdvanceGiven);
        summary.put("lifetimeAdvanceRecovery", lifetimeAdvanceRecovery);
        summary.put("lifetimeAdvanceSettlementDeduction",
                lifetimeAdvanceSettlementDeduction);
        summary.put("lifetimeAdvanceAdjustmentCredit",
                lifetimeAdvanceAdjustmentCredit);
        summary.put("lifetimeAdvanceAdjustmentDebit",
                lifetimeAdvanceAdjustmentDebit);

        // Finalized settlement values.
        summary.put("settlementCount", settlementRows.size());
        summary.put("settlementGrossAmount", settlementGrossAmount);
        summary.put("settlementFeedDeduction", settlementFeedDeduction);
        summary.put("settlementAdvanceDeduction",
                settlementAdvanceDeduction);
        summary.put("netPayableAmount", netPayableAmount);
        summary.put("hasFinalizedSettlement", hasFinalizedSettlement);

        // Pending preview values.
        summary.put("pendingFeedDeduction", pendingFeedDeduction);
        summary.put("pendingAdvanceDeduction", pendingAdvanceDeduction);
        summary.put("pendingNetPayableAmount", pendingNetPayable);

        summary.put("projectedFeedOutstandingBalance",
                projectedFeedOutstanding);
        summary.put("projectedAdvanceOutstandingBalance",
                projectedAdvanceOutstanding);

        // ---------------- RESPONSE ----------------

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("member", memberResponse(member));
        response.put("centerId", effectiveCenter);
        response.put("from", from);
        response.put("to", to);

        response.put("summary", summary);
        response.put("milkCollections", milkList);
        response.put("feedSales", feedList);
        response.put("feedTransactions", transactionList);
        response.put("advanceTransactions", advanceTransactionList);
        response.put("settlements", settlementList);

        return response;
    }

    private Long authorizedCenter(
            Authentication authentication,
            Long requestedCenterId) {

        var user = access.currentUser(authentication);

        return access.requireCenter(user, requestedCenterId);
    }

    private Map<String, Object> memberResponse(Member member) {

        Map<String, Object> result = new LinkedHashMap<>();

        result.put("id", member.getId());
        result.put("memberCode", member.getMemberCode());
        result.put("fullName", member.getFullName());
        result.put("mobile", member.getMobile());
        result.put("village", member.getVillage());
        result.put("milkType", member.getMilkType());
        result.put("centerId", member.getCenter().getId());
        result.put("centerName", member.getCenter().getName());

        return result;
    }
}

// package in.dattadairy.api;

// import in.dattadairy.domain.*;
// import in.dattadairy.repo.*;
// import in.dattadairy.security.CenterAccessService;
// import in.dattadairy.domain.AdvanceAccountTransaction;
// import in.dattadairy.repo.AdvanceAccountTransactionRepository;

// import org.springframework.format.annotation.DateTimeFormat;
// import org.springframework.http.HttpStatus;
// import org.springframework.security.core.Authentication;
// import org.springframework.transaction.annotation.Transactional;
// import org.springframework.web.bind.annotation.*;
// import org.springframework.web.server.ResponseStatusException;

// import java.math.BigDecimal;
// import java.time.LocalDate;
// import java.util.*;

// @RestController
// @RequestMapping("/api/reports/member")
// @Transactional(readOnly = true)
// public class MemberReportController {

// private final MemberRepository members;
// private final CollectionRepository collections;
// private final FeedMovementRepository feedMovements;
// private final FeedAccountTransactionRepository feedTransactions;
// private final MemberSettlementRepository settlements;
// private final CenterAccessService access;

// private static final BigDecimal ZERO = BigDecimal.ZERO;

// public MemberReportController(
// MemberRepository members,
// CollectionRepository collections,
// FeedMovementRepository feedMovements,
// FeedAccountTransactionRepository feedTransactions,
// MemberSettlementRepository settlements,
// CenterAccessService access) {

// this.members = members;
// this.collections = collections;
// this.feedMovements = feedMovements;
// this.feedTransactions = feedTransactions;
// this.settlements = settlements;
// this.access = access;
// }

// private BigDecimal safe(BigDecimal value) {
// return value == null ? ZERO : value;
// }

// @GetMapping("/search")
// public Map<String, Object> searchMember(
// @RequestParam Long centerId,
// @RequestParam String memberCode,
// Authentication authentication) {

// Long effectiveCenter = authorizedCenter(authentication, centerId);

// Member member = members
// .findByCenter_IdAndMemberCode(
// effectiveCenter,
// memberCode.trim())
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Member not found"));

// return memberResponse(member);
// }

// @GetMapping
// public Map<String, Object> memberReport(
// @RequestParam Long centerId,
// @RequestParam String memberCode,
// @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
// @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
// Authentication authentication) {

// if (from == null || to == null || from.isAfter(to)) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Invalid date range");
// }

// Long effectiveCenter = authorizedCenter(authentication, centerId);

// Member member = members
// .findByCenter_IdAndMemberCode(
// effectiveCenter,
// memberCode.trim())
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Member not found"));

// Long memberId = member.getId();

// // ---------------- MILK COLLECTIONS ----------------

// List<MilkCollection> milkRows = collections
// .findByMember_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
// memberId, from, to);

// BigDecimal totalLitres = ZERO;
// BigDecimal milkAmount = ZERO;

// List<Map<String, Object>> milkList = new ArrayList<>();

// for (MilkCollection row : milkRows) {

// BigDecimal litres = safe(row.getLitres());
// BigDecimal amount = safe(row.getTotalAmount());

// totalLitres = totalLitres.add(litres);
// milkAmount = milkAmount.add(amount);

// Map<String, Object> item = new LinkedHashMap<>();

// item.put("id", row.getId());
// item.put("date", row.getCollectionDate());
// item.put("shift", row.getShift());
// item.put("milkType", row.getMilkType());
// item.put("litres", litres);
// item.put("fat", row.getFat());
// item.put("snf", row.getSnf());
// item.put("ratePerLitre", row.getRatePerLitre());
// item.put("amount", amount);

// milkList.add(item);
// }

// // ---------------- FEED SALES ----------------

// List<FeedMovement> sales = feedMovements
// .findByCenter_IdAndMember_IdAndMovementDateBetweenAndTypeOrderByMovementDateDescIdDesc(
// effectiveCenter,
// memberId,
// from,
// to,
// FeedMovement.Type.SALE);

// BigDecimal feedSalesAmount = ZERO;
// BigDecimal feedSalesPaidAmount = ZERO;

// List<Map<String, Object>> feedList = new ArrayList<>();

// for (FeedMovement sale : sales) {

// BigDecimal total = safe(sale.getTotalAmount());
// BigDecimal paid = safe(sale.getPaidAmount());

// feedSalesAmount = feedSalesAmount.add(total);
// feedSalesPaidAmount = feedSalesPaidAmount.add(paid);

// Map<String, Object> item = new LinkedHashMap<>();

// item.put("id", sale.getId());
// item.put("invoiceNo", sale.getInvoiceNo());
// item.put("date", sale.getMovementDate());
// item.put("quantity", sale.getQuantity());
// item.put("unitRate", sale.getUnitRate());
// item.put("totalAmount", total);
// item.put("paidAmount", paid);
// item.put("note", sale.getNote());

// feedList.add(item);
// }

// // ---------------- PERIOD FEED LEDGER ----------------

// List<FeedAccountTransaction> periodTransactions = feedTransactions
// .findByCenter_IdAndMember_IdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(
// effectiveCenter,
// memberId,
// from,
// to);

// List<Map<String, Object>> transactionList = new ArrayList<>();

// BigDecimal periodCashPaid = ZERO;
// BigDecimal periodSettlementDeduction = ZERO;
// BigDecimal periodAdjustmentCredit = ZERO;
// BigDecimal periodAdjustmentDebit = ZERO;

// for (FeedAccountTransaction transaction : periodTransactions) {

// BigDecimal amount = safe(transaction.getAmount());

// switch (transaction.getTransactionType()) {

// case CASH_PAYMENT ->
// periodCashPaid = periodCashPaid.add(amount);

// case MILK_SETTLEMENT_DEDUCTION ->
// periodSettlementDeduction = periodSettlementDeduction.add(amount);

// case ADJUSTMENT_CREDIT ->
// periodAdjustmentCredit = periodAdjustmentCredit.add(amount);

// case ADJUSTMENT_DEBIT ->
// periodAdjustmentDebit = periodAdjustmentDebit.add(amount);

// case SALE_DEBIT -> {
// // Sale debit is included in the ledger transaction list.
// }
// }

// Map<String, Object> item = new LinkedHashMap<>();

// item.put("id", transaction.getId());
// item.put("date", transaction.getTransactionDate());
// item.put("type", transaction.getTransactionType());
// item.put("amount", amount);
// item.put("note", transaction.getNote());

// transactionList.add(item);
// }

// // ---------------- LIFETIME FEED BALANCE ----------------

// List<FeedAccountTransaction> ledger = feedTransactions
// .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
// effectiveCenter,
// memberId);

// BigDecimal outstanding = ZERO;
// BigDecimal lifetimeCashPaid = ZERO;
// BigDecimal lifetimeSettlementDeduction = ZERO;
// BigDecimal lifetimeAdjustmentCredit = ZERO;
// BigDecimal lifetimeAdjustmentDebit = ZERO;

// for (FeedAccountTransaction transaction : ledger) {

// BigDecimal amount = safe(transaction.getAmount());

// switch (transaction.getTransactionType()) {

// case SALE_DEBIT ->
// outstanding = outstanding.add(amount);

// case ADJUSTMENT_DEBIT -> {
// outstanding = outstanding.add(amount);
// lifetimeAdjustmentDebit = lifetimeAdjustmentDebit.add(amount);
// }

// case CASH_PAYMENT -> {
// outstanding = outstanding.subtract(amount);
// lifetimeCashPaid = lifetimeCashPaid.add(amount);
// }

// case MILK_SETTLEMENT_DEDUCTION -> {
// outstanding = outstanding.subtract(amount);
// lifetimeSettlementDeduction = lifetimeSettlementDeduction.add(amount);
// }

// case ADJUSTMENT_CREDIT -> {
// outstanding = outstanding.subtract(amount);
// lifetimeAdjustmentCredit = lifetimeAdjustmentCredit.add(amount);
// }
// }
// }

// outstanding = outstanding.max(ZERO);

// // ---------------- FINALIZED SETTLEMENTS ----------------

// List<MemberSettlement> settlementRows = settlements
// .findByCenter_IdAndMember_IdAndPeriodFromLessThanEqualAndPeriodToGreaterThanEqualOrderByPeriodFromDesc(
// effectiveCenter,
// memberId,
// to,
// from);

// List<Map<String, Object>> settlementList = new ArrayList<>();

// BigDecimal settlementGrossAmount = ZERO;
// BigDecimal settlementFeedDeduction = ZERO;
// BigDecimal settlementAdvanceDeduction = ZERO;
// BigDecimal netPayableAmount = ZERO;

// for (MemberSettlement settlement : settlementRows) {

// BigDecimal gross = safe(settlement.getGrossAmount());
// BigDecimal feedDeduction = safe(settlement.getFeedDeduction());
// BigDecimal advanceDeduction = safe(settlement.getAdvanceDeduction());
// BigDecimal netAmount = safe(settlement.getNetAmount());

// settlementGrossAmount = settlementGrossAmount.add(gross);

// settlementFeedDeduction = settlementFeedDeduction.add(feedDeduction);

// settlementAdvanceDeduction =
// settlementAdvanceDeduction.add(advanceDeduction);

// netPayableAmount = netPayableAmount.add(netAmount);

// Map<String, Object> item = new LinkedHashMap<>();

// item.put("id", settlement.getId());
// item.put("periodFrom", settlement.getPeriodFrom());
// item.put("periodTo", settlement.getPeriodTo());
// item.put("grossAmount", gross);
// item.put("feedDeduction", feedDeduction);
// item.put("advanceDeduction", advanceDeduction);
// item.put("netAmount", netAmount);
// item.put("status", settlement.getStatus());

// settlementList.add(item);
// }

// boolean hasFinalizedSettlement = !settlementRows.isEmpty();

// // ---------------- PENDING SETTLEMENT PREVIEW ----------------

// // Actual ledger balance already includes finalized deductions.
// // If a settlement exists for this selected period, do not
// // calculate or display another pending deduction.

// BigDecimal pendingFeedDeduction = ZERO;
// BigDecimal pendingNetPayable = ZERO;
// BigDecimal projectedFeedOutstanding = outstanding;

// if (!hasFinalizedSettlement) {

// pendingFeedDeduction = milkAmount.min(outstanding);

// pendingNetPayable = milkAmount.subtract(pendingFeedDeduction).max(ZERO);

// projectedFeedOutstanding =
// outstanding.subtract(pendingFeedDeduction).max(ZERO);
// }

// // ---------------- SUMMARY ----------------

// Map<String, Object> summary = new LinkedHashMap<>();

// summary.put("milkCollectionCount", milkRows.size());
// summary.put("totalMilkLitres", totalLitres);
// summary.put("milkGrossAmount", milkAmount);

// summary.put("feedInvoiceCount", sales.size());
// summary.put("feedPurchaseAmount", feedSalesAmount);
// summary.put("feedSalesPaidAmount", feedSalesPaidAmount);

// // Period cash payments and deductions.
// summary.put("feedCashPaid", periodCashPaid);
// summary.put("feedMilkSettlementDeduction",
// periodSettlementDeduction);

// summary.put("feedAdjustmentCredit", periodAdjustmentCredit);
// summary.put("feedAdjustmentDebit", periodAdjustmentDebit);

// // Actual current lifetime balance.
// summary.put("feedOutstandingBalance", outstanding);

// // Lifetime totals kept separately.
// summary.put("lifetimeFeedCashPaid", lifetimeCashPaid);
// summary.put("lifetimeFeedSettlementDeduction",
// lifetimeSettlementDeduction);
// summary.put("lifetimeFeedAdjustmentCredit",
// lifetimeAdjustmentCredit);
// summary.put("lifetimeFeedAdjustmentDebit",
// lifetimeAdjustmentDebit);

// // Finalized settlement values only.
// summary.put("settlementCount", settlementRows.size());
// summary.put("settlementGrossAmount", settlementGrossAmount);
// summary.put("settlementFeedDeduction", settlementFeedDeduction);
// summary.put("settlementAdvanceDeduction",
// settlementAdvanceDeduction);
// summary.put("netPayableAmount", netPayableAmount);
// summary.put("hasFinalizedSettlement", hasFinalizedSettlement);

// // Pending preview values.
// summary.put("pendingFeedDeduction", pendingFeedDeduction);
// summary.put("pendingNetPayableAmount", pendingNetPayable);
// summary.put("projectedFeedOutstandingBalance",
// projectedFeedOutstanding);

// // ---------------- RESPONSE ----------------

// Map<String, Object> response = new LinkedHashMap<>();

// response.put("member", memberResponse(member));
// response.put("centerId", effectiveCenter);
// response.put("from", from);
// response.put("to", to);

// response.put("summary", summary);
// response.put("milkCollections", milkList);
// response.put("feedSales", feedList);
// response.put("feedTransactions", transactionList);
// response.put("settlements", settlementList);

// return response;
// }

// private Long authorizedCenter(
// Authentication authentication,
// Long requestedCenterId) {

// var user = access.currentUser(authentication);

// return access.requireCenter(user, requestedCenterId);
// }

// private Map<String, Object> memberResponse(Member member) {

// Map<String, Object> result = new LinkedHashMap<>();

// result.put("id", member.getId());
// result.put("memberCode", member.getMemberCode());
// result.put("fullName", member.getFullName());
// result.put("mobile", member.getMobile());
// result.put("village", member.getVillage());
// result.put("milkType", member.getMilkType());
// result.put("centerId", member.getCenter().getId());
// result.put("centerName", member.getCenter().getName());

// return result;
// }
// }

// // package in.dattadairy.api;

// // import in.dattadairy.domain.*;
// // import in.dattadairy.repo.*;
// // import in.dattadairy.security.CenterAccessService;

// // import org.springframework.format.annotation.DateTimeFormat;
// // import org.springframework.http.HttpStatus;
// // import org.springframework.security.core.Authentication;
// // import org.springframework.web.bind.annotation.*;
// // import org.springframework.web.server.ResponseStatusException;
// // import org.springframework.transaction.annotation.Transactional;

// // import java.math.BigDecimal;
// // import java.time.LocalDate;
// // import java.util.*;

// // @RestController
// // @RequestMapping("/api/reports/member")
// // @Transactional(readOnly = true)
// // public class MemberReportController {

// // private final MemberRepository members;
// // private final CollectionRepository collections;
// // private final FeedMovementRepository feedMovements;
// // private final FeedAccountTransactionRepository feedTransactions;
// // private final MemberSettlementRepository settlements;
// // private final CenterAccessService access;

// // public MemberReportController(
// // MemberRepository members,
// // CollectionRepository collections,
// // FeedMovementRepository feedMovements,
// // FeedAccountTransactionRepository feedTransactions,
// // MemberSettlementRepository settlements,
// // CenterAccessService access) {

// // this.members = members;
// // this.collections = collections;
// // this.feedMovements = feedMovements;
// // this.feedTransactions = feedTransactions;
// // this.settlements = settlements;
// // this.access = access;
// // }

// // // Search member by center and member code
// // @GetMapping("/search")
// // public Map<String, Object> searchMember(
// // @RequestParam Long centerId,
// // @RequestParam String memberCode,
// // Authentication authentication) {

// // Long effectiveCenter = authorizedCenter(authentication, centerId);

// // Member member = members
// // .findByCenter_IdAndMemberCode(
// // effectiveCenter,
// // memberCode.trim())
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND,
// // "Member not found"));

// // return memberResponse(member);
// // }

// // // Complete member report for selected date range
// // @GetMapping
// // public Map<String, Object> memberReport(
// // @RequestParam Long centerId,
// // @RequestParam String memberCode,
// // @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate
// from,
// // @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
// // Authentication authentication) {

// // if (from == null || to == null || from.isAfter(to)) {
// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Invalid date range");
// // }

// // Long effectiveCenter = authorizedCenter(authentication, centerId);

// // Member member = members
// // .findByCenter_IdAndMemberCode(
// // effectiveCenter,
// // memberCode.trim())
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND,
// // "Member not found"));

// // Long memberId = member.getId();

// // // Milk collection records
// // List<MilkCollection> milkRows =
// //
// collections.findByMember_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
// // memberId, from, to);

// // BigDecimal totalLitres = BigDecimal.ZERO;
// // BigDecimal milkAmount = BigDecimal.ZERO;

// // List<Map<String, Object>> milkList = new ArrayList<>();

// // for (MilkCollection row : milkRows) {
// // totalLitres = totalLitres.add(row.getLitres());
// // milkAmount = milkAmount.add(row.getTotalAmount());

// // Map<String, Object> item = new LinkedHashMap<>();
// // item.put("id", row.getId());
// // item.put("date", row.getCollectionDate());
// // item.put("shift", row.getShift());
// // item.put("milkType", row.getMilkType());
// // item.put("litres", row.getLitres());
// // item.put("fat", row.getFat());
// // item.put("snf", row.getSnf());
// // item.put("ratePerLitre", row.getRatePerLitre());
// // item.put("amount", row.getTotalAmount());

// // milkList.add(item);
// // }

// // // Member feed sales
// // List<FeedMovement> sales = feedMovements
// //
// .findByCenter_IdAndMember_IdAndMovementDateBetweenAndTypeOrderByMovementDateDescIdDesc(
// // effectiveCenter,
// // memberId,
// // from,
// // to,
// // FeedMovement.Type.SALE);

// // BigDecimal feedSalesAmount = BigDecimal.ZERO;
// // BigDecimal feedPaidAmount = BigDecimal.ZERO;

// // List<Map<String, Object>> feedList = new ArrayList<>();

// // for (FeedMovement sale : sales) {
// // feedSalesAmount = feedSalesAmount.add(sale.getTotalAmount());

// // feedPaidAmount = feedPaidAmount.add(sale.getPaidAmount());

// // Map<String, Object> item = new LinkedHashMap<>();
// // item.put("id", sale.getId());
// // item.put("invoiceNo", sale.getInvoiceNo());
// // item.put("date", sale.getMovementDate());
// // item.put("quantity", sale.getQuantity());
// // item.put("unitRate", sale.getUnitRate());
// // item.put("totalAmount", sale.getTotalAmount());
// // item.put("paidAmount", sale.getPaidAmount());
// // item.put("note", sale.getNote());

// // feedList.add(item);
// // }

// // // Feed account transactions for selected period
// // List<FeedAccountTransaction> periodTransactions = feedTransactions
// //
// .findByCenter_IdAndMember_IdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(
// // effectiveCenter,
// // memberId,
// // from,
// // to);

// // List<Map<String, Object>> transactionList = new ArrayList<>();

// // for (FeedAccountTransaction transaction : periodTransactions) {
// // Map<String, Object> item = new LinkedHashMap<>();
// // item.put("id", transaction.getId());
// // item.put("date", transaction.getTransactionDate());
// // item.put("type", transaction.getTransactionType());
// // item.put("amount", transaction.getAmount());
// // item.put("note", transaction.getNote());

// // transactionList.add(item);
// // }

// // // Lifetime outstanding balance from complete ledger
// // List<FeedAccountTransaction> ledger = feedTransactions
// // .findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
// // effectiveCenter,
// // memberId);

// // BigDecimal outstanding = BigDecimal.ZERO;
// // BigDecimal cashPaid = BigDecimal.ZERO;
// // BigDecimal settlementDeduction = BigDecimal.ZERO;
// // BigDecimal adjustmentCredit = BigDecimal.ZERO;
// // BigDecimal adjustmentDebit = BigDecimal.ZERO;

// // for (FeedAccountTransaction transaction : ledger) {
// // BigDecimal amount = transaction.getAmount();

// // switch (transaction.getTransactionType()) {
// // case SALE_DEBIT -> outstanding = outstanding.add(amount);

// // case ADJUSTMENT_DEBIT -> {
// // outstanding = outstanding.add(amount);
// // adjustmentDebit = adjustmentDebit.add(amount);
// // }

// // case CASH_PAYMENT -> {
// // outstanding = outstanding.subtract(amount);
// // cashPaid = cashPaid.add(amount);
// // }

// // case MILK_SETTLEMENT_DEDUCTION -> {
// // outstanding = outstanding.subtract(amount);
// // settlementDeduction = settlementDeduction.add(amount);
// // }

// // case ADJUSTMENT_CREDIT -> {
// // outstanding = outstanding.subtract(amount);
// // adjustmentCredit = adjustmentCredit.add(amount);
// // }
// // }
// // }

// // // Member settlements overlapping selected date range
// // List<MemberSettlement> settlementRows = settlements
// //
// .findByCenter_IdAndMember_IdAndPeriodFromLessThanEqualAndPeriodToGreaterThanEqualOrderByPeriodFromDesc(
// // effectiveCenter,
// // memberId,
// // to,
// // from);

// // List<Map<String, Object>> settlementList = new ArrayList<>();

// // // These totals come only from persisted/finalized settlements.
// // // Do not calculate net payable again from lifetime feed ledger values.
// // BigDecimal settlementGrossAmount = BigDecimal.ZERO;
// // BigDecimal settlementFeedDeduction = BigDecimal.ZERO;
// // BigDecimal settlementAdvanceDeduction = BigDecimal.ZERO;
// // BigDecimal netPayableAmount = BigDecimal.ZERO;

// // for (MemberSettlement settlement : settlementRows) {
// // BigDecimal gross = zeroIfNull(settlement.getGrossAmount());
// // BigDecimal feedDeduction = zeroIfNull(settlement.getFeedDeduction());
// // BigDecimal advanceDeduction =
// zeroIfNull(settlement.getAdvanceDeduction());
// // BigDecimal netAmount = zeroIfNull(settlement.getNetAmount());

// // settlementGrossAmount = settlementGrossAmount.add(gross);
// // settlementFeedDeduction = settlementFeedDeduction.add(feedDeduction);
// // settlementAdvanceDeduction =
// // settlementAdvanceDeduction.add(advanceDeduction);
// // netPayableAmount = netPayableAmount.add(netAmount);

// // Map<String, Object> item = new LinkedHashMap<>();
// // item.put("id", settlement.getId());
// // item.put("periodFrom", settlement.getPeriodFrom());
// // item.put("periodTo", settlement.getPeriodTo());
// // item.put("grossAmount", gross);
// // item.put("feedDeduction", feedDeduction);
// // item.put("advanceDeduction", advanceDeduction);
// // item.put("netAmount", netAmount);
// // item.put("status", settlement.getStatus());

// // settlementList.add(item);
// // }

// // // Summary
// // Map<String, Object> summary = new LinkedHashMap<>();
// // summary.put("milkCollectionCount", milkRows.size());
// // summary.put("totalMilkLitres", totalLitres);
// // summary.put("milkGrossAmount", milkAmount);

// // summary.put("feedInvoiceCount", sales.size());
// // summary.put("feedPurchaseAmount", feedSalesAmount);
// // summary.put("feedCashPaid", cashPaid);
// // summary.put("feedMilkSettlementDeduction",
// // settlementDeduction);
// // summary.put("feedAdjustmentCredit", adjustmentCredit);
// // summary.put("feedAdjustmentDebit", adjustmentDebit);
// // summary.put("feedOutstandingBalance", outstanding);

// // // Settlement totals for the selected date range.
// // // netPayableAmount is sourced from MemberSettlement.netAmount.
// // summary.put("settlementCount", settlementRows.size());
// // summary.put("settlementGrossAmount", settlementGrossAmount);
// // summary.put("settlementFeedDeduction", settlementFeedDeduction);
// // summary.put("settlementAdvanceDeduction", settlementAdvanceDeduction);
// // summary.put("netPayableAmount", netPayableAmount);
// // summary.put("hasFinalizedSettlement", !settlementRows.isEmpty());

// // Map<String, Object> response = new LinkedHashMap<>();
// // response.put("member", memberResponse(member));
// // response.put("centerId", effectiveCenter);
// // response.put("from", from);
// // response.put("to", to);
// // response.put("summary", summary);
// // response.put("milkCollections", milkList);
// // response.put("feedSales", feedList);
// // response.put("feedTransactions", transactionList);
// // response.put("settlements", settlementList);

// // return response;
// // }

// // private BigDecimal zeroIfNull(BigDecimal value) {
// // return value == null ? BigDecimal.ZERO : value;
// // }

// // private Long authorizedCenter(
// // Authentication authentication,
// // Long requestedCenterId) {

// // var user = access.currentUser(authentication);

// // return access.requireCenter(user, requestedCenterId);
// // }

// // private Map<String, Object> memberResponse(Member member) {
// // Map<String, Object> result = new LinkedHashMap<>();

// // result.put("id", member.getId());
// // result.put("memberCode", member.getMemberCode());
// // result.put("fullName", member.getFullName());
// // result.put("mobile", member.getMobile());
// // result.put("village", member.getVillage());
// // result.put("milkType", member.getMilkType());
// // result.put("centerId", member.getCenter().getId());
// // result.put("centerName", member.getCenter().getName());

// // return result;
// // }
// // }