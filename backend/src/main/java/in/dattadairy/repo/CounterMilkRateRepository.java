package in.dattadairy.repo;

import in.dattadairy.domain.CounterMilkRate;
import in.dattadairy.domain.MilkType;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CounterMilkRateRepository extends JpaRepository<CounterMilkRate, Long> {
    List<CounterMilkRate> findByCenter_IdOrderByMilkTypeAscPackSizeAsc(Long centerId);
    Optional<CounterMilkRate> findByCenter_IdAndMilkTypeAndPackSize(Long centerId, MilkType milkType, String packSize);
}
