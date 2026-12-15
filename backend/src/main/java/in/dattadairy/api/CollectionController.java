
package in.dattadairy.api;

import in.dattadairy.domain.*;
import in.dattadairy.security.CenterAccessService;
import in.dattadairy.repo.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/collections")
public class CollectionController {

        private final CollectionRepository collections;
        private final MemberRepository members;
        private final RateChartRepository rates;
        private final CenterAccessService access;
        private final CenterRepository centers;
        private final MilkStockRepository stock;
        private final SettlementRepository settlements;

        public CollectionController(
                        CollectionRepository collections,
                        MemberRepository members,
                        RateChartRepository rates,
                        CenterAccessService access,
                        CenterRepository centers,
                        MilkStockRepository stock,
                        SettlementRepository settlements) {

                this.collections = collections;
                this.members = members;
                this.rates = rates;
                this.access = access;
                this.centers = centers;
                this.stock = stock;
                this.settlements = settlements;
        }

        // CREATE COLLECTION REQUEST
        public record CollectionRequest(
                        @NotNull Long memberId,
                        @NotNull LocalDate collectionDate,
                        @NotNull Shift shift,
                        @NotNull MilkType milkType,
                        @NotNull @DecimalMin("0.01") BigDecimal litres,
                        @NotNull @DecimalMin("0.0") BigDecimal fat,
                        @NotNull @DecimalMin("0.0") BigDecimal snf) {
        }

        // UPDATE COLLECTION REQUEST
        // Member ID is now included to allow member change during editing.
        public record UpdateCollectionRequest(
                        @NotNull Long memberId,
                        @NotNull @DecimalMin("0.01") BigDecimal litres,
                        @NotNull @DecimalMin("0.0") BigDecimal fat,
                        @NotNull @DecimalMin("0.0") BigDecimal snf) {
        }

