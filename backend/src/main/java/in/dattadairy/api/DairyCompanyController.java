
package in.dattadairy.api;

import in.dattadairy.domain.*;
import in.dattadairy.repo.*;
import in.dattadairy.security.CenterAccessService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@RestController
@RequestMapping("/api/dairy-companies")
public class DairyCompanyController {

        private final DairyCompanyRepository companies;
        private final DairyShipmentRepository shipments;
        private final DairyCompanyPaymentRepository payments;
        private final CenterRepository centers;
        private final MilkStockRepository stock;
        private final CenterAccessService access;

        public DairyCompanyController(
                        DairyCompanyRepository companies,
                        DairyShipmentRepository shipments,
                        DairyCompanyPaymentRepository payments,
                        CenterRepository centers,
                        MilkStockRepository stock,
                        CenterAccessService access) {

                this.companies = companies;
                this.shipments = shipments;
                this.payments = payments;
                this.centers = centers;
                this.stock = stock;
                this.access = access;
        }

        public record CompanyRequest(
                        @NotNull Long centerId,
                        @NotBlank @Size(max = 160) String companyName,
                        @Size(max = 120) String contactPerson,
                        @Size(max = 20) String mobile,
                        @Size(max = 255) String address,
                        Boolean active) {
        }

        public record ShipmentRequest(
                        @NotNull Long centerId,
                        @NotNull Long companyId,
                        @NotNull LocalDate shipmentDate,
                        @NotNull MilkType milkType,
                        @NotNull @DecimalMin("0.001") BigDecimal litres,
                        @NotNull @DecimalMin("0.0") @Digits(integer = 3, fraction = 1) BigDecimal fat,
                        @NotNull @DecimalMin("0.0") @Digits(integer = 3, fraction = 1) BigDecimal snf,
                        @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
                        String invoiceNumber,
                        String vehicleNumber,
                        String note) {
        }

        public record PaymentRequest(
                        @NotNull Long centerId,
                        @NotNull Long companyId,
                        @NotNull Long shipmentId,
                        @NotNull LocalDate paymentDate,
                        @NotNull @DecimalMin("0.01") BigDecimal amount,
                        @NotNull DairyCompanyPayment.Method paymentMethod,
                        String referenceNumber,
                        String note) {
        }

        // =========================
        // LIST COMPANIES
        // =========================

        @GetMapping("/companies")
        public List<Map<String, Object>> listCompanies(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, centerId);

