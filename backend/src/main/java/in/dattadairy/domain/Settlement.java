package in.dattadairy.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.*;

@Entity
@Table(name = "settlements")
public class Settlement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "center_id")
    private Center center;
    @Column(name = "period_from", nullable = false)
    private LocalDate periodFrom;
    @Column(name = "period_to", nullable = false)
    private LocalDate periodTo;
    @Column(name = "total_litres", nullable = false)
    private BigDecimal totalLitres;
    @Column(name = "gross_amount", nullable = false)
    private BigDecimal grossAmount;
    @Column(nullable = false)
    private String status;
    @Column(name = "finalized_at")
    private LocalDateTime finalizedAt;

    protected Settlement() {
    }

    public Settlement(Center c, LocalDate f, LocalDate t, BigDecimal l, BigDecimal a) {
        center = c;
        periodFrom = f;
        periodTo = t;
        totalLitres = l;
        grossAmount = a;
        status = "FINALIZED";
        finalizedAt = LocalDateTime.now();
    }
}
