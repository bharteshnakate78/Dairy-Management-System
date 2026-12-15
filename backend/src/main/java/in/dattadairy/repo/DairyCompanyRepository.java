package in.dattadairy.repo;
import in.dattadairy.domain.DairyCompany; import org.springframework.data.jpa.repository.JpaRepository; import java.util.List; import java.util.Optional;
public interface DairyCompanyRepository extends JpaRepository<DairyCompany,Long>{ List<DairyCompany> findByCenter_IdAndActiveTrueOrderByCompanyNameAsc(Long centerId); Optional<DairyCompany> findByIdAndCenter_Id(Long id,Long centerId); }