                return companies
                                .findByCenter_IdAndActiveTrueOrderByCompanyNameAsc(id)
                                .stream()
                                .map(this::companyMap)
                                .toList();
        }

        // =========================
        // CREATE COMPANY
        // =========================

        @PostMapping("/companies")
        public Map<String, Object> createCompany(
                        @Valid @RequestBody CompanyRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, r.centerId());

                Center center = centers.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                DairyCompany company = companies.save(
                                new DairyCompany(
                                                center,
                                                r.companyName().trim(),
                                                r.contactPerson(),
                                                r.mobile(),
                                                r.address()));

                return companyMap(company);
        }

        // =========================
        // UPDATE COMPANY
        // =========================

        @PutMapping("/companies/{companyId}")
        public Map<String, Object> updateCompany(
                        @PathVariable Long companyId,
                        @Valid @RequestBody CompanyRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, r.centerId());

                DairyCompany company = companies
                                .findByIdAndCenter_Id(companyId, id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Company not found"));

                company.update(
                                r.companyName().trim(),
                                r.contactPerson(),
                                r.mobile(),
                                r.address(),
                                r.active() == null || r.active());

                return companyMap(companies.save(company));
        }

        // =========================
        // CREATE SHIPMENT
        // =========================

        @PostMapping("/shipments")
        @Transactional
        public Map<String, Object> createShipment(
                        @Valid @RequestBody ShipmentRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, r.centerId());

                // Lock center to prevent concurrent stock overselling.
                Center center = centers.findLockedById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                DairyCompany company = companies
                                .findByIdAndCenter_Id(r.companyId(), id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Company not found in this center"));

                if (!company.isActive()) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Selected dairy company is inactive");
                }

                BigDecimal available = stock.balance(id, r.milkType());

                if (available.compareTo(r.litres()) < 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Insufficient milk stock. Available: " + available + " L");
                }

                DairyShipment shipment = shipments.save(
                                new DairyShipment(
                                                center,
                                                company,
                                                r.shipmentDate(),
                                                r.milkType(),
                                                r.litres(),
                                                r.fat(),
                                                r.snf(),
                                                r.ratePerLitre(),
                                                r.invoiceNumber(),
                                                r.vehicleNumber(),
                                                r.note(),
                                                user.getId()));

                stock.save(
                                new MilkStockMovement(
                                                center,
                                                r.shipmentDate(),
                                                r.milkType(),
                                                MilkStockMovement.Type.OUTWARD,
                                                r.litres(),
                                                "Dairy company shipment #" + shipment.getId()
                                                                + " / " + company.getCompanyName(),
                                                user.getId()));

                return shipmentMap(shipment);
        }

        // =========================
        // LIST SHIPMENTS
        // =========================

        @GetMapping("/shipments")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> listShipments(
                        @RequestParam Long centerId,
                        @RequestParam LocalDate from,
                        @RequestParam LocalDate to,
                        Authentication auth) {

                if (to.isBefore(from)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "to must be on or after from");
                }

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, centerId);

                var rows = shipments
                                .findByCenter_IdAndShipmentDateBetweenOrderByShipmentDateDescIdDesc(
                                                id,
                                                from,
                                                to);

                return rows.stream()
                                .map(this::shipmentMap)
                                .toList();
        }

        // =========================
        // RECORD PAYMENT
        // =========================

        @PostMapping("/payments")
        @Transactional
        public Map<String, Object> recordPayment(
                        @Valid @RequestBody PaymentRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, r.centerId());

                Center center = centers.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                DairyCompany company = companies
                                .findByIdAndCenter_Id(r.companyId(), id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Company not found"));

                DairyShipment shipment = shipments
                                .findByIdAndCenter_Id(r.shipmentId(), id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Shipment not found"));

                if (!shipment.getCompany().getId().equals(company.getId())) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Shipment does not belong to this company");
                }

                try {
                        shipment.addPayment(r.amount());
                } catch (IllegalArgumentException ex) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        ex.getMessage());
                }

                shipments.save(shipment);

                DairyCompanyPayment payment = payments.save(
                                new DairyCompanyPayment(
                                                center,
                                                company,
                                                shipment,
                                                r.paymentDate(),
                                                r.amount(),
                                                r.paymentMethod(),
                                                r.referenceNumber(),
                                                r.note(),
                                                user.getId()));

                return paymentMap(payment);
        }

        // =========================
        // LIST PAYMENTS
        // =========================

        @GetMapping("/payments")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> listPayments(
                        @RequestParam Long centerId,
                        @RequestParam LocalDate from,
                        @RequestParam LocalDate to,
                        Authentication auth) {

                if (to.isBefore(from)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "to must be on or after from");
                }

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, centerId);

                var rows = payments
                                .findByCenter_IdAndPaymentDateBetweenOrderByPaymentDateDescIdDesc(
                                                id,
                                                from,
                                                to);

                return rows.stream()
                                .map(this::paymentMap)
                                .toList();
        }

        // =========================
        // COMPANY RESPONSE MAP
        // =========================

        private Map<String, Object> companyMap(DairyCompany c) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", c.getId());
                m.put("centerId", c.getCenter().getId());
                m.put("companyName", c.getCompanyName());
                m.put("contactPerson", Objects.toString(c.getContactPerson(), ""));
                m.put("mobile", Objects.toString(c.getMobile(), ""));
                m.put("address", Objects.toString(c.getAddress(), ""));
                m.put("active", c.isActive());

                return m;
        }

        // =========================
        // SHIPMENT RESPONSE MAP
        // =========================

        private Map<String, Object> shipmentMap(DairyShipment s) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", s.getId());
                m.put("centerId", s.getCenter().getId());
                m.put("companyId", s.getCompany().getId());
                m.put("companyName", s.getCompany().getCompanyName());
                m.put("shipmentDate", s.getShipmentDate());
                m.put("milkType", s.getMilkType());
                m.put("litres", s.getLitres());
                m.put("fat", s.getFat());
                m.put("snf", s.getSnf());
                m.put("ratePerLitre", s.getRatePerLitre());
                m.put("totalAmount", s.getTotalAmount());
                m.put("paidAmount", s.getPaidAmount());
                m.put("balance", s.getBalance());
                m.put("invoiceNumber", s.getInvoiceNumber());
                m.put("vehicleNumber", s.getVehicleNumber());
                m.put("note", s.getNote());

                return m;
        }

        // =========================
        // PAYMENT RESPONSE MAP
        // =========================

        private Map<String, Object> paymentMap(DairyCompanyPayment p) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", p.getId());

                m.put(
                                "companyName",
                                p.getCompany() != null
                                                ? p.getCompany().getCompanyName()
                                                : "");

                DairyShipment shipment = p.getShipment();

                m.put(
                                "shipmentId",
                                shipment != null ? shipment.getId() : null);

                m.put("paymentDate", p.getPaymentDate());
                m.put("amount", p.getAmount());
                m.put("paymentMethod", p.getPaymentMethod());
                m.put("referenceNumber", p.getReferenceNumber());
                m.put("note", p.getNote());

                return m;
        }
}
