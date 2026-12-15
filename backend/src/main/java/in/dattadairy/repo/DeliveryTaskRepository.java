// package in.dattadairy.repo;

// import in.dattadairy.domain.DeliveryTask;
// import org.springframework.data.jpa.repository.JpaRepository;
// import java.time.LocalDate;
// import java.util.List;

// public interface DeliveryTaskRepository extends JpaRepository<DeliveryTask, Long> {
//     List<DeliveryTask> findByCenter_IdAndDeliveryDateOrderByIdAsc(Long centerId, LocalDate date);

//     boolean existsByPlan_IdAndDeliveryDate(Long planId, LocalDate date);
// }

package in.dattadairy.repo;

import in.dattadairy.domain.DeliveryTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface DeliveryTaskRepository extends JpaRepository<DeliveryTask, Long> {

    // Single day delivery tasks
    List<DeliveryTask> findByCenter_IdAndDeliveryDateOrderByIdAsc(
            Long centerId,
            LocalDate date);

    // Date range delivery report
    List<DeliveryTask> findByCenter_IdAndDeliveryDateBetweenOrderByDeliveryDateAscIdAsc(
            Long centerId,
            LocalDate from,
            LocalDate to);

    boolean existsByPlan_IdAndDeliveryDate(
            Long planId,
            LocalDate date);
}
