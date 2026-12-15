package in.dattadairy.repo;
import in.dattadairy.domain.DeliveryAgent; import org.springframework.data.jpa.repository.JpaRepository; import java.util.List;
public interface DeliveryAgentRepository extends JpaRepository<DeliveryAgent,Long>{ List<DeliveryAgent> findByCenter_IdAndActiveTrueOrderByFullNameAsc(Long centerId); }
