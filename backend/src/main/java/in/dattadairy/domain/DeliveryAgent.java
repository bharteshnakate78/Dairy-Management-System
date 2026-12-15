package in.dattadairy.domain;
import jakarta.persistence.*;
@Entity @Table(name="delivery_agents")
public class DeliveryAgent {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="center_id") private Center center;
 @Column(name="full_name",nullable=false,length=140) private String fullName;
 @Column(nullable=false,length=20) private String mobile;
 @Column(nullable=false) private boolean active=true;
 protected DeliveryAgent(){}
 public DeliveryAgent(Center c,String n,String m){center=c;fullName=n;mobile=m;}
 public Long getId(){return id;} public Center getCenter(){return center;} public String getFullName(){return fullName;} public String getMobile(){return mobile;} public boolean isActive(){return active;}
}
