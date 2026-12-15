
package in.dattadairy.repo;

import in.dattadairy.domain.DairyShipment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DairyShipmentRepository extends JpaRepository<DairyShipment, Long> {

    @EntityGraph(attributePaths = { "center", "company" })
    List<DairyShipment> findByCenter_IdAndShipmentDateBetweenOrderByShipmentDateDescIdDesc(
            Long centerId,
            LocalDate from,
            LocalDate to);

    Optional<DairyShipment> findByIdAndCenter_Id(Long id, Long centerId);
}
