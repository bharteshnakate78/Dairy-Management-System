
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "delivery_tasks", uniqueConstraints = @UniqueConstraint(name = "uq_delivery_task", columnNames = {
        "plan_id", "delivery_date" }))
public class DeliveryTask {

    public enum Status {
        PENDING,
        DELIVERED,
        PARTIAL,
        SKIPPED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id")
    private Center center;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id")
    private DeliveryPlan plan;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "delivery_agent_id")
    private DeliveryAgent agent;

    @Column(name = "delivery_date", nullable = false)
    private LocalDate deliveryDate;

    @Column(name = "planned_litres", nullable = false, precision = 10, scale = 2)
    private BigDecimal plannedLitres;

    @Column(name = "delivered_litres", precision = 10, scale = 2)
    private BigDecimal deliveredLitres;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status = Status.PENDING;

    private String note;

    protected DeliveryTask() {
    }

    public DeliveryTask(
            DeliveryPlan p,
            LocalDate date,
            BigDecimal qty) {
        this.plan = p;
        this.center = p.getCenter();
        this.agent = p.getAgent();
        this.deliveryDate = date;
        this.plannedLitres = qty;
        this.status = Status.PENDING;
    }

    // Update pending delivery task
    public void update(
            BigDecimal plannedLitres,
            DeliveryAgent agent,
            String note) {
        this.plannedLitres = plannedLitres;
        this.agent = agent;
        this.note = note;
    }

    // Complete delivery task
    public void complete(
            BigDecimal qty,
            Status status,
            String note) {
        this.deliveredLitres = qty;
        this.status = status;
        this.note = note;
    }

    public Long getId() {
        return id;
    }

    public Center getCenter() {
        return center;
    }

    public DeliveryPlan getPlan() {
        return plan;
    }

    public DeliveryAgent getAgent() {
        return agent;
    }

    public LocalDate getDeliveryDate() {
        return deliveryDate;
    }

    public BigDecimal getPlannedLitres() {
        return plannedLitres;
    }

    public BigDecimal getDeliveredLitres() {
        return deliveredLitres;
    }

    public Status getStatus() {
        return status;
    }

    public String getNote() {
        return note;
    }
}