        // MEMBER MILK TYPE VALIDATION
        private void validateMemberMilkType(
                        Member member,
                        MilkType requestedType) {

                String allowedType = member.getMilkType();

                if (allowedType == null
                                || "BOTH".equalsIgnoreCase(allowedType)) {
                        return;
                }

                if (!allowedType.equalsIgnoreCase(requestedType.name())) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "This member is registered for "
                                                        + allowedType
                                                        + " milk only.");
                }
        }

        // FINALIZED SETTLEMENT PROTECTION
        private void preventFinalizedSettlement(
                        Long centerId,
                        LocalDate date) {

                boolean finalized = settlements
                                .existsByCenter_IdAndPeriodFromLessThanEqualAndPeriodToGreaterThanEqualAndStatus(
                                                centerId,
                                                date,
                                                date,
                                                "FINALIZED");

                if (finalized) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "This collection belongs to a finalized settlement and cannot be edited or deleted.");
                }
        }

        // FIND LINKED STOCK MOVEMENT
        private List<MilkStockMovement> findCollectionStock(
                        MilkCollection collection) {

                String note = "Milk collection #" + collection.getId()
                                + " / member "
                                + collection.getMember().getMemberCode();

                List<MilkStockMovement> movements = stock.findByCenter_IdAndTypeAndNote(
                                collection.getCenter().getId(),
                                MilkStockMovement.Type.INWARD,
                                note);

                if (movements.size() != 1) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Linked milk stock entry is missing or duplicated. Collection was not changed.");
                }

                return movements;
        }

        // FIND AUTHORIZED COLLECTION
        private MilkCollection findAuthorizedCollection(
                        Long id,
                        Authentication auth) {

                MilkCollection collection = collections.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Milk collection not found"));

                var user = access.currentUser(auth);

                access.requireCenter(
                                user,
                                collection.getCenter().getId());

                return collection;
        }

        // CREATE COLLECTION
        @PostMapping
        @Transactional
        public Map<String, Object> create(
                        @Valid @RequestBody CollectionRequest request,
                        Authentication auth) {

                Member member = members.findById(request.memberId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Member not found"));

                if (!member.isActive()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Inactive member cannot submit milk");
                }

                validateMemberMilkType(member, request.milkType());

                var user = access.currentUser(auth);

                access.assertMemberCenter(
                                user,
                                member.getCenter().getId());

                Center center = centers.findLockedById(
                                member.getCenter().getId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                BigDecimal fat = request.fat().setScale(
                                1,
                                RoundingMode.HALF_UP);

                BigDecimal snf = request.snf().setScale(
                                1,
                                RoundingMode.HALF_UP);

                var rate = rates.findApplicableRate(
                                request.milkType(),
                                fat,
                                snf,
                                request.collectionDate())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "No active FAT + SNF rate found in Rate Chart."));

                MilkCollection collection = collections.save(
                                new MilkCollection(
                                                member,
                                                center,
                                                request.collectionDate(),
                                                request.shift(),
                                                request.milkType(),
                                                request.litres(),
                                                fat,
                                                snf,
                                                rate,
                                                user.getId()));

                stock.save(
                                new MilkStockMovement(
                                                center,
                                                request.collectionDate(),
                                                request.milkType(),
                                                MilkStockMovement.Type.INWARD,
                                                request.litres(),
                                                "Milk collection #" + collection.getId()
                                                                + " / member " + member.getMemberCode(),
                                                user.getId()));

                return collectionResponse(collection);
        }

        // PREVIOUS DAY FAT / SNF
        @GetMapping("/previous-values")
        @Transactional(readOnly = true)
        public Map<String, Object> previousValues(
                        @RequestParam Long memberId,
                        @RequestParam LocalDate collectionDate,
                        @RequestParam Shift shift,
                        @RequestParam MilkType milkType,
                        Authentication auth) {

                Member member = members.findById(memberId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Member not found"));

                validateMemberMilkType(member, milkType);

                var user = access.currentUser(auth);

                access.assertMemberCenter(
                                user,
                                member.getCenter().getId());

                LocalDate previousDate = collectionDate.minusDays(1);

                var previous = collections
                                .findFirstByMember_IdAndCollectionDateAndShiftAndMilkTypeOrderByIdDesc(
                                                memberId,
                                                previousDate,
                                                shift,
                                                milkType);

                Map<String, Object> response = new LinkedHashMap<>();

                response.put("found", previous.isPresent());
                response.put(
                                "date",
                                previous.map(MilkCollection::getCollectionDate).orElse(null));
                response.put(
                                "fat",
                                previous.map(MilkCollection::getFat).orElse(null));
                response.put(
                                "snf",
                                previous.map(MilkCollection::getSnf).orElse(null));

                return response;
        }

        // RECENT COLLECTION LIST
        @GetMapping
        @Transactional(readOnly = true)
        public List<Map<String, Object>> list(
                        @RequestParam(required = false) Long centerId,
                        @RequestParam LocalDate from,
                        @RequestParam LocalDate to,
                        Authentication auth) {

                if (to.isBefore(from)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "to must be on or after from");
                }

                var user = access.currentUser(auth);

                Long effectiveCenter = access.requireCenter(user, centerId);

                var rows = collections
                                .findByCenter_IdAndCollectionDateBetweenOrderByCollectionDateDesc(
                                                effectiveCenter,
                                                from,
                                                to);

                List<Map<String, Object>> result = new ArrayList<>();

                for (MilkCollection collection : rows) {

                        Map<String, Object> item = new LinkedHashMap<>();

                        item.put("id", collection.getId());
                        item.put("date", collection.getCollectionDate());
                        item.put("memberId", collection.getMember().getId());
                        item.put("member", collection.getMember().getFullName());
                        item.put("memberCode", collection.getMember().getMemberCode());
                        item.put("shift", collection.getShift());
                        item.put("milkType", collection.getMilkType());
                        item.put("litres", collection.getLitres());
                        item.put("fat", collection.getFat());
                        item.put("snf", collection.getSnf());
                        item.put("rate", collection.getRatePerLitre());
                        item.put("amount", collection.getTotalAmount());

                        result.add(item);
                }

                return result;
        }

        // EDIT / UPDATE COLLECTION
        @PutMapping("/{id}")
        @Transactional
        public Map<String, Object> update(
                        @PathVariable Long id,
                        @Valid @RequestBody UpdateCollectionRequest request,
                        Authentication auth) {

                // Find existing collection and verify access
                MilkCollection collection = findAuthorizedCollection(id, auth);

                centers.findLockedById(collection.getCenter().getId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                // Protect finalized settlement
                preventFinalizedSettlement(
                                collection.getCenter().getId(),
                                collection.getCollectionDate());

                // Find linked stock using OLD member code
                List<MilkStockMovement> movements = findCollectionStock(collection);

                // Find selected new member
                Member newMember = members.findById(request.memberId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Selected member not found"));

                // Validate active member
                if (!newMember.isActive()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Inactive member cannot receive milk collection entries");
                }

                // Validate same center
                if (!Objects.equals(
                                newMember.getCenter().getId(),
                                collection.getCenter().getId())) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Selected member does not belong to this collection center");
                }

                // Validate member's registered milk type
                validateMemberMilkType(
                                newMember,
                                collection.getMilkType());

                BigDecimal fat = request.fat().setScale(
                                1,
                                RoundingMode.HALF_UP);

                BigDecimal snf = request.snf().setScale(
                                1,
                                RoundingMode.HALF_UP);

                // Find applicable rate
                RateChart rate = rates.findApplicableRate(
                                collection.getMilkType(),
                                fat,
                                snf,
                                collection.getCollectionDate())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "No active rate found for the updated FAT and SNF."));

                // Update member
                collection.updateMember(newMember);

                // Update milk quantity and amount
                collection.updateCollection(
                                request.litres(),
                                fat,
                                snf,
                                rate);

                // Update linked stock movement
                MilkStockMovement movement = movements.get(0);

                movement.updateMovement(
                                collection.getCollectionDate(),
                                collection.getMilkType(),
                                request.litres());

                // Update stock note with NEW member code
                movement.updateNote(
                                "Milk collection #" + collection.getId()
                                                + " / member " + newMember.getMemberCode());

                collections.save(collection);
                stock.save(movement);

                return collectionResponse(collection);
        }

        // DELETE COLLECTION
        @DeleteMapping("/{id}")
        @Transactional
        @ResponseStatus(HttpStatus.NO_CONTENT)
        public void delete(
                        @PathVariable Long id,
                        Authentication auth) {

                MilkCollection collection = findAuthorizedCollection(id, auth);

                centers.findLockedById(collection.getCenter().getId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                preventFinalizedSettlement(
                                collection.getCenter().getId(),
                                collection.getCollectionDate());

                List<MilkStockMovement> movements = findCollectionStock(collection);

                stock.delete(movements.get(0));
                collections.delete(collection);
        }

        // ABSENT MILK LIST
        @GetMapping("/absent")
        @Transactional(readOnly = true)
        public Map<String, Object> absentList(
                        @RequestParam(required = false) Long centerId,
                        @RequestParam LocalDate date,
                        Authentication auth) {

                var user = access.currentUser(auth);

                Long effectiveCenter = access.requireCenter(user, centerId);

                List<Member> activeMembers = members.findActiveMembersByCenter(effectiveCenter);

                List<MilkCollection> submitted = collections.findByCenter_IdAndCollectionDate(
                                effectiveCenter,
                                date);

                Set<String> submittedKeys = new HashSet<>();

                for (MilkCollection collection : submitted) {

                        submittedKeys.add(
                                        collection.getMember().getId()
                                                        + "_" + collection.getShift()
                                                        + "_" + collection.getMilkType());
                }

                List<Map<String, Object>> morningCow = new ArrayList<>();
                List<Map<String, Object>> morningBuffalo = new ArrayList<>();
                List<Map<String, Object>> eveningCow = new ArrayList<>();
                List<Map<String, Object>> eveningBuffalo = new ArrayList<>();

                for (Member member : activeMembers) {

                        addIfAbsent(
                                        morningCow,
                                        member,
                                        date,
                                        Shift.MORNING,
                                        MilkType.COW,
                                        submittedKeys);

                        addIfAbsent(
                                        morningBuffalo,
                                        member,
                                        date,
                                        Shift.MORNING,
                                        MilkType.BUFFALO,
                                        submittedKeys);

                        addIfAbsent(
                                        eveningCow,
                                        member,
                                        date,
                                        Shift.EVENING,
                                        MilkType.COW,
                                        submittedKeys);

                        addIfAbsent(
                                        eveningBuffalo,
                                        member,
                                        date,
                                        Shift.EVENING,
                                        MilkType.BUFFALO,
                                        submittedKeys);
                }

                Map<String, Object> response = new LinkedHashMap<>();

                response.put("date", date);
                response.put("centerId", effectiveCenter);
                response.put("morningCow", morningCow);
                response.put("morningBuffalo", morningBuffalo);
                response.put("eveningCow", eveningCow);
                response.put("eveningBuffalo", eveningBuffalo);

                return response;
        }

        // ADD MEMBER TO ABSENT LIST IF ELIGIBLE
        private void addIfAbsent(
                        List<Map<String, Object>> target,
                        Member member,
                        LocalDate date,
                        Shift shift,
                        MilkType milkType,
                        Set<String> submittedKeys) {

                String allowedType = member.getMilkType();

                // COW member should not appear in Buffalo list.
                // BUFFALO member should not appear in Cow list.
                // BOTH member can appear in both lists.
                if (allowedType != null
                                && !"BOTH".equalsIgnoreCase(allowedType)
                                && !allowedType.equalsIgnoreCase(milkType.name())) {
                        return;
                }

                String key = member.getId()
                                + "_" + shift
                                + "_" + milkType;

                if (submittedKeys.contains(key)) {
                        return;
                }

                Map<String, Object> item = new LinkedHashMap<>();

                item.put("memberId", member.getId());
                item.put("memberCode", member.getMemberCode());
                item.put("fullName", member.getFullName());
                item.put("date", date);
                item.put("shift", shift);
                item.put("milkType", milkType);

                target.add(item);
        }

        // COLLECTION RESPONSE
        private Map<String, Object> collectionResponse(
                        MilkCollection collection) {

                Map<String, Object> response = new LinkedHashMap<>();

                response.put("id", collection.getId());
                response.put("memberId", collection.getMember().getId());
                response.put("memberCode", collection.getMember().getMemberCode());
                response.put("member", collection.getMember().getFullName());
                response.put("date", collection.getCollectionDate());
                response.put("shift", collection.getShift());
                response.put("litres", collection.getLitres());
                response.put("fat", collection.getFat());
                response.put("snf", collection.getSnf());
                response.put("ratePerLitre", collection.getRatePerLitre());
                response.put("totalAmount", collection.getTotalAmount());
                response.put("milkType", collection.getMilkType());

                return response;
        }
}
