
package in.dattadairy.api;

import in.dattadairy.domain.*;
import in.dattadairy.repo.*;
import in.dattadairy.security.CenterAccessService;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.*;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/feed")
public class FeedController {

        private final FeedProductRepository products;
        private final FeedMovementRepository movements;
        private final FeedAccountTransactionRepository accountTransactions;
        private final MemberRepository members;
        private final CenterRepository centers;
        private final CenterAccessService access;

        public FeedController(
                        FeedProductRepository p,
                        FeedMovementRepository m,
                        FeedAccountTransactionRepository at,
                        MemberRepository members,
                        CenterRepository c,
                        CenterAccessService a) {
                products = p;
                movements = m;
                accountTransactions = at;
                this.members = members;
                centers = c;
                access = a;
        }

        public record ProductRequest(
                        @NotNull Long centerId,
                        @NotBlank String productCode,
                        @NotBlank String name,
                        String unit,
                        @NotNull @DecimalMin("0.00") BigDecimal purchaseRate,
                        @NotNull @DecimalMin("0.00") BigDecimal sellingRate) {
        }

        public record MovementRequest(
                        @NotNull Long centerId,
                        @NotNull Long productId,
                        @NotNull LocalDate movementDate,
                        @NotNull FeedMovement.Type type,
                        @NotNull @DecimalMin("0.001") BigDecimal quantity,
                        @NotNull @DecimalMin("0.00") BigDecimal unitRate,
                        @NotNull @DecimalMin("0.00") BigDecimal paidAmount,
                        String partyName,
                        String note) {
        }

        public record SaleItemRequest(
                        @NotNull Long productId,
                        @NotNull @DecimalMin("0.001") BigDecimal quantity,
                        @NotNull @DecimalMin("0.00") BigDecimal unitRate) {
        }

        public record SaleRequest(
                        @NotNull Long centerId,
                        @NotNull Long memberId,
                        @NotNull LocalDate movementDate,
                        @NotNull @DecimalMin("0.00") BigDecimal paidAmount,
                        String note,
                        @NotEmpty List<@Valid SaleItemRequest> items) {
        }

        @PostMapping("/products")
        @Transactional
        public Map<String, Object> createProduct(
                        @Valid @RequestBody ProductRequest r,
                        Authentication auth) {
                var u = access.currentUser(auth);
                Long id = access.requireCenter(u, r.centerId());

                var c = centers.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                FeedProduct saved = products.save(
                                new FeedProduct(
                                                c,
                                                r.productCode().trim(),
                                                r.name().trim(),
                                                r.unit() == null ? "bag" : r.unit(),
                                                r.purchaseRate(),
                                                r.sellingRate()));

                return product(saved);
        }

