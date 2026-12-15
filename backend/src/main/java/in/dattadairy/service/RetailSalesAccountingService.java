
package in.dattadairy.service;

import in.dattadairy.domain.MilkSale;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

@Service
public class RetailSalesAccountingService {

    private final JdbcTemplate db;

    public RetailSalesAccountingService(JdbcTemplate db) {
        this.db = db;
    }

    @Transactional
    public void recordSale(MilkSale sale, Long userId) {

        if (sale == null || sale.getId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Sale must be saved before accounting entry"
            );
        }

        if (userId == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User information is required"
            );
        }

        Long centerId = sale.getCenter().getId();
        Long customerId = sale.getCustomer() != null
                ? sale.getCustomer().getId()
                : null;

        BigDecimal total = sale.getTotalAmount();
        BigDecimal paid = sale.getPaidAmount();

        if (total == null || paid == null
                || total.signum() <= 0
                || paid.signum() < 0
                || paid.compareTo(total) > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid sale amount or paid amount"
            );
        }

        BigDecimal outstanding = total.subtract(paid);

        // Customer नसताना उधारी ठेवता येणार नाही.
        if (customerId == null && outstanding.signum() > 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Customer is required for credit sale"
            );
        }

        String paymentMethod = sale.getPaymentMethod() == null
                ? "CASH"
                : sale.getPaymentMethod().trim().toUpperCase(Locale.ROOT);

        if (!List.of("CASH", "UPI", "BANK").contains(paymentMethod)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid retail payment method"
            );
        }

        String paymentAccountCode =
                paymentMethod.equals("CASH") ? "CASH" : "BANK";

        // Required accounts
        Long milkSalesAccount = accountId(centerId, "MILK_SALES");

        Long cashOrBankAccount = paid.signum() > 0
                ? accountId(centerId, paymentAccountCode)
                : null;

        Long customerReceivableAccount =
                outstanding.signum() > 0
                        ? accountId(centerId, "CUSTOMER_RECEIVABLE")
                        : null;

        String voucherNo = "RETAIL-SALE-" + sale.getId();

        String description =
                "Retail milk sale #" + sale.getId();

        // Journal header
        db.update(
                """
                INSERT INTO journal_entries
                (center_id, entry_date, voucher_type, voucher_no,
                 description, source_module, source_id, created_by)
                VALUES (?, ?, 'SALE', ?, ?, 'RETAIL_SALE', ?, ?)
                """,
                centerId,
                sale.getSaleDate(),
                voucherNo,
                description,
                sale.getId(),
                userId
        );

        Long journalId = db.queryForObject(
                "SELECT LAST_INSERT_ID()",
                Long.class
        );

        if (journalId == null) {
            throw new IllegalStateException(
                    "Unable to create retail sale journal"
            );
        }

        // Debit: Cash / Bank received
        if (paid.signum() > 0) {
            insertJournalLine(
                    journalId,
                    cashOrBankAccount,
                    paid,
                    BigDecimal.ZERO,
                    "Retail sale payment - " + paymentMethod
            );
        }

        // Debit: Customer outstanding
        if (outstanding.signum() > 0) {
            insertJournalLine(
                    journalId,
                    customerReceivableAccount,
                    outstanding,
                    BigDecimal.ZERO,
                    "Customer outstanding for sale #" + sale.getId()
            );
        }

        // Credit: Milk sales income
        insertJournalLine(
                journalId,
                milkSalesAccount,
                BigDecimal.ZERO,
                total,
                "Milk sale income #" + sale.getId()
        );

        // Customer ledger
        if (customerId != null) {

            // Full sale amount increases customer debit balance.
            db.update(
                    """
                    INSERT INTO party_ledger_entries
                    (center_id, party_type, party_id, entry_date,
                     reference_type, reference_id, debit, credit,
                     narration, journal_entry_id)
                    VALUES (?, 'CUSTOMER', ?, ?, 'RETAIL_SALE',
                            ?, ?, 0, ?, ?)
                    """,
                    centerId,
                    customerId,
                    sale.getSaleDate(),
                    sale.getId(),
                    total,
                    "Retail milk sale #" + sale.getId(),
                    journalId
            );

            // Amount received reduces customer outstanding.
            if (paid.signum() > 0) {
                db.update(
                        """
                        INSERT INTO party_ledger_entries
                        (center_id, party_type, party_id, entry_date,
                         reference_type, reference_id, debit, credit,
                         narration, journal_entry_id)
                        VALUES (?, 'CUSTOMER', ?, ?, 'RETAIL_RECEIPT',
                                ?, 0, ?, ?, ?)
                        """,
                        centerId,
                        customerId,
                        sale.getSaleDate(),
                        sale.getId(),
                        paid,
                        "Payment received for retail sale #" + sale.getId(),
                        journalId
                );
            }
        }
    }

    private Long accountId(Long centerId, String accountCode) {

        List<Long> ids = db.query(
                """
                SELECT id
                FROM accounting_accounts
                WHERE center_id = ?
                  AND account_code = ?
                  AND active = TRUE
                """,
                (rs, rowNum) -> rs.getLong("id"),
                centerId,
                accountCode
        );

        if (ids.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Account not configured: " + accountCode
            );
        }

        return ids.get(0);
    }

    private void insertJournalLine(
            Long journalId,
            Long accountId,
            BigDecimal debit,
            BigDecimal credit,
            String narration
    ) {
        db.update(
                """
                INSERT INTO journal_lines
                (journal_entry_id, account_id, debit, credit, narration)
                VALUES (?, ?, ?, ?, ?)
                """,
                journalId,
                accountId,
                debit,
                credit,
                narration
        );
    }
}
