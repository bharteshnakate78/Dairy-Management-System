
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
@RequestMapping("/api/delivery")
public class DeliveryController {

        private final DeliveryAgentRepository agents;
        private final DeliveryPlanRepository plans;
        private final DeliveryTaskRepository tasks;
        private final CustomerRepository customers;
        private final CenterRepository centers;
        private final CenterAccessService access;
        private final MilkStockRepository stock;
        private final MilkSaleRepository sales;
        private final RetailSalesAccountingService retailAccounting;

        public DeliveryController(
                        DeliveryAgentRepository agents,
                        DeliveryPlanRepository plans,
                        DeliveryTaskRepository tasks,
                        CustomerRepository customers,
                        CenterRepository centers,
                        CenterAccessService access,
                        MilkStockRepository stock,
                        MilkSaleRepository sales,
                        RetailSalesAccountingService retailAccounting) {

                this.agents = agents;
                this.plans = plans;
                this.tasks = tasks;
                this.customers = customers;
                this.centers = centers;
                this.access = access;
                this.stock = stock;
                this.sales = sales;
                this.retailAccounting = retailAccounting;
        }

        // --------------------------------------------------
        // REQUEST DTOs
        // --------------------------------------------------

        public record AgentRequest(
                        @NotNull Long centerId,
                        @NotBlank String fullName,
                        @NotBlank String mobile) {
        }

        public record PlanRequest(
                        @NotNull Long centerId,
                        Long customerId,
                        @Size(max = 140) String customerName,
                        @Size(max = 20) String customerMobile,
                        Long deliveryAgentId,
                        @NotNull MilkType milkType,
                        @NotNull DeliveryPlan.Mode deliveryMode,
                        @NotNull @DecimalMin("0.00") BigDecimal fixedLitres,
                        @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
                        @NotNull LocalDate startDate,
                        LocalDate endDate,
                        String note) {
        }

        public record UpdatePlanRequest(
                        Long deliveryAgentId,
                        @NotNull MilkType milkType,
                        @NotNull DeliveryPlan.Mode deliveryMode,
                        @NotNull @DecimalMin("0.00") BigDecimal fixedLitres,
                        @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
                        @NotNull LocalDate startDate,
                        LocalDate endDate,
                        String note) {
        }

        public record GenerateRequest(
                        @NotNull Long centerId,
                        @NotNull LocalDate date) {
        }

        public record UpdateTaskRequest(
                        @NotNull @DecimalMin("0.01") BigDecimal plannedLitres,
                        Long deliveryAgentId,
                        String note) {
        }

        public record CompleteRequest(
                        @NotNull @DecimalMin("0.00") BigDecimal deliveredLitres,
                        @NotNull DeliveryTask.Status status,
                        String note) {
        }

        // --------------------------------------------------
        // COMMON VALIDATION
        // --------------------------------------------------

        private DeliveryAgent getAgentForCenter(Long agentId, Long centerId) {

                if (agentId == null) {
                        return null;
                }

                DeliveryAgent agent = agents.findById(agentId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Delivery Boy not found"));

                if (!agent.getCenter().getId().equals(centerId)) {
                        throw new ResponseStatusException(
                                        HttpStatus.FORBIDDEN,
                                        "Delivery Boy belongs to another center");
                }

                return agent;
        }

        // --------------------------------------------------
        // DELIVERY AGENTS
        // --------------------------------------------------

        @PostMapping("/agents")
        @Transactional
        public Map<String, Object> addAgent(
                        @Valid @RequestBody AgentRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long cid = access.requireCenter(u, r.centerId());

                Center center = centers.findById(cid)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                DeliveryAgent saved = agents.save(
                                new DeliveryAgent(
                                                center,
                                                r.fullName().trim(),
                                                r.mobile().trim()));

                return agentMap(saved);
        }

        @GetMapping("/agents")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> agents(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long cid = access.requireCenter(u, centerId);

                return agents.findByCenter_IdAndActiveTrueOrderByFullNameAsc(cid)
                                .stream()
                                .map(this::agentMap)
                                .toList();
        }

        // --------------------------------------------------
        // DELIVERY PLANS
        // --------------------------------------------------

        @PostMapping("/plans")
        @Transactional
        public Map<String, Object> addPlan(
                        @Valid @RequestBody PlanRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long cid = access.requireCenter(u, r.centerId());

                validatePlanDates(r.startDate(), r.endDate());
                validateFixedLitres(r.deliveryMode(), r.fixedLitres());

                Center center = centers.findById(cid)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Center not found"));

                Customer customer;

                if (r.customerId() != null) {

                        customer = customers.findById(r.customerId())
                                        .orElseThrow(() -> new ResponseStatusException(
                                                        HttpStatus.NOT_FOUND,
                                                        "Customer not found"));

                        if (customer.getCenter() == null ||
                                        !customer.getCenter().getId().equals(cid)) {

                                throw new ResponseStatusException(
                                                HttpStatus.FORBIDDEN,
                                                "Customer belongs to another center");
                        }

                } else {

                        String manualName = r.customerName() == null
                                        ? ""
                                        : r.customerName().trim();

                        if (manualName.isBlank()) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Customer is required");
                        }

                        String mobile = r.customerMobile() == null
                                        ? null
                                        : r.customerMobile().trim();

                        if (mobile != null && mobile.isBlank()) {
                                mobile = null;
                        }

                        String customerCode = "HD-" +
                                        UUID.randomUUID()
                                                        .toString()
                                                        .substring(0, 8)
                                                        .toUpperCase(Locale.ROOT);

                        customer = customers.save(
                                        new Customer(
                                                        customerCode,
                                                        manualName,
                                                        mobile,
                                                        null,
                                                        center));
                }

                DeliveryAgent agent = getAgentForCenter(
                                r.deliveryAgentId(),
                                cid);

                DeliveryPlan saved = plans.save(
                                new DeliveryPlan(
                                                center,
                                                customer,
                                                agent,
                                                r.milkType(),
                                                r.deliveryMode(),
                                                r.fixedLitres(),
                                                r.ratePerLitre(),
                                                r.startDate(),
                                                r.endDate(),
                                                r.note()));

                return planMap(saved);
        }

        @GetMapping("/plans")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> plans(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long cid = access.requireCenter(u, centerId);

                return plans.findByCenter_IdAndActiveTrue(cid)
                                .stream()
                                .map(this::planMap)
                                .toList();
        }

        @PutMapping("/plans/{id}")
        @Transactional
        public Map<String, Object> updatePlan(
                        @PathVariable Long id,
                        @Valid @RequestBody UpdatePlanRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);

                DeliveryPlan plan = plans.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Delivery plan not found"));

                Long cid = access.requireCenter(
                                u,
                                plan.getCenter().getId());

                validatePlanDates(r.startDate(), r.endDate());
                validateFixedLitres(r.deliveryMode(), r.fixedLitres());

                DeliveryAgent agent = getAgentForCenter(
                                r.deliveryAgentId(),
                                cid);

                plan.update(
                                agent,
                                r.milkType(),
                                r.deliveryMode(),
                                r.fixedLitres(),
                                r.ratePerLitre(),
                                r.startDate(),
                                r.endDate(),
                                r.note());

                return planMap(plans.save(plan));
        }

        // --------------------------------------------------
        // GENERATE FIXED DAILY TASKS
        // --------------------------------------------------

        @PostMapping("/generate")
        @Transactional
        public Map<String, Object> generate(
                        @Valid @RequestBody GenerateRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long cid = access.requireCenter(u, r.centerId());

                int created = 0;

                for (DeliveryPlan p : plans.findByCenter_IdAndActiveTrue(cid)) {

                        if (p.getStartDate().isAfter(r.date()) ||
                                        (p.getEndDate() != null &&
                                                        p.getEndDate().isBefore(r.date()))) {
                                continue;
                        }

                        if (p.getMode() == DeliveryPlan.Mode.FIXED_DAILY &&
                                        !tasks.existsByPlan_IdAndDeliveryDate(
                                                        p.getId(),
                                                        r.date())) {

                                tasks.save(
                                                new DeliveryTask(
                                                                p,
                                                                r.date(),
                                                                p.getFixedLitres()));

                                created++;
                        }
                }

                Map<String, Object> response = new LinkedHashMap<>();
                response.put("date", r.date());
                response.put("created", created);
                response.put("message", "Fixed daily delivery tasks generated.");

                return response;
        }

        // --------------------------------------------------
        // ADD VARIABLE DELIVERY TASK
        // --------------------------------------------------

        @PostMapping("/plans/{planId}/tasks")
        @Transactional
        public Map<String, Object> addVariableTask(
                        @PathVariable Long planId,
                        @RequestParam LocalDate date,
                        @RequestParam @DecimalMin("0.01") BigDecimal litres,
                        Authentication auth) {

                var u = access.currentUser(auth);

                DeliveryPlan p = plans.findById(planId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Plan not found"));

                access.requireCenter(u, p.getCenter().getId());

                if (p.getMode() != DeliveryPlan.Mode.VARIABLE_DAILY) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Only variable plans accept manual daily quantity");
                }

                if (tasks.existsByPlan_IdAndDeliveryDate(planId, date)) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Task already exists for this date");
                }

                DeliveryTask saved = tasks.save(
                                new DeliveryTask(p, date, litres));

                return taskMap(saved);
        }

        // --------------------------------------------------
        // GET DELIVERY TASKS
        // Supports:
        // /tasks?date=2026-12-14
        // /tasks?from=2026-12-01&to=2026-12-14
        // --------------------------------------------------

        @GetMapping("/tasks")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> tasks(
                        @RequestParam(required = false) Long centerId,
                        @RequestParam(required = false) LocalDate date,
                        @RequestParam(required = false) LocalDate from,
                        @RequestParam(required = false) LocalDate to,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long cid = access.requireCenter(u, centerId);

                // Existing single-day API remains supported.
                if (date != null) {

                        return tasks.findByCenter_IdAndDeliveryDateOrderByIdAsc(
                                        cid,
                                        date)
                                        .stream()
                                        .map(this::taskMap)
                                        .toList();
                }

                // Date range API for Reports.
                if (from == null || to == null) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Please provide date or both from and to dates");
                }

                if (from.isAfter(to)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "From date cannot be after To date");
                }

                return tasks
                                .findByCenter_IdAndDeliveryDateBetweenOrderByDeliveryDateAscIdAsc(
                                                cid,
                                                from,
                                                to)
                                .stream()
                                .map(this::taskMap)
                                .toList();
        }

        // --------------------------------------------------
        // UPDATE PENDING TASK - INLINE EDIT
        // PUT /api/delivery/tasks/{id}
        // --------------------------------------------------

        @PutMapping("/tasks/{id}")
        @Transactional
        public Map<String, Object> updateTask(
                        @PathVariable Long id,
                        @Valid @RequestBody UpdateTaskRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);

                DeliveryTask task = tasks.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Delivery task not found"));

                Long cid = access.requireCenter(
                                u,
                                task.getCenter().getId());

                if (task.getStatus() != DeliveryTask.Status.PENDING) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Only pending delivery tasks can be updated");
                }

                if (r.plannedLitres().compareTo(BigDecimal.ZERO) <= 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Planned litres must be greater than zero");
                }

                DeliveryAgent agent = getAgentForCenter(
                                r.deliveryAgentId(),
                                cid);

                task.update(
                                r.plannedLitres(),
                                agent,
                                r.note());

                return taskMap(tasks.save(task));
        }

        // --------------------------------------------------
        // COMPLETE DELIVERY
        // PATCH /api/delivery/tasks/{id}
        // --------------------------------------------------

        @PatchMapping("/tasks/{id}")
        @Transactional
        public Map<String, Object> complete(
                        @PathVariable Long id,
                        @Valid @RequestBody CompleteRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);

                DeliveryTask task = tasks.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Task not found"));

                access.requireCenter(
                                u,
                                task.getCenter().getId());

                if (task.getStatus() != DeliveryTask.Status.PENDING) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Delivery task has already been processed");
                }

                if (r.deliveredLitres().compareTo(task.getPlannedLitres()) > 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Delivered quantity cannot exceed planned quantity");
                }

                if (r.status() == DeliveryTask.Status.PENDING) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Invalid delivery status");
                }

                if (r.status() == DeliveryTask.Status.DELIVERED ||
                                r.status() == DeliveryTask.Status.PARTIAL) {

                        if (r.deliveredLitres().compareTo(BigDecimal.ZERO) <= 0) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Delivered litres must be greater than zero");
                        }

                        BigDecimal available = stock.balance(
                                        task.getCenter().getId(),
                                        task.getPlan().getMilkType());

                        if (available.compareTo(r.deliveredLitres()) < 0) {
                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "Insufficient milk stock. Available: " +
                                                                available + " L");
                        }

                        DeliveryPlan p = task.getPlan();

                        // 1. Create home delivery milk sale.
                        // Paid amount is zero: customer credit sale.
                        MilkSale sale = sales.save(
                                        new MilkSale(
                                                        task.getCenter(),
                                                        p.getCustomer(),
                                                        task.getDeliveryDate(),
                                                        p.getMilkType(),
                                                        MilkSale.SaleType.RETAIL,
                                                        p.getMode() == DeliveryPlan.Mode.FIXED_DAILY
                                                                        ? MilkSale.DeliveryMode.FIXED_DAILY
                                                                        : MilkSale.DeliveryMode.VARIABLE_DAILY,
                                                        r.deliveredLitres(),
                                                        p.getRatePerLitre(),
                                                        BigDecimal.ZERO,
                                                        "CASH",
                                                        "Home delivery task #" + task.getId(),
                                                        u.getId()));

                        // 2. Deduct delivered milk from stock.
                        stock.save(
                                        new MilkStockMovement(
                                                        task.getCenter(),
                                                        task.getDeliveryDate(),
                                                        p.getMilkType(),
                                                        MilkStockMovement.Type.OUTWARD,
                                                        r.deliveredLitres(),
                                                        "Home delivery sale #" + sale.getId(),
                                                        u.getId()));

                        // 3. Create accounting journal and customer ledger.
                        retailAccounting.recordSale(
                                        sale,
                                        u.getId());
                }

                // 4. Update task status.
                task.complete(
                                r.deliveredLitres(),
                                r.status(),
                                r.note());

                return taskMap(tasks.save(task));
        }

        // --------------------------------------------------
        // VALIDATION HELPERS
        // --------------------------------------------------

        private void validatePlanDates(
                        LocalDate startDate,
                        LocalDate endDate) {

                if (startDate == null) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Start date is required");
                }

                if (endDate != null && endDate.isBefore(startDate)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "End date cannot be before start date");
                }
        }

        private void validateFixedLitres(
                        DeliveryPlan.Mode mode,
                        BigDecimal fixedLitres) {

                if (mode == DeliveryPlan.Mode.FIXED_DAILY &&
                                fixedLitres.compareTo(BigDecimal.ZERO) <= 0) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Fixed daily litres must be greater than zero");
                }
        }

        // --------------------------------------------------
        // RESPONSE MAPPERS
        // --------------------------------------------------

        private Map<String, Object> agentMap(DeliveryAgent a) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", a.getId());
                m.put("centerId", a.getCenter().getId());
                m.put("fullName", a.getFullName());
                m.put("mobile", a.getMobile());

                return m;
        }

        private Map<String, Object> planMap(DeliveryPlan p) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", p.getId());
                m.put("centerId", p.getCenter().getId());
                m.put("customerId", p.getCustomer().getId());
                m.put("customerName", p.getCustomer().getFullName());
                m.put("customerMobile", p.getCustomer().getMobile());

                m.put(
                                "deliveryAgentId",
                                p.getAgent() == null ? null : p.getAgent().getId());

                m.put(
                                "agentName",
                                p.getAgent() == null ? "" : p.getAgent().getFullName());

                m.put("milkType", p.getMilkType());
                m.put("deliveryMode", p.getMode());
                m.put("fixedLitres", p.getFixedLitres());
                m.put("ratePerLitre", p.getRatePerLitre());
                m.put("startDate", p.getStartDate());
                m.put("endDate", p.getEndDate());
                m.put("note", p.getNote());

                return m;
        }

        private Map<String, Object> taskMap(DeliveryTask t) {

                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", t.getId());
                m.put("planId", t.getPlan().getId());
                m.put("centerId", t.getCenter().getId());

                m.put("deliveryDate", t.getDeliveryDate());

                m.put(
                                "customerName",
                                t.getPlan().getCustomer().getFullName());

                m.put(
                                "customerMobile",
                                t.getPlan().getCustomer().getMobile());

                m.put("milkType", t.getPlan().getMilkType());

                m.put(
                                "deliveryAgentId",
                                t.getAgent() == null ? null : t.getAgent().getId());

                m.put(
                                "agentName",
                                t.getAgent() == null ? "" : t.getAgent().getFullName());

                m.put("plannedLitres", t.getPlannedLitres());
                m.put("deliveredLitres", t.getDeliveredLitres());
                m.put("status", t.getStatus());
                m.put("note", t.getNote());

                return m;
        }
}

// package in.dattadairy.api;

// import in.dattadairy.domain.*;
// import in.dattadairy.repo.*;
// import in.dattadairy.security.CenterAccessService;
// import in.dattadairy.service.RetailSalesAccountingService;

// import jakarta.validation.Valid;
// import jakarta.validation.constraints.*;

// import org.springframework.http.HttpStatus;
// import org.springframework.security.core.Authentication;
// import org.springframework.transaction.annotation.Transactional;
// import org.springframework.web.bind.annotation.*;
// import org.springframework.web.server.ResponseStatusException;

// import java.math.BigDecimal;
// import java.time.LocalDate;
// import java.util.*;

// @RestController
// @RequestMapping("/api/delivery")
// public class DeliveryController {

// private final DeliveryAgentRepository agents;
// private final DeliveryPlanRepository plans;
// private final DeliveryTaskRepository tasks;
// private final CustomerRepository customers;
// private final CenterRepository centers;
// private final CenterAccessService access;
// private final MilkStockRepository stock;
// private final MilkSaleRepository sales;
// private final RetailSalesAccountingService retailAccounting;

// public DeliveryController(
// DeliveryAgentRepository agents,
// DeliveryPlanRepository plans,
// DeliveryTaskRepository tasks,
// CustomerRepository customers,
// CenterRepository centers,
// CenterAccessService access,
// MilkStockRepository stock,
// MilkSaleRepository sales,
// RetailSalesAccountingService retailAccounting) {
// this.agents = agents;
// this.plans = plans;
// this.tasks = tasks;
// this.customers = customers;
// this.centers = centers;
// this.access = access;
// this.stock = stock;
// this.sales = sales;
// this.retailAccounting = retailAccounting;
// }

// public record AgentRequest(
// @NotNull Long centerId,
// @NotBlank String fullName,
// @NotBlank String mobile) {
// }

// public record PlanRequest(
// @NotNull Long centerId,
// Long customerId,
// @Size(max = 140) String customerName,
// @Size(max = 20) String customerMobile,
// Long deliveryAgentId,
// @NotNull MilkType milkType,
// @NotNull DeliveryPlan.Mode deliveryMode,
// @NotNull @DecimalMin("0.00") BigDecimal fixedLitres,
// @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
// @NotNull LocalDate startDate,
// LocalDate endDate,
// String note) {
// }

// public record UpdatePlanRequest(
// Long deliveryAgentId,
// @NotNull MilkType milkType,
// @NotNull DeliveryPlan.Mode deliveryMode,
// @NotNull @DecimalMin("0.00") BigDecimal fixedLitres,
// @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
// @NotNull LocalDate startDate,
// LocalDate endDate,
// String note) {
// }

// public record GenerateRequest(
// @NotNull Long centerId,
// @NotNull LocalDate date) {
// }

// public record UpdateTaskRequest(
// @NotNull @DecimalMin("0.01") BigDecimal plannedLitres,
// Long deliveryAgentId,
// String note) {
// }

// public record CompleteRequest(
// @NotNull @DecimalMin("0.00") BigDecimal deliveredLitres,
// @NotNull DeliveryTask.Status status,
// String note) {
// }

// // --------------------------------------------------
// // DELIVERY AGENTS
// // --------------------------------------------------

// @PostMapping("/agents")
// @Transactional
// public Map<String, Object> addAgent(
// @Valid @RequestBody AgentRequest r,
// Authentication auth) {
// var u = access.currentUser(auth);
// Long cid = access.requireCenter(u, r.centerId());

// Center center = centers.findById(cid)
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Center not found"));

// DeliveryAgent saved = agents.save(
// new DeliveryAgent(
// center,
// r.fullName().trim(),
// r.mobile().trim()));

// return agentMap(saved);
// }

// @GetMapping("/agents")
// @Transactional(readOnly = true)
// public List<Map<String, Object>> agents(
// @RequestParam(required = false) Long centerId,
// Authentication auth) {
// var u = access.currentUser(auth);
// Long cid = access.requireCenter(u, centerId);

// return agents.findByCenter_IdAndActiveTrueOrderByFullNameAsc(cid)
// .stream()
// .map(this::agentMap)
// .toList();
// }

// // --------------------------------------------------
// // DELIVERY PLANS
// // --------------------------------------------------

// @PostMapping("/plans")
// @Transactional
// public Map<String, Object> addPlan(
// @Valid @RequestBody PlanRequest r,
// Authentication auth) {
// var u = access.currentUser(auth);
// Long cid = access.requireCenter(u, r.centerId());

// if (r.endDate() != null &&
// r.endDate().isBefore(r.startDate())) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "End date cannot be before start date");
// }

// Center center = centers.findById(cid)
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Center not found"));

// Customer customer;

// if (r.customerId() != null) {

// customer = customers.findById(r.customerId())
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Customer not found"));

// if (!customer.getCenter().getId().equals(cid)) {
// throw new ResponseStatusException(
// HttpStatus.FORBIDDEN,
// "Customer belongs to another center");
// }

// } else {

// String manualName = r.customerName() == null
// ? ""
// : r.customerName().trim();

// if (manualName.isBlank()) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Customer is required");
// }

// String mobile = r.customerMobile() == null
// ? null
// : r.customerMobile().trim();

// if (mobile != null && mobile.isBlank()) {
// mobile = null;
// }

// String customerCode = "HD-" +
// UUID.randomUUID()
// .toString()
// .substring(0, 8)
// .toUpperCase(Locale.ROOT);

// customer = customers.save(
// new Customer(
// customerCode,
// manualName,
// mobile,
// null,
// center));
// }

// DeliveryAgent agent = null;

// if (r.deliveryAgentId() != null) {

// agent = agents.findById(r.deliveryAgentId())
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Delivery agent not found"));

// if (!agent.getCenter().getId().equals(cid)) {
// throw new ResponseStatusException(
// HttpStatus.FORBIDDEN,
// "Agent belongs to another center");
// }
// }

// if (r.deliveryMode() == DeliveryPlan.Mode.FIXED_DAILY &&
// r.fixedLitres().compareTo(BigDecimal.ZERO) <= 0) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Fixed daily litres must be greater than zero");
// }

// DeliveryPlan saved = plans.save(
// new DeliveryPlan(
// center,
// customer,
// agent,
// r.milkType(),
// r.deliveryMode(),
// r.fixedLitres(),
// r.ratePerLitre(),
// r.startDate(),
// r.endDate(),
// r.note()));

// return planMap(saved);
// }

// @GetMapping("/plans")
// @Transactional(readOnly = true)
// public List<Map<String, Object>> plans(
// @RequestParam(required = false) Long centerId,
// Authentication auth) {
// var u = access.currentUser(auth);
// Long cid = access.requireCenter(u, centerId);

// return plans.findByCenter_IdAndActiveTrue(cid)
// .stream()
// .map(this::planMap)
// .toList();
// }

// @PutMapping("/plans/{id}")
// @Transactional
// public Map<String, Object> updatePlan(
// @PathVariable Long id,
// @Valid @RequestBody UpdatePlanRequest r,
// Authentication auth) {
// var u = access.currentUser(auth);

// DeliveryPlan plan = plans.findById(id)
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Delivery plan not found"));

// Long cid = access.requireCenter(
// u,
// plan.getCenter().getId());

// if (r.endDate() != null &&
// r.endDate().isBefore(r.startDate())) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "End date cannot be before start date");
// }

// if (r.deliveryMode() == DeliveryPlan.Mode.FIXED_DAILY &&
// r.fixedLitres().compareTo(BigDecimal.ZERO) <= 0) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Fixed daily litres must be greater than zero");
// }

// DeliveryAgent agent = null;

// if (r.deliveryAgentId() != null) {

// agent = agents.findById(r.deliveryAgentId())
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Delivery Boy not found"));

// if (!agent.getCenter().getId().equals(cid)) {
// throw new ResponseStatusException(
// HttpStatus.FORBIDDEN,
// "Delivery Boy belongs to another center");
// }
// }

// plan.update(
// agent,
// r.milkType(),
// r.deliveryMode(),
// r.fixedLitres(),
// r.ratePerLitre(),
// r.startDate(),
// r.endDate(),
// r.note());

// return planMap(plans.save(plan));
// }

// // --------------------------------------------------
// // GENERATE FIXED DELIVERY TASKS
// // --------------------------------------------------

// @PostMapping("/generate")
// @Transactional
// public Map<String, Object> generate(
// @Valid @RequestBody GenerateRequest r,
// Authentication auth) {
// var u = access.currentUser(auth);
// Long cid = access.requireCenter(u, r.centerId());

// int created = 0;

// for (DeliveryPlan p : plans.findByCenter_IdAndActiveTrue(cid)) {

// if (p.getStartDate().isAfter(r.date()) ||
// (p.getEndDate() != null &&
// p.getEndDate().isBefore(r.date()))) {
// continue;
// }

// if (p.getMode() == DeliveryPlan.Mode.FIXED_DAILY &&
// !tasks.existsByPlan_IdAndDeliveryDate(
// p.getId(),
// r.date())) {

// tasks.save(
// new DeliveryTask(
// p,
// r.date(),
// p.getFixedLitres()));

// created++;
// }
// }

// return Map.of(
// "date", r.date(),
// "created", created,
// "message", "Fixed daily delivery tasks generated.");
// }

// // --------------------------------------------------
// // ADD VARIABLE DELIVERY TASK
// // --------------------------------------------------

// @PostMapping("/plans/{planId}/tasks")
// @Transactional
// public Map<String, Object> addVariableTask(
// @PathVariable Long planId,
// @RequestParam LocalDate date,
// @RequestParam @DecimalMin("0.01") BigDecimal litres,
// Authentication auth) {
// var u = access.currentUser(auth);

// DeliveryPlan p = plans.findById(planId)
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Plan not found"));

// access.requireCenter(u, p.getCenter().getId());

// if (p.getMode() != DeliveryPlan.Mode.VARIABLE_DAILY) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Only variable plans accept manual daily quantity");
// }

// if (tasks.existsByPlan_IdAndDeliveryDate(planId, date)) {
// throw new ResponseStatusException(
// HttpStatus.CONFLICT,
// "Task already exists for this date");
// }

// DeliveryTask saved = tasks.save(
// new DeliveryTask(p, date, litres));

// return taskMap(saved);
// }

// // --------------------------------------------------
// // GET DAILY TASKS
// // --------------------------------------------------

// @GetMapping("/tasks")
// @Transactional(readOnly = true)
// public List<Map<String, Object>> tasks(
// @RequestParam(required = false) Long centerId,
// @RequestParam LocalDate date,
// Authentication auth) {
// var u = access.currentUser(auth);
// Long cid = access.requireCenter(u, centerId);

// return tasks.findByCenter_IdAndDeliveryDateOrderByIdAsc(
// cid,
// date)
// .stream()
// .map(this::taskMap)
// .toList();
// }

// // --------------------------------------------------
// // UPDATE PENDING TASK - INLINE EDIT
// // PUT /api/delivery/tasks/{id}
// // --------------------------------------------------

// @PutMapping("/tasks/{id}")
// @Transactional
// public Map<String, Object> updateTask(
// @PathVariable Long id,
// @Valid @RequestBody UpdateTaskRequest r,
// Authentication auth) {
// var u = access.currentUser(auth);

// DeliveryTask task = tasks.findById(id)
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Delivery task not found"));

// Long cid = access.requireCenter(
// u,
// task.getCenter().getId());

// if (task.getStatus() != DeliveryTask.Status.PENDING) {
// throw new ResponseStatusException(
// HttpStatus.CONFLICT,
// "Only pending delivery tasks can be updated");
// }

// if (r.plannedLitres().compareTo(BigDecimal.ZERO) <= 0) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Planned litres must be greater than zero");
// }

// DeliveryAgent agent = null;

// if (r.deliveryAgentId() != null) {

// agent = agents.findById(r.deliveryAgentId())
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Delivery Boy not found"));

// if (!agent.getCenter().getId().equals(cid)) {
// throw new ResponseStatusException(
// HttpStatus.FORBIDDEN,
// "Delivery Boy belongs to another center");
// }
// }

// task.update(
// r.plannedLitres(),
// agent,
// r.note());

// return taskMap(tasks.save(task));
// }

// // --------------------------------------------------
// // COMPLETE DELIVERY
// // PATCH /api/delivery/tasks/{id}
// // --------------------------------------------------

// @PatchMapping("/tasks/{id}")
// @Transactional
// public Map<String, Object> complete(
// @PathVariable Long id,
// @Valid @RequestBody CompleteRequest r,
// Authentication auth) {
// var u = access.currentUser(auth);

// DeliveryTask task = tasks.findById(id)
// .orElseThrow(() -> new ResponseStatusException(
// HttpStatus.NOT_FOUND,
// "Task not found"));

// access.requireCenter(
// u,
// task.getCenter().getId());

// if (task.getStatus() != DeliveryTask.Status.PENDING) {
// throw new ResponseStatusException(
// HttpStatus.CONFLICT,
// "Delivery task has already been processed");
// }

// if (r.status() == DeliveryTask.Status.DELIVERED &&
// r.deliveredLitres().compareTo(BigDecimal.ZERO) <= 0) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Delivered litres must be greater than zero");
// }

// if (r.deliveredLitres().compareTo(task.getPlannedLitres()) > 0) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Delivered quantity cannot exceed planned quantity");
// }

// if (r.status() == DeliveryTask.Status.DELIVERED ||
// r.status() == DeliveryTask.Status.PARTIAL) {

// if (r.deliveredLitres().compareTo(BigDecimal.ZERO) <= 0) {
// throw new ResponseStatusException(
// HttpStatus.BAD_REQUEST,
// "Delivered litres must be greater than zero");
// }

// BigDecimal available = stock.balance(
// task.getCenter().getId(),
// task.getPlan().getMilkType());

// if (available.compareTo(r.deliveredLitres()) < 0) {
// throw new ResponseStatusException(
// HttpStatus.CONFLICT,
// "Insufficient milk stock. Available: " +
// available + " L");
// }

// DeliveryPlan p = task.getPlan();

// // 1. Create home delivery milk sale.
// var sale = sales.save(
// new MilkSale(
// task.getCenter(),
// p.getCustomer(),
// task.getDeliveryDate(),
// p.getMilkType(),
// MilkSale.SaleType.RETAIL,
// p.getMode() == DeliveryPlan.Mode.FIXED_DAILY
// ? MilkSale.DeliveryMode.FIXED_DAILY
// : MilkSale.DeliveryMode.VARIABLE_DAILY,
// r.deliveredLitres(),
// p.getRatePerLitre(),
// BigDecimal.ZERO,
// "CASH",
// "Home delivery task #" + task.getId(),
// u.getId()));

// // 2. Deduct milk from stock.
// stock.save(
// new MilkStockMovement(
// task.getCenter(),
// task.getDeliveryDate(),
// p.getMilkType(),
// MilkStockMovement.Type.OUTWARD,
// r.deliveredLitres(),
// "Home delivery sale #" + sale.getId(),
// u.getId()));

// // 3. Create accounting journal and customer ledger.
// retailAccounting.recordSale(
// sale,
// u.getId());
// }

// // 4. Update task status.
// task.complete(
// r.deliveredLitres(),
// r.status(),
// r.note());

// return taskMap(tasks.save(task));
// }

// // --------------------------------------------------
// // RESPONSE MAPPERS
// // --------------------------------------------------

// private Map<String, Object> agentMap(DeliveryAgent a) {
// return Map.of(
// "id", a.getId(),
// "centerId", a.getCenter().getId(),
// "fullName", a.getFullName(),
// "mobile", a.getMobile());
// }

// private Map<String, Object> planMap(DeliveryPlan p) {

// Map<String, Object> m = new LinkedHashMap<>();

// m.put("id", p.getId());
// m.put("centerId", p.getCenter().getId());
// m.put("customerId", p.getCustomer().getId());
// m.put("customerName", p.getCustomer().getFullName());

// m.put(
// "deliveryAgentId",
// p.getAgent() == null ? null : p.getAgent().getId());

// m.put(
// "agentName",
// p.getAgent() == null ? "" : p.getAgent().getFullName());

// m.put("milkType", p.getMilkType());
// m.put("deliveryMode", p.getMode());
// m.put("fixedLitres", p.getFixedLitres());
// m.put("ratePerLitre", p.getRatePerLitre());
// m.put("startDate", p.getStartDate());
// m.put("endDate", p.getEndDate());
// m.put("note", p.getNote());

// return m;
// }

// private Map<String, Object> taskMap(DeliveryTask t) {

// Map<String, Object> m = new LinkedHashMap<>();

// m.put("id", t.getId());
// m.put("planId", t.getPlan().getId());

// m.put(
// "customerName",
// t.getPlan().getCustomer().getFullName());

// m.put(
// "customerMobile",
// t.getPlan().getCustomer().getMobile());

// m.put("milkType", t.getPlan().getMilkType());

// m.put(
// "deliveryAgentId",
// t.getAgent() == null ? null : t.getAgent().getId());

// m.put(
// "agentName",
// t.getAgent() == null ? "" : t.getAgent().getFullName());

// m.put("plannedLitres", t.getPlannedLitres());
// m.put("deliveredLitres", t.getDeliveredLitres());
// m.put("status", t.getStatus());
// m.put("note", t.getNote());

// return m;
// }
// }

// // package in.dattadairy.api;

// // import in.dattadairy.domain.*;
// // import in.dattadairy.repo.*;
// // import in.dattadairy.security.CenterAccessService;
// // import in.dattadairy.service.RetailSalesAccountingService;

// // import jakarta.validation.Valid;
// // import jakarta.validation.constraints.*;

// // import org.springframework.http.HttpStatus;
// // import org.springframework.security.core.Authentication;
// // import org.springframework.transaction.annotation.Transactional;
// // import org.springframework.web.bind.annotation.*;
// // import org.springframework.web.server.ResponseStatusException;

// // import java.math.BigDecimal;
// // import java.time.LocalDate;
// // import java.util.*;

// // @RestController
// // @RequestMapping("/api/delivery")
// // public class DeliveryController {

// // private final DeliveryAgentRepository agents;
// // private final DeliveryPlanRepository plans;
// // private final DeliveryTaskRepository tasks;
// // private final CustomerRepository customers;
// // private final CenterRepository centers;
// // private final CenterAccessService access;
// // private final MilkStockRepository stock;
// // private final MilkSaleRepository sales;
// // private final RetailSalesAccountingService retailAccounting;

// // public DeliveryController(
// // DeliveryAgentRepository a,
// // DeliveryPlanRepository p,
// // DeliveryTaskRepository t,
// // CustomerRepository c,
// // CenterRepository ce,
// // CenterAccessService x,
// // MilkStockRepository stock,
// // MilkSaleRepository sales,
// // RetailSalesAccountingService retailAccounting) {

// // agents = a;
// // plans = p;
// // tasks = t;
// // customers = c;
// // centers = ce;
// // access = x;
// // this.stock = stock;
// // this.sales = sales;
// // this.retailAccounting = retailAccounting;
// // }

// // public record AgentRequest(
// // @NotNull Long centerId,
// // @NotBlank String fullName,
// // @NotBlank String mobile) {
// // }

// // public record PlanRequest(
// // @NotNull Long centerId,
// // Long customerId,
// // @Size(max = 140) String customerName,
// // @Size(max = 20) String customerMobile,
// // Long deliveryAgentId,
// // @NotNull MilkType milkType,
// // @NotNull DeliveryPlan.Mode deliveryMode,
// // @NotNull @DecimalMin("0.00") BigDecimal fixedLitres,
// // @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,
// // @NotNull LocalDate startDate,
// // LocalDate endDate,
// // String note) {
// // }

// // public record UpdatePlanRequest(
// // Long deliveryAgentId,

// // @NotNull MilkType milkType,

// // @NotNull DeliveryPlan.Mode deliveryMode,

// // @NotNull @DecimalMin("0.00") BigDecimal fixedLitres,

// // @NotNull @DecimalMin("0.01") BigDecimal ratePerLitre,

// // @NotNull LocalDate startDate,

// // LocalDate endDate,

// // String note) {
// // }

// // public record GenerateRequest(
// // @NotNull Long centerId,
// // @NotNull LocalDate date) {
// // }

// // public record CompleteRequest(
// // @NotNull @DecimalMin("0.00") BigDecimal deliveredLitres,
// // @NotNull DeliveryTask.Status status,
// // String note) {
// // }
// // public record UpdateTaskRequest(
// // @NotNull
// // @DecimalMin("0.01")
// // BigDecimal plannedLitres,

// // Long deliveryAgentId,

// // String note
// // ) {
// // }

// // @PostMapping("/agents")
// // public Map<String, Object> addAgent(
// // @Valid @RequestBody AgentRequest r,
// // Authentication auth) {

// // var u = access.currentUser(auth);
// // Long cid = access.requireCenter(u, r.centerId());

// // var c = centers.findById(cid)
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND, "Center not found"));

// // return agentMap(agents.save(
// // new DeliveryAgent(c, r.fullName().trim(), r.mobile().trim())));
// // }

// // @GetMapping("/agents")
// // public List<Map<String, Object>> agents(
// // @RequestParam(required = false) Long centerId,
// // Authentication auth) {

// // var u = access.currentUser(auth);
// // Long cid = access.requireCenter(u, centerId);

// // return agents.findByCenter_IdAndActiveTrueOrderByFullNameAsc(cid)
// // .stream()
// // .map(this::agentMap)
// // .toList();
// // }

// // @PostMapping("/plans")
// // @Transactional
// // public Map<String, Object> addPlan(
// // @Valid @RequestBody PlanRequest r,
// // Authentication auth) {

// // var u = access.currentUser(auth);
// // Long cid = access.requireCenter(u, r.centerId());

// // if (r.endDate() != null && r.endDate().isBefore(r.startDate())) {
// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "End date cannot be before start date");
// // }

// // var c = centers.findById(cid)
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND, "Center not found"));

// // Customer customer;

// // if (r.customerId() != null) {
// // customer = customers.findById(r.customerId())
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND, "Customer not found"));

// // if (!customer.getCenter().getId().equals(cid)) {
// // throw new ResponseStatusException(
// // HttpStatus.FORBIDDEN,
// // "Customer belongs to another center");
// // }
// // } else {
// // String manualName = r.customerName() == null
// // ? ""
// // : r.customerName().trim();

// // if (manualName.isBlank()) {
// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Customer is required");
// // }

// // String mobile = r.customerMobile() == null
// // ? null
// // : r.customerMobile().trim();
// // if (mobile != null && mobile.isBlank()) {
// // mobile = null;
// // }

// // String customerCode = "HD-" + UUID.randomUUID()
// // .toString()
// // .substring(0, 8)
// // .toUpperCase(Locale.ROOT);

// // customer = customers.save(new Customer(
// // customerCode,
// // manualName,
// // mobile,
// // null,
// // c));
// // }

// // DeliveryAgent agent = null;

// // if (r.deliveryAgentId() != null) {
// // agent = agents.findById(r.deliveryAgentId())
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND, "Delivery agent not found"));

// // if (!agent.getCenter().getId().equals(cid)) {
// // throw new ResponseStatusException(
// // HttpStatus.FORBIDDEN,
// // "Agent belongs to another center");
// // }
// // }

// // if (r.deliveryMode() == DeliveryPlan.Mode.FIXED_DAILY
// // && r.fixedLitres().compareTo(BigDecimal.ZERO) <= 0) {

// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Fixed daily litres must be greater than zero");
// // }

// // return planMap(plans.save(
// // new DeliveryPlan(
// // c,
// // customer,
// // agent,
// // r.milkType(),
// // r.deliveryMode(),
// // r.fixedLitres(),
// // r.ratePerLitre(),
// // r.startDate(),
// // r.endDate(),
// // r.note())));

// // }

// // @GetMapping("/plans")
// // @Transactional(readOnly = true)

// // public List<Map<String, Object>> plans(
// // @RequestParam(required = false) Long centerId,
// // Authentication auth) {

// // var u = access.currentUser(auth);
// // Long cid = access.requireCenter(u, centerId);

// // return plans.findByCenter_IdAndActiveTrue(cid)
// // .stream()
// // .map(this::planMap)
// // .toList();
// // }

// // @PutMapping("/plans/{id}")
// // @Transactional
// // public Map<String, Object> updatePlan(
// // @PathVariable Long id,
// // @Valid @RequestBody UpdatePlanRequest r,
// // Authentication auth) {
// // var u = access.currentUser(auth);

// // DeliveryPlan plan = plans.findById(id)
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND,
// // "Delivery plan not found"));

// // Long cid = access.requireCenter(
// // u,
// // plan.getCenter().getId());

// // if (r.endDate() != null &&
// // r.endDate().isBefore(r.startDate())) {

// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "End date cannot be before start date");
// // }

// // if (r.deliveryMode() == DeliveryPlan.Mode.FIXED_DAILY &&
// // r.fixedLitres().compareTo(BigDecimal.ZERO) <= 0) {

// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Fixed daily litres must be greater than zero");
// // }

// // DeliveryAgent agent = null;

// // if (r.deliveryAgentId() != null) {

// // agent = agents.findById(r.deliveryAgentId())
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND,
// // "Delivery Boy not found"));

// // if (!agent.getCenter().getId().equals(cid)) {
// // throw new ResponseStatusException(
// // HttpStatus.FORBIDDEN,
// // "Delivery Boy belongs to another center");
// // }
// // }

// // plan.update(
// // agent,
// // r.milkType(),
// // r.deliveryMode(),
// // r.fixedLitres(),
// // r.ratePerLitre(),
// // r.startDate(),
// // r.endDate(),
// // r.note());

// // DeliveryPlan saved = plans.save(plan);

// // return planMap(saved);
// // }

// // @PostMapping("/generate")
// // @Transactional
// // public Map<String, Object> generate(
// // @Valid @RequestBody GenerateRequest r,
// // Authentication auth) {

// // var u = access.currentUser(auth);
// // Long cid = access.requireCenter(u, r.centerId());

// // int created = 0;

// // for (var p : plans.findByCenter_IdAndActiveTrue(cid)) {

// // if (p.getStartDate().isAfter(r.date())
// // || (p.getEndDate() != null
// // && p.getEndDate().isBefore(r.date()))) {
// // continue;
// // }

// // if (p.getMode() == DeliveryPlan.Mode.FIXED_DAILY
// // && !tasks.existsByPlan_IdAndDeliveryDate(
// // p.getId(), r.date())) {

// // tasks.save(new DeliveryTask(
// // p, r.date(), p.getFixedLitres()));

// // created++;
// // }
// // }

// // return Map.of(
// // "date", r.date(),
// // "created", created,
// // "message",
// // "Fixed daily delivery tasks generated. Add variable quantities using the
// // manual task endpoint when required.");
// // }

// // @PostMapping("/plans/{planId}/tasks")
// // public Map<String, Object> addVariableTask(
// // @PathVariable Long planId,
// // @RequestParam LocalDate date,
// // @RequestParam @DecimalMin("0.01") BigDecimal litres,
// // Authentication auth) {

// // var u = access.currentUser(auth);

// // var p = plans.findById(planId)
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND, "Plan not found"));

// // access.requireCenter(u, p.getCenter().getId());

// // if (p.getMode() != DeliveryPlan.Mode.VARIABLE_DAILY) {
// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Only variable plans accept manual daily quantity");
// // }

// // if (tasks.existsByPlan_IdAndDeliveryDate(planId, date)) {
// // throw new ResponseStatusException(
// // HttpStatus.CONFLICT,
// // "Task already exists for this date");
// // }

// // return taskMap(tasks.save(
// // new DeliveryTask(p, date, litres)));
// // }

// // @GetMapping("/tasks")
// // @Transactional(readOnly = true)
// // public List<Map<String, Object>> tasks(
// // @RequestParam(required = false) Long centerId,
// // @RequestParam LocalDate date,
// // Authentication auth) {

// // var u = access.currentUser(auth);
// // Long cid = access.requireCenter(u, centerId);

// // return tasks.findByCenter_IdAndDeliveryDateOrderByIdAsc(cid, date)
// // .stream()
// // .map(this::taskMap)
// // .toList();
// // }

// // @PatchMapping("/tasks/{id}")
// // @Transactional
// // public Map<String, Object> complete(
// // @PathVariable Long id,
// // @Valid @RequestBody CompleteRequest r,
// // Authentication auth) {

// // var u = access.currentUser(auth);

// // var task = tasks.findById(id)
// // .orElseThrow(() -> new ResponseStatusException(
// // HttpStatus.NOT_FOUND, "Task not found"));

// // access.requireCenter(u, task.getCenter().getId());

// // if (task.getStatus() != DeliveryTask.Status.PENDING) {
// // throw new ResponseStatusException(
// // HttpStatus.CONFLICT,
// // "Delivery task has already been processed");
// // }

// // if (r.status() == DeliveryTask.Status.DELIVERED
// // && r.deliveredLitres().compareTo(BigDecimal.ZERO) <= 0) {

// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Delivered litres must be greater than zero");
// // }

// // if (r.deliveredLitres().compareTo(task.getPlannedLitres()) > 0) {
// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Delivered quantity cannot exceed planned quantity");
// // }

// // if (r.status() == DeliveryTask.Status.DELIVERED
// // || r.status() == DeliveryTask.Status.PARTIAL) {

// // if (r.deliveredLitres().compareTo(BigDecimal.ZERO) <= 0) {
// // throw new ResponseStatusException(
// // HttpStatus.BAD_REQUEST,
// // "Delivered litres must be greater than zero");
// // }

// // BigDecimal available = stock.balance(
// // task.getCenter().getId(),
// // task.getPlan().getMilkType());

// // if (available.compareTo(r.deliveredLitres()) < 0) {
// // throw new ResponseStatusException(
// // HttpStatus.CONFLICT,
// // "Insufficient milk stock. Available: " + available + " L");
// // }

// // var p = task.getPlan();

// // // 1. Create Home Delivery Milk Sale.
// // // Paid amount is zero, so this is a customer credit sale.
// // var sale = sales.save(
// // new MilkSale(
// // task.getCenter(),
// // p.getCustomer(),
// // task.getDeliveryDate(),
// // p.getMilkType(),
// // MilkSale.SaleType.RETAIL,
// // p.getMode() == DeliveryPlan.Mode.FIXED_DAILY
// // ? MilkSale.DeliveryMode.FIXED_DAILY
// // : MilkSale.DeliveryMode.VARIABLE_DAILY,
// // r.deliveredLitres(),
// // p.getRatePerLitre(),
// // BigDecimal.ZERO,
// // "CASH",
// // "Home delivery task #" + task.getId(),
// // u.getId()));

// // // 2. Deduct delivered milk from stock.
// // stock.save(
// // new MilkStockMovement(
// // task.getCenter(),
// // task.getDeliveryDate(),
// // p.getMilkType(),
// // MilkStockMovement.Type.OUTWARD,
// // r.deliveredLitres(),
// // "Home delivery sale #" + sale.getId(),
// // u.getId()));

// // // 3. Create accounting journal and customer ledger entries.
// // retailAccounting.recordSale(sale, u.getId());
// // }

// // // 4. Complete the delivery task.
// // task.complete(r.deliveredLitres(), r.status(), r.note());

// // return taskMap(tasks.save(task));
// // }

// // private Map<String, Object> agentMap(DeliveryAgent a) {

// // return Map.of(
// // "id", a.getId(),
// // "centerId", a.getCenter().getId(),
// // "fullName", a.getFullName(),
// // "mobile", a.getMobile());
// // }

// // private Map<String, Object> planMap(DeliveryPlan p) {

// // Map<String, Object> m = new LinkedHashMap<>();

// // m.put("id", p.getId());
// // m.put("centerId", p.getCenter().getId());
// // m.put("customerId", p.getCustomer().getId());
// // m.put("customerName", p.getCustomer().getFullName());
// // m.put("deliveryAgentId",
// // p.getAgent() == null ? null : p.getAgent().getId());
// // m.put("agentName",
// // p.getAgent() == null ? "" : p.getAgent().getFullName());
// // m.put("milkType", p.getMilkType());
// // m.put("deliveryMode", p.getMode());
// // m.put("fixedLitres", p.getFixedLitres());
// // m.put("ratePerLitre", p.getRatePerLitre());
// // m.put("startDate", p.getStartDate());
// // m.put("endDate", p.getEndDate());
// // m.put("note", p.getNote());

// // return m;
// // }

// // private Map<String, Object> taskMap(DeliveryTask t) {

// // Map<String, Object> m = new LinkedHashMap<>();

// // m.put("id", t.getId());
// // m.put("planId", t.getPlan().getId());
// // m.put("customerName", t.getPlan().getCustomer().getFullName());
// // m.put("customerMobile", t.getPlan().getCustomer().getMobile());
// // m.put("milkType", t.getPlan().getMilkType());
// // m.put("agentName",
// // t.getAgent() == null ? "" : t.getAgent().getFullName());
// // m.put("plannedLitres", t.getPlannedLitres());
// // m.put("deliveredLitres", t.getDeliveredLitres());
// // m.put("status", t.getStatus());
// // m.put("note", t.getNote());

// // return m;
// // }
// // }
