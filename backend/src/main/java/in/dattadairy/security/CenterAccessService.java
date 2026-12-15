
package in.dattadairy.security;

import in.dattadairy.domain.AppUser;
import in.dattadairy.domain.Role;
import in.dattadairy.repo.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CenterAccessService {

    private final UserRepository users;

    public CenterAccessService(UserRepository users) {
        this.users = users;
    }

    public AppUser currentUser(Authentication authentication) {

        if (authentication == null || authentication.getName() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required");
        }

        String identity = authentication.getName();

        return users.findByUsernameOrEmail(identity, identity)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "User not found"));
    }

    public boolean isSuperAdmin(AppUser user) {
        return user.getRole() == Role.SUPER_ADMIN;
    }

    public Long requireCenter(AppUser user, Long requestedCenterId) {

        if (isSuperAdmin(user)) {
            if (requestedCenterId == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "centerId is required");
            }

            return requestedCenterId;
        }

        if (user.getCenter() == null) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Your account is not assigned to a center");
        }

        Long assigned = user.getCenter().getId();

        if (requestedCenterId != null
                && !assigned.equals(requestedCenterId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access another center's data");
        }

        return assigned;
    }

    public void assertMemberCenter(AppUser user, Long memberCenterId) {
        if (!isSuperAdmin(user)) {
            requireCenter(user, memberCenterId);
        }
    }
}
