package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "delivery_plans")
public class DeliveryPlan {
    public enum Mode {
        FIXED_DAILY, VARIABLE_DAILY
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id")
    private Center center;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private Customer customer;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "delivery_agent_id")
    private DeliveryAgent agent;
    @Enumerated(EnumType.STRING)
    @Column(name = "milk_type", nullable = false)
    private MilkType milkType;
    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_mode", nullable = false)
    private Mode mode;
    @Column(name = "fixed_litres", nullable = false, precision = 10, scale = 2)
    private BigDecimal fixedLitres;
    @Column(name = "rate_per_litre", nullable = false, precision = 10, scale = 2)
    private BigDecimal ratePerLitre;
    @Column(nullable = false)
    private boolean active = true;
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;
    @Column(name = "end_date")
    private LocalDate endDate;
    private String note;

    protected DeliveryPlan() {
    }

    public DeliveryPlan(Center c, Customer customer, DeliveryAgent agent, MilkType type, Mode mode, BigDecimal litres,
            BigDecimal rate, LocalDate start, LocalDate end, String note) {
        this.center = c;
        this.customer = customer;
        this.agent = agent;
        this.milkType = type;
        this.mode = mode;
        this.fixedLitres = litres;
        this.ratePerLitre = rate;
        this.startDate = start;
        this.endDate = end;
        this.note = note;
    }

    public Long getId() {
        return id;
    }

    public Center getCenter() {
        return center;
    }

    public Customer getCustomer() {
        return customer;
    }

    public DeliveryAgent getAgent() {
        return agent;
    }

    public MilkType getMilkType() {
        return milkType;
    }

    public Mode getMode() {
        return mode;
    }

    public BigDecimal getFixedLitres() {
        return fixedLitres;
    }

    public BigDecimal getRatePerLitre() {
        return ratePerLitre;
    }

    public boolean isActive() {
        return active;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public String getNote() {
        return note;
    }

    public void update(
            DeliveryAgent agent,
            MilkType milkType,
            Mode mode,
            BigDecimal fixedLitres,
            BigDecimal ratePerLitre,
            LocalDate startDate,
            LocalDate endDate,
            String note) {
        this.agent = agent;
        this.milkType = milkType;
        this.mode = mode;
        this.fixedLitres = fixedLitres;
        this.ratePerLitre = ratePerLitre;
        this.startDate = startDate;
        this.endDate = endDate;
        this.note = note;
    }
}
