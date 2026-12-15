
package in.dattadairy.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "members")
public class Member {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "member_code", nullable = false, unique = true)
    private String memberCode;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    private String mobile;
    private String village;

    @ManyToOne(optional = false, fetch = FetchType.LAZY)
    @JoinColumn(name = "center_id")
    private Center center;

    @Column(name = "milk_type", nullable = false, length = 10)
    private String milkType = "BOTH";

    @Column(nullable = false)
    private boolean active = true;

    protected Member() {
    }

    public Member(
            String code,
            String name,
            String mobile,
            String village,
            Center center) {

        this(code, name, mobile, village, center, "BOTH");
    }

    public Member(
            String code,
            String name,
            String mobile,
            String village,
            Center center,
            String milkType) {

        this.memberCode = code;
        this.fullName = name;
        this.mobile = mobile;
        this.village = village;
        this.center = center;

        String type = milkType == null
                ? "BOTH"
                : milkType.trim().toUpperCase();

        if (!type.equals("COW")
                && !type.equals("BUFFALO")
                && !type.equals("BOTH")) {
            throw new IllegalArgumentException("Invalid member milk type");
        }

        this.milkType = type;
    }

    public Long getId() {
        return id;
    }

    public String getMemberCode() {
        return memberCode;
    }

    public String getFullName() {
        return fullName;
    }

    public String getMobile() {
        return mobile;
    }

    public String getVillage() {
        return village;
    }

    public Center getCenter() {
        return center;
    }

    public String getMilkType() {
        return milkType;
    }

    public boolean isActive() {
        return active;
    }
}
