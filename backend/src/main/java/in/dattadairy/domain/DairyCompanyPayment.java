package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity @Table(name="dairy_company_payments")
public class DairyCompanyPayment {
    public enum Method { CASH, BANK, UPI }
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="center_id") private Center center;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="company_id") private DairyCompany company;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="shipment_id") private DairyShipment shipment;
    @Column(name="payment_date",nullable=false) private LocalDate paymentDate;
    @Column(nullable=false,precision=14,scale=2) private BigDecimal amount;
    @Enumerated(EnumType.STRING) @Column(name="payment_method",nullable=false) private Method paymentMethod;
    @Column(name="reference_number",length=100) private String referenceNumber;
    @Column(length=255) private String note;
    @Column(name="created_by",nullable=false) private Long createdBy;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt=LocalDateTime.now();
    protected DairyCompanyPayment(){}
    public DairyCompanyPayment(Center c,DairyCompany co,DairyShipment s,LocalDate d,BigDecimal a,Method m,String ref,String note,Long user){center=c;company=co;shipment=s;paymentDate=d;amount=a;paymentMethod=m;referenceNumber=ref;this.note=note;createdBy=user;}
    public Long getId(){return id;} public DairyCompany getCompany(){return company;} public DairyShipment getShipment(){return shipment;} public LocalDate getPaymentDate(){return paymentDate;} public BigDecimal getAmount(){return amount;} public Method getPaymentMethod(){return paymentMethod;} public String getReferenceNumber(){return referenceNumber;} public String getNote(){return note;}
}
