
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "milk_collections")
public class MilkCollection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id")
    private Member member;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "center_id")
    private Center center;

    @Column(name = "collection_date", nullable = false)
    private LocalDate collectionDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Shift shift;

    @Enumerated(EnumType.STRING)
    @Column(name = "milk_type", nullable = false)
    private MilkType milkType;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal litres;

    @Column(nullable = false, precision = 4, scale = 1)
    private BigDecimal fat;

    @Column(nullable = false, precision = 4, scale = 1)
    private BigDecimal snf;

    @Column(name = "rate_per_litre", nullable = false, precision = 10, scale = 2)
    private BigDecimal ratePerLitre;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "rate_chart_id")
    private RateChart rateChart;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected MilkCollection() {
    }

    public MilkCollection(
            Member member,
            Center center,
            LocalDate collectionDate,
            Shift shift,
            MilkType milkType,
            BigDecimal litres,
            BigDecimal fat,
            BigDecimal snf,
            RateChart rateChart,
            Long createdBy) {

        this.member = member;
        this.center = center;
        this.collectionDate = collectionDate;
        this.shift = shift;
        this.milkType = milkType;
        this.litres = litres;
        this.fat = fat;
        this.snf = snf;
        this.rateChart = rateChart;
        this.ratePerLitre = rateChart.getRatePerLitre();

        this.totalAmount = litres
                .multiply(this.ratePerLitre)
                .setScale(2, RoundingMode.HALF_UP);

        this.createdBy = createdBy;
    }

    public Long getId() {
        return id;
    }

    public LocalDate getCollectionDate() {
        return collectionDate;
    }

    public BigDecimal getLitres() {
        return litres;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public BigDecimal getRatePerLitre() {
        return ratePerLitre;
    }

    public BigDecimal getFat() {
        return fat;
    }

    public BigDecimal getSnf() {
        return snf;
    }

    public MilkType getMilkType() {
        return milkType;
    }

    public Shift getShift() {
        return shift;
    }

    public Member getMember() {
        return member;
    }

    public Center getCenter() {
        return center;
    }

    public RateChart getRateChart() {
        return rateChart;
    }

    // Update member while editing collection
    public void updateMember(Member member) {
        this.member = member;
    }

    // Update collection details and rate
    public void updateCollection(
            BigDecimal litres,
            BigDecimal fat,
            BigDecimal snf,
            RateChart rateChart) {

        this.litres = litres;
        this.fat = fat;
        this.snf = snf;
        this.rateChart = rateChart;
        this.ratePerLitre = rateChart.getRatePerLitre();

        this.totalAmount = litres
                .multiply(this.ratePerLitre)
                .setScale(2, RoundingMode.HALF_UP);
    }
}
