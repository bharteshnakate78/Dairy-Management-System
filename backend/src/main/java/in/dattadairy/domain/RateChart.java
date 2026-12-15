package in.dattadairy.domain;
import jakarta.persistence.*; import java.math.BigDecimal; import java.time.LocalDate;
@Entity @Table(name="rate_chart")
public class RateChart {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Enumerated(EnumType.STRING) @Column(name="milk_type",nullable=false) private MilkType milkType;
 @Column(nullable=false,precision=4,scale=1) private BigDecimal fat;
 @Column(nullable=false,precision=4,scale=1) private BigDecimal snf;
 @Column(name="rate_per_litre",nullable=false,precision=10,scale=2) private BigDecimal ratePerLitre;
 @Column(name="valid_from",nullable=false) private LocalDate validFrom;
 @Column(name="valid_to") private LocalDate validTo;
 @Column(nullable=false) private boolean active=true;
 protected RateChart(){}
 public RateChart(MilkType type,BigDecimal fat,BigDecimal snf,BigDecimal rate,LocalDate from,LocalDate to){this.milkType=type;this.fat=fat;this.snf=snf;this.ratePerLitre=rate;this.validFrom=from;this.validTo=to;}
 public Long getId(){return id;} public MilkType getMilkType(){return milkType;} public BigDecimal getFat(){return fat;} public BigDecimal getSnf(){return snf;} public BigDecimal getRatePerLitre(){return ratePerLitre;} public LocalDate getValidFrom(){return validFrom;} public LocalDate getValidTo(){return validTo;} public boolean isActive(){return active;}
}
