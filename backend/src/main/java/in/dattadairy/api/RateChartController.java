package in.dattadairy.api;

import org.springframework.web.server.ResponseStatusException;
import in.dattadairy.domain.*;
import in.dattadairy.repo.RateChartRepository;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.math.*;
import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/rate-chart")
public class RateChartController {
    private final RateChartRepository repo;

    public RateChartController(RateChartRepository r) {
        repo = r;
    }

    public record RateRequest(@NotNull MilkType milkType, @NotNull @DecimalMin("0.0") BigDecimal fat,
            @NotNull @DecimalMin("0.0") BigDecimal snf, @NotNull @DecimalMin("0.0") BigDecimal ratePerLitre,
            @NotNull LocalDate validFrom, LocalDate validTo) {
    }

    @GetMapping
    public List<Map<String, Object>> all(@RequestParam(required = false) MilkType milkType) {
        var l = milkType == null ? repo.findAll() : repo.findByMilkTypeOrderByValidFromDesc(milkType);
        return l.stream()
                .map(x -> Map.<String, Object>of("id", x.getId(), "milkType", x.getMilkType(), "fat", x.getFat(), "snf",
                        x.getSnf(), "ratePerLitre", x.getRatePerLitre(), "validFrom", x.getValidFrom(), "validTo",
                        Objects.toString(x.getValidTo(), "")))
                .toList();
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody @jakarta.validation.Valid RateRequest r) {
        if (r.validTo() != null && r.validTo().isBefore(r.validFrom()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "validTo must not be before validFrom");
        var fat = r.fat().setScale(1, RoundingMode.HALF_UP);
        var snf = r.snf().setScale(1, RoundingMode.HALF_UP);
        var end = r.validTo() == null ? LocalDate.of(9999, 12, 31) : r.validTo();
        if (repo.existsOverlappingRate(r.milkType(), fat, snf, r.validFrom(), end))
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "An active rate already exists for this milk type, FAT, SNF and date range");
        var x = repo.save(new RateChart(r.milkType(), fat, snf, r.ratePerLitre().setScale(2, RoundingMode.HALF_UP),
                r.validFrom(), r.validTo()));
        return Map.of("id", x.getId(), "ratePerLitre", x.getRatePerLitre());
    }
}
