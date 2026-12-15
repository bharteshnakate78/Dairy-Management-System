
package in.dattadairy.api;

import in.dattadairy.security.CenterAccessService;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/member-milk-payments")
@Transactional(readOnly = true)
public class MemberMilkPaymentController {

    private final JdbcTemplate jdbc;
    private final CenterAccessService access;

    public MemberMilkPaymentController(
            JdbcTemplate jdbc,
            CenterAccessService access) {
        this.jdbc = jdbc;
        this.access = access;
    }

    @GetMapping("/settlements")
    public List<Map<String, Object>> getSettlementPayments(
            @RequestParam Long centerId,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to,
            Authentication authentication) {

        if (from == null || to == null || from.isAfter(to)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid date range");
        }

        var user = access.currentUser(authentication);
        Long effectiveCenter = access.requireCenter(user, centerId);

        String sql = """
                SELECT
                    ms.member_id AS memberId,
                    COALESCE(SUM(ms.net_amount), 0) AS netAmount,
                    COALESCE(SUM(p.paid_amount), 0) AS paidAmount,
                    COALESCE(
                        SUM(
                            GREATEST(
                                ms.net_amount -
                                COALESCE(p.paid_amount, 0),
                                0
                            )
                        ),
                        0
                    ) AS balanceAmount
                FROM member_settlements ms
                LEFT JOIN (
                    SELECT
                        member_settlement_id,
                        SUM(amount) AS paid_amount
                    FROM member_milk_payments
                    WHERE center_id = ?
                    GROUP BY member_settlement_id
                ) p
                    ON p.member_settlement_id = ms.id
                WHERE ms.center_id = ?
                  AND ms.period_from <= ?
                  AND ms.period_to >= ?
                GROUP BY ms.member_id
                ORDER BY ms.member_id
                """;

        return jdbc.query(
                sql,
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();

                    row.put("memberId", rs.getLong("memberId"));
                    row.put(
                            "netAmount",
                            zeroIfNull(rs.getBigDecimal("netAmount")));
                    row.put(
                            "paidAmount",
                            zeroIfNull(rs.getBigDecimal("paidAmount")));
                    row.put(
                            "balanceAmount",
                            zeroIfNull(rs.getBigDecimal("balanceAmount")));

                    return row;
                },
                effectiveCenter,
                effectiveCenter,
                to,
                from
        );
    }

    private BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
