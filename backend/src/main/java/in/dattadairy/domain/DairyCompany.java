package in.dattadairy.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "dairy_companies")
public class DairyCompany {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "center_id") private Center center;
    @Column(name = "company_name", nullable = false, length = 160) private String companyName;
    @Column(name = "contact_person", length = 120) private String contactPerson;
    @Column(length = 20) private String mobile;
    @Column(length = 255) private String address;
    @Column(nullable = false) private boolean active = true;
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt = LocalDateTime.now();
    protected DairyCompany() {}
    public DairyCompany(Center center, String name, String contactPerson, String mobile, String address) {
        this.center=center; this.companyName=name; this.contactPerson=contactPerson; this.mobile=mobile; this.address=address;
    }
    public Long getId(){return id;} public Center getCenter(){return center;} public String getCompanyName(){return companyName;}
    public String getContactPerson(){return contactPerson;} public String getMobile(){return mobile;} public String getAddress(){return address;} public boolean isActive(){return active;}
    public void update(String name,String contactPerson,String mobile,String address,boolean active){this.companyName=name;this.contactPerson=contactPerson;this.mobile=mobile;this.address=address;this.active=active;}
}
