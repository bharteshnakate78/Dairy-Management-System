
package in.dattadairy.repo;

import in.dattadairy.domain.Member;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface MemberRepository extends JpaRepository<Member, Long> {

    @Query("""
                SELECT m
                FROM Member m
                JOIN FETCH m.center
                WHERE m.center.id = :centerId
                ORDER BY m.id DESC
            """)
    List<Member> findByCenter_Id(@Param("centerId") Long centerId);

    @Query("""
                SELECT m
                FROM Member m
                JOIN FETCH m.center
                ORDER BY m.id DESC
            """)
    List<Member> findAllWithCenter();

    @Query("""
                SELECT m
                FROM Member m
                JOIN FETCH m.center
                WHERE m.center.id = :centerId
                AND m.active = true
                ORDER BY m.id DESC
            """)
    List<Member> findActiveMembersByCenter(
            @Param("centerId") Long centerId);

    java.util.Optional<Member> findByCenter_IdAndMemberCode(
            Long centerId,
            String memberCode);
}

// package in.dattadairy.repo;

// import in.dattadairy.domain.Member;
// import org.springframework.data.jpa.repository.JpaRepository;
// import org.springframework.data.jpa.repository.Query;
// import org.springframework.data.repository.query.Param;

// import java.util.List;

// public interface MemberRepository extends JpaRepository<Member, Long> {

// @Query("""
// SELECT m
// FROM Member m
// JOIN FETCH m.center
// WHERE m.center.id = :centerId
// ORDER BY m.id DESC
// """)
// List<Member> findActiveMembersByCenter(
// @Param("centerId") Long centerId);
// // List<Member> findByCenter_Id(@Param("centerId") Long centerId);

// @Query("""
// SELECT m
// FROM Member m
// JOIN FETCH m.center
// ORDER BY m.id DESC
// """)
// List<Member> findAllWithCenter();
// }

// // package in.dattadairy.repo;
// // import in.dattadairy.domain.Member; import
// // org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
// // public interface MemberRepository extends
// // JpaRepository<Member,Long>{List<Member> findByCenter_Id(Long centerId);}