        @GetMapping("/products")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> products(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {
                var u = access.currentUser(auth);
                Long id = access.requireCenter(u, centerId);

                return products.findByCenter_IdAndActiveTrueOrderByNameAsc(id)
                                .stream()
                                .map(this::product)
                                .toList();
        }

        @PostMapping("/movements")
        @Transactional
        public Map<String, Object> movement(
                        @Valid @RequestBody MovementRequest r,
                        Authentication auth) {
                var u = access.currentUser(auth);
                Long id = access.requireCenter(u, r.centerId());

                var c = centers.findById(id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                var p = products.findByIdAndCenter_Id(r.productId(), id)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Feed product not found in this center"));

                BigDecimal total = r.quantity()
                                .multiply(r.unitRate())
                                .setScale(2, RoundingMode.HALF_UP);

                if (r.paidAmount().compareTo(total) > 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Paid amount exceeds transaction total");
                }

                if (r.type() == FeedMovement.Type.SALE
                                && balance(id, p.getId()).compareTo(r.quantity()) < 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Insufficient feed stock");
                }

                FeedMovement saved = movements.save(
                                new FeedMovement(
                                                c, p,
                                                r.movementDate(),
                                                r.type(),
                                                r.quantity(),
                                                r.unitRate(),
                                                r.paidAmount(),
                                                r.partyName(),
                                                r.note(),
                                                u.getId()));

                return movementMap(saved);
        }

        // MULTI-ITEM MEMBER FEED SALE
        @PostMapping("/sales")
        @Transactional
        public Map<String, Object> createSale(
                        @Valid @RequestBody SaleRequest r,
                        Authentication auth) {
                var u = access.currentUser(auth);
                Long centerId = access.requireCenter(u, r.centerId());

                Center center = centers.findById(centerId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                Member member = members.findById(r.memberId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Member not found"));

                if (!member.getCenter().getId().equals(centerId)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Member does not belong to this center");
                }

                // Validate products and aggregate required stock.
                Map<Long, FeedProduct> selectedProducts = new LinkedHashMap<>();
                Map<Long, BigDecimal> requiredStock = new LinkedHashMap<>();
                BigDecimal invoiceTotal = BigDecimal.ZERO;

                for (SaleItemRequest item : r.items()) {

                        FeedProduct p = products
                                        .findByIdAndCenter_Id(item.productId(), centerId)
                                        .orElseThrow(() -> new ResponseStatusException(
                                                        HttpStatus.NOT_FOUND,
                                                        "Feed product not found: " + item.productId()));

                        selectedProducts.put(p.getId(), p);

                        requiredStock.merge(
                                        p.getId(),
                                        item.quantity(),
                                        BigDecimal::add);

                        BigDecimal lineTotal = item.quantity()
                                        .multiply(item.unitRate())
                                        .setScale(2, RoundingMode.HALF_UP);

                        invoiceTotal = invoiceTotal.add(lineTotal);
                }

                invoiceTotal = invoiceTotal.setScale(2, RoundingMode.HALF_UP);

                BigDecimal paidAmount = r.paidAmount()
                                .setScale(2, RoundingMode.HALF_UP);

                if (paidAmount.compareTo(invoiceTotal) > 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Paid amount exceeds invoice total");
                }

                // Validate total stock for each product, including duplicate lines.
                for (Map.Entry<Long, BigDecimal> entry : requiredStock.entrySet()) {

                        BigDecimal available = balance(centerId, entry.getKey());

                        if (available.compareTo(entry.getValue()) < 0) {
                                FeedProduct p = selectedProducts.get(entry.getKey());

                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "Insufficient stock for " + p.getName()
                                                                + ". Available: " + available
                                                                + ", Required: " + entry.getValue());
                        }
                }

                String invoiceNo = "FD-"
                                + r.movementDate().toString().replace("-", "")
                                + "-"
                                + UUID.randomUUID().toString()
                                                .replace("-", "")
                                                .substring(0, 8)
                                                .toUpperCase(Locale.ROOT);

                List<Map<String, Object>> receiptItems = new ArrayList<>();
                List<FeedAccountTransaction> ledgerEntries = new ArrayList<>();

                BigDecimal remainingPaid = paidAmount;
                FeedMovement firstMovement = null;

                // Save one stock movement and one debit entry per invoice line.
                for (SaleItemRequest item : r.items()) {

                        FeedProduct p = selectedProducts.get(item.productId());

                        BigDecimal lineTotal = item.quantity()
                                        .multiply(item.unitRate())
                                        .setScale(2, RoundingMode.HALF_UP);

                        // Allocate cash payment across invoice lines.
                        // This ensures sum of line paid amounts equals invoice paid amount.
                        BigDecimal linePaid = remainingPaid.min(lineTotal);
                        remainingPaid = remainingPaid.subtract(linePaid);

                        FeedMovement saved = movements.save(
                                        new FeedMovement(
                                                        center,
                                                        p,
                                                        r.movementDate(),
                                                        FeedMovement.Type.SALE,
                                                        item.quantity(),
                                                        item.unitRate(),
                                                        linePaid,
                                                        member.getFullName(),
                                                        r.note(),
                                                        u.getId(),
                                                        member,
                                                        invoiceNo));

                        if (firstMovement == null) {
                                firstMovement = saved;
                        }

                        // Member account debit for this feed item.
                        if (lineTotal.compareTo(BigDecimal.ZERO) > 0) {
                                ledgerEntries.add(
                                                new FeedAccountTransaction(
                                                                center,
                                                                member,
                                                                saved,
                                                                null,
                                                                FeedAccountTransaction.TransactionType.SALE_DEBIT,
                                                                lineTotal,
                                                                r.movementDate(),
                                                                "Feed sale invoice " + invoiceNo,
                                                                u.getId()));
                        }

                        Map<String, Object> line = new LinkedHashMap<>();
                        line.put("id", saved.getId());
                        line.put("productId", p.getId());
                        line.put("productName", p.getName());
                        line.put("quantity", saved.getQuantity());
                        line.put("unitRate", saved.getUnitRate());
                        line.put("totalAmount", saved.getTotalAmount());

                        receiptItems.add(line);
                }

                // One cash payment entry for the complete invoice.
                if (paidAmount.compareTo(BigDecimal.ZERO) > 0) {
                        ledgerEntries.add(
                                        new FeedAccountTransaction(
                                                        center,
                                                        member,
                                                        firstMovement,
                                                        null,
                                                        FeedAccountTransaction.TransactionType.CASH_PAYMENT,
                                                        paidAmount,
                                                        r.movementDate(),
                                                        "Cash payment for feed invoice " + invoiceNo,
                                                        u.getId()));
                }

                if (!ledgerEntries.isEmpty()) {
                        accountTransactions.saveAll(ledgerEntries);
                }

                BigDecimal balanceAmount = invoiceTotal.subtract(paidAmount);

                // Response expected by CattleFeed.jsx receipt.
                Map<String, Object> response = new LinkedHashMap<>();
                response.put("invoiceNo", invoiceNo);
                response.put("date", r.movementDate());
                response.put("centerId", centerId);
                response.put("memberId", member.getId());
                response.put("memberCode", member.getMemberCode());
                response.put("memberName", member.getFullName());
                response.put("items", receiptItems);
                response.put("totalAmount", invoiceTotal);
                response.put("paidAmount", paidAmount);
                response.put("balanceAmount", balanceAmount);
                response.put("note", r.note());

                return response;
        }

        @PutMapping("/sales/{invoiceNo}")
        @Transactional
        public Map<String, Object> updateSale(
                        @PathVariable String invoiceNo,
                        @Valid @RequestBody SaleRequest r,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long centerId = access.requireCenter(u, r.centerId());

                List<FeedMovement> oldMovements = movements.findByCenter_IdAndInvoiceNoAndTypeOrderByIdAsc(
                                centerId,
                                invoiceNo,
                                FeedMovement.Type.SALE);

                if (oldMovements.isEmpty()) {
                        throw new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Invoice not found");
                }

                // Do not edit an invoice that has already received payment.
                boolean alreadyPaid = oldMovements.stream()
                                .anyMatch(x -> x.getPaidAmount().compareTo(BigDecimal.ZERO) > 0);

                if (alreadyPaid || r.paidAmount().compareTo(BigDecimal.ZERO) > 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Paid invoices cannot be edited");
                }

                List<Long> oldIds = oldMovements.stream()
                                .map(FeedMovement::getId)
                                .toList();

                List<FeedAccountTransaction> oldTransactions = accountTransactions.findByFeedMovement_IdIn(oldIds);

                // Only the original sale debit entries can be rebuilt safely.
                boolean hasOtherTransactions = oldTransactions.stream()
                                .anyMatch(x -> x.getTransactionType() != FeedAccountTransaction.TransactionType.SALE_DEBIT
                                                || x.getMemberSettlement() != null);

                if (hasOtherTransactions) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Invoice has payment or settlement history and cannot be edited");
                }

                Center center = centers.findById(centerId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Center not found"));

                Member member = members.findById(r.memberId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Member not found"));

                if (!member.getCenter().getId().equals(centerId)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Member does not belong to this center");
                }

                // Add the old invoice quantities back while checking replacement stock.
                Map<Long, BigDecimal> oldQuantities = new HashMap<>();

                for (FeedMovement old : oldMovements) {
                        oldQuantities.merge(
                                        old.getProduct().getId(),
                                        old.getQuantity(),
                                        BigDecimal::add);
                }

                Map<Long, FeedProduct> selectedProducts = new LinkedHashMap<>();
                Map<Long, BigDecimal> requiredStock = new LinkedHashMap<>();

                BigDecimal invoiceTotal = BigDecimal.ZERO;

                for (SaleItemRequest item : r.items()) {

                        FeedProduct p = products.findByIdAndCenter_Id(
                                        item.productId(), centerId).orElseThrow(
                                                        () -> new ResponseStatusException(
                                                                        HttpStatus.NOT_FOUND,
                                                                        "Feed product not found: " + item.productId()));

                        selectedProducts.put(p.getId(), p);

                        requiredStock.merge(
                                        p.getId(),
                                        item.quantity(),
                                        BigDecimal::add);

                        BigDecimal lineTotal = item.quantity()
                                        .multiply(item.unitRate())
                                        .setScale(2, RoundingMode.HALF_UP);

                        invoiceTotal = invoiceTotal.add(lineTotal);
                }

                // Validate stock after accounting for the old invoice.
                for (Map.Entry<Long, BigDecimal> entry : requiredStock.entrySet()) {

                        BigDecimal available = balance(centerId, entry.getKey());

                        available = available.add(
                                        oldQuantities.getOrDefault(
                                                        entry.getKey(), BigDecimal.ZERO));

                        if (available.compareTo(entry.getValue()) < 0) {
                                FeedProduct p = selectedProducts.get(entry.getKey());

                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "Insufficient stock for " + p.getName());
                        }
                }

                // Remove old invoice ledger entries first.
                accountTransactions.deleteAll(oldTransactions);
                accountTransactions.flush();

                // Remove old invoice stock movements.
                movements.deleteAll(oldMovements);
                movements.flush();

                List<FeedMovement> newMovements = new ArrayList<>();
                List<FeedAccountTransaction> newTransactions = new ArrayList<>();

                for (SaleItemRequest item : r.items()) {

                        FeedProduct p = selectedProducts.get(item.productId());

                        FeedMovement saved = movements.save(
                                        new FeedMovement(
                                                        center,
                                                        p,
                                                        r.movementDate(),
                                                        FeedMovement.Type.SALE,
                                                        item.quantity(),
                                                        item.unitRate(),
                                                        BigDecimal.ZERO,
                                                        member.getFullName(),
                                                        r.note(),
                                                        u.getId(),
                                                        member,
                                                        invoiceNo));

                        newMovements.add(saved);

                        BigDecimal lineTotal = item.quantity()
                                        .multiply(item.unitRate())
                                        .setScale(2, RoundingMode.HALF_UP);

                        if (lineTotal.compareTo(BigDecimal.ZERO) > 0) {
                                newTransactions.add(
                                                new FeedAccountTransaction(
                                                                center,
                                                                member,
                                                                saved,
                                                                null,
                                                                FeedAccountTransaction.TransactionType.SALE_DEBIT,
                                                                lineTotal,
                                                                r.movementDate(),
                                                                "Feed sale invoice " + invoiceNo,
                                                                u.getId()));
                        }
                }

                if (!newTransactions.isEmpty()) {
                        accountTransactions.saveAll(newTransactions);
                }

                Map<String, Object> response = new LinkedHashMap<>();
                List<Map<String, Object>> receiptItems = new ArrayList<>();

                for (FeedMovement x : newMovements) {
                        Map<String, Object> line = new LinkedHashMap<>();
                        line.put("id", x.getId());
                        line.put("productId", x.getProduct().getId());
                        line.put("productName", x.getProduct().getName());
                        line.put("quantity", x.getQuantity());
                        line.put("unitRate", x.getUnitRate());
                        line.put("totalAmount", x.getTotalAmount());

                        receiptItems.add(line);
                }

                response.put("invoiceNo", invoiceNo);
                response.put("date", r.movementDate());
                response.put("centerId", centerId);
                response.put("memberId", member.getId());
                response.put("memberCode", member.getMemberCode());
                response.put("memberName", member.getFullName());
                response.put("items", receiptItems);
                response.put("totalAmount", invoiceTotal);
                response.put("paidAmount", BigDecimal.ZERO);
                response.put("balanceAmount", invoiceTotal);
                response.put("note", r.note());

                return response;
        }

        @DeleteMapping("/sales/{invoiceNo}")
        @Transactional
        public Map<String, Object> deleteSale(
                        @PathVariable String invoiceNo,
                        @RequestParam Long centerId,
                        Authentication auth) {

                var u = access.currentUser(auth);
                Long id = access.requireCenter(u, centerId);

                List<FeedMovement> invoiceMovements = movements.findByCenter_IdAndInvoiceNoAndTypeOrderByIdAsc(
                                id,
                                invoiceNo,
                                FeedMovement.Type.SALE);

                if (invoiceMovements.isEmpty()) {
                        throw new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Invoice not found");
                }

                boolean alreadyPaid = invoiceMovements.stream()
                                .anyMatch(x -> x.getPaidAmount().compareTo(BigDecimal.ZERO) > 0);

                if (alreadyPaid) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Paid invoices cannot be deleted");
                }

                List<Long> movementIds = invoiceMovements.stream()
                                .map(FeedMovement::getId)
                                .toList();

                List<FeedAccountTransaction> transactions = accountTransactions.findByFeedMovement_IdIn(movementIds);

                boolean hasOtherTransactions = transactions.stream()
                                .anyMatch(x -> x.getTransactionType() != FeedAccountTransaction.TransactionType.SALE_DEBIT
                                                || x.getMemberSettlement() != null);

                if (hasOtherTransactions) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Invoice has payment or settlement history and cannot be deleted");
                }

                accountTransactions.deleteAll(transactions);
                accountTransactions.flush();

                movements.deleteAll(invoiceMovements);
                movements.flush();

                Map<String, Object> response = new LinkedHashMap<>();
                response.put("message", "Invoice deleted successfully");
                response.put("invoiceNo", invoiceNo);

                return response;
        }

        @GetMapping("/stock")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> stock(
                        @RequestParam(required = false) Long centerId,
                        Authentication auth) {
                var u = access.currentUser(auth);
                Long id = access.requireCenter(u, centerId);

                return products.findByCenter_IdAndActiveTrueOrderByNameAsc(id)
                                .stream()
                                .map(p -> {
                                        var x = product(p);
                                        x.put("stock", balance(id, p.getId()));
                                        return x;
                                })
                                .toList();
        }

        @GetMapping("/movements")
        @Transactional(readOnly = true)
        public List<Map<String, Object>> ledger(
                        @RequestParam(required = false) Long centerId,
                        @RequestParam LocalDate from,
                        @RequestParam LocalDate to,
                        Authentication auth) {
                if (to.isBefore(from)) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Invalid date range");
                }

                var u = access.currentUser(auth);
                Long id = access.requireCenter(u, centerId);

                return movements
                                .findByCenter_IdAndMovementDateBetweenOrderByMovementDateDescIdDesc(
                                                id, from, to)
                                .stream()
                                .map(this::movementMap)
                                .toList();
        }

