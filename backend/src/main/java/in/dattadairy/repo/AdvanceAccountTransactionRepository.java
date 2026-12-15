
package in.dattadairy.repo;

import in.dattadairy.domain.AdvanceAccountTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface AdvanceAccountTransactionRepository
        extends JpaRepository<AdvanceAccountTransaction, Long> {

    List<AdvanceAccountTransaction>
    findByCenter_IdAndMember_IdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(
            Long centerId,
            Long memberId,
            LocalDate from,
            LocalDate to
    );

    List<AdvanceAccountTransaction>
    findByCenter_IdAndMember_IdOrderByTransactionDateAscIdAsc(
            Long centerId,
            Long memberId
    );
}
