package in.dattadairy.repo;

import in.dattadairy.domain.DeliveryPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DeliveryPlanRepository extends JpaRepository<DeliveryPlan, Long> {
    List<DeliveryPlan> findByCenter_IdAndActiveTrue(Long centerId);
}
