package in.dattadairy.repo;

import in.dattadairy.domain.MemberSettlement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface MemberSettlementRepository
        extends JpaRepository<MemberSettlement, Long> {

    List<MemberSettlement> findByCenter_IdAndMember_IdAndPeriodFromLessThanEqualAndPeriodToGreaterThanEqualOrderByPeriodFromDesc(
            Long centerId,
            Long memberId,
            LocalDate to,
            LocalDate from);
}