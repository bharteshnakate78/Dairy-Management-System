package in.dattadairy.repo;

import in.dattadairy.domain.FeedMovement;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.util.*;
import java.time.LocalDate;
import java.math.BigDecimal;

public interface FeedMovementRepository extends JpaRepository<FeedMovement, Long> {

        List<FeedMovement> findByCenter_IdAndMovementDateBetweenOrderByMovementDateDescIdDesc(
                        Long centerId,
                        LocalDate from,
                        LocalDate to);

        List<FeedMovement> findByCenter_IdAndInvoiceNoAndTypeOrderByIdAsc(
                        Long centerId,
                        String invoiceNo,
                        FeedMovement.Type type);

        List<FeedMovement> findByCenter_IdAndMember_IdAndMovementDateBetweenAndTypeOrderByMovementDateDescIdDesc(
                        Long centerId,
                        Long memberId,
                        LocalDate from,
                        LocalDate to,
                        FeedMovement.Type type);

        @Query(value = "select coalesce(sum(case when m.type in ('OPENING','PURCHASE','RETURN','ADJUSTMENT') then m.quantity else -m.quantity end),0) from feed_movements m where m.center_id=:centerId and m.product_id=:productId", nativeQuery = true)
        BigDecimal balance(
                        @Param("centerId") Long centerId,
                        @Param("productId") Long productId);

}
