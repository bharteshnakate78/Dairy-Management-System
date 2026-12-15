package in.dattadairy.api;

import in.dattadairy.domain.Member;
import in.dattadairy.domain.Center;
import in.dattadairy.repo.MemberRepository;
import in.dattadairy.repo.CenterRepository;
import in.dattadairy.security.CenterAccessService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/members")
public class MemberController {

    private final MemberRepository members;
    private final CenterRepository centers;
    private final CenterAccessService access;

    public MemberController(
            MemberRepository members,
            CenterRepository centers,
            CenterAccessService access) {

        this.members = members;
        this.centers = centers;
        this.access = access;
    }

    public record MemberRequest(
            @NotBlank String memberCode,
            @NotBlank String fullName,
            String mobile,
            String village,
            @NotNull Long centerId,
            String milkType) {
    }

    @GetMapping
    public List<Map<String, Object>> all(
            @RequestParam(required = false) Long centerId,
            Authentication auth) {

        var user = access.currentUser(auth);

        Long effectiveCenter;

        if (access.isSuperAdmin(user)) {
            effectiveCenter = centerId;
        } else {
            effectiveCenter = access.requireCenter(user, centerId);
        }

        List<Member> list = effectiveCenter == null
                ? members.findAllWithCenter()
                : members.findByCenter_Id(effectiveCenter);

        return list.stream().map(m -> {
            Map<String, Object> row = new LinkedHashMap<>();

            row.put("id", m.getId());
            row.put("memberCode", m.getMemberCode());
            row.put("fullName", m.getFullName());
            row.put("mobile", Objects.toString(m.getMobile(), ""));
            row.put("village", Objects.toString(m.getVillage(), ""));
            row.put("milkType", m.getMilkType());

            Center center = m.getCenter();

            row.put("centerId", center != null ? center.getId() : null);
            row.put("centerName", center != null ? center.getName() : "");

            return row;
        }).toList();
    }

    @PostMapping
    public Map<String, Object> create(
            @RequestBody @Valid MemberRequest r,
            Authentication auth) {

        var user = access.currentUser(auth);

        access.requireCenter(user, r.centerId());

        Center center = centers.findById(r.centerId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Center not found"));

        String milkType = r.milkType() == null
                || r.milkType().isBlank()
                        ? "BOTH"
                        : r.milkType().trim().toUpperCase(Locale.ROOT);

        if (!Set.of("COW", "BUFFALO", "BOTH").contains(milkType)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Milk type must be COW, BUFFALO or BOTH");
        }

        Member member = members.save(
                new Member(
                        r.memberCode().trim(),
                        r.fullName().trim(),
                        r.mobile(),
                        r.village(),
                        center,
                        milkType));

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", member.getId());
        response.put("memberCode", member.getMemberCode());
        response.put("fullName", member.getFullName());
        response.put("milkType", member.getMilkType());

        return response;
    }
}