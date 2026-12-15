package in.dattadairy.repo;

import in.dattadairy.domain.MilkCollection;
import in.dattadairy.domain.Shift;
import in.dattadairy.domain.MilkType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.math.BigDecimal;

public interface CollectionRepository extends JpaRepository<MilkCollection, Long> {

    List<MilkCollection> findByCenter_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
            Long centerId,
            LocalDate from,
            LocalDate to);

    List<MilkCollection> findByMember_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
            Long memberId,
            LocalDate from,
            LocalDate to);

    @Query("""
            SELECT COALESCE(SUM(c.litres), 0)
            FROM MilkCollection c
            WHERE c.center.id = :center
            AND c.collectionDate BETWEEN :from AND :to
            """)
    BigDecimal sumLitres(
            @Param("center") Long center,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    @Query("""
            SELECT COALESCE(SUM(c.totalAmount), 0)
            FROM MilkCollection c
            WHERE c.center.id = :center
            AND c.collectionDate BETWEEN :from AND :to
            """)
    BigDecimal sumAmount(
            @Param("center") Long center,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    Optional<MilkCollection> findFirstByMember_IdAndCollectionDateAndShiftAndMilkTypeOrderByIdDesc(
            Long memberId,
            LocalDate collectionDate,
            Shift shift,
            MilkType milkType);

    List<MilkCollection> findByCenter_IdAndCollectionDate(
            Long centerId,
            LocalDate date);
}
