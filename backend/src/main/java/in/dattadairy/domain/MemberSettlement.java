package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "member_settlements", uniqueConstraints = {
        @UniqueConstraint(name = "uq_member_settlement_period", columnNames = {
                "center_id",
                "member_id",
                "period_from",
                "period_to"
        })
})
public class MemberSettlement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "settlement_id", nullable = false)
    private Settlement settlement;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id", nullable = false)
    private Center center;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Column(name = "period_from", nullable = false)
    private LocalDate periodFrom;

    @Column(name = "period_to", nullable = false)
    private LocalDate periodTo;

    @Column(name = "gross_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal grossAmount = BigDecimal.ZERO;

    @Column(name = "feed_deduction", nullable = false, precision = 14, scale = 2)
    private BigDecimal feedDeduction = BigDecimal.ZERO;

    @Column(name = "advance_deduction", nullable = false, precision = 14, scale = 2)
    private BigDecimal advanceDeduction = BigDecimal.ZERO;

    @Column(name = "net_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal netAmount = BigDecimal.ZERO;

    @Column(nullable = false, length = 20)
    private String status = "FINALIZED";

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected MemberSettlement() {
    }

    // Existing constructor retained for compatibility.
    public MemberSettlement(
            Settlement settlement,
            Center center,
            Member member,
            LocalDate periodFrom,
            LocalDate periodTo,
            BigDecimal grossAmount,
            BigDecimal feedDeduction,
            BigDecimal netAmount) {

        this(
                settlement,
                center,
                member,
                periodFrom,
                periodTo,
                grossAmount,
                feedDeduction,
                BigDecimal.ZERO,
                netAmount
        );
    }

    // Constructor including advance deduction.
    public MemberSettlement(
            Settlement settlement,
            Center center,
            Member member,
            LocalDate periodFrom,
            LocalDate periodTo,
            BigDecimal grossAmount,
            BigDecimal feedDeduction,
            BigDecimal advanceDeduction,
            BigDecimal netAmount) {

        this.settlement = settlement;
        this.center = center;
        this.member = member;
        this.periodFrom = periodFrom;
        this.periodTo = periodTo;
        this.grossAmount = zeroIfNull(grossAmount);
        this.feedDeduction = zeroIfNull(feedDeduction);
        this.advanceDeduction = zeroIfNull(advanceDeduction);
        this.netAmount = zeroIfNull(netAmount);
        this.status = "FINALIZED";
        this.createdAt = LocalDateTime.now();
    }

    private BigDecimal zeroIfNull(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    public Long getId() {
        return id;
    }

    public Settlement getSettlement() {
        return settlement;
    }

    public Center getCenter() {
        return center;
    }

    public Member getMember() {
        return member;
    }

    public LocalDate getPeriodFrom() {
        return periodFrom;
    }

    public LocalDate getPeriodTo() {
        return periodTo;
    }

    public BigDecimal getGrossAmount() {
        return grossAmount;
    }

    public BigDecimal getFeedDeduction() {
        return feedDeduction;
    }

    public BigDecimal getAdvanceDeduction() {
        return advanceDeduction;
    }

    public BigDecimal getNetAmount() {
        return netAmount;
    }

    public String getStatus() {
        return status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
