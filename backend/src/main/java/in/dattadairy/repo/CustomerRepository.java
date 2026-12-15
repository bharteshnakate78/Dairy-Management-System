package in.dattadairy.repo;
import in.dattadairy.domain.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface CustomerRepository extends JpaRepository<Customer, Long> {
    List<Customer> findByCenter_IdAndActiveTrueOrderByFullNameAsc(Long centerId);
}
