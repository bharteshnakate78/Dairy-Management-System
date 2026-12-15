package in.dattadairy.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "customers", indexes = @Index(name = "idx_customer_center", columnList = "center_id"))
public class Customer {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "customer_code", nullable = false, unique = true, length = 40) private String customerCode;
    @Column(name = "full_name", nullable = false, length = 140) private String fullName;
    @Column(length = 20) private String mobile;
    @Column(length = 255) private String address;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "center_id") private Center center;
    @Column(nullable = false) private boolean active = true;
    protected Customer() {}
    public Customer(String code, String name, String mobile, String address, Center center) {
        this.customerCode = code; this.fullName = name; this.mobile = mobile; this.address = address; this.center = center;
    }
    public Long getId() { return id; }
    public String getCustomerCode() { return customerCode; }
    public String getFullName() { return fullName; }
    public String getMobile() { return mobile; }
    public String getAddress() { return address; }
    public Center getCenter() { return center; }
    public boolean isActive() { return active; }
}
