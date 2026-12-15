package in.dattadairy.api;

import in.dattadairy.domain.*;
import in.dattadairy.repo.*;
import in.dattadairy.security.CenterAccessService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/inventory/milk")
public class InventoryController {
    private final MilkStockRepository stock;
    private final CenterRepository centers;
    private final CenterAccessService access;

    public InventoryController(MilkStockRepository s, CenterRepository c, CenterAccessService a) {
        stock = s;
        centers = c;
        access = a;
    }

    public record MovementRequest(@NotNull Long centerId, @NotNull LocalDate movementDate, @NotNull MilkType milkType,
            @NotNull MilkStockMovement.Type movementType, @NotNull @DecimalMin("0.01") BigDecimal quantityLitres,
            String referenceNote) {
    }

    @PostMapping("/movements")
    @Transactional
    public Map<String, Object> add(@Valid @RequestBody MovementRequest r, Authentication auth) {
        var u = access.currentUser(auth);
        Long cid = access.requireCenter(u, r.centerId());
        var center = centers.findLockedById(cid)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Center not found"));
        if (r.movementType() == MilkStockMovement.Type.OUTWARD || r.movementType() == MilkStockMovement.Type.WASTAGE) {
            BigDecimal balance = stock.balance(cid, r.milkType());
            if (balance.compareTo(r.quantityLitres()) < 0)
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Insufficient milk stock. Available: " + balance + " L");
        }
        return map(stock.save(new MilkStockMovement(center, r.movementDate(), r.milkType(), r.movementType(),
                r.quantityLitres(), r.referenceNote(), u.getId())));
    }

    @GetMapping("/balance")
    public Map<String, Object> balance(@RequestParam(required = false) Long centerId, Authentication auth) {
        var u = access.currentUser(auth);
        Long cid = access.requireCenter(u, centerId);
        return Map.of("centerId", cid, "cowLitres", stock.balance(cid, MilkType.COW), "buffaloLitres",
                stock.balance(cid, MilkType.BUFFALO), "totalLitres",
                stock.balance(cid, MilkType.COW).add(stock.balance(cid, MilkType.BUFFALO)));
    }

    @GetMapping("/movements")
    public List<Map<String, Object>> movements(@RequestParam(required = false) Long centerId,
            @RequestParam LocalDate from, @RequestParam LocalDate to, Authentication auth) {
        var u = access.currentUser(auth);
        Long cid = access.requireCenter(u, centerId);
        if (to.isBefore(from))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "to must be on or after from");
        return stock.findByCenter_IdAndDateBetweenOrderByDateDescIdDesc(cid, from, to).stream().map(this::map).toList();
    }

    private Map<String, Object> map(MilkStockMovement m) {
        return Map.of("id", m.getId(), "centerId", m.getCenter().getId(), "date", m.getDate(), "milkType",
                m.getMilkType(), "movementType", m.getType(), "quantityLitres", m.getQuantity(), "referenceNote",
                Objects.toString(m.getNote(), ""));
    }
}