        private BigDecimal balance(Long centerId, Long productId) {
                return movements.balance(centerId, productId);
        }

        private Map<String, Object> product(FeedProduct p) {
                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", p.getId());
                m.put("centerId", p.getCenter().getId());
                m.put("productCode", p.getProductCode());
                m.put("name", p.getName());
                m.put("unit", p.getUnit());
                m.put("purchaseRate", p.getPurchaseRate());
                m.put("sellingRate", p.getSellingRate());

                return m;
        }

        private Map<String, Object> movementMap(FeedMovement x) {
                Map<String, Object> m = new LinkedHashMap<>();

                m.put("id", x.getId());
                m.put("centerId", x.getCenter().getId());
                m.put("productId", x.getProduct().getId());
                m.put("productName", x.getProduct().getName());
                m.put("date", x.getMovementDate());
                m.put("type", x.getType());
                m.put("quantity", x.getQuantity());
                m.put("unitRate", x.getUnitRate());
                m.put("totalAmount", x.getTotalAmount());
                m.put("paidAmount", x.getPaidAmount());
                m.put(
                                "balanceAmount",
                                x.getTotalAmount().subtract(x.getPaidAmount()));
                m.put("invoiceNo", x.getInvoiceNo());
                m.put(
                                "memberId",
                                x.getMember() == null ? null : x.getMember().getId());
                m.put(
                                "memberName",
                                x.getMember() == null
                                                ? x.getPartyName()
                                                : x.getMember().getFullName());
                m.put("partyName", x.getPartyName());
                m.put("note", x.getNote());

                return m;
        }
}
