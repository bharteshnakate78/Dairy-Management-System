
package in.dattadairy.repo;

import in.dattadairy.domain.Settlement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;

public interface SettlementRepository extends JpaRepository<Settlement, Long> {

    boolean existsByCenter_IdAndPeriodFromAndPeriodTo(
            Long centerId,
            LocalDate from,
            LocalDate to);

    boolean existsByCenter_IdAndPeriodFromLessThanEqualAndPeriodToGreaterThanEqualAndStatus(
            Long centerId,
            LocalDate collectionDate,
            LocalDate sameCollectionDate,
            String status);
}
