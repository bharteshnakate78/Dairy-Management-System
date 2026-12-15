package in.dattadairy.repo;

import in.dattadairy.domain.FeedAccountTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface FeedAccountTransactionRepository
        extends JpaRepository<FeedAccountTransaction, Long> {

    List<FeedAccountTransaction> findByFeedMovement_IdIn(
            Collection<Long> movementIds);

    List<FeedAccountTransaction> findByCenter_IdAndMember_IdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(
            Long centerId,
            Long memberId,
            LocalDate from,
            LocalDate to);

    List<FeedAccountTransaction> findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
            Long centerId,
            Long memberId);
}
