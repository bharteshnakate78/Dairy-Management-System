package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name="dairy_shipments")
public class DairyShipment {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="center_id") private Center center;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="company_id") private DairyCompany company;
    @Column(name="shipment_date",nullable=false) private LocalDate shipmentDate;
    @Enumerated(EnumType.STRING) @Column(name="milk_type",nullable=false) private MilkType milkType;
    @Column(nullable=false,precision=12,scale=3) private BigDecimal litres;
    @Column(nullable=false,precision=4,scale=1) private BigDecimal fat;
    @Column(nullable=false,precision=4,scale=1) private BigDecimal snf;
    @Column(name="rate_per_litre",nullable=false,precision=10,scale=2) private BigDecimal ratePerLitre;
    @Column(name="total_amount",nullable=false,precision=14,scale=2) private BigDecimal totalAmount;
    @Column(name="paid_amount",nullable=false,precision=14,scale=2) private BigDecimal paidAmount=BigDecimal.ZERO;
    @Column(name="invoice_number",length=60) private String invoiceNumber;
    @Column(name="vehicle_number",length=30) private String vehicleNumber;
    @Column(length=255) private String note;
    @Column(name="created_by",nullable=false) private Long createdBy;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt=LocalDateTime.now();
    protected DairyShipment(){}
    public DairyShipment(Center center,DairyCompany company,LocalDate date,MilkType type,BigDecimal litres,BigDecimal fat,BigDecimal snf,BigDecimal rate,String invoice,String vehicle,String note,Long userId){
        this.center=center;this.company=company;this.shipmentDate=date;this.milkType=type;this.litres=litres;this.fat=fat;this.snf=snf;this.ratePerLitre=rate;this.totalAmount=litres.multiply(rate).setScale(2,java.math.RoundingMode.HALF_UP);this.invoiceNumber=invoice;this.vehicleNumber=vehicle;this.note=note;this.createdBy=userId;
    }
    public Long getId(){return id;} public Center getCenter(){return center;} public DairyCompany getCompany(){return company;} public LocalDate getShipmentDate(){return shipmentDate;} public MilkType getMilkType(){return milkType;} public BigDecimal getLitres(){return litres;} public BigDecimal getFat(){return fat;} public BigDecimal getSnf(){return snf;} public BigDecimal getRatePerLitre(){return ratePerLitre;} public BigDecimal getTotalAmount(){return totalAmount;} public BigDecimal getPaidAmount(){return paidAmount;} public String getInvoiceNumber(){return invoiceNumber;} public String getVehicleNumber(){return vehicleNumber;} public String getNote(){return note;}
    public BigDecimal getBalance(){return totalAmount.subtract(paidAmount);}
    public void addPayment(BigDecimal amount){if(amount==null||amount.signum()<=0||amount.compareTo(getBalance())>0)throw new IllegalArgumentException("Payment must be greater than zero and cannot exceed outstanding balance");paidAmount=paidAmount.add(amount);}
}
