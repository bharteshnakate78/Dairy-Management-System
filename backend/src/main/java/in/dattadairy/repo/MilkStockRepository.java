
package in.dattadairy.repo;

import in.dattadairy.domain.MilkStockMovement;
import in.dattadairy.domain.MilkType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface MilkStockRepository
        extends JpaRepository<MilkStockMovement, Long> {

    List<MilkStockMovement> findByCenter_IdAndDateBetweenOrderByDateDescIdDesc(
            Long centerId,
            LocalDate from,
            LocalDate to);

    List<MilkStockMovement> findByCenter_IdAndTypeAndNote(
            Long centerId,
            MilkStockMovement.Type type,
            String note);

    @Query(value = """
            SELECT COALESCE(
                SUM(
                    CASE
                        WHEN movement_type IN ('OPENING','INWARD','ADJUSTMENT')
                        THEN quantity_litres
                        ELSE -quantity_litres
                    END
                ), 0
            )
            FROM milk_stock_movements
            WHERE center_id = :centerId
            AND milk_type = :milkType
            """, nativeQuery = true)
    BigDecimal balance(
            @Param("centerId") Long centerId,
            @Param("milkType") MilkType milkType);
}
