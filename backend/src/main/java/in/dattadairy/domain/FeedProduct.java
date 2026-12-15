
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "feed_products", uniqueConstraints = @UniqueConstraint(name = "uk_feed_center_code", columnNames = {
        "center_id", "product_code" }))
public class FeedProduct {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id")
    private Center center;

    @Column(name = "product_code", nullable = false, length = 40)
    private String productCode;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(length = 30)
    private String unit;

    @Column(name = "purchase_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal purchaseRate;

    @Column(name = "selling_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal sellingRate;

    @Column(nullable = false)
    private boolean active = true;

    protected FeedProduct() {
    }

    public FeedProduct(
            Center center,
            String productCode,
            String name,
            String unit,
            BigDecimal purchaseRate,
            BigDecimal sellingRate) {
        this.center = center;
        this.productCode = productCode;
        this.name = name;
        this.unit = unit;
        this.purchaseRate = purchaseRate;
        this.sellingRate = sellingRate;
    }

    public Long getId() {
        return id;
    }

    public Center getCenter() {
        return center;
    }

    public String getProductCode() {
        return productCode;
    }

    public String getName() {
        return name;
    }

    public String getUnit() {
        return unit;
    }

    public BigDecimal getPurchaseRate() {
        return purchaseRate;
    }

    public BigDecimal getSellingRate() {
        return sellingRate;
    }

    public boolean isActive() {
        return active;
    }
}
