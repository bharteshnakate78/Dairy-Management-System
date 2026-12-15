
package in.dattadairy.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "app_users")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(length = 60, unique = true)
    private String username;

    @Column(length = 180, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(nullable = false)
    private boolean active = true;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "center_id")
    private Center center;

    protected AppUser() {
    }

    // Existing Admin / Center Admin: email + password
    public AppUser(String name, String email, String hash, Role role) {
        this.fullName = name;
        this.email = email;
        this.passwordHash = hash;
        this.role = role;
        this.active = true;
    }

    // Operator / Accountant: username + password
    public AppUser(String username, String passwordHash, Role role) {
        this.fullName = username;
        this.username = username;
        this.email = null;
        this.passwordHash = passwordHash;
        this.role = role;
        this.active = true;
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getUsername() {
        return username;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public boolean isActive() {
        return active;
    }

    public Center getCenter() {
        return center;
    }

    public void assignCenter(Center center) {
        this.center = center;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}