
package in.dattadairy.api;

import in.dattadairy.domain.*;
import in.dattadairy.repo.*;
import in.dattadairy.security.CenterAccessService;
import in.dattadairy.service.RetailSalesAccountingService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/sales")
public class SalesController {

        private final MilkSaleRepository sales;
        private final CustomerRepository customers;
        private final CenterRepository centers;
        private final CenterAccessService access;
        private final MilkStockRepository stock;
        private final RetailSalesAccountingService retailAccounting;
        private final CounterMilkRateRepository counterRates;

        public SalesController(
                        MilkSaleRepository sales,
                        CustomerRepository customers,
                        CenterRepository centers,
                        CenterAccessService access,
                        MilkStockRepository stock,
                        RetailSalesAccountingService retailAccounting,
                        CounterMilkRateRepository counterRates) {

                this.sales = sales;
                this.customers = customers;
                this.centers = centers;
                this.access = access;
                this.stock = stock;
                this.retailAccounting = retailAccounting;
                this.counterRates = counterRates;
        }

        // REQUEST DTOs

        public record CustomerRequest(
                        @NotNull Long centerId,
                        @NotBlank String customerCode,
                        @NotBlank String fullName,
                        String mobile,
                        String address) {
        }

        public record SaleRequest(
                        @NotNull Long centerId,
                        Long customerId,
                        String customerName,
                        @NotNull LocalDate saleDate,
                        @NotNull MilkType milkType,
                        @NotNull MilkSale.SaleType saleType,
                        @NotNull MilkSale.DeliveryMode deliveryMode,
                        @NotNull @DecimalMin("0.01") BigDecimal litres,
                        @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
                        @NotNull @DecimalMin("0.00") BigDecimal paidAmount,
                        String paymentMethod,
                        String deliveryNote) {
        }

        public record CounterRateRequest(
                        @NotNull Long centerId,
                        @NotNull MilkType milkType,
                        @NotBlank String packSize,
                        @NotNull @DecimalMin("0.01") BigDecimal packPrice) {
        }

        // COUNTER PACK RATES

        @GetMapping("/counter-rates")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> getCounterRates(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, centerId);

                return counterRates.findByCenter_IdOrderByMilkTypeAscPackSizeAsc(id)
                                .stream()
                                .map(this::counterRateMap)
                                .toList();
        }

        @PutMapping("/counter-rates")
        @Transactional
        public Map<String, Object> saveCounterRate(
                        @Valid @RequestBody CounterRateRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, r.centerId());

                String pack = r.packSize().trim().toUpperCase(Locale.ROOT);

                if (!List.of("1L", "750ML", "500ML", "250ML").contains(pack)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST, "Unsupported pack size");
                }

                var center = centers.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                var rate = counterRates
                                .findByCenter_IdAndMilkTypeAndPackSize(
                                                id, r.milkType(), pack)
                                .orElseGet(() -> new CounterMilkRate(
                                                center, r.milkType(), pack, r.packPrice()));

                if (rate.getId() != null) {
                        rate.updatePrice(r.packPrice());
                }

                return counterRateMap(counterRates.save(rate));
        }

        private Map<String, Object> counterRateMap(CounterMilkRate r) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", r.getId());
                m.put("centerId", r.getCenter().getId());
                m.put("milkType", r.getMilkType());
                m.put("packSize", r.getPackSize());
                m.put("packPrice", r.getPackPrice());

                return m;
        }

        // CREATE CUSTOMER

        @PostMapping("/customers")
        @Transactional
        public Map<String, Object> createCustomer(
                        @Valid @RequestBody CustomerRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long centerId = access.requireCenter(user, r.centerId());

                var center = centers.findById(centerId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                var c = customers.save(
                                new Customer(
                                                r.customerCode().trim(),
                                                r.fullName().trim(),
                                                r.mobile(),
                                                r.address(),
                                                center));

                return customerMap(c);
        }

        // CUSTOMER LIST

        @GetMapping("/customers")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> customers(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long id = access.requireCenter(user, centerId);

                return customers.findByCenter_IdAndActiveTrueOrderByFullNameAsc(id)
                                .stream()
                                .map(this::customerMap)
                                .toList();
        }

        // CREATE RETAIL MILK SALE

        @PostMapping
        @Transactional
        public Map<String, Object> createSale(
                        @Valid @RequestBody SaleRequest r,
                        Authentication auth) {

                var user = access.currentUser(auth);
                Long centerId = access.requireCenter(user, r.centerId());

                BigDecimal total = r.litres()
                                .multiply(r.ratePerLitre())
                                .setScale(2, java.math.RoundingMode.HALF_UP);

                if (r.paidAmount().compareTo(total) > 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Paid amount cannot exceed sale amount");
                }

                Customer customer = null;

                // REGISTERED CUSTOMER

                if (r.customerId() != null) {

                        customer = customers.findById(r.customerId())
                                        .orElseThrow(() -> new ResponseStatusException(
                                                        HttpStatus.NOT_FOUND, "Customer not found"));

                        if (!customer.getCenter().getId().equals(centerId)) {
                                throw new ResponseStatusException(
                                                HttpStatus.FORBIDDEN,
                                                "Customer belongs to another center");
                        }
                }

                // MANUAL CUSTOMER NAME

                String manualName = r.customerName() == null
                                ? null
                                : r.customerName().trim();

                if (manualName != null && manualName.isBlank()) {
                        manualName = null;
                }

                // DEFAULT COUNTER CUSTOMER

                if (r.deliveryMode() == MilkSale.DeliveryMode.COUNTER
                                && customer == null
                                && manualName == null) {

                        manualName = "Counter Sale";
                }

                // CREDIT SALE REQUIRES REGISTERED CUSTOMER

                if (r.customerId() == null
                                && r.paidAmount().compareTo(total) < 0) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Registered customer is required for credit sale");
                }

                // HOME DELIVERY REQUIRES REGISTERED CUSTOMER

                if (r.deliveryMode() != MilkSale.DeliveryMode.COUNTER
                                && customer == null) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Home delivery requires a customer account");
                }

                var center = centers.findLockedById(centerId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                // CHECK MILK STOCK

                BigDecimal available = stock.balance(centerId, r.milkType());

                if (available.compareTo(r.litres()) < 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Insufficient milk stock. Available: " + available + " L");
                }

                // SAVE SALE

                var sale = sales.save(
                                new MilkSale(
                                                center,
                                                customer,
                                                manualName,
                                                r.saleDate(),
                                                r.milkType(),
                                                r.saleType(),
                                                r.deliveryMode(),
                                                r.litres(),
                                                r.ratePerLitre(),
                                                r.paidAmount(),
                                                r.paymentMethod(),
                                                r.deliveryNote(),
                                                user.getId()));

                // DEDUCT MILK STOCK

                stock.save(
                                new MilkStockMovement(
                                                center,
                                                r.saleDate(),
                                                r.milkType(),
                                                MilkStockMovement.Type.OUTWARD,
                                                r.litres(),
                                                "Milk sale #" + sale.getId(),
                                                user.getId()));

                // ACCOUNTING + CUSTOMER LEDGER

                retailAccounting.recordSale(sale, user.getId());

                return saleMap(sale);
        }

        // SALES LIST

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
                Long id = access.requireCenter(user, centerId);

                return sales.findByCenter_IdAndSaleDateBetweenOrderBySaleDateDescIdDesc(
                                id, from, to)
                                .stream()
                                .map(this::saleMap)
                                .toList();
        }

        // CUSTOMER RESPONSE

        private Map<String, Object> customerMap(Customer c) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", c.getId());
                m.put("customerCode", c.getCustomerCode());
                m.put("fullName", c.getFullName());
                m.put("mobile", Objects.toString(c.getMobile(), ""));
                m.put("address", Objects.toString(c.getAddress(), ""));
                m.put("centerId", c.getCenter().getId());

                return m;
        }

        // SALE RESPONSE

        private Map<String, Object> saleMap(MilkSale s) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", s.getId());
                m.put("centerId", s.getCenter().getId());

                m.put("customerId",
                                s.getCustomer() == null
                                                ? null
                                                : s.getCustomer().getId());

                // REGISTERED NAME OR MANUAL NAME

                String displayName;

                if (s.getCustomer() != null) {
                        displayName = s.getCustomer().getFullName();
                } else if (s.getCustomerName() != null
                                && !s.getCustomerName().isBlank()) {
                        displayName = s.getCustomerName();
                } else {
                        displayName = "Counter Sale";
                }

                m.put("customerName", displayName);

                m.put("saleDate", s.getSaleDate());
                m.put("milkType", s.getMilkType());
                m.put("saleType", s.getSaleType());
                m.put("deliveryMode", s.getDeliveryMode());
                m.put("litres", s.getLitres());
                m.put("ratePerLitre", s.getRatePerLitre());
                m.put("totalAmount", s.getTotalAmount());
                m.put("paidAmount", s.getPaidAmount());

                m.put("balance",
                                s.getTotalAmount().subtract(s.getPaidAmount()));

                m.put("paymentStatus", s.getPaymentStatus());
                m.put("paymentMethod", s.getPaymentMethod());
                m.put("deliveryNote", s.getDeliveryNote());

                return m;
        }
}
