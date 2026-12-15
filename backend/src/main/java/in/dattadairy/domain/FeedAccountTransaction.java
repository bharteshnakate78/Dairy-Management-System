
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "feed_account_transactions", indexes = {
        @Index(name = "idx_feed_account_member_date", columnList = "center_id,member_id,transaction_date,id")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uq_feed_settlement_deduction", columnNames = { "member_settlement_id",
                "transaction_type" })
})
public class FeedAccountTransaction {

    public enum TransactionType {
        SALE_DEBIT,
        CASH_PAYMENT,
        MILK_SETTLEMENT_DEDUCTION,
        ADJUSTMENT_CREDIT,
        ADJUSTMENT_DEBIT
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id", nullable = false)
    private Center center;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "feed_movement_id")
    private FeedMovement feedMovement;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_settlement_id")
    private MemberSettlement memberSettlement;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false, length = 35)
    private TransactionType transactionType;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Column(length = 255)
    private String note;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected FeedAccountTransaction() {
    }

    public FeedAccountTransaction(
            Center center,
            Member member,
            FeedMovement feedMovement,
            MemberSettlement memberSettlement,
            TransactionType transactionType,
            BigDecimal amount,
            LocalDate transactionDate,
            String note,
            Long createdBy) {
        this.center = center;
        this.member = member;
        this.feedMovement = feedMovement;
        this.memberSettlement = memberSettlement;
        this.transactionType = transactionType;
        this.amount = amount;
        this.transactionDate = transactionDate;
        this.note = note;
        this.createdBy = createdBy;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Center getCenter() {
        return center;
    }

    public Member getMember() {
        return member;
    }

    public FeedMovement getFeedMovement() {
        return feedMovement;
    }

    public MemberSettlement getMemberSettlement() {
        return memberSettlement;
    }

    public TransactionType getTransactionType() {
        return transactionType;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public LocalDate getTransactionDate() {
        return transactionDate;
    }

    public String getNote() {
        return note;
    }

    public Long getCreatedBy() {
        return createdBy;
    }
}
