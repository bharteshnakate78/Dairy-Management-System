
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "milk_stock_movements")
public class MilkStockMovement {

    public enum Type {
        OPENING, INWARD, OUTWARD, WASTAGE, ADJUSTMENT
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id")
    private Center center;

    @Column(name = "movement_date", nullable = false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(name = "milk_type", nullable = false)
    private MilkType milkType;

    @Enumerated(EnumType.STRING)
    @Column(name = "movement_type", nullable = false)
    private Type type;

    @Column(name = "quantity_litres", nullable = false, precision = 10, scale = 2)
    private BigDecimal quantity;

    @Column(name = "reference_note")
    private String note;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected MilkStockMovement() {
    }

    public MilkStockMovement(
            Center center,
            LocalDate date,
            MilkType milkType,
            Type type,
            BigDecimal quantity,
            String note,
            Long createdBy) {

        this.center = center;
        this.date = date;
        this.milkType = milkType;
        this.type = type;
        this.quantity = quantity;
        this.note = note;
        this.createdBy = createdBy;
    }

    public void updateMovement(
            LocalDate date,
            MilkType milkType,
            BigDecimal quantity) {

        this.date = date;
        this.milkType = milkType;
        this.quantity = quantity;
    }

    // Update member reference in stock movement
    public void updateNote(String note) {
        this.note = note;
    }

    public Long getId() {
        return id;
    }

    public Center getCenter() {
        return center;
    }

    public LocalDate getDate() {
        return date;
    }

    public MilkType getMilkType() {
        return milkType;
    }

    public Type getType() {
        return type;
    }

    public BigDecimal getQuantity() {
        return quantity;
    }

    public String getNote() {
        return note;
    }
}
