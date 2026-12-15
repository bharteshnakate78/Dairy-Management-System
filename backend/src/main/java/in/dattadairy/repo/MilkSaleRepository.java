package in.dattadairy.repo;

import in.dattadairy.domain.MilkSale;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface MilkSaleRepository extends JpaRepository<MilkSale, Long> {
    List<MilkSale> findByCenter_IdAndSaleDateBetweenOrderBySaleDateDescIdDesc(Long centerId, LocalDate from,
            LocalDate to);
}
