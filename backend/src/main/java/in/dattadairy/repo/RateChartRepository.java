package in.dattadairy.repo;

import in.dattadairy.domain.MilkType;
import in.dattadairy.domain.RateChart;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RateChartRepository extends JpaRepository<RateChart, Long> {
    @Query("select r from RateChart r where r.milkType = :type and r.fat = :fat and r.snf = :snf and r.active = true and r.validFrom <= :date and (r.validTo is null or r.validTo >= :date) order by r.validFrom desc")
    Optional<RateChart> findApplicableRate(@Param("type") MilkType type,
                                          @Param("fat") BigDecimal fat,
                                          @Param("snf") BigDecimal snf,
                                          @Param("date") LocalDate date);

    @Query("select (count(r) > 0) from RateChart r where r.milkType = :type and r.fat = :fat and r.snf = :snf and r.active = true and r.validFrom <= :requestedTo and (r.validTo is null or r.validTo >= :requestedFrom)")
    boolean existsOverlappingRate(@Param("type") MilkType type,
                                  @Param("fat") BigDecimal fat,
                                  @Param("snf") BigDecimal snf,
                                  @Param("requestedFrom") LocalDate requestedFrom,
                                  @Param("requestedTo") LocalDate requestedTo);

    List<RateChart> findByMilkTypeOrderByValidFromDesc(MilkType type);
}
