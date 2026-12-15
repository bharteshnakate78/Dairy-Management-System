
package in.dattadairy.repo;

import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Role;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByEmail(String email);

    Optional<AppUser> findByUsername(String username);

    @EntityGraph(attributePaths = { "center" })
    Optional<AppUser> findByUsernameOrEmail(String username, String email);

    boolean existsByUsername(String username);

    boolean existsByCenter_IdAndRole(Long centerId, Role role);

    List<AppUser> findAllByCenter_Id(Long centerId);

    @EntityGraph(attributePaths = { "center" })
    @Query("SELECT u FROM AppUser u WHERE LOWER(u.username) = LOWER(:username)")
    Optional<AppUser> findSubUserWithCenterByUsername(
            @Param("username") String username);
}
