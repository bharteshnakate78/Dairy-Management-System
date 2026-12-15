package in.dattadairy.repo;
import in.dattadairy.domain.Center;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
public interface CenterRepository extends JpaRepository<Center,Long>{
 @Lock(LockModeType.PESSIMISTIC_WRITE)
 @Query("select c from Center c where c.id = :id")
 Optional<Center> findLockedById(@Param("id") Long id);
}
