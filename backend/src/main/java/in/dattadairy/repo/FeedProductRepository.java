
package in.dattadairy.repo;

import in.dattadairy.domain.FeedProduct;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface FeedProductRepository extends JpaRepository<FeedProduct, Long> {

    List<FeedProduct> findByCenter_IdAndActiveTrueOrderByNameAsc(Long centerId);

    Optional<FeedProduct> findByIdAndCenter_Id(Long id, Long centerId);
}
