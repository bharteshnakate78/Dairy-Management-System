package in.dattadairy.repo;
import in.dattadairy.domain.DairyCompanyPayment; import org.springframework.data.jpa.repository.JpaRepository; import java.time.LocalDate; import java.util.List;
public interface DairyCompanyPaymentRepository extends JpaRepository<DairyCompanyPayment,Long>{ List<DairyCompanyPayment> findByCenter_IdAndPaymentDateBetweenOrderByPaymentDateDescIdDesc(Long centerId,LocalDate from,LocalDate to); }
