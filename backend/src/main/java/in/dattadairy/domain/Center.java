package in.dattadairy.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "centers")
public class Center {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(name = "center_type", nullable = false)
    private String centerType;

    private String address;

    @Column(nullable = false)
    private boolean active = true;

    protected Center() {
    }

    public Center(String name, String type, String address) {
        this.name = name;
        this.centerType = type;
        this.address = address;
        this.active = true;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getCenterType() { return centerType; }
    public String getAddress() { return address; }
    public boolean isActive() { return active; }

    public void updateDetails(String name, String centerType, String address) {
        this.name = name;
        this.centerType = centerType;
        this.address = address;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
