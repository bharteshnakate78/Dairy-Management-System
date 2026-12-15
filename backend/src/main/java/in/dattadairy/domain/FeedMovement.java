
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "feed_movements", indexes = @Index(name = "idx_feed_center_date", columnList = "center_id,movement_date"))
public class FeedMovement {

    public enum Type {
        OPENING, PURCHASE, SALE, RETURN, ADJUSTMENT
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id", nullable = false)
    private Center center;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private FeedProduct product;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id")
    private Member member;

    @Column(name = "invoice_no", length = 50)
    private String invoiceNo;

    @Column(name = "movement_date", nullable = false)
    private LocalDate movementDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Type type;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(name = "unit_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal unitRate;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "paid_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal paidAmount;

    @Column(name = "party_name", length = 140)
    private String partyName;

    @Column(length = 255)
    private String note;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected FeedMovement() {
    }

    // Existing constructor - retained for old movement API
    public FeedMovement(
            Center c,
            FeedProduct p,
            LocalDate d,
            Type t,
            BigDecimal q,
            BigDecimal rate,
            BigDecimal paid,
            String party,
            String note,
            Long by) {
        this(c, p, d, t, q, rate, paid, party, note, by, null, null);
    }

    // New constructor - used for member feed sales
    public FeedMovement(
            Center c,
            FeedProduct p,
            LocalDate d,
            Type t,
            BigDecimal q,
            BigDecimal rate,
            BigDecimal paid,
            String party,
            String note,
            Long by,
            Member member,
            String invoiceNo) {
        center = c;
        product = p;
        movementDate = d;
        type = t;
        quantity = q;
        unitRate = rate;
        totalAmount = q.multiply(rate).setScale(2, RoundingMode.HALF_UP);
        paidAmount = paid;
        partyName = party;
        this.note = note;
        createdBy = by;
        this.member = member;
        this.invoiceNo = invoiceNo;
    }

    public Long getId() {
        return id;
    }

    public Center getCenter() {
        return center;
    }

    public FeedProduct getProduct() {
        return product;
    }

    public Member getMember() {
        return member;
    }

    public String getInvoiceNo() {
        return invoiceNo;
    }

    public LocalDate getMovementDate() {
        return movementDate;
    }

    public Type getType() {
        return type;
    }

    public BigDecimal getQuantity() {
        return quantity;
    }

    public BigDecimal getUnitRate() {
        return unitRate;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public BigDecimal getPaidAmount() {
        return paidAmount;
    }

    public String getPartyName() {
        return partyName;
    }

    public String getNote() {
        return note;
    }
}
