package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "counter_milk_rates",
       uniqueConstraints = @UniqueConstraint(name = "uk_counter_rate_center_type_pack",
           columnNames = {"center_id", "milk_type", "pack_size"}))
public class CounterMilkRate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id", nullable = false)
    private Center center;
    @Enumerated(EnumType.STRING)
    @Column(name = "milk_type", nullable = false, length = 20)
    private MilkType milkType;
    @Column(name = "pack_size", nullable = false, length = 20)
    private String packSize;
    @Column(name = "pack_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal packPrice;
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    protected CounterMilkRate() {}
    public CounterMilkRate(Center center, MilkType milkType, String packSize, BigDecimal packPrice) {
        this.center=center; this.milkType=milkType; this.packSize=packSize;
        this.packPrice=packPrice; this.updatedAt=LocalDateTime.now();
    }
    public Long getId(){ return id; }
    public Center getCenter(){ return center; }
    public MilkType getMilkType(){ return milkType; }
    public String getPackSize(){ return packSize; }
    public BigDecimal getPackPrice(){ return packPrice; }
    public void updatePrice(BigDecimal price){ this.packPrice=price; this.updatedAt=LocalDateTime.now(); }
}
