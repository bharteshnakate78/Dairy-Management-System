
package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.*;
import java.time.*;

@Entity
@Table(name = "milk_sales", indexes = @Index(name = "idx_sale_center_date", columnList = "center_id,sale_date"))
public class MilkSale {

    public enum SaleType {
        RETAIL, WHOLESALE
    }

    public enum DeliveryMode {
        COUNTER, FIXED_DAILY, VARIABLE_DAILY
    }

    public enum PaymentStatus {
        UNPAID, PARTIAL, PAID
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_id")
    private Center center;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Column(name = "customer_name", length = 100)
    private String customerName;

    @Column(name = "sale_date", nullable = false)
    private LocalDate saleDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "milk_type", nullable = false, length = 20)
    private MilkType milkType;

    @Enumerated(EnumType.STRING)
    @Column(name = "sale_type", nullable = false, length = 20)
    private SaleType saleType;

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_mode", nullable = false, length = 24)
    private DeliveryMode deliveryMode;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal litres;

    @Column(name = "rate_per_litre", nullable = false, precision = 10, scale = 2)
    private BigDecimal ratePerLitre;

    @Column(name = "total_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "paid_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal paidAmount;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 16)
    private PaymentStatus paymentStatus;

    @Column(name = "payment_method", nullable = false, length = 20)
    private String paymentMethod = "CASH";

    @Column(name = "delivery_note", length = 255)
    private String deliveryNote;

    @Column(name = "created_by", nullable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected MilkSale() {
    }

    // Existing constructor preserved
    public MilkSale(
            Center center,
            Customer customer,
            LocalDate date,
            MilkType milkType,
            SaleType saleType,
            DeliveryMode deliveryMode,
            BigDecimal litres,
            BigDecimal rate,
            BigDecimal paid,
            String note,
            Long createdBy) {
        this(
                center, customer, null, date, milkType, saleType,
                deliveryMode, litres, rate, paid, "CASH", note, createdBy);
    }

    // Existing payment-method constructor preserved
    public MilkSale(
            Center center,
            Customer customer,
            LocalDate date,
            MilkType milkType,
            SaleType saleType,
            DeliveryMode deliveryMode,
            BigDecimal litres,
            BigDecimal rate,
            BigDecimal paid,
            String paymentMethod,
            String note,
            Long createdBy) {
        this(
                center, customer, null, date, milkType, saleType,
                deliveryMode, litres, rate, paid, paymentMethod, note, createdBy);
    }

    // New constructor with manual customer name
    public MilkSale(
            Center center,
            Customer customer,
            String customerName,
            LocalDate date,
            MilkType milkType,
            SaleType saleType,
            DeliveryMode deliveryMode,
            BigDecimal litres,
            BigDecimal rate,
            BigDecimal paid,
            String paymentMethod,
            String note,
            Long createdBy) {
        this.center = center;
        this.customer = customer;
        this.customerName = (customerName == null || customerName.isBlank())
                ? null
                : customerName.trim();

        this.saleDate = date;
        this.milkType = milkType;
        this.saleType = saleType;
        this.deliveryMode = deliveryMode;
        this.litres = litres;
        this.ratePerLitre = rate;

        this.totalAmount = litres.multiply(rate)
                .setScale(2, RoundingMode.HALF_UP);

        this.paidAmount = paid == null ? BigDecimal.ZERO : paid;

        this.paymentStatus = this.paidAmount.compareTo(BigDecimal.ZERO) == 0
                ? PaymentStatus.UNPAID
                : (this.paidAmount.compareTo(this.totalAmount) >= 0
                        ? PaymentStatus.PAID
                        : PaymentStatus.PARTIAL);

        this.paymentMethod = (paymentMethod == null || paymentMethod.isBlank())
                ? "CASH"
                : paymentMethod;

        this.deliveryNote = note;
        this.createdBy = createdBy;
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

    public String getCustomerName() {
        return customerName;
    }

    public LocalDate getSaleDate() {
        return saleDate;
    }

    public MilkType getMilkType() {
        return milkType;
    }

    public SaleType getSaleType() {
        return saleType;
    }

    public DeliveryMode getDeliveryMode() {
        return deliveryMode;
    }

    public BigDecimal getLitres() {
        return litres;
    }

    public BigDecimal getRatePerLitre() {
        return ratePerLitre;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public BigDecimal getPaidAmount() {
        return paidAmount;
    }

    public PaymentStatus getPaymentStatus() {
        return paymentStatus;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public String getDeliveryNote() {
        return deliveryNote;
    }
}
