import { useState } from "react";
import "./Reports.css";
import {
  Droplets,
  IndianRupee,
  ClipboardList,
  Search,
  Download,
  Wheat,
  Wallet,
  RefreshCw,
  Printer,
  ArrowDownUp,
  Truck,
  Building2,
  ReceiptText,
  Banknote,
  Users,
  Package,
  FileText,
} from "lucide-react";

import { PageTitle, Stat, Empty } from "../Shared.jsx";
import { money, number, request, startOfMonth, today } from "../../utils.js";

function PanelTable({ title, columns, rows = [], emptyText }) {
  return (
    <section className="panel">
      <div className="section-title">
        <h2>{title}</h2>
        <span>{rows.length} नोंदी</span>
      </div>

      {!rows.length ? (
        <Empty>{emptyText || "नोंदी उपलब्ध नाहीत."}</Empty>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.label}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id ?? index}>
                  {columns.map((column) => (
                    <td key={column.label}>
                      {column.render
                        ? column.render(row)
                        : (row[column.key] ?? "-")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function EntryTable({ rows = [] }) {
  return (
    <PanelTable
      title="Collection Details / दूध संकलन"
      rows={rows}
      emptyText="या कालावधीमध्ये दूध संकलनाची नोंद उपलब्ध नाही."
      columns={[
        { label: "दिनांक", key: "date" },
        {
          label: "सभासद",
          render: (row) => row.memberName || row.member?.fullName || "-",
        },
        {
          label: "सत्र",
          render: (row) =>
            row.shift === "MORNING"
              ? "सकाळ"
              : row.shift === "EVENING"
                ? "संध्याकाळ"
                : row.shift || "-",
        },
        {
          label: "दुधाचा प्रकार",
          render: (row) =>
            row.milkType === "COW"
              ? "गाय"
              : row.milkType === "BUFFALO"
                ? "म्हैस"
                : row.milkType || "-",
        },
        {
          label: "लिटर",
          render: (row) => number(row.litres),
        },
        { label: "FAT", key: "fat" },
        { label: "SNF", key: "snf" },
        {
          label: "दर",
          render: (row) => money(row.ratePerLitre),
        },
        {
          label: "रक्कम",
          render: (row) => money(row.amount ?? row.totalAmount),
        },
      ]}
    />
  );
}

function FeedTable({ rows = [] }) {
  return (
    <PanelTable
      title="Cattle Feed Sales / पशुखाद्य खरेदी"
      rows={rows}
      emptyText="या कालावधीत पशुखाद्य खरेदीची नोंद नाही."
      columns={[
        { label: "दिनांक", key: "date" },
        { label: "Invoice", key: "invoiceNo" },
        {
          label: "सभासद",
          render: (row) => row.memberName || row.party || "-",
        },
        {
          label: "प्रमाण",
          render: (row) => number(row.quantity),
        },
        {
          label: "दर",
          render: (row) => money(row.unitRate),
        },
        {
          label: "एकूण रक्कम",
          render: (row) => money(row.totalAmount),
        },
        {
          label: "भरलेली रक्कम",
          render: (row) => money(row.paidAmount),
        },
        {
          label: "बाकी",
          render: (row) =>
            money(
              row.balanceAmount ??
                Math.max(
                  0,
                  Number(row.totalAmount || 0) - Number(row.paidAmount || 0),
                ),
            ),
        },
      ]}
    />
  );
}

function TransactionTable({ rows = [] }) {
  const transactionNames = {
    SALE_DEBIT: "पशुखाद्य उधारी",
    CASH_PAYMENT: "रोख भरणा",
    MILK_SETTLEMENT_DEDUCTION: "दूध बिलातून कपात",
    ADJUSTMENT_CREDIT: "जमा दुरुस्ती",
    ADJUSTMENT_DEBIT: "नावे दुरुस्ती",
  };

  return (
    <PanelTable
      title="Feed Account Ledger / पशुखाद्य खाते"
      rows={rows}
      emptyText="खात्यातील व्यवहार उपलब्ध नाहीत."
      columns={[
        { label: "दिनांक", key: "date" },
        {
          label: "व्यवहार",
          render: (row) => transactionNames[row.type] || row.type || "-",
        },
        {
          label: "रक्कम",
          render: (row) => money(row.amount),
        },
        { label: "तपशील", key: "note" },
      ]}
    />
  );
}

function SettlementTable({ rows = [] }) {
  return (
    <PanelTable
      title="Milk Bill Settlement / दूध बिल ताळेबंद"
      rows={rows}
      emptyText="या कालावधीसाठी Settlement नोंद उपलब्ध नाही."
      columns={[
        { label: "पासून", key: "periodFrom" },
        { label: "पर्यंत", key: "periodTo" },
        {
          label: "एकूण दूध बिल",
          render: (row) => money(row.grossAmount),
        },
        {
          label: "पशुखाद्य कपात",
          render: (row) => money(row.feedDeduction),
        },
        {
          label: "Advance कपात",
          render: (row) => money(row.advanceDeduction),
        },
        {
          label: "निव्वळ रक्कम",
          render: (row) => money(row.netAmount),
        },
        { label: "स्थिती", key: "status" },
      ]}
    />
  );
}

function getRows(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];

  const arrays = Object.values(data).filter(Array.isArray);
  return arrays.length === 1 ? arrays[0] : [];
}

function FinancialReportTable({ title, data }) {
  const rows = getRows(data);

  return (
    <PanelTable
      title={title}
      rows={rows}
      emptyText="या कालावधीमध्ये नोंदी उपलब्ध नाहीत."
      columns={[
        {
          label: "दिनांक",
          render: (row) =>
            row.transactionDate ||
            row.paymentDate ||
            row.date ||
            row.entryDate ||
            row.saleDate ||
            row.shipmentDate ||
            row.salaryMonth ||
            "-",
        },
        {
          label: "नाव / तपशील",
          render: (row) =>
            row.memberName ||
            row.employeeName ||
            row.description ||
            row.note ||
            row.companyName ||
            row.customerName ||
            row.type ||
            row.voucherNumber ||
            "-",
        },
        {
          label: "व्यवहार",
          render: (row) =>
            row.transactionType ||
            row.direction ||
            row.paymentStatus ||
            row.type ||
            "-",
        },
        {
          label: "रक्कम",
          render: (row) =>
            money(
              row.amount ??
                row.totalAmount ??
                row.paidAmount ??
                row.net_amount ??
                row.netAmount ??
                0,
            ),
        },
        {
          label: "Payment Mode",
          render: (row) =>
            row.paymentMode ||
            row.paymentMethod ||
            row.mode ||
            row.accountType ||
            "-",
        },
        {
          label: "बाकी",
          render: (row) =>
            row.balanceAmount != null
              ? money(row.balanceAmount)
              : row.balance != null
                ? money(row.balance)
                : "-",
        },
      ]}
    />
  );
}

export function Reports({ t, rows = [], selectedCenter, centerId }) {
  const [memberCode, setMemberCode] = useState("");
  const [from, setFrom] = useState(startOfMonth());
  const [to, setTo] = useState(today());

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [activeCenterReport, setActiveCenterReport] = useState("");
  const [reportCategory, setReportCategory] = useState("milk");
  const [centerReportData, setCenterReportData] = useState(null);
  const [centerReportLoading, setCenterReportLoading] = useState(false);
  const [centerReportError, setCenterReportError] = useState("");

  const total = rows.reduce((sum, row) => sum + Number(row.litres || 0), 0);

  const amount = rows.reduce(
    (sum, row) => sum + Number(row.amount ?? row.totalAmount ?? 0),
    0,
  );

  const summary = report?.summary || {};
  const hasFinalizedSettlement = Boolean(summary.hasFinalizedSettlement);

  const milkGrossAmount = Number(
    hasFinalizedSettlement
      ? (summary.settlementGrossAmount ?? summary.milkGrossAmount ?? 0)
      : summary.milkGrossAmount || 0,
  );
  const actualPaymentSummary = report?.paymentSummary || {};
  const actualPaidAmount = Number(actualPaymentSummary.paidAmount || 0);
  const feedPurchaseAmount = Number(summary.feedPurchaseAmount || 0);
  const feedCashPaid = Number(summary.feedCashPaid || 0);

  const feedDeduction = hasFinalizedSettlement
    ? Number(
        summary.settlementFeedDeduction ??
          summary.feedMilkSettlementDeduction ??
          0,
      )
    : Number(summary.pendingFeedDeduction || 0);

  const advanceDeduction = hasFinalizedSettlement
    ? Number(
        summary.settlementAdvanceDeduction ?? summary.advanceDeduction ?? 0,
      )
    : 0;

  const feedOutstandingBalance = Number(summary.feedOutstandingBalance || 0);

  const remainingFeedBalance = hasFinalizedSettlement
    ? feedOutstandingBalance
    : Number(
        summary.projectedFeedOutstandingBalance ??
          Math.max(0, feedOutstandingBalance - feedDeduction),
      );

  const netPayable = hasFinalizedSettlement
    ? Number(
        summary.netPayableAmount ??
          Math.max(0, milkGrossAmount - feedDeduction - advanceDeduction),
      )
    : Number(
        summary.pendingNetPayableAmount ??
          Math.max(0, milkGrossAmount - feedDeduction),
      );

  const actualBalanceAmount = hasFinalizedSettlement
    ? Number(
        actualPaymentSummary.balanceAmount ??
          Math.max(0, netPayable - actualPaidAmount),
      )
    : 0;

  const settlementStatus = hasFinalizedSettlement
    ? "Settlement Finalized / प्रत्यक्ष कपात"
    : "Pending Settlement / प्रस्तावित कपात";

  function centerQuery(path) {
    const params = new URLSearchParams({
      centerId: String(centerId),
      from,
      to,
    });

    return `${path}?${params.toString()}`;
  }

  function escapeCSV(value) {
    return `"${String(value ?? "").replace(/"/g, '""')}"`;
  }

  function downloadCSV(csvRows, filename) {
    const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadMemberReport(event) {
    event.preventDefault();

    setError("");
    setReport(null);

    if (!centerId || centerId === "ALL") {
      setError("कृपया आधी एक विशिष्ट दूध संकलन केंद्र निवडा.");
      return;
    }

    if (!memberCode.trim()) {
      setError("सभासद क्रमांक टाका.");
      return;
    }

    if (!from || !to || from > to) {
      setError("कृपया योग्य From Date आणि To Date निवडा.");
      return;
    }

    setLoading(true);

    try {
      const params = new URLSearchParams({
        centerId: String(centerId),
        memberCode: memberCode.trim(),
        from,
        to,
      });

      const data = await request(`/reports/member?${params.toString()}`);
      const paymentParams = new URLSearchParams({
        centerId: String(centerId),
        from,
        to,
      });
      const paymentRows = await request(
        `/member-milk-payments/settlements?${paymentParams.toString()}`,
      );
      const matchingPayments = (
        Array.isArray(paymentRows) ? paymentRows : []
      ).filter((row) => String(row.memberCode) === memberCode.trim());
      const paymentSummary = matchingPayments.reduce(
        (sum, row) => ({
          paidAmount: sum.paidAmount + Number(row.paidAmount || 0),
          balanceAmount: sum.balanceAmount + Number(row.balanceAmount || 0),
        }),
        { paidAmount: 0, balanceAmount: 0 },
      );

      setReport({ ...data, paymentSummary });
    } catch (err) {
      console.error("MEMBER REPORT API ERROR:", err);
      setError(err.message || "Report मिळवताना त्रुटी आली.");
    } finally {
      setLoading(false);
    }
  }

  function exportMemberCSV() {
    if (!report) return;

    const headers = [
      "Date",
      "Shift",
      "Milk Type",
      "Litres",
      "FAT",
      "SNF",
      "Rate",
      "Amount",
    ];

    const csvRows = (report.milkCollections || []).map((row) => [
      row.date,
      row.shift,
      row.milkType,
      row.litres,
      row.fat,
      row.snf,
      row.ratePerLitre,
      row.amount,
    ]);

    downloadCSV([headers, ...csvRows], `member-${memberCode}-milk-report.csv`);
  }

  function exportFeedCSV() {
    if (!report) return;

    const feedSales = report.feedSales || [];
    const feedTransactions = report.feedTransactions || [];

    const csvRows = [
      ["DATTA DAIRY - MEMBER CATTLE FEED REPORT"],
      ["Member", report.member?.fullName || ""],
      ["Member Code", report.member?.memberCode || memberCode],
      ["Center", selectedCenter?.name || ""],
      ["From", report.from || from, "To", report.to || to],
      [],
      ["MILK BILL SETTLEMENT SUMMARY"],
      ["Settlement Status", settlementStatus],
      ["Total Milk Bill", milkGrossAmount],
      ["Feed Deduction", feedDeduction],
      ["Advance Deduction", advanceDeduction],
      ["Net Payable", netPayable],
      ["Actual Member Payment", actualPaidAmount],
      ["Member Payment Balance", actualBalanceAmount],
      ["Feed Outstanding", feedOutstandingBalance],
      ["Remaining Feed Balance", remainingFeedBalance],
      [],
      ["FEED SUMMARY"],
      ["Feed Purchase Amount", feedPurchaseAmount],
      ["Cash Paid", feedCashPaid],
      ["Milk Settlement Deduction", feedDeduction],
      [],
      ["FEED SALES"],
      [
        "Date",
        "Invoice",
        "Quantity",
        "Unit Rate",
        "Total Amount",
        "Paid Amount",
        "Balance",
      ],
      ...feedSales.map((row) => [
        row.date,
        row.invoiceNo,
        row.quantity,
        row.unitRate,
        row.totalAmount,
        row.paidAmount,
        Math.max(0, Number(row.totalAmount || 0) - Number(row.paidAmount || 0)),
      ]),
      [],
      ["FEED ACCOUNT TRANSACTIONS"],
      ["Date", "Transaction Type", "Amount", "Note"],
      ...feedTransactions.map((row) => [
        row.date,
        row.type,
        row.amount,
        row.note,
      ]),
    ];

    downloadCSV(csvRows, `member-${memberCode}-cattle-feed-report.csv`);
  }

  const centerReportButtons = [
    {
      key: "milk",
      label: "Milk Collection",
      desc: "गाय/म्हैस, सकाळ/संध्याकाळ संकलन",
      icon: Droplets,
    },
    {
      key: "inwardOutward",
      label: "Milk Inward / Outward",
      desc: "दूध Stock जमा, विक्री, wastage आणि शिल्लक",
      icon: ArrowDownUp,
    },
    {
      key: "feed",
      label: "Cattle Feed",
      desc: "पशुखाद्य movements आणि stock ledger",
      icon: Wheat,
    },
    {
      key: "milkPayment",
      label: "Milk Payment",
      desc: "सभासदांचे दूध बिल आणि Settlement",
      icon: Droplets,
    },
    {
      key: "feedPayment",
      label: "Feed Payment",
      desc: "पशुखाद्य विक्री, रोख वसुली आणि बाकी",
      icon: Wheat,
    },
    {
      key: "advance",
      label: "Advance Report",
      desc: "Advance दिले, वसुली आणि कपात",
      icon: IndianRupee,
    },
    {
      key: "staff",
      label: "Staff Salary",
      desc: "कर्मचारी पगार आणि पेमेंट",
      icon: Users,
    },
    {
      key: "expenses",
      label: "Expenses Report",
      desc: "केंद्राचे खर्च",
      icon: FileText,
    },
    {
      key: "cashbook",
      label: "Cash / Bank Book",
      desc: "Cash, Bank आणि UPI व्यवहार",
      icon: Banknote,
    },
    {
      key: "accounting",
      label: "Accounting Report",
      desc: "Journal Entries आणि Vouchers",
      icon: Wallet,
    },
    {
      key: "retail",
      label: "Retail Milk Sales",
      desc: "ग्राहकनिहाय किरकोळ दूध विक्री",
      icon: ReceiptText,
    },
    {
      key: "dairy",
      label: "Dairy Company Sales",
      desc: "Company shipments आणि payments",
      icon: Building2,
    },
    {
      key: "delivery",
      label: "Delivery",
      desc: "निवडलेल्या तारखेचे delivery tasks",
      icon: Truck,
    },
    {
      key: "complete",
      label: "Complete Center Report",
      desc: "उपलब्ध सर्व विभागांचे स्वतंत्र अहवाल",
      icon: Package,
    },
  ];

  async function getAdvanceReport() {
    const membersData = await request(`/members?centerId=${centerId}`);

    const members = Array.isArray(membersData)
      ? membersData
      : membersData?.content || membersData?.members || [];

    const results = await Promise.all(
      members.map(async (member) => {
        const tx = await request(
          `/advances/transactions?centerId=${centerId}&memberId=${member.id}`,
        );

        return (Array.isArray(tx) ? tx : []).map((row) => ({
          ...row,
          memberCode: member.memberCode || member.code || "",
          memberName: member.fullName || member.name || "",
        }));
      }),
    );

    return results.flat().filter((row) => {
      const date = String(row.transactionDate || row.date || "").slice(0, 10);

      return !date || (date >= from && date <= to);
    });
  }

  async function getMilkPaymentReport() {
    const membersData = await request(`/members?centerId=${centerId}`);

    const members = Array.isArray(membersData)
      ? membersData
      : membersData?.content || membersData?.members || [];

    const params = new URLSearchParams({
      centerId: String(centerId),
      from,
      to,
    }).toString();

    const [settlementPayments, memberReports] = await Promise.all([
      request(`/member-milk-payments/settlements?${params}`),
      Promise.all(
        members.map(async (member) => {
          const memberParams = new URLSearchParams({
            centerId: String(centerId),
            memberCode: String(member.memberCode || member.code || ""),
            from,
            to,
          });

          const data = await request(
            `/reports/member?${memberParams.toString()}`,
          );
          return { member, data };
        }),
      ),
    ]);

    const paymentByMember = new Map();
    (Array.isArray(settlementPayments) ? settlementPayments : []).forEach(
      (row) => {
        const key = String(row.memberId);
        const current = paymentByMember.get(key) || {
          paidAmount: 0,
          balanceAmount: 0,
          netAmount: 0,
        };
        current.paidAmount += Number(row.paidAmount || 0);
        current.balanceAmount += Number(row.balanceAmount || 0);
        current.netAmount += Number(row.netAmount || 0);
        paymentByMember.set(key, current);
      },
    );

    return memberReports.map(({ member, data }) => {
      const summary = data.summary || {};
      const finalized = Boolean(summary.hasFinalizedSettlement);
      const payment = paymentByMember.get(String(member.id));

      const milkBill = finalized
        ? Number(summary.settlementGrossAmount ?? summary.milkGrossAmount ?? 0)
        : Number(summary.milkGrossAmount || 0);

      const feedDeduction = finalized
        ? Number(summary.settlementFeedDeduction ?? 0)
        : Number(summary.pendingFeedDeduction || 0);

      const advanceDeduction = finalized
        ? Number(summary.settlementAdvanceDeduction ?? 0)
        : 0;

      // For a not-yet-finalized settlement, derive the payable from the
      // visible bill and feed deduction. Do not trust a stale/zero
      // pendingNetPayableAmount from the member-report response.
      const netPayable = finalized
        ? Number(
            summary.netPayableAmount ??
              Math.max(0, milkBill - feedDeduction - advanceDeduction),
          )
        : Math.max(0, milkBill - feedDeduction);

      const paidAmount = finalized ? Number(payment?.paidAmount || 0) : 0;
      const balanceAmount = finalized
        ? Number(payment?.balanceAmount ?? Math.max(0, netPayable - paidAmount))
        : 0;

      return {
        memberCode: member.memberCode || member.code || "",
        memberName: member.fullName || member.name || "",
        milkBill,
        feedDeduction,
        advanceDeduction,
        netPayable,
        paidAmount,
        balanceAmount,
        paymentStatus: finalized
          ? netPayable === 0
            ? "NO_PAYMENT_DUE"
            : balanceAmount === 0
              ? "PAID"
              : paidAmount > 0
                ? "PARTIAL"
                : "UNPAID"
          : "NOT_FINALIZED",
        status: finalized ? "FINALIZED" : "PENDING",
      };
    });
  }

  async function getStaffReport() {
    const [employees, attendance, salaries] = await Promise.all([
      request(`/staff-finance/employees?centerId=${centerId}`),
      request(centerQuery("/staff-finance/attendance")),
      request(`/staff-finance/salary?centerId=${centerId}`),
    ]);

    return { employees, attendance, salaries };
  }

  const requests = {
    milk: () => request(centerQuery("/collections")),

    inwardOutward: () => request(centerQuery("/inventory/milk/movements")),

    feed: () => request(centerQuery("/feed/movements")),

    milkPayment: getMilkPaymentReport,

    feedPayment: () => request(centerQuery("/feed/movements")),

    advance: getAdvanceReport,

    staff: getStaffReport,

    expenses: () => request(centerQuery("/staff-finance/expenses")),

    cashbook: () => request(centerQuery("/staff-finance/cashbook")),

    accounting: () => request(centerQuery("/accounting/journals")),

    retail: () => request(centerQuery("/sales")),

    dairy: async () => {
      const [shipments, payments] = await Promise.all([
        request(centerQuery("/dairy-companies/shipments")),
        request(centerQuery("/dairy-companies/payments")),
      ]);

      return { shipments, payments };
    },

    delivery: () =>
      request(
        `/delivery/tasks?${new URLSearchParams({
          centerId: String(centerId),
          date: to,
        }).toString()}`,
      ),
  };

  async function getCenterReport(key) {
    if (!centerId || centerId === "ALL") {
      setCenterReportError("कृपया आधी एक विशिष्ट केंद्र निवडा.");
      return;
    }

    if (!from || !to || from > to) {
      setCenterReportError("कृपया योग्य From Date आणि To Date निवडा.");
      return;
    }

    setActiveCenterReport(key);
    setCenterReportData(null);
    setCenterReportError("");
    setCenterReportLoading(true);

    try {
      if (key === "complete") {
        const keys = Object.keys(requests);

        const results = await Promise.allSettled(
          keys.map(async (name) => [name, await requests[name]()]),
        );

        const combined = {};
        const failures = [];

        results.forEach((result, index) => {
          if (result.status === "fulfilled") {
            combined[result.value[0]] = result.value[1];
          } else {
            failures.push(
              `${keys[index]}: ${result.reason?.message || "लोड झाले नाही"}`,
            );
          }
        });

        setCenterReportData({ combined, failures });
      } else {
        if (!requests[key]) {
          throw new Error("हा Report उपलब्ध नाही.");
        }

        setCenterReportData(await requests[key]());
      }
    } catch (err) {
      console.error("CENTER REPORT ERROR:", key, err);
      setCenterReportError(err.message || "Center Report मिळवताना त्रुटी आली.");
    } finally {
      setCenterReportLoading(false);
    }
  }

  function dynamicRows(data) {
    if (Array.isArray(data)) return data;

    if (data && typeof data === "object") {
      const arrays = Object.entries(data).filter(([, value]) =>
        Array.isArray(value),
      );

      if (arrays.length === 1) return arrays[0][1];
    }

    return [];
  }

  function renderDynamicTable(title, data, emptyText) {
    const rowsForTable = dynamicRows(data);

    if (!rowsForTable.length) {
      return (
        <PanelTable
          title={title}
          rows={[]}
          columns={[]}
          emptyText={emptyText}
        />
      );
    }

    const keys = [
      ...new Set(rowsForTable.flatMap((row) => Object.keys(row || {}))),
    ];

    const columns = keys.map((key) => ({
      label: key
        .replace(/([A-Z])/g, " $1")
        .replace(/_/g, " ")
        .replace(/^./, (c) => c.toUpperCase()),
      render: (row) => {
        const value = row[key];

        if (value === null || value === undefined || value === "") {
          return "-";
        }

        if (typeof value === "object") {
          return JSON.stringify(value);
        }

        if (
          typeof value === "number" &&
          /(amount|price|rate|debit|credit|paid|balance|total|salary|expense)/i.test(
            key,
          )
        ) {
          return money(value);
        }

        return String(value);
      },
    }));

    return (
      <PanelTable
        title={title}
        rows={rowsForTable}
        columns={columns}
        emptyText={emptyText}
      />
    );
  }

  function exportCenterReport() {
    if (!centerReportData) return;

    const parts = centerReportData.combined || {
      [activeCenterReport]: centerReportData,
    };

    const csvRows = [
      ["DATTA DAIRY CENTER REPORT"],
      ["Center", selectedCenter?.name || ""],
      ["From", from, "To", to],
    ];

    Object.entries(parts).forEach(([name, value]) => {
      csvRows.push([], [name.toUpperCase()]);

      const sections = Array.isArray(value)
        ? [[name, value]]
        : Object.entries(value || {}).filter(([, list]) => Array.isArray(list));

      if (!sections.length) {
        csvRows.push(["No records"]);
        return;
      }

      sections.forEach(([sectionName, list]) => {
        csvRows.push([String(sectionName).toUpperCase()]);

        if (!list.length) {
          csvRows.push(["No records"]);
          return;
        }

        const keys = [
          ...new Set(list.flatMap((row) => Object.keys(row || {}))),
        ];

        csvRows.push(keys);
        csvRows.push(
          ...list.map((row) =>
            keys.map((key) =>
              row[key] != null && typeof row[key] === "object"
                ? JSON.stringify(row[key])
                : (row[key] ?? ""),
            ),
          ),
        );
      });
    });

    downloadCSV(
      csvRows,
      `center-${centerId}-${activeCenterReport}-${from}-to-${to}.csv`,
    );
  }

  function exportFinancialCSV(data, name) {
    const rows = getRows(data);

    if (!rows.length) return;

    const keys = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];

    downloadCSV(
      [
        ["DATTA DAIRY", name],
        ["Center", selectedCenter?.name || ""],
        ["From", from, "To", to],
        [],
        keys,
        ...rows.map((row) =>
          keys.map((key) =>
            row[key] != null && typeof row[key] === "object"
              ? JSON.stringify(row[key])
              : (row[key] ?? ""),
          ),
        ),
      ],
      `center-${centerId}-${name}-${from}-to-${to}.csv`,
    );
  }

  function printMemberReport(elementId, title) {
    const element = document.getElementById(elementId);

    if (!element) {
      setError("Print करण्यासाठी Report उपलब्ध नाही.");
      return;
    }

    const printWindow = window.open("", "_blank", "width=1100,height=800");

    if (!printWindow) {
      setError("Print Window उघडले नाही. Browser मध्ये Pop-ups Allow करा.");
      return;
    }

    printWindow.document.open();

    printWindow.document.write(`
      <!doctype html>
      <html lang="mr">
        <head>
          <meta charset="UTF-8" />
          <title>${title}</title>
          <style>
            * { box-sizing: border-box; }
            body {
              font-family: Arial, "Noto Sans Devanagari", sans-serif;
              color: #222;
              padding: 18px;
            }
            h1, .print-heading { text-align: center; }
            .print-heading { margin-bottom: 18px; }
            .section-title {
              display: flex;
              justify-content: space-between;
              align-items: center;
              margin: 12px 0;
            }
            .table-wrap { width: 100%; overflow: visible; }
            table {
              width: 100%;
              border-collapse: collapse;
              margin: 10px 0 22px;
            }
            th, td {
              border: 1px solid #bbb;
              padding: 7px;
              font-size: 11px;
              text-align: left;
            }
            th { background: #eee; }
            .panel { margin-bottom: 18px; }
            .report-actions { display: none !important; }
            @page { size: A4 landscape; margin: 12mm; }
          </style>
        </head>
        <body>
          <h1>DATTA DAIRY</h1>
          <div class="print-heading">
            <strong>${title}</strong>
            <p>${selectedCenter?.name || "Center"} | ${from} ते ${to}</p>
          </div>
          ${element.innerHTML}
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();

    window.setTimeout(() => {
      if (!printWindow.closed) {
        printWindow.focus();
        printWindow.print();
      }
    }, 500);
  }

  function renderOneReport(name, value) {
    const button = centerReportButtons.find((item) => item.key === name);

    const title = button?.label || name;

    if (name === "milk") {
      return <EntryTable rows={Array.isArray(value) ? value : []} />;
    }

    if (name === "feed") {
      return <FeedTable rows={Array.isArray(value) ? value : []} />;
    }

    if (name === "milkPayment") {
      return (
        <PanelTable
          title="Milk Payment / सभासद दूध पेमेंट"
          rows={Array.isArray(value) ? value : []}
          emptyText="Milk Payment नोंदी उपलब्ध नाहीत."
          columns={[
            { label: "सभासद क्रमांक", key: "memberCode" },
            { label: "सभासद नाव", key: "memberName" },
            {
              label: "दूध बिल",
              render: (row) => money(row.milkBill),
            },
            {
              label: "Feed कपात",
              render: (row) => money(row.feedDeduction),
            },
            {
              label: "Advance कपात",
              render: (row) => money(row.advanceDeduction),
            },
            {
              label: "निव्वळ देय",
              render: (row) => money(row.netPayable),
            },
            {
              label: "प्रत्यक्ष दिले",
              render: (row) => money(row.paidAmount),
            },
            {
              label: "बाकी",
              render: (row) => money(row.balanceAmount),
            },
            { label: "पेमेंट स्थिती", key: "paymentStatus" },
            { label: "Settlement", key: "status" },
          ]}
        />
      );
    }

    if (name === "feedPayment") {
      return <FeedTable rows={Array.isArray(value) ? value : []} />;
    }

    if (name === "advance") {
      return (
        <PanelTable
          title="Advance Ledger / सभासद Advance खाते"
          rows={Array.isArray(value) ? value : []}
          emptyText="Advance व्यवहार उपलब्ध नाहीत."
          columns={[
            { label: "दिनांक", key: "transactionDate" },
            { label: "सभासद क्रमांक", key: "memberCode" },
            { label: "सभासद नाव", key: "memberName" },
            { label: "व्यवहार", key: "transactionType" },
            {
              label: "रक्कम",
              render: (row) => money(row.amount),
            },
            { label: "तपशील", key: "note" },
          ]}
        />
      );
    }

    if (name === "staff") {
      return (
        <>
          {renderDynamicTable("Employees", value?.employees)}
          {renderDynamicTable("Attendance", value?.attendance)}
          {renderDynamicTable("Salary", value?.salaries)}
        </>
      );
    }

    if (name === "dairy") {
      return (
        <>
          {renderDynamicTable("Dairy Company Shipments", value?.shipments)}
          {renderDynamicTable("Dairy Company Payments", value?.payments)}
        </>
      );
    }

    if (name === "retail") {
      const retailRows = Array.isArray(value)
        ? value.filter(
            (row) =>
              row.saleType === "RETAIL" && row.deliveryMode === "COUNTER",
          )
        : [];

      return renderDynamicTable("Retail Milk Sales", retailRows);
    }

    if (name === "delivery") {
      const deliveryRows = Array.isArray(value)
        ? value
        : Array.isArray(value?.content)
          ? value.content
          : Array.isArray(value?.tasks)
            ? value.tasks
            : [];

      return (
        <PanelTable
          title="Home Delivery Report / घरपोच दूध वितरण"
          rows={deliveryRows}
          emptyText="निवडलेल्या तारखेसाठी Home Delivery नोंदी उपलब्ध नाहीत."
          columns={[
            {
              label: "दिनांक",
              render: (row) =>
                row.deliveryDate || row.date || row.delivery_date || "-",
            },
            {
              label: "ग्राहक",
              render: (row) =>
                row.customerName || row.customer?.fullName || "-",
            },
            {
              label: "मोबाईल",
              render: (row) =>
                row.customerMobile || row.customer?.mobile || "-",
            },
            {
              label: "दूध प्रकार",
              render: (row) =>
                row.milkType === "COW"
                  ? "गाय"
                  : row.milkType === "BUFFALO"
                    ? "म्हैस"
                    : row.milkType || "-",
            },
            {
              label: "Delivery Boy",
              render: (row) => row.agentName || row.deliveryAgentName || "-",
            },
            {
              label: "नियोजित लिटर",
              render: (row) => `${number(row.plannedLitres)} L`,
            },
            {
              label: "वितरित लिटर",
              render: (row) =>
                row.deliveredLitres == null
                  ? "-"
                  : `${number(row.deliveredLitres)} L`,
            },
            {
              label: "स्थिती",
              render: (row) =>
                ({
                  DELIVERED: "वितरित",
                  PARTIAL: "अंशतः वितरित",
                  SKIPPED: "वितरण झाले नाही",
                  PENDING: "प्रलंबित",
                })[row.status] ||
                row.status ||
                "-",
            },
            { label: "तपशील", key: "note" },
          ]}
        />
      );
    }

    return <FinancialReportTable title={title} data={value} />;
  }

  return (
    <div className="reports-page">
      <PageTitle
        title={t.reports}
        desc={`${selectedCenter?.name || "Center"} · Reports / अहवाल`}
      />

      <div className="stats-grid">
        <Stat
          icon={Droplets}
          label="Current Month Milk"
          value={`${number(total)} L`}
        />
        <Stat
          icon={IndianRupee}
          label="Current Month Amount"
          value={money(amount)}
        />
        <Stat
          icon={ClipboardList}
          label="Collection Entries"
          value={rows.length}
        />
      </div>

      <section className="panel">
        <div className="section-title">
          <div>
            <h2>Center-wise Detailed Reports / केंद्रनिहाय सविस्तर अहवाल</h2>
            <p>प्रत्येक बटनावर क्लिक करून त्या विभागाचा स्वतंत्र अहवाल पाहा.</p>
          </div>
        </div>

        <div className="form-grid" style={{ marginBottom: 16 }}>
          <label>
            <span>From Date</span>
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label>
            <span>To Date</span>
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </div>

        <div className="reports-quick-filters">
          <button
            type="button"
            onClick={() => {
              setFrom(startOfMonth());
              setTo(today());
            }}
          >
            हा महिना
          </button>
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              d.setDate(d.getDate() - 7);
              setFrom(d.toISOString().slice(0, 10));
              setTo(today());
            }}
          >
            मागील 7 दिवस
          </button>
          <button
            type="button"
            onClick={() => {
              const d = new Date();
              d.setDate(d.getDate() - 30);
              setFrom(d.toISOString().slice(0, 10));
              setTo(today());
            }}
          >
            मागील 30 दिवस
          </button>
        </div>

        <div className="report-category-grid">
          {[
            {
              key: "milk",
              label: "Milk",
              desc: "Collection · Retail · Company",
              icon: Droplets,
            },
            {
              key: "feed",
              label: "Cattle Feed",
              desc: "Stock · Member Sales",
              icon: Wheat,
            },
            {
              key: "payments",
              label: "Payments",
              desc: "Members · Employees · Feed",
              icon: Wallet,
            },
            {
              key: "finance",
              label: "Finance",
              desc: "Expenses · Cashbook · Accounts",
              icon: Banknote,
            },
            // {
            //   key: "operations",
            //   label: "Operations",
            //   desc: "Milk Movement · Delivery",
            //   icon: Truck,
            // },
            {
              key: "all",
              label: "All Reports",
              desc: "Complete center report",
              icon: Package,
            },
          ].map((category) => {
            const Icon = category.icon;
            return (
              <button
                key={category.key}
                type="button"
                className={
                  reportCategory === category.key
                    ? "report-category active"
                    : "report-category"
                }
                onClick={() => setReportCategory(category.key)}
              >
                <Icon size={22} />
                <strong>{category.label}</strong>
                <small>{category.desc}</small>
              </button>
            );
          })}
        </div>

        <div className="report-subbutton-grid">
          {centerReportButtons
            .filter((item) => {
              const groups = {
                milk: ["milk", "retail", "dairy", "delivery"],
                feed: ["feed", "feedPayment"],
                payments: ["milkPayment", "staff", "advance", "feedPayment"],
                finance: ["expenses", "cashbook", "accounting"],
                operations: ["inwardOutward"],
                all: ["complete"],
              };
              return (groups[reportCategory] || []).includes(item.key);
            })
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={
                    activeCenterReport === item.key
                      ? "primary-btn"
                      : "secondary-btn report-subbutton"
                  }
                  onClick={() => getCenterReport(item.key)}
                  disabled={centerReportLoading}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  <small>{item.desc}</small>
                </button>
              );
            })}
        </div>

        {centerReportLoading && (
          <div className="notice" style={{ marginTop: 14 }}>
            <RefreshCw size={16} /> Report Loading...
          </div>
        )}

        {centerReportError && (
          <div className="notice error" style={{ marginTop: 14 }}>
            {centerReportError}
          </div>
        )}

        {centerReportData && !centerReportLoading && (
          <div id="center-detailed-report" style={{ marginTop: 18 }}>
            <div className="section-title">
              <div>
                <h2>
                  {centerReportButtons.find(
                    (item) => item.key === activeCenterReport,
                  )?.label || "Center Report"}
                </h2>
                <p>
                  {selectedCenter?.name || "Center"} · {from} ते {to}
                </p>
              </div>

              <div
                className="report-actions"
                style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
              >
                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    activeCenterReport === "complete"
                      ? exportCenterReport()
                      : exportFinancialCSV(centerReportData, activeCenterReport)
                  }
                >
                  <Download size={16} /> CSV Download
                </button>

                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    printMemberReport(
                      "center-detailed-report",
                      "DATTA DAIRY Center Report",
                    )
                  }
                >
                  <Printer size={16} /> Print / PDF
                </button>
              </div>
            </div>

            {centerReportData.combined ? (
              <>
                {centerReportData.failures?.length > 0 && (
                  <div className="notice" style={{ marginBottom: 12 }}>
                    काही विभागांचे API उपलब्ध नाहीत:{" "}
                    {centerReportData.failures.join(" | ")}
                  </div>
                )}

                {Object.entries(centerReportData.combined).map(
                  ([name, value]) => (
                    <div key={name} style={{ marginTop: 16 }}>
                      {renderOneReport(name, value)}
                    </div>
                  ),
                )}
              </>
            ) : (
              renderOneReport(activeCenterReport, centerReportData)
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-title">
          <h2>सभासदनिहाय अहवाल / Member-wise Report</h2>
        </div>

        <form onSubmit={loadMemberReport}>
          <div className="form-grid">
            <label>
              <span>सभासद क्रमांक / Member Code</span>
              <input
                type="text"
                value={memberCode}
                onChange={(event) => setMemberCode(event.target.value)}
                placeholder="सभासद क्रमांक टाका"
              />
            </label>

            <label>
              <span>पासून दिनांक / From Date</span>
              <input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                required
              />
            </label>

            <label>
              <span>पर्यंत दिनांक / To Date</span>
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                required
              />
            </label>
          </div>

          <div className="section-title" style={{ marginTop: 16 }}>
            <button type="submit" className="primary-btn" disabled={loading}>
              {loading ? (
                <>
                  <RefreshCw size={16} /> Report Loading...
                </>
              ) : (
                <>
                  <Search size={16} /> Report पहा
                </>
              )}
            </button>

            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setMemberCode("");
                setReport(null);
                setError("");
                setFrom(startOfMonth());
                setTo(today());
              }}
            >
              Reset
            </button>
          </div>
        </form>

        {error && (
          <div className="notice error" style={{ marginTop: 16 }}>
            {error}
          </div>
        )}
      </section>

      {report && (
        <>
          <section className="panel">
            <div className="section-title">
              <div>
                <h2>
                  {report.member?.fullName || "सभासद"} (
                  {report.member?.memberCode || memberCode})
                </h2>
                <p>
                  मोबाईल: {report.member?.mobile || "-"} · गाव:{" "}
                  {report.member?.village || "-"} · दूध प्रकार:{" "}
                  {report.member?.milkType || "-"}
                </p>
                <p>
                  कालावधी: {report.from} ते {report.to}
                </p>
              </div>
            </div>
          </section>

          <div className="notice" style={{ marginBottom: 16 }}>
            {settlementStatus}
          </div>

          <div className="stats-grid">
            <Stat
              icon={Droplets}
              label="एकूण दूध"
              value={`${number(summary.totalMilkLitres)} L`}
            />
            <Stat
              icon={IndianRupee}
              label="दूध बिलाची एकूण रक्कम"
              value={money(milkGrossAmount)}
            />
            <Stat
              icon={Wheat}
              label={
                hasFinalizedSettlement
                  ? "प्रत्यक्ष पशुखाद्य कपात"
                  : "प्रस्तावित पशुखाद्य कपात"
              }
              value={money(feedDeduction)}
            />
            <Stat
              icon={Wallet}
              label="Advance कपात"
              value={money(advanceDeduction)}
            />
            <Stat
              icon={IndianRupee}
              label={
                hasFinalizedSettlement
                  ? "प्रत्यक्ष निव्वळ देय"
                  : "प्रस्तावित निव्वळ देय"
              }
              value={money(netPayable)}
            />
            <Stat
              icon={IndianRupee}
              label="सभासदाला प्रत्यक्ष दिले"
              value={money(actualPaidAmount)}
            />
            <Stat
              icon={Wallet}
              label="सभासद पेमेंट बाकी"
              value={money(actualBalanceAmount)}
            />
            <Stat
              icon={ClipboardList}
              label="पशुखाद्य बाकी"
              value={money(feedOutstandingBalance)}
            />
            <Stat
              icon={Wheat}
              label={
                hasFinalizedSettlement
                  ? "प्रत्यक्ष Feed बाकी"
                  : "कपातीनंतरची अपेक्षित Feed बाकी"
              }
              value={money(remainingFeedBalance)}
            />
          </div>

          <div className="stats-grid">
            <Stat
              icon={ClipboardList}
              label="दूध नोंदी"
              value={summary.milkCollectionCount || 0}
            />
            <Stat
              icon={Wheat}
              label="पशुखाद्य व्यवहार"
              value={summary.feedInvoiceCount || 0}
            />
            <Stat
              icon={IndianRupee}
              label="रोख भरलेली रक्कम"
              value={money(feedCashPaid)}
            />
            <Stat
              icon={Wallet}
              label="दूध बिलातून कपात"
              value={money(feedDeduction)}
            />
          </div>

          <section className="panel" id="member-milk-report">
            <div className="section-title">
              <h2>Member Milk Report / सभासद दूध अहवाल</h2>

              <div
                className="report-actions"
                style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
              >
                <button
                  type="button"
                  className="text-btn"
                  onClick={exportMemberCSV}
                  disabled={!report.milkCollections?.length}
                >
                  <Download size={16} /> Milk CSV Download
                </button>

                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    printMemberReport(
                      "member-milk-report",
                      "Member Milk Report",
                    )
                  }
                  disabled={!report.milkCollections?.length}
                >
                  <Printer size={16} /> Milk Print / PDF
                </button>
              </div>
            </div>

            <EntryTable rows={report.milkCollections || []} />
          </section>

          <section className="panel" id="member-feed-report">
            <div className="section-title">
              <h2>Member Cattle Feed Report / सभासद पशुखाद्य अहवाल</h2>

              <div
                className="report-actions"
                style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
              >
                <button
                  type="button"
                  className="text-btn"
                  onClick={exportFeedCSV}
                  disabled={
                    !report.feedSales?.length &&
                    !report.feedTransactions?.length
                  }
                >
                  <Download size={16} /> Feed CSV Download
                </button>

                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    printMemberReport(
                      "member-feed-report",
                      "Member Cattle Feed Report",
                    )
                  }
                  disabled={
                    !report.feedSales?.length &&
                    !report.feedTransactions?.length
                  }
                >
                  <Printer size={16} /> Feed Print / PDF
                </button>
              </div>
            </div>

            <FeedTable rows={report.feedSales || []} />
            <TransactionTable rows={report.feedTransactions || []} />
          </section>

          <SettlementTable rows={report.settlements || []} />
        </>
      )}
    </div>
  );
}

// import { useState } from "react";
// import {
//   Droplets,
//   IndianRupee,
//   ClipboardList,
//   Search,
//   Download,
//   Wheat,
//   Wallet,
//   RefreshCw,
//   Printer,
//   ArrowDownUp,
//   Truck,
//   Building2,
//   ReceiptText,
//   Banknote,
//   Users,
//   Package,
//   FileText,
// } from "lucide-react";

// import { PageTitle, Stat, Empty } from "../Shared.jsx";
// import { money, number, request, startOfMonth, today } from "../../utils.js";

// function PanelTable({ title, columns, rows = [], emptyText }) {
//   return (
//     <section className="panel">
//       <div className="section-title">
//         <h2>{title}</h2>
//         <span>{rows.length} नोंदी</span>
//       </div>

//       {!rows.length ? (
//         <Empty>{emptyText || "नोंदी उपलब्ध नाहीत."}</Empty>
//       ) : (
//         <div className="table-wrap">
//           <table className="data-table">
//             <thead>
//               <tr>
//                 {columns.map((column) => (
//                   <th key={column.label}>{column.label}</th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {rows.map((row, index) => (
//                 <tr key={row.id ?? index}>
//                   {columns.map((column) => (
//                     <td key={column.label}>
//                       {column.render
//                         ? column.render(row)
//                         : (row[column.key] ?? "-")}
//                     </td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </section>
//   );
// }

// function EntryTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Collection Details / दूध संकलन"
//       rows={rows}
//       emptyText="या कालावधीमध्ये दूध संकलनाची नोंद उपलब्ध नाही."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         {
//           label: "सभासद",
//           render: (row) => row.memberName || row.member?.fullName || "-",
//         },
//         {
//           label: "सत्र",
//           render: (row) =>
//             row.shift === "MORNING"
//               ? "सकाळ"
//               : row.shift === "EVENING"
//                 ? "संध्याकाळ"
//                 : row.shift || "-",
//         },
//         {
//           label: "दुधाचा प्रकार",
//           render: (row) =>
//             row.milkType === "COW"
//               ? "गाय"
//               : row.milkType === "BUFFALO"
//                 ? "म्हैस"
//                 : row.milkType || "-",
//         },
//         {
//           label: "लिटर",
//           render: (row) => number(row.litres),
//         },
//         { label: "FAT", key: "fat" },
//         { label: "SNF", key: "snf" },
//         {
//           label: "दर",
//           render: (row) => money(row.ratePerLitre),
//         },
//         {
//           label: "रक्कम",
//           render: (row) => money(row.amount ?? row.totalAmount),
//         },
//       ]}
//     />
//   );
// }

// function FeedTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Cattle Feed Sales / पशुखाद्य खरेदी"
//       rows={rows}
//       emptyText="या कालावधीत पशुखाद्य खरेदीची नोंद नाही."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         { label: "Invoice", key: "invoiceNo" },
//         {
//           label: "सभासद",
//           render: (row) => row.memberName || row.party || "-",
//         },
//         {
//           label: "प्रमाण",
//           render: (row) => number(row.quantity),
//         },
//         {
//           label: "दर",
//           render: (row) => money(row.unitRate),
//         },
//         {
//           label: "एकूण रक्कम",
//           render: (row) => money(row.totalAmount),
//         },
//         {
//           label: "भरलेली रक्कम",
//           render: (row) => money(row.paidAmount),
//         },
//         {
//           label: "बाकी",
//           render: (row) =>
//             money(
//               row.balanceAmount ??
//                 Math.max(
//                   0,
//                   Number(row.totalAmount || 0) - Number(row.paidAmount || 0),
//                 ),
//             ),
//         },
//       ]}
//     />
//   );
// }

// function TransactionTable({ rows = [] }) {
//   const transactionNames = {
//     SALE_DEBIT: "पशुखाद्य उधारी",
//     CASH_PAYMENT: "रोख भरणा",
//     MILK_SETTLEMENT_DEDUCTION: "दूध बिलातून कपात",
//     ADJUSTMENT_CREDIT: "जमा दुरुस्ती",
//     ADJUSTMENT_DEBIT: "नावे दुरुस्ती",
//   };

//   return (
//     <PanelTable
//       title="Feed Account Ledger / पशुखाद्य खाते"
//       rows={rows}
//       emptyText="खात्यातील व्यवहार उपलब्ध नाहीत."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         {
//           label: "व्यवहार",
//           render: (row) => transactionNames[row.type] || row.type || "-",
//         },
//         {
//           label: "रक्कम",
//           render: (row) => money(row.amount),
//         },
//         { label: "तपशील", key: "note" },
//       ]}
//     />
//   );
// }

// function SettlementTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Milk Bill Settlement / दूध बिल ताळेबंद"
//       rows={rows}
//       emptyText="या कालावधीसाठी Settlement नोंद उपलब्ध नाही."
//       columns={[
//         { label: "पासून", key: "periodFrom" },
//         { label: "पर्यंत", key: "periodTo" },
//         {
//           label: "एकूण दूध बिल",
//           render: (row) => money(row.grossAmount),
//         },
//         {
//           label: "पशुखाद्य कपात",
//           render: (row) => money(row.feedDeduction),
//         },
//         {
//           label: "Advance कपात",
//           render: (row) => money(row.advanceDeduction),
//         },
//         {
//           label: "निव्वळ रक्कम",
//           render: (row) => money(row.netAmount),
//         },
//         { label: "स्थिती", key: "status" },
//       ]}
//     />
//   );
// }

// function getRows(data) {
//   if (Array.isArray(data)) return data;
//   if (!data || typeof data !== "object") return [];

//   const arrays = Object.values(data).filter(Array.isArray);
//   return arrays.length === 1 ? arrays[0] : [];
// }

// function FinancialReportTable({ title, data }) {
//   const rows = getRows(data);

//   return (
//     <PanelTable
//       title={title}
//       rows={rows}
//       emptyText="या कालावधीमध्ये नोंदी उपलब्ध नाहीत."
//       columns={[
//         {
//           label: "दिनांक",
//           render: (row) =>
//             row.transactionDate ||
//             row.paymentDate ||
//             row.date ||
//             row.entryDate ||
//             row.saleDate ||
//             row.shipmentDate ||
//             row.salaryMonth ||
//             "-",
//         },
//         {
//           label: "नाव / तपशील",
//           render: (row) =>
//             row.memberName ||
//             row.employeeName ||
//             row.description ||
//             row.note ||
//             row.companyName ||
//             row.customerName ||
//             row.type ||
//             row.voucherNumber ||
//             "-",
//         },
//         {
//           label: "व्यवहार",
//           render: (row) =>
//             row.transactionType ||
//             row.direction ||
//             row.paymentStatus ||
//             row.type ||
//             "-",
//         },
//         {
//           label: "रक्कम",
//           render: (row) =>
//             money(
//               row.amount ??
//                 row.totalAmount ??
//                 row.paidAmount ??
//                 row.net_amount ??
//                 row.netAmount ??
//                 0,
//             ),
//         },
//         {
//           label: "Payment Mode",
//           render: (row) =>
//             row.paymentMode ||
//             row.paymentMethod ||
//             row.mode ||
//             row.accountType ||
//             "-",
//         },
//         {
//           label: "बाकी",
//           render: (row) =>
//             row.balanceAmount != null
//               ? money(row.balanceAmount)
//               : row.balance != null
//                 ? money(row.balance)
//                 : "-",
//         },
//       ]}
//     />
//   );
// }

// export function Reports({ t, rows = [], selectedCenter, centerId }) {
//   const [memberCode, setMemberCode] = useState("");
//   const [from, setFrom] = useState(startOfMonth());
//   const [to, setTo] = useState(today());

//   const [report, setReport] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");

//   const [activeCenterReport, setActiveCenterReport] = useState("");
//   const [centerReportData, setCenterReportData] = useState(null);
//   const [centerReportLoading, setCenterReportLoading] = useState(false);
//   const [centerReportError, setCenterReportError] = useState("");

//   const total = rows.reduce((sum, row) => sum + Number(row.litres || 0), 0);

//   const amount = rows.reduce(
//     (sum, row) => sum + Number(row.amount ?? row.totalAmount ?? 0),
//     0,
//   );

//   const summary = report?.summary || {};

//   const milkGrossAmount = Number(summary.milkGrossAmount || 0);
//   const feedPurchaseAmount = Number(summary.feedPurchaseAmount || 0);
//   const feedCashPaid = Number(summary.feedCashPaid || 0);

//   const hasFinalizedSettlement = Boolean(summary.hasFinalizedSettlement);

//   const feedDeduction = hasFinalizedSettlement
//     ? Number(
//         summary.settlementFeedDeduction ??
//           summary.feedMilkSettlementDeduction ??
//           0,
//       )
//     : Number(summary.pendingFeedDeduction || 0);

//   const advanceDeduction = hasFinalizedSettlement
//     ? Number(
//         summary.settlementAdvanceDeduction ?? summary.advanceDeduction ?? 0,
//       )
//     : 0;

//   const feedOutstandingBalance = Number(summary.feedOutstandingBalance || 0);

//   const remainingFeedBalance = hasFinalizedSettlement
//     ? feedOutstandingBalance
//     : Number(
//         summary.projectedFeedOutstandingBalance ??
//           Math.max(0, feedOutstandingBalance - feedDeduction),
//       );

//   const netPayable = hasFinalizedSettlement
//     ? Number(
//         summary.netPayableAmount ??
//           Math.max(0, milkGrossAmount - feedDeduction - advanceDeduction),
//       )
//     : Number(
//         summary.pendingNetPayableAmount ??
//           Math.max(0, milkGrossAmount - feedDeduction),
//       );

//   const settlementStatus = hasFinalizedSettlement
//     ? "Settlement Finalized / प्रत्यक्ष कपात"
//     : "Pending Settlement / प्रस्तावित कपात";

//   function centerQuery(path) {
//     const params = new URLSearchParams({
//       centerId: String(centerId),
//       from,
//       to,
//     });

//     return `${path}?${params.toString()}`;
//   }

//   function escapeCSV(value) {
//     return `"${String(value ?? "").replace(/"/g, '""')}"`;
//   }

//   function downloadCSV(csvRows, filename) {
//     const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");

//     const blob = new Blob(["\uFEFF", csv], {
//       type: "text/csv;charset=utf-8;",
//     });

//     const url = URL.createObjectURL(blob);
//     const link = document.createElement("a");

//     link.href = url;
//     link.download = filename;

//     document.body.appendChild(link);
//     link.click();
//     link.remove();

//     window.setTimeout(() => URL.revokeObjectURL(url), 1000);
//   }

//   async function loadMemberReport(event) {
//     event.preventDefault();

//     setError("");
//     setReport(null);

//     if (!centerId || centerId === "ALL") {
//       setError("कृपया आधी एक विशिष्ट दूध संकलन केंद्र निवडा.");
//       return;
//     }

//     if (!memberCode.trim()) {
//       setError("सभासद क्रमांक टाका.");
//       return;
//     }

//     if (!from || !to || from > to) {
//       setError("कृपया योग्य From Date आणि To Date निवडा.");
//       return;
//     }

//     setLoading(true);

//     try {
//       const params = new URLSearchParams({
//         centerId: String(centerId),
//         memberCode: memberCode.trim(),
//         from,
//         to,
//       });

//       const data = await request(`/reports/member?${params.toString()}`);

//       setReport(data);
//     } catch (err) {
//       console.error("MEMBER REPORT API ERROR:", err);
//       setError(err.message || "Report मिळवताना त्रुटी आली.");
//     } finally {
//       setLoading(false);
//     }
//   }

//   function exportMemberCSV() {
//     if (!report) return;

//     const headers = [
//       "Date",
//       "Shift",
//       "Milk Type",
//       "Litres",
//       "FAT",
//       "SNF",
//       "Rate",
//       "Amount",
//     ];

//     const csvRows = (report.milkCollections || []).map((row) => [
//       row.date,
//       row.shift,
//       row.milkType,
//       row.litres,
//       row.fat,
//       row.snf,
//       row.ratePerLitre,
//       row.amount,
//     ]);

//     downloadCSV([headers, ...csvRows], `member-${memberCode}-milk-report.csv`);
//   }

//   function exportFeedCSV() {
//     if (!report) return;

//     const feedSales = report.feedSales || [];
//     const feedTransactions = report.feedTransactions || [];

//     const csvRows = [
//       ["DATTA DAIRY - MEMBER CATTLE FEED REPORT"],
//       ["Member", report.member?.fullName || ""],
//       ["Member Code", report.member?.memberCode || memberCode],
//       ["Center", selectedCenter?.name || ""],
//       ["From", report.from || from, "To", report.to || to],
//       [],
//       ["MILK BILL SETTLEMENT SUMMARY"],
//       ["Settlement Status", settlementStatus],
//       ["Total Milk Bill", milkGrossAmount],
//       ["Feed Deduction", feedDeduction],
//       ["Advance Deduction", advanceDeduction],
//       ["Net Payable", netPayable],
//       ["Feed Outstanding", feedOutstandingBalance],
//       ["Remaining Feed Balance", remainingFeedBalance],
//       [],
//       ["FEED SUMMARY"],
//       ["Feed Purchase Amount", feedPurchaseAmount],
//       ["Cash Paid", feedCashPaid],
//       ["Milk Settlement Deduction", feedDeduction],
//       [],
//       ["FEED SALES"],
//       [
//         "Date",
//         "Invoice",
//         "Quantity",
//         "Unit Rate",
//         "Total Amount",
//         "Paid Amount",
//         "Balance",
//       ],
//       ...feedSales.map((row) => [
//         row.date,
//         row.invoiceNo,
//         row.quantity,
//         row.unitRate,
//         row.totalAmount,
//         row.paidAmount,
//         Math.max(0, Number(row.totalAmount || 0) - Number(row.paidAmount || 0)),
//       ]),
//       [],
//       ["FEED ACCOUNT TRANSACTIONS"],
//       ["Date", "Transaction Type", "Amount", "Note"],
//       ...feedTransactions.map((row) => [
//         row.date,
//         row.type,
//         row.amount,
//         row.note,
//       ]),
//     ];

//     downloadCSV(csvRows, `member-${memberCode}-cattle-feed-report.csv`);
//   }

//   const centerReportButtons = [
//     {
//       key: "milk",
//       label: "Milk Collection",
//       desc: "गाय/म्हैस, सकाळ/संध्याकाळ संकलन",
//       icon: Droplets,
//     },
//     {
//       key: "inwardOutward",
//       label: "Milk Inward / Outward",
//       desc: "दूध Stock जमा, विक्री, wastage आणि शिल्लक",
//       icon: ArrowDownUp,
//     },
//     {
//       key: "feed",
//       label: "Cattle Feed",
//       desc: "पशुखाद्य movements आणि stock ledger",
//       icon: Wheat,
//     },
//     {
//       key: "milkPayment",
//       label: "Milk Payment",
//       desc: "सभासदांचे दूध बिल आणि Settlement",
//       icon: Droplets,
//     },
//     {
//       key: "feedPayment",
//       label: "Feed Payment",
//       desc: "पशुखाद्य विक्री, रोख वसुली आणि बाकी",
//       icon: Wheat,
//     },
//     {
//       key: "advance",
//       label: "Advance Report",
//       desc: "Advance दिले, वसुली आणि कपात",
//       icon: IndianRupee,
//     },
//     {
//       key: "staff",
//       label: "Staff Salary",
//       desc: "कर्मचारी पगार आणि पेमेंट",
//       icon: Users,
//     },
//     {
//       key: "expenses",
//       label: "Expenses Report",
//       desc: "केंद्राचे खर्च",
//       icon: FileText,
//     },
//     {
//       key: "cashbook",
//       label: "Cash / Bank Book",
//       desc: "Cash, Bank आणि UPI व्यवहार",
//       icon: Banknote,
//     },
//     {
//       key: "accounting",
//       label: "Accounting Report",
//       desc: "Journal Entries आणि Vouchers",
//       icon: Wallet,
//     },
//     {
//       key: "retail",
//       label: "Retail Milk Sales",
//       desc: "ग्राहकनिहाय किरकोळ दूध विक्री",
//       icon: ReceiptText,
//     },
//     {
//       key: "dairy",
//       label: "Dairy Company Sales",
//       desc: "Company shipments आणि payments",
//       icon: Building2,
//     },
//     {
//       key: "delivery",
//       label: "Delivery",
//       desc: "निवडलेल्या तारखेचे delivery tasks",
//       icon: Truck,
//     },
//     {
//       key: "complete",
//       label: "Complete Center Report",
//       desc: "उपलब्ध सर्व विभागांचे स्वतंत्र अहवाल",
//       icon: Package,
//     },
//   ];

//   async function getAdvanceReport() {
//     const membersData = await request(`/members?centerId=${centerId}`);

//     const members = Array.isArray(membersData)
//       ? membersData
//       : membersData?.content || membersData?.members || [];

//     const results = await Promise.all(
//       members.map(async (member) => {
//         const tx = await request(
//           `/advances/transactions?centerId=${centerId}&memberId=${member.id}`,
//         );

//         return (Array.isArray(tx) ? tx : []).map((row) => ({
//           ...row,
//           memberCode: member.memberCode || member.code || "",
//           memberName: member.fullName || member.name || "",
//         }));
//       }),
//     );

//     return results.flat().filter((row) => {
//       const date = String(row.transactionDate || row.date || "").slice(0, 10);

//       return !date || (date >= from && date <= to);
//     });
//   }

//   async function getMilkPaymentReport() {
//     const membersData = await request(`/members?centerId=${centerId}`);

//     const members = Array.isArray(membersData)
//       ? membersData
//       : membersData?.content || membersData?.members || [];

//     const results = await Promise.allSettled(
//       members.map(async (member) => {
//         const params = new URLSearchParams({
//           centerId: String(centerId),
//           memberCode: String(member.memberCode || member.code || ""),
//           from,
//           to,
//         });

//         const memberReport = await request(
//           `/reports/member?${params.toString()}`,
//         );

//         const s = memberReport.summary || {};
//         const finalized = Boolean(s.hasFinalizedSettlement);

//         const feed = finalized
//           ? Number(
//               s.settlementFeedDeduction ?? s.feedMilkSettlementDeduction ?? 0,
//             )
//           : Number(s.pendingFeedDeduction || 0);

//         const advance = finalized
//           ? Number(s.settlementAdvanceDeduction ?? s.advanceDeduction ?? 0)
//           : 0;

//         return {
//           memberCode: member.memberCode || member.code || "",
//           memberName: member.fullName || member.name || "",
//           milkBill: Number(s.milkGrossAmount || 0),
//           feedDeduction: feed,
//           advanceDeduction: advance,
//           netPayable: Number(
//             s.netPayableAmount ??
//               s.pendingNetPayableAmount ??
//               Math.max(0, Number(s.milkGrossAmount || 0) - feed - advance),
//           ),
//           status: finalized ? "FINALIZED" : "PENDING",
//         };
//       }),
//     );

//     return results
//       .filter((result) => result.status === "fulfilled")
//       .map((result) => result.value);
//   }

//   async function getStaffReport() {
//     const [employees, attendance, salaries] = await Promise.all([
//       request(`/staff-finance/employees?centerId=${centerId}`),
//       request(centerQuery("/staff-finance/attendance")),
//       request(`/staff-finance/salary?centerId=${centerId}`),
//     ]);

//     return { employees, attendance, salaries };
//   }

//   const requests = {
//     milk: () => request(centerQuery("/collections")),

//     inwardOutward: () => request(centerQuery("/inventory/milk/movements")),

//     feed: () => request(centerQuery("/feed/movements")),

//     milkPayment: getMilkPaymentReport,

//     feedPayment: () => request(centerQuery("/feed/movements")),

//     advance: getAdvanceReport,

//     staff: getStaffReport,

//     expenses: () => request(centerQuery("/staff-finance/expenses")),

//     cashbook: () => request(centerQuery("/staff-finance/cashbook")),

//     accounting: () => request(centerQuery("/accounting/journals")),

//     retail: () => request(centerQuery("/sales")),

//     dairy: async () => {
//       const [shipments, payments] = await Promise.all([
//         request(centerQuery("/dairy-companies/shipments")),
//         request(centerQuery("/dairy-companies/payments")),
//       ]);

//       return { shipments, payments };
//     },

//     delivery: () =>
//       request(
//         `/delivery/tasks?${new URLSearchParams({
//           centerId: String(centerId),
//           date: to,
//         }).toString()}`,
//       ),
//   };

//   async function getCenterReport(key) {
//     if (!centerId || centerId === "ALL") {
//       setCenterReportError("कृपया आधी एक विशिष्ट केंद्र निवडा.");
//       return;
//     }

//     if (!from || !to || from > to) {
//       setCenterReportError("कृपया योग्य From Date आणि To Date निवडा.");
//       return;
//     }

//     setActiveCenterReport(key);
//     setCenterReportData(null);
//     setCenterReportError("");
//     setCenterReportLoading(true);

//     try {
//       if (key === "complete") {
//         const keys = Object.keys(requests);

//         const results = await Promise.allSettled(
//           keys.map(async (name) => [name, await requests[name]()]),
//         );

//         const combined = {};
//         const failures = [];

//         results.forEach((result, index) => {
//           if (result.status === "fulfilled") {
//             combined[result.value[0]] = result.value[1];
//           } else {
//             failures.push(
//               `${keys[index]}: ${result.reason?.message || "लोड झाले नाही"}`,
//             );
//           }
//         });

//         setCenterReportData({ combined, failures });
//       } else {
//         if (!requests[key]) {
//           throw new Error("हा Report उपलब्ध नाही.");
//         }

//         setCenterReportData(await requests[key]());
//       }
//     } catch (err) {
//       console.error("CENTER REPORT ERROR:", key, err);
//       setCenterReportError(err.message || "Center Report मिळवताना त्रुटी आली.");
//     } finally {
//       setCenterReportLoading(false);
//     }
//   }

//   function dynamicRows(data) {
//     if (Array.isArray(data)) return data;

//     if (data && typeof data === "object") {
//       const arrays = Object.entries(data).filter(([, value]) =>
//         Array.isArray(value),
//       );

//       if (arrays.length === 1) return arrays[0][1];
//     }

//     return [];
//   }

//   function renderDynamicTable(title, data, emptyText) {
//     const rowsForTable = dynamicRows(data);

//     if (!rowsForTable.length) {
//       return (
//         <PanelTable
//           title={title}
//           rows={[]}
//           columns={[]}
//           emptyText={emptyText}
//         />
//       );
//     }

//     const keys = [
//       ...new Set(rowsForTable.flatMap((row) => Object.keys(row || {}))),
//     ];

//     const columns = keys.map((key) => ({
//       label: key
//         .replace(/([A-Z])/g, " $1")
//         .replace(/_/g, " ")
//         .replace(/^./, (c) => c.toUpperCase()),
//       render: (row) => {
//         const value = row[key];

//         if (value === null || value === undefined || value === "") {
//           return "-";
//         }

//         if (typeof value === "object") {
//           return JSON.stringify(value);
//         }

//         if (
//           typeof value === "number" &&
//           /(amount|price|rate|debit|credit|paid|balance|total|salary|expense)/i.test(
//             key,
//           )
//         ) {
//           return money(value);
//         }

//         return String(value);
//       },
//     }));

//     return (
//       <PanelTable
//         title={title}
//         rows={rowsForTable}
//         columns={columns}
//         emptyText={emptyText}
//       />
//     );
//   }

//   function exportCenterReport() {
//     if (!centerReportData) return;

//     const parts = centerReportData.combined || {
//       [activeCenterReport]: centerReportData,
//     };

//     const csvRows = [
//       ["DATTA DAIRY CENTER REPORT"],
//       ["Center", selectedCenter?.name || ""],
//       ["From", from, "To", to],
//     ];

//     Object.entries(parts).forEach(([name, value]) => {
//       csvRows.push([], [name.toUpperCase()]);

//       const sections = Array.isArray(value)
//         ? [[name, value]]
//         : Object.entries(value || {}).filter(([, list]) => Array.isArray(list));

//       if (!sections.length) {
//         csvRows.push(["No records"]);
//         return;
//       }

//       sections.forEach(([sectionName, list]) => {
//         csvRows.push([String(sectionName).toUpperCase()]);

//         if (!list.length) {
//           csvRows.push(["No records"]);
//           return;
//         }

//         const keys = [
//           ...new Set(list.flatMap((row) => Object.keys(row || {}))),
//         ];

//         csvRows.push(keys);
//         csvRows.push(
//           ...list.map((row) =>
//             keys.map((key) =>
//               row[key] != null && typeof row[key] === "object"
//                 ? JSON.stringify(row[key])
//                 : (row[key] ?? ""),
//             ),
//           ),
//         );
//       });
//     });

//     downloadCSV(
//       csvRows,
//       `center-${centerId}-${activeCenterReport}-${from}-to-${to}.csv`,
//     );
//   }

//   function exportFinancialCSV(data, name) {
//     const rows = getRows(data);

//     if (!rows.length) return;

//     const keys = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];

//     downloadCSV(
//       [
//         ["DATTA DAIRY", name],
//         ["Center", selectedCenter?.name || ""],
//         ["From", from, "To", to],
//         [],
//         keys,
//         ...rows.map((row) =>
//           keys.map((key) =>
//             row[key] != null && typeof row[key] === "object"
//               ? JSON.stringify(row[key])
//               : (row[key] ?? ""),
//           ),
//         ),
//       ],
//       `center-${centerId}-${name}-${from}-to-${to}.csv`,
//     );
//   }

//   function printMemberReport(elementId, title) {
//     const element = document.getElementById(elementId);

//     if (!element) {
//       setError("Print करण्यासाठी Report उपलब्ध नाही.");
//       return;
//     }

//     const printWindow = window.open("", "_blank", "width=1100,height=800");

//     if (!printWindow) {
//       setError("Print Window उघडले नाही. Browser मध्ये Pop-ups Allow करा.");
//       return;
//     }

//     printWindow.document.open();

//     printWindow.document.write(`
//       <!doctype html>
//       <html lang="mr">
//         <head>
//           <meta charset="UTF-8" />
//           <title>${title}</title>
//           <style>
//             * { box-sizing: border-box; }
//             body {
//               font-family: Arial, "Noto Sans Devanagari", sans-serif;
//               color: #222;
//               padding: 18px;
//             }
//             h1, .print-heading { text-align: center; }
//             .print-heading { margin-bottom: 18px; }
//             .section-title {
//               display: flex;
//               justify-content: space-between;
//               align-items: center;
//               margin: 12px 0;
//             }
//             .table-wrap { width: 100%; overflow: visible; }
//             table {
//               width: 100%;
//               border-collapse: collapse;
//               margin: 10px 0 22px;
//             }
//             th, td {
//               border: 1px solid #bbb;
//               padding: 7px;
//               font-size: 11px;
//               text-align: left;
//             }
//             th { background: #eee; }
//             .panel { margin-bottom: 18px; }
//             .report-actions { display: none !important; }
//             @page { size: A4 landscape; margin: 12mm; }
//           </style>
//         </head>
//         <body>
//           <h1>DATTA DAIRY</h1>
//           <div class="print-heading">
//             <strong>${title}</strong>
//             <p>${selectedCenter?.name || "Center"} | ${from} ते ${to}</p>
//           </div>
//           ${element.innerHTML}
//         </body>
//       </html>
//     `);

//     printWindow.document.close();
//     printWindow.focus();

//     window.setTimeout(() => {
//       if (!printWindow.closed) {
//         printWindow.focus();
//         printWindow.print();
//       }
//     }, 500);
//   }

//   function renderOneReport(name, value) {
//     const button = centerReportButtons.find((item) => item.key === name);

//     const title = button?.label || name;

//     if (name === "milk") {
//       return <EntryTable rows={Array.isArray(value) ? value : []} />;
//     }

//     if (name === "feed") {
//       return <FeedTable rows={Array.isArray(value) ? value : []} />;
//     }

//     if (name === "milkPayment") {
//       return (
//         <PanelTable
//           title="Milk Payment / सभासद दूध पेमेंट"
//           rows={Array.isArray(value) ? value : []}
//           emptyText="Milk Payment नोंदी उपलब्ध नाहीत."
//           columns={[
//             { label: "सभासद क्रमांक", key: "memberCode" },
//             { label: "सभासद नाव", key: "memberName" },
//             {
//               label: "दूध बिल",
//               render: (row) => money(row.milkBill),
//             },
//             {
//               label: "Feed कपात",
//               render: (row) => money(row.feedDeduction),
//             },
//             {
//               label: "Advance कपात",
//               render: (row) => money(row.advanceDeduction),
//             },
//             {
//               label: "निव्वळ देय",
//               render: (row) => money(row.netPayable),
//             },
//             { label: "स्थिती", key: "status" },
//           ]}
//         />
//       );
//     }

//     if (name === "feedPayment") {
//       return <FeedTable rows={Array.isArray(value) ? value : []} />;
//     }

//     if (name === "advance") {
//       return (
//         <PanelTable
//           title="Advance Ledger / सभासद Advance खाते"
//           rows={Array.isArray(value) ? value : []}
//           emptyText="Advance व्यवहार उपलब्ध नाहीत."
//           columns={[
//             { label: "दिनांक", key: "transactionDate" },
//             { label: "सभासद क्रमांक", key: "memberCode" },
//             { label: "सभासद नाव", key: "memberName" },
//             { label: "व्यवहार", key: "transactionType" },
//             {
//               label: "रक्कम",
//               render: (row) => money(row.amount),
//             },
//             { label: "तपशील", key: "note" },
//           ]}
//         />
//       );
//     }

//     if (name === "staff") {
//       return (
//         <>
//           {renderDynamicTable("Employees", value?.employees)}
//           {renderDynamicTable("Attendance", value?.attendance)}
//           {renderDynamicTable("Salary", value?.salaries)}
//         </>
//       );
//     }

//     if (name === "dairy") {
//       return (
//         <>
//           {renderDynamicTable("Dairy Company Shipments", value?.shipments)}
//           {renderDynamicTable("Dairy Company Payments", value?.payments)}
//         </>
//       );
//     }

//     if (name === "retail") {
//       const retailRows = Array.isArray(value)
//         ? value.filter(
//             (row) =>
//               row.saleType === "RETAIL" && row.deliveryMode === "COUNTER",
//           )
//         : [];

//       return renderDynamicTable("Retail Milk Sales", retailRows);
//     }

//     return <FinancialReportTable title={title} data={value} />;
//   }

//   return (
//     <>
//       <PageTitle
//         title={t.reports}
//         desc={`${selectedCenter?.name || "Center"} · Reports / अहवाल`}
//       />

//       <div className="stats-grid">
//         <Stat
//           icon={Droplets}
//           label="Current Month Milk"
//           value={`${number(total)} L`}
//         />
//         <Stat
//           icon={IndianRupee}
//           label="Current Month Amount"
//           value={money(amount)}
//         />
//         <Stat
//           icon={ClipboardList}
//           label="Collection Entries"
//           value={rows.length}
//         />
//       </div>

//       <section className="panel">
//         <div className="section-title">
//           <div>
//             <h2>Center-wise Detailed Reports / केंद्रनिहाय सविस्तर अहवाल</h2>
//             <p>प्रत्येक बटनावर क्लिक करून त्या विभागाचा स्वतंत्र अहवाल पाहा.</p>
//           </div>
//         </div>

//         <div className="form-grid" style={{ marginBottom: 16 }}>
//           <label>
//             <span>From Date</span>
//             <input
//               type="date"
//               value={from}
//               onChange={(event) => setFrom(event.target.value)}
//             />
//           </label>
//           <label>
//             <span>To Date</span>
//             <input
//               type="date"
//               value={to}
//               onChange={(event) => setTo(event.target.value)}
//             />
//           </label>
//         </div>

//         <div
//           className="report-button-grid"
//           style={{
//             display: "grid",
//             gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
//             gap: 10,
//           }}
//         >
//           {centerReportButtons.map((item) => {
//             const Icon = item.icon;

//             return (
//               <button
//                 key={item.key}
//                 type="button"
//                 className={
//                   activeCenterReport === item.key
//                     ? "primary-btn"
//                     : "secondary-btn"
//                 }
//                 onClick={() => getCenterReport(item.key)}
//                 disabled={centerReportLoading}
//               >
//                 <Icon size={17} />
//                 <span>{item.label}</span>
//                 <small
//                   style={{
//                     display: "block",
//                     fontWeight: 400,
//                     opacity: 0.8,
//                   }}
//                 >
//                   {item.desc}
//                 </small>
//               </button>
//             );
//           })}
//         </div>

//         {centerReportLoading && (
//           <div className="notice" style={{ marginTop: 14 }}>
//             <RefreshCw size={16} /> Report Loading...
//           </div>
//         )}

//         {centerReportError && (
//           <div className="notice error" style={{ marginTop: 14 }}>
//             {centerReportError}
//           </div>
//         )}

//         {centerReportData && !centerReportLoading && (
//           <div id="center-detailed-report" style={{ marginTop: 18 }}>
//             <div className="section-title">
//               <div>
//                 <h2>
//                   {centerReportButtons.find(
//                     (item) => item.key === activeCenterReport,
//                   )?.label || "Center Report"}
//                 </h2>
//                 <p>
//                   {selectedCenter?.name || "Center"} · {from} ते {to}
//                 </p>
//               </div>

//               <div
//                 className="report-actions"
//                 style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     activeCenterReport === "complete"
//                       ? exportCenterReport()
//                       : exportFinancialCSV(centerReportData, activeCenterReport)
//                   }
//                 >
//                   <Download size={16} /> CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "center-detailed-report",
//                       "DATTA DAIRY Center Report",
//                     )
//                   }
//                 >
//                   <Printer size={16} /> Print / PDF
//                 </button>
//               </div>
//             </div>

//             {centerReportData.combined ? (
//               <>
//                 {centerReportData.failures?.length > 0 && (
//                   <div className="notice" style={{ marginBottom: 12 }}>
//                     काही विभागांचे API उपलब्ध नाहीत:{" "}
//                     {centerReportData.failures.join(" | ")}
//                   </div>
//                 )}

//                 {Object.entries(centerReportData.combined).map(
//                   ([name, value]) => (
//                     <div key={name} style={{ marginTop: 16 }}>
//                       {renderOneReport(name, value)}
//                     </div>
//                   ),
//                 )}
//               </>
//             ) : (
//               renderOneReport(activeCenterReport, centerReportData)
//             )}
//           </div>
//         )}
//       </section>

//       <section className="panel">
//         <div className="section-title">
//           <h2>सभासदनिहाय अहवाल / Member-wise Report</h2>
//         </div>

//         <form onSubmit={loadMemberReport}>
//           <div className="form-grid">
//             <label>
//               <span>सभासद क्रमांक / Member Code</span>
//               <input
//                 type="text"
//                 value={memberCode}
//                 onChange={(event) => setMemberCode(event.target.value)}
//                 placeholder="सभासद क्रमांक टाका"
//               />
//             </label>

//             <label>
//               <span>पासून दिनांक / From Date</span>
//               <input
//                 type="date"
//                 value={from}
//                 onChange={(event) => setFrom(event.target.value)}
//                 required
//               />
//             </label>

//             <label>
//               <span>पर्यंत दिनांक / To Date</span>
//               <input
//                 type="date"
//                 value={to}
//                 onChange={(event) => setTo(event.target.value)}
//                 required
//               />
//             </label>
//           </div>

//           <div className="section-title" style={{ marginTop: 16 }}>
//             <button type="submit" className="primary-btn" disabled={loading}>
//               {loading ? (
//                 <>
//                   <RefreshCw size={16} /> Report Loading...
//                 </>
//               ) : (
//                 <>
//                   <Search size={16} /> Report पहा
//                 </>
//               )}
//             </button>

//             <button
//               type="button"
//               className="text-btn"
//               onClick={() => {
//                 setMemberCode("");
//                 setReport(null);
//                 setError("");
//                 setFrom(startOfMonth());
//                 setTo(today());
//               }}
//             >
//               Reset
//             </button>
//           </div>
//         </form>

//         {error && (
//           <div className="notice error" style={{ marginTop: 16 }}>
//             {error}
//           </div>
//         )}
//       </section>

//       {report && (
//         <>
//           <section className="panel">
//             <div className="section-title">
//               <div>
//                 <h2>
//                   {report.member?.fullName || "सभासद"} (
//                   {report.member?.memberCode || memberCode})
//                 </h2>
//                 <p>
//                   मोबाईल: {report.member?.mobile || "-"} · गाव:{" "}
//                   {report.member?.village || "-"} · दूध प्रकार:{" "}
//                   {report.member?.milkType || "-"}
//                 </p>
//                 <p>
//                   कालावधी: {report.from} ते {report.to}
//                 </p>
//               </div>
//             </div>
//           </section>

//           <div className="notice" style={{ marginBottom: 16 }}>
//             {settlementStatus}
//           </div>

//           <div className="stats-grid">
//             <Stat
//               icon={Droplets}
//               label="एकूण दूध"
//               value={`${number(summary.totalMilkLitres)} L`}
//             />
//             <Stat
//               icon={IndianRupee}
//               label="दूध बिलाची एकूण रक्कम"
//               value={money(milkGrossAmount)}
//             />
//             <Stat
//               icon={Wheat}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष पशुखाद्य कपात"
//                   : "प्रस्तावित पशुखाद्य कपात"
//               }
//               value={money(feedDeduction)}
//             />
//             <Stat
//               icon={Wallet}
//               label="Advance कपात"
//               value={money(advanceDeduction)}
//             />
//             <Stat
//               icon={IndianRupee}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष निव्वळ देय"
//                   : "प्रस्तावित निव्वळ देय"
//               }
//               value={money(netPayable)}
//             />
//             <Stat
//               icon={ClipboardList}
//               label="पशुखाद्य बाकी"
//               value={money(feedOutstandingBalance)}
//             />
//             <Stat
//               icon={Wheat}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष Feed बाकी"
//                   : "कपातीनंतरची अपेक्षित Feed बाकी"
//               }
//               value={money(remainingFeedBalance)}
//             />
//           </div>

//           <div className="stats-grid">
//             <Stat
//               icon={ClipboardList}
//               label="दूध नोंदी"
//               value={summary.milkCollectionCount || 0}
//             />
//             <Stat
//               icon={Wheat}
//               label="पशुखाद्य व्यवहार"
//               value={summary.feedInvoiceCount || 0}
//             />
//             <Stat
//               icon={IndianRupee}
//               label="रोख भरलेली रक्कम"
//               value={money(feedCashPaid)}
//             />
//             <Stat
//               icon={Wallet}
//               label="दूध बिलातून कपात"
//               value={money(feedDeduction)}
//             />
//           </div>

//           <section className="panel" id="member-milk-report">
//             <div className="section-title">
//               <h2>Member Milk Report / सभासद दूध अहवाल</h2>

//               <div
//                 className="report-actions"
//                 style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportMemberCSV}
//                   disabled={!report.milkCollections?.length}
//                 >
//                   <Download size={16} /> Milk CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "member-milk-report",
//                       "Member Milk Report",
//                     )
//                   }
//                   disabled={!report.milkCollections?.length}
//                 >
//                   <Printer size={16} /> Milk Print / PDF
//                 </button>
//               </div>
//             </div>

//             <EntryTable rows={report.milkCollections || []} />
//           </section>

//           <section className="panel" id="member-feed-report">
//             <div className="section-title">
//               <h2>Member Cattle Feed Report / सभासद पशुखाद्य अहवाल</h2>

//               <div
//                 className="report-actions"
//                 style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportFeedCSV}
//                   disabled={
//                     !report.feedSales?.length &&
//                     !report.feedTransactions?.length
//                   }
//                 >
//                   <Download size={16} /> Feed CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "member-feed-report",
//                       "Member Cattle Feed Report",
//                     )
//                   }
//                   disabled={
//                     !report.feedSales?.length &&
//                     !report.feedTransactions?.length
//                   }
//                 >
//                   <Printer size={16} /> Feed Print / PDF
//                 </button>
//               </div>
//             </div>

//             <FeedTable rows={report.feedSales || []} />
//             <TransactionTable rows={report.feedTransactions || []} />
//           </section>

//           <SettlementTable rows={report.settlements || []} />
//         </>
//       )}

//       {!report && (
//         <EntryTable
//           rows={rows.map((row) => ({
//             ...row,
//             date: row.date || row.collectionDate,
//             amount: row.amount ?? row.totalAmount,
//             memberName: row.memberName || row.fullName || row.member?.fullName,
//           }))}
//         />
//       )}
//     </>
//   );
// }

// import { useState } from "react";
// import {
//   Droplets,
//   IndianRupee,
//   ClipboardList,
//   Search,
//   Download,
//   Wheat,
//   Wallet,
//   RefreshCw,
//   Printer,
//   ArrowDownUp,
//   Truck,
//   Building2,
//   ReceiptText,
//   Banknote,
//   Users,
//   Package,
//   FileText,
// } from "lucide-react";

// import { PageTitle, Stat, Empty } from "../Shared.jsx";
// import { money, number, request, startOfMonth, today } from "../../utils.js";

// function PanelTable({ title, columns, rows = [], emptyText }) {
//   return (
//     <section className="panel">
//       <div className="section-title">
//         <h2>{title}</h2>
//         <span>{rows.length} नोंदी</span>
//       </div>

//       {!rows.length ? (
//         <Empty>{emptyText}</Empty>
//       ) : (
//         <div className="table-wrap">
//           <table className="data-table">
//             <thead>
//               <tr>
//                 {columns.map((column) => (
//                   <th key={column.label}>{column.label}</th>
//                 ))}
//               </tr>
//             </thead>

//             <tbody>
//               {rows.map((row, index) => (
//                 <tr key={row.id ?? index}>
//                   {columns.map((column) => (
//                     <td key={column.label}>
//                       {column.render
//                         ? column.render(row)
//                         : (row[column.key] ?? "-")}
//                     </td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </section>
//   );
// }

// function EntryTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Collection Details / दूध संकलन"
//       rows={rows}
//       emptyText="या कालावधीमध्ये दूध संकलनाची नोंद उपलब्ध नाही."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         {
//           label: "सत्र",
//           render: (row) =>
//             row.shift === "MORNING"
//               ? "सकाळ"
//               : row.shift === "EVENING"
//                 ? "संध्याकाळ"
//                 : row.shift || "-",
//         },
//         {
//           label: "दुधाचा प्रकार",
//           render: (row) =>
//             row.milkType === "COW"
//               ? "गाय"
//               : row.milkType === "BUFFALO"
//                 ? "म्हैस"
//                 : row.milkType || "-",
//         },
//         {
//           label: "लिटर",
//           render: (row) => number(row.litres),
//         },
//         { label: "FAT", key: "fat" },
//         { label: "SNF", key: "snf" },
//         {
//           label: "दर",
//           render: (row) => money(row.ratePerLitre),
//         },
//         {
//           label: "रक्कम",
//           render: (row) => money(row.amount),
//         },
//       ]}
//     />
//   );
// }

// function FeedTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Cattle Feed Sales / पशुखाद्य खरेदी"
//       rows={rows}
//       emptyText="या कालावधीत पशुखाद्य खरेदीची नोंद नाही."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         { label: "Invoice", key: "invoiceNo" },
//         {
//           label: "प्रमाण",
//           render: (row) => number(row.quantity),
//         },
//         {
//           label: "दर",
//           render: (row) => money(row.unitRate),
//         },
//         {
//           label: "एकूण रक्कम",
//           render: (row) => money(row.totalAmount),
//         },
//         {
//           label: "भरलेली रक्कम",
//           render: (row) => money(row.paidAmount),
//         },
//         {
//           label: "बाकी",
//           render: (row) =>
//             money(
//               Math.max(
//                 0,
//                 Number(row.totalAmount || 0) - Number(row.paidAmount || 0),
//               ),
//             ),
//         },
//       ]}
//     />
//   );
// }

// function TransactionTable({ rows = [] }) {
//   const transactionNames = {
//     SALE_DEBIT: "पशुखाद्य उधारी",
//     CASH_PAYMENT: "रोख भरणा",
//     MILK_SETTLEMENT_DEDUCTION: "दूध बिलातून कपात",
//     ADJUSTMENT_CREDIT: "जमा दुरुस्ती",
//     ADJUSTMENT_DEBIT: "नावे दुरुस्ती",
//   };

//   return (
//     <PanelTable
//       title="Feed Account Ledger / पशुखाद्य खाते"
//       rows={rows}
//       emptyText="खात्यातील व्यवहार उपलब्ध नाहीत."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         {
//           label: "व्यवहार",
//           render: (row) => transactionNames[row.type] || row.type || "-",
//         },
//         {
//           label: "रक्कम",
//           render: (row) => money(row.amount),
//         },
//         { label: "तपशील", key: "note" },
//       ]}
//     />
//   );
// }

// function PaymentsOverallReport({ data = {}, money }) {
//   const sections = [
//     ["Accounting Journals", data.journals],
//     ["Cashbook", data.cashbook],
//     ["Expenses", data.expenses],
//     ["Cattle Feed", data.feed],
//     ["Retail Sales", data.retail],
//     ["Dairy Company Shipments", data.shipments],
//     ["Dairy Company Payments", data.companyPayments],
//     ["Staff Salary", data.salaries],
//   ];
//   const rows = sections.flatMap(([department, list]) =>
//     (Array.isArray(list) ? list : []).map((row) => ({
//       department,
//       date:
//         row.date ||
//         row.entryDate ||
//         row.paymentDate ||
//         row.saleDate ||
//         row.shipmentDate ||
//         row.transactionDate ||
//         row.salaryMonth ||
//         "-",
//       details:
//         row.description ||
//         row.note ||
//         row.companyName ||
//         row.customerName ||
//         row.employeeName ||
//         row.accountName ||
//         row.type ||
//         row.voucherNumber ||
//         "-",
//       amount: Number(
//         row.amount ??
//           row.totalAmount ??
//           row.paidAmount ??
//           row.net_amount ??
//           row.netAmount ??
//           0,
//       ),
//       mode:
//         row.paymentMode ||
//         row.paymentMethod ||
//         row.mode ||
//         row.accountType ||
//         "-",
//     })),
//   );
//   const total = (list, keys) =>
//     (Array.isArray(list) ? list : []).reduce(
//       (sum, row) =>
//         sum + Number(keys.map((k) => row?.[k]).find((v) => v != null) || 0),
//       0,
//     );
//   return (
//     <>
//       <div className="stats-grid">
//         <Stat
//           icon={Wallet}
//           label="Accounting Journals"
//           value={(data.journals || []).length}
//         />
//         <Stat
//           icon={Banknote}
//           label="Cashbook Entries"
//           value={(data.cashbook || []).length}
//         />
//         <Stat
//           icon={FileText}
//           label="Expenses"
//           value={money(total(data.expenses, ["amount", "totalAmount"]))}
//         />
//         <Stat
//           icon={Wheat}
//           label="Feed Paid"
//           value={money(total(data.feed, ["paidAmount"]))}
//         />
//         <Stat
//           icon={ReceiptText}
//           label="Retail Paid"
//           value={money(total(data.retail, ["paidAmount", "totalAmount"]))}
//         />
//         <Stat
//           icon={Building2}
//           label="Company Payments"
//           value={money(total(data.companyPayments, ["amount"]))}
//         />
//         <Stat
//           icon={Users}
//           label="Salary Paid"
//           value={money(total(data.salaries, ["paid_amount", "paidAmount"]))}
//         />
//       </div>
//       <PanelTable
//         title="Financial Transactions (Source-wise)"
//         rows={rows}
//         emptyText="या कालावधीमध्ये आर्थिक नोंदी उपलब्ध नाहीत."
//         columns={[
//           { label: "Department", key: "department" },
//           { label: "Date", key: "date" },
//           { label: "Details", key: "details" },
//           { label: "Amount", render: (r) => money(r.amount) },
//           { label: "Mode", key: "mode" },
//         ]}
//       />
//       <div className="notice">
//         वरील विभागीय आकडे स्वतंत्र स्रोतांवर आधारित आहेत. Journal, Cashbook आणि
//         व्यवहारांची बेरीज एकत्र करून एकूण जमा/खर्च मानू नये, कारण काही नोंदी
//         duplicate असू शकतात.
//       </div>
//     </>
//   );
// }

// function SettlementTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Milk Bill Settlement / दूध बिल ताळेबंद"
//       rows={rows}
//       emptyText="या कालावधीसाठी Settlement नोंद उपलब्ध नाही."
//       columns={[
//         { label: "पासून", key: "periodFrom" },
//         { label: "पर्यंत", key: "periodTo" },
//         {
//           label: "एकूण दूध बिल",
//           render: (row) => money(row.grossAmount),
//         },
//         {
//           label: "पशुखाद्य कपात",
//           render: (row) => money(row.feedDeduction),
//         },
//         {
//           label: "Advance कपात",
//           render: (row) => money(row.advanceDeduction),
//         },
//         {
//           label: "निव्वळ रक्कम",
//           render: (row) => money(row.netAmount),
//         },
//         { label: "स्थिती", key: "status" },
//       ]}
//     />
//   );
// }

// export function Reports({ t, rows = [], selectedCenter, centerId }) {
//   const [memberCode, setMemberCode] = useState("");
//   const [from, setFrom] = useState(startOfMonth());
//   const [to, setTo] = useState(today());

//   const [report, setReport] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");

//   // Center-wise reports are intentionally kept inside this Reports.jsx file.
//   const [activeCenterReport, setActiveCenterReport] = useState("");
//   const [centerReportData, setCenterReportData] = useState(null);
//   const [centerReportLoading, setCenterReportLoading] = useState(false);
//   const [centerReportError, setCenterReportError] = useState("");

//   const total = rows.reduce((sum, row) => sum + Number(row.litres || 0), 0);

//   const amount = rows.reduce(
//     (sum, row) => sum + Number(row.amount ?? row.totalAmount ?? 0),
//     0,
//   );

//   const summary = report?.summary || {};

//   // ------------------------------------------
//   // MEMBER REPORT SUMMARY
//   // ------------------------------------------

//   const milkGrossAmount = Number(summary.milkGrossAmount || 0);

//   const feedPurchaseAmount = Number(summary.feedPurchaseAmount || 0);

//   const feedCashPaid = Number(summary.feedCashPaid || 0);

//   const hasFinalizedSettlement = Boolean(summary.hasFinalizedSettlement);

//   // Finalized settlement = actual deduction
//   // Pending settlement = proposed deduction
//   const feedDeduction = hasFinalizedSettlement
//     ? Number(
//         summary.settlementFeedDeduction ??
//           summary.feedMilkSettlementDeduction ??
//           0,
//       )
//     : Number(summary.pendingFeedDeduction || 0);

//   const advanceDeduction = hasFinalizedSettlement
//     ? Number(
//         summary.settlementAdvanceDeduction ?? summary.advanceDeduction ?? 0,
//       )
//     : 0;

//   const feedOutstandingBalance = Number(summary.feedOutstandingBalance || 0);

//   // Actual remaining balance after finalization.
//   // Projected balance before finalization.
//   const remainingFeedBalance = hasFinalizedSettlement
//     ? feedOutstandingBalance
//     : Number(
//         summary.projectedFeedOutstandingBalance ??
//           Math.max(0, feedOutstandingBalance - feedDeduction),
//       );

//   const netPayable = hasFinalizedSettlement
//     ? Number(
//         summary.netPayableAmount ??
//           Math.max(0, milkGrossAmount - feedDeduction - advanceDeduction),
//       )
//     : Number(
//         summary.pendingNetPayableAmount ??
//           Math.max(0, milkGrossAmount - feedDeduction),
//       );

//   const settlementStatus = hasFinalizedSettlement
//     ? "Settlement Finalized / प्रत्यक्ष कपात"
//     : "Pending Settlement / प्रस्तावित कपात";

//   async function loadMemberReport(event) {
//     event.preventDefault();

//     setError("");
//     setReport(null);

//     if (!centerId || centerId === "ALL") {
//       setError("कृपया आधी एक विशिष्ट दूध संकलन केंद्र निवडा.");
//       return;
//     }

//     if (!memberCode.trim()) {
//       setError("सभासद क्रमांक टाका.");
//       return;
//     }

//     if (!from || !to || from > to) {
//       setError("कृपया योग्य From Date आणि To Date निवडा.");
//       return;
//     }

//     setLoading(true);

//     try {
//       const params = new URLSearchParams({
//         centerId: String(centerId),
//         memberCode: memberCode.trim(),
//         from,
//         to,
//       });

//       const data = await request(`/reports/member?${params.toString()}`);

//       setReport(data);
//     } catch (err) {
//       console.error("MEMBER REPORT API ERROR:", err);
//       setError(err.message || "Report मिळवताना त्रुटी आली.");
//     } finally {
//       setLoading(false);
//     }
//   }

//   function escapeCSV(value) {
//     return `"${String(value ?? "").replace(/"/g, '""')}"`;
//   }

//   function downloadCSV(csvRows, filename) {
//     const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");

//     const blob = new Blob(["\uFEFF", csv], {
//       type: "text/csv;charset=utf-8;",
//     });

//     const url = URL.createObjectURL(blob);
//     const link = document.createElement("a");

//     link.href = url;
//     link.download = filename;

//     document.body.appendChild(link);
//     link.click();
//     link.remove();

//     window.setTimeout(() => URL.revokeObjectURL(url), 1000);
//   }

//   function exportMemberCSV() {
//     if (!report) return;

//     const headers = [
//       "Date",
//       "Shift",
//       "Milk Type",
//       "Litres",
//       "FAT",
//       "SNF",
//       "Rate",
//       "Amount",
//     ];

//     const csvRows = (report.milkCollections || []).map((row) => [
//       row.date,
//       row.shift,
//       row.milkType,
//       row.litres,
//       row.fat,
//       row.snf,
//       row.ratePerLitre,
//       row.amount,
//     ]);

//     downloadCSV([headers, ...csvRows], `member-${memberCode}-milk-report.csv`);
//   }

//   function exportFeedCSV() {
//     if (!report) return;

//     const feedSales = report.feedSales || [];
//     const feedTransactions = report.feedTransactions || [];

//     const csvRows = [
//       ["DATTA DAIRY - MEMBER CATTLE FEED REPORT"],
//       ["Member", report.member?.fullName || ""],
//       ["Member Code", report.member?.memberCode || memberCode],
//       ["Center", selectedCenter?.name || ""],
//       ["From", report.from || from, "To", report.to || to],
//       [],
//       ["MILK BILL SETTLEMENT SUMMARY"],
//       ["Settlement Status", settlementStatus],
//       ["Total Milk Bill", milkGrossAmount],
//       ["Feed Deduction", feedDeduction],
//       ["Advance Deduction", advanceDeduction],
//       ["Net Payable", netPayable],
//       ["Feed Outstanding", feedOutstandingBalance],
//       ["Remaining Feed Balance", remainingFeedBalance],
//       [],
//       ["FEED SUMMARY"],
//       ["Feed Purchase Amount", feedPurchaseAmount],
//       ["Cash Paid", feedCashPaid],
//       ["Milk Settlement Deduction", feedDeduction],
//       [],
//       ["FEED SALES"],
//       [
//         "Date",
//         "Invoice",
//         "Quantity",
//         "Unit Rate",
//         "Total Amount",
//         "Paid Amount",
//         "Balance",
//       ],
//       ...feedSales.map((row) => [
//         row.date,
//         row.invoiceNo,
//         row.quantity,
//         row.unitRate,
//         row.totalAmount,
//         row.paidAmount,
//         Math.max(0, Number(row.totalAmount || 0) - Number(row.paidAmount || 0)),
//       ]),
//       [],
//       ["FEED ACCOUNT TRANSACTIONS"],
//       ["Date", "Transaction Type", "Amount", "Note"],
//       ...feedTransactions.map((row) => [
//         row.date,
//         row.type,
//         row.amount,
//         row.note,
//       ]),
//     ];

//     downloadCSV(csvRows, `member-${memberCode}-cattle-feed-report.csv`);
//   }

//   const centerReportButtons = [
//     {
//       key: "milk",
//       label: "Milk Collection",
//       desc: "गाय/म्हैस, सकाळ/संध्याकाळ संकलन",
//       icon: Droplets,
//     },
//     {
//       key: "inwardOutward",
//       label: "Milk Inward / Outward",
//       desc: "दूध Stock जमा, विक्री, wastage आणि शिल्लक",
//       icon: ArrowDownUp,
//     },
//     {
//       key: "feed",
//       label: "Cattle Feed",
//       desc: "पशुखाद्य movements आणि stock ledger",
//       icon: Wheat,
//     },
//     {
//       key: "payments",
//       label: "Payments / Accounting",
//       desc: "जमा-खर्च vouchers आणि accounting entries",
//       icon: Wallet,
//     },
//     {
//       key: "advance",
//       label: "Advance",
//       desc: "सभासद Advance दिले, recovery आणि कपात",
//       icon: IndianRupee,
//     },
//     {
//       key: "retail",
//       label: "Retail Milk Sales",
//       desc: "ग्राहकनिहाय दूध विक्री",
//       icon: ReceiptText,
//     },
//     {
//       key: "dairy",
//       label: "Dairy Company Sales",
//       desc: "Company shipments आणि payments",
//       icon: Building2,
//     },
//     {
//       key: "delivery",
//       label: "Delivery",
//       desc: "निवडलेल्या तारखेचे delivery tasks",
//       icon: Truck,
//     },
//     {
//       key: "expenses",
//       label: "Expenses",
//       desc: "केंद्राचे सर्व खर्च",
//       icon: FileText,
//     },
//     {
//       key: "cashbook",
//       label: "Cash / Bank Book",
//       desc: "Cashbook मधील जमा आणि खर्च",
//       icon: Banknote,
//     },
//     {
//       key: "staff",
//       label: "Staff Finance",
//       desc: "कर्मचारी, attendance आणि salary",
//       icon: Users,
//     },
//     {
//       key: "complete",
//       label: "Complete Center Report",
//       desc: "उपलब्ध सर्व विभागांचा एकत्रित अहवाल",
//       icon: Package,
//     },
//   ];

//   function centerQuery(path) {
//     const params = new URLSearchParams({
//       centerId: String(centerId),
//       from,
//       to,
//     });
//     return `${path}?${params.toString()}`;
//   }

//   async function getCenterReport(key) {
//     if (!centerId || centerId === "ALL") {
//       setCenterReportError("कृपया आधी एक विशिष्ट केंद्र निवडा.");
//       return;
//     }
//     if (!from || !to || from > to) {
//       setCenterReportError("कृपया योग्य From Date आणि To Date निवडा.");
//       return;
//     }

//     setActiveCenterReport(key);
//     setCenterReportData(null);
//     setCenterReportError("");
//     setCenterReportLoading(true);

//     try {
//       const requests = {
//         milk: () => request(centerQuery("/collections")),
//         inwardOutward: () => request(centerQuery("/inventory/milk/movements")),
//         feed: () => request(centerQuery("/feed/movements")),
//         payments: async () => {
//           const [
//             journals,
//             cashbook,
//             expenses,
//             feed,
//             retail,
//             shipments,
//             companyPayments,
//             salaries,
//           ] = await Promise.all([
//             request(centerQuery("/accounting/journals")),
//             request(centerQuery("/staff-finance/cashbook")),
//             request(centerQuery("/staff-finance/expenses")),
//             request(centerQuery("/feed/movements")),
//             request(centerQuery("/sales")),
//             request(centerQuery("/dairy-companies/shipments")),
//             request(centerQuery("/dairy-companies/payments")),
//             request(`/staff-finance/salary?centerId=${centerId}`),
//           ]);
//           const retailRows = Array.isArray(retail)
//             ? retail.filter(
//                 (r) => r.saleType === "RETAIL" && r.deliveryMode === "COUNTER",
//               )
//             : retail;
//           return {
//             journals,
//             cashbook,
//             expenses,
//             feed,
//             retail: retailRows,
//             shipments,
//             companyPayments,
//             salaries,
//           };
//         },
//         retail: () => request(centerQuery("/sales")),
//         expenses: () => request(centerQuery("/staff-finance/expenses")),
//         cashbook: () => request(centerQuery("/staff-finance/cashbook")),
//         dairy: async () => {
//           const [shipments, payments] = await Promise.all([
//             request(centerQuery("/dairy-companies/shipments")),
//             request(centerQuery("/dairy-companies/payments")),
//           ]);
//           return { shipments, payments };
//         },
//         delivery: () =>
//           request(
//             `/delivery/tasks?${new URLSearchParams({ centerId: String(centerId), date: to }).toString()}`,
//           ),
//         staff: async () => {
//           const [employees, attendance, salaries] = await Promise.all([
//             request(`/staff-finance/employees?centerId=${centerId}`),
//             request(centerQuery("/staff-finance/attendance")),
//             request(`/staff-finance/salary?centerId=${centerId}`),
//           ]);
//           return { employees, attendance, salaries };
//         },
//         advance: async () => {
//           const membersData = await request(`/members?centerId=${centerId}`);
//           const members = Array.isArray(membersData)
//             ? membersData
//             : membersData?.content || membersData?.members || [];
//           const all = await Promise.all(
//             members.map(async (member) => {
//               const tx = await request(
//                 `/advances/transactions?centerId=${centerId}&memberId=${member.id}`,
//               );
//               return (Array.isArray(tx) ? tx : []).map((row) => ({
//                 ...row,
//                 memberCode: member.memberCode || member.code || "",
//                 memberName: member.fullName || member.name || "",
//               }));
//             }),
//           );
//           return all.flat().filter((row) => {
//             const date = String(row.transactionDate || row.date || "").slice(
//               0,
//               10,
//             );
//             return !date || (date >= from && date <= to);
//           });
//         },
//       };

//       if (key === "complete") {
//         const keys = [
//           "milk",
//           "inwardOutward",
//           "feed",
//           "payments",
//           "advance",
//           "retail",
//           "dairy",
//           "delivery",
//           "expenses",
//           "cashbook",
//           "staff",
//         ];
//         const results = await Promise.allSettled(
//           keys.map(async (name) => [name, await requests[name]()]),
//         );
//         const combined = {};
//         const failures = [];
//         results.forEach((result, index) => {
//           if (result.status === "fulfilled")
//             combined[result.value[0]] = result.value[1];
//           else
//             failures.push(
//               `${keys[index]}: ${result.reason?.message || "लोड झाले नाही"}`,
//             );
//         });
//         setCenterReportData({ combined, failures });
//       } else {
//         if (!requests[key]) throw new Error("हा Report उपलब्ध नाही.");
//         setCenterReportData(await requests[key]());
//       }
//     } catch (err) {
//       console.error("CENTER REPORT ERROR:", key, err);
//       setCenterReportError(err.message || "Center Report मिळवताना त्रुटी आली.");
//     } finally {
//       setCenterReportLoading(false);
//     }
//   }

//   function dynamicRows(data) {
//     if (Array.isArray(data)) return data;
//     if (data && typeof data === "object") {
//       const arrays = Object.entries(data).filter(([, value]) =>
//         Array.isArray(value),
//       );
//       if (arrays.length === 1) return arrays[0][1];
//     }
//     return [];
//   }

//   function renderDynamicTable(
//     title,
//     data,
//     emptyText = "या कालावधीमध्ये नोंदी उपलब्ध नाहीत.",
//   ) {
//     const rowsForTable = dynamicRows(data);
//     if (!rowsForTable.length) {
//       return (
//         <PanelTable
//           title={title}
//           rows={[]}
//           columns={[]}
//           emptyText={emptyText}
//         />
//       );
//     }
//     const keys = [
//       ...new Set(rowsForTable.flatMap((row) => Object.keys(row || {}))),
//     ];
//     const columns = keys.map((key) => ({
//       label: key
//         .replace(/([A-Z])/g, " $1")
//         .replace(/_/g, " ")
//         .replace(/^./, (c) => c.toUpperCase()),
//       render: (row) => {
//         const value = row[key];
//         if (value === null || value === undefined || value === "") return "-";
//         if (typeof value === "object") return JSON.stringify(value);
//         if (
//           typeof value === "number" &&
//           /(amount|price|rate|debit|credit|paid|balance|total|salary|expense)/i.test(
//             key,
//           )
//         )
//           return money(value);
//         return String(value);
//       },
//     }));
//     return (
//       <PanelTable
//         title={title}
//         rows={rowsForTable}
//         columns={columns}
//         emptyText={emptyText}
//       />
//     );
//   }

//   function exportCenterReport() {
//     if (!centerReportData) return;
//     const parts = centerReportData.combined || {
//       [activeCenterReport]: centerReportData,
//     };
//     const csvRows = [
//       ["DATTA DAIRY CENTER REPORT"],
//       ["Center", selectedCenter?.name || ""],
//       ["From", from, "To", to],
//     ];
//     Object.entries(parts).forEach(([name, value]) => {
//       csvRows.push([], [name.toUpperCase()]);
//       const sections = Array.isArray(value)
//         ? [[name, value]]
//         : Object.entries(value || {}).filter(([, rows]) => Array.isArray(rows));
//       if (!sections.length) {
//         csvRows.push(["No records"]);
//         return;
//       }
//       sections.forEach(([sectionName, list]) => {
//         csvRows.push([String(sectionName).toUpperCase()]);
//         if (!list.length) {
//           csvRows.push(["No records"]);
//           return;
//         }
//         const keys = [
//           ...new Set(list.flatMap((row) => Object.keys(row || {}))),
//         ];
//         csvRows.push(keys, ...list.map((row) => keys.map((k) => row[k] ?? "")));
//       });
//     });
//     downloadCSV(
//       csvRows,
//       `center-${centerId}-${activeCenterReport}-${from}-to-${to}.csv`,
//     );
//   }

//   function printMemberReport(elementId, title) {
//     const element = document.getElementById(elementId);

//     if (!element) {
//       setError("Print करण्यासाठी Report उपलब्ध नाही.");
//       return;
//     }

//     const printWindow = window.open("", "_blank", "width=1100,height=800");

//     if (!printWindow) {
//       setError("Print Window उघडले नाही. Browser मध्ये Pop-ups Allow करा.");
//       return;
//     }

//     const printContent = element.innerHTML;

//     printWindow.document.open();

//     printWindow.document.write(`
//       <!doctype html>
//       <html lang="mr">
//         <head>
//           <meta charset="UTF-8" />
//           <title>${title}</title>
//           <style>
//             * { box-sizing: border-box; }
//             body {
//               font-family: Arial, "Noto Sans Devanagari", sans-serif;
//               color: #222;
//               padding: 18px;
//             }
//             h1, .print-heading { text-align: center; }
//             .print-heading { margin-bottom: 18px; }
//             .section-title {
//               display: flex;
//               justify-content: space-between;
//               align-items: center;
//               margin: 12px 0;
//             }
//             .table-wrap {
//               width: 100%;
//               overflow: visible;
//             }
//             table {
//               width: 100%;
//               border-collapse: collapse;
//               margin: 10px 0 22px;
//             }
//             th, td {
//               border: 1px solid #bbb;
//               padding: 7px;
//               font-size: 11px;
//               text-align: left;
//             }
//             th { background: #eee; }
//             .panel { margin-bottom: 18px; }
//             .report-actions {
//               display: none !important;
//             }
//             @page {
//               size: A4 landscape;
//               margin: 12mm;
//             }
//           </style>
//         </head>
//         <body>
//           <h1>DATTA DAIRY</h1>
//           <div class="print-heading">
//             <strong>${title}</strong>
//           </div>
//           ${printContent}
//         </body>
//       </html>
//     `);

//     printWindow.document.close();
//     printWindow.focus();

//     window.setTimeout(() => {
//       if (!printWindow.closed) {
//         printWindow.focus();
//         printWindow.print();
//       }
//     }, 500);
//   }

//   return (
//     <>
//       <PageTitle
//         title={t.reports}
//         desc={`${selectedCenter?.name || "Center"} · Reports / अहवाल`}
//       />

//       {/* General collection summary */}
//       <div className="stats-grid">
//         <Stat
//           icon={Droplets}
//           label="Current Month Milk"
//           value={`${number(total)} L`}
//         />

//         <Stat
//           icon={IndianRupee}
//           label="Current Month Amount"
//           value={money(amount)}
//         />

//         <Stat
//           icon={ClipboardList}
//           label="Collection Entries"
//           value={rows.length}
//         />
//       </div>

//       {/* Center-wide report launcher: all buttons live in this Reports.jsx */}
//       <section className="panel">
//         <div className="section-title">
//           <div>
//             <h2>Center-wise Detailed Reports / केंद्रनिहाय सविस्तर अहवाल</h2>
//             <p>
//               प्रत्येक बटनावर क्लिक करून त्या विभागाचा पूर्ण व्यवहार अहवाल पाहा.
//             </p>
//           </div>
//         </div>
//         <div className="form-grid" style={{ marginBottom: 16 }}>
//           <label>
//             <span>From Date</span>
//             <input
//               type="date"
//               value={from}
//               onChange={(e) => setFrom(e.target.value)}
//             />
//           </label>
//           <label>
//             <span>To Date</span>
//             <input
//               type="date"
//               value={to}
//               onChange={(e) => setTo(e.target.value)}
//             />
//           </label>
//         </div>
//         <div
//           className="report-button-grid"
//           style={{
//             display: "grid",
//             gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
//             gap: 10,
//           }}
//         >
//           {centerReportButtons.map((item) => {
//             const Icon = item.icon;
//             return (
//               <button
//                 key={item.key}
//                 type="button"
//                 className={
//                   activeCenterReport === item.key
//                     ? "primary-btn"
//                     : "secondary-btn"
//                 }
//                 onClick={() => getCenterReport(item.key)}
//                 disabled={centerReportLoading}
//               >
//                 <Icon size={17} /> <span>{item.label}</span>
//                 <small
//                   style={{ display: "block", fontWeight: 400, opacity: 0.8 }}
//                 >
//                   {item.desc}
//                 </small>
//               </button>
//             );
//           })}
//         </div>
//         {centerReportLoading && (
//           <div className="notice" style={{ marginTop: 14 }}>
//             <RefreshCw size={16} /> Report Loading...
//           </div>
//         )}
//         {centerReportError && (
//           <div className="notice error" style={{ marginTop: 14 }}>
//             {centerReportError}
//           </div>
//         )}
//         {centerReportData && !centerReportLoading && (
//           <div id="center-detailed-report" style={{ marginTop: 18 }}>
//             <div className="section-title">
//               <div>
//                 <h2>
//                   {centerReportButtons.find(
//                     (item) => item.key === activeCenterReport,
//                   )?.label || "Center Report"}
//                 </h2>
//                 <p>
//                   {selectedCenter?.name || "Center"} · {from} ते {to}
//                 </p>
//               </div>
//               <div
//                 className="report-actions"
//                 style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportCenterReport}
//                 >
//                   <Download size={16} /> CSV Download
//                 </button>
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "center-detailed-report",
//                       "DATTA DAIRY Center Report",
//                     )
//                   }
//                 >
//                   <Printer size={16} /> Print / PDF
//                 </button>
//               </div>
//             </div>
//             {centerReportData.combined ? (
//               <>
//                 {centerReportData.failures?.length > 0 && (
//                   <div className="notice" style={{ marginBottom: 12 }}>
//                     काही विभागांचे API उपलब्ध नाहीत:{" "}
//                     {centerReportData.failures.join(" | ")}
//                   </div>
//                 )}
//                 {Object.entries(centerReportData.combined).map(
//                   ([name, value]) => (
//                     <div key={name} style={{ marginTop: 16 }}>
//                       {name === "payments" ? (
//                         <PaymentsOverallReport data={value} money={money} />
//                       ) : Array.isArray(value) ? (
//                         renderDynamicTable(name, value)
//                       ) : (
//                         Object.entries(value || {}).map(([sub, list]) => (
//                           <div key={`${name}-${sub}`}>
//                             {renderDynamicTable(`${name} / ${sub}`, list)}
//                           </div>
//                         ))
//                       )}
//                     </div>
//                   ),
//                 )}
//               </>
//             ) : activeCenterReport === "payments" ? (
//               <PaymentsOverallReport data={centerReportData} money={money} />
//             ) : Array.isArray(centerReportData) ? (
//               renderDynamicTable(
//                 centerReportButtons.find(
//                   (item) => item.key === activeCenterReport,
//                 )?.label,
//                 centerReportData,
//               )
//             ) : (
//               Object.entries(centerReportData || {}).map(([sub, list]) => (
//                 <div key={`${activeCenterReport}-${sub}`}>
//                   {renderDynamicTable(`${activeCenterReport} / ${sub}`, list)}
//                 </div>
//               ))
//             )}
//           </div>
//         )}
//       </section>

//       {/* Existing Member-wise report remains unchanged below */}
//       <section className="panel">
//         <div className="section-title">
//           <h2>सभासदनिहाय अहवाल / Member-wise Report</h2>
//         </div>

//         <form onSubmit={loadMemberReport}>
//           <div className="form-grid">
//             <label>
//               <span>सभासद क्रमांक / Member Code</span>

//               <input
//                 type="text"
//                 value={memberCode}
//                 onChange={(event) => setMemberCode(event.target.value)}
//                 placeholder="सभासद क्रमांक टाका"
//               />
//             </label>

//             <label>
//               <span>पासून दिनांक / From Date</span>

//               <input
//                 type="date"
//                 value={from}
//                 onChange={(event) => setFrom(event.target.value)}
//                 required
//               />
//             </label>

//             <label>
//               <span>पर्यंत दिनांक / To Date</span>

//               <input
//                 type="date"
//                 value={to}
//                 onChange={(event) => setTo(event.target.value)}
//                 required
//               />
//             </label>
//           </div>

//           <div className="section-title" style={{ marginTop: 16 }}>
//             <button type="submit" className="primary-btn" disabled={loading}>
//               {loading ? (
//                 <>
//                   <RefreshCw size={16} />
//                   Report Loading...
//                 </>
//               ) : (
//                 <>
//                   <Search size={16} />
//                   Report पहा
//                 </>
//               )}
//             </button>

//             <button
//               type="button"
//               className="text-btn"
//               onClick={() => {
//                 setMemberCode("");
//                 setReport(null);
//                 setError("");
//                 setFrom(startOfMonth());
//                 setTo(today());
//               }}
//             >
//               Reset
//             </button>
//           </div>
//         </form>

//         {error && (
//           <div className="notice error" style={{ marginTop: 16 }}>
//             {error}
//           </div>
//         )}
//       </section>

//       {report && (
//         <>
//           <section className="panel">
//             <div className="section-title">
//               <div>
//                 <h2>
//                   {report.member?.fullName || "सभासद"} (
//                   {report.member?.memberCode || memberCode})
//                 </h2>

//                 <p>
//                   मोबाईल: {report.member?.mobile || "-"} · गाव:{" "}
//                   {report.member?.village || "-"} · दूध प्रकार:{" "}
//                   {report.member?.milkType || "-"}
//                 </p>

//                 <p>
//                   कालावधी: {report.from} ते {report.to}
//                 </p>
//               </div>
//             </div>
//           </section>

//           {/* Settlement summary */}
//           <div className="notice" style={{ marginBottom: 16 }}>
//             {settlementStatus}
//           </div>

//           <div className="stats-grid">
//             <Stat
//               icon={Droplets}
//               label="एकूण दूध"
//               value={`${number(summary.totalMilkLitres)} L`}
//             />

//             <Stat
//               icon={IndianRupee}
//               label="दूध बिलाची एकूण रक्कम"
//               value={money(milkGrossAmount)}
//             />

//             <Stat
//               icon={Wheat}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष पशुखाद्य कपात"
//                   : "प्रस्तावित पशुखाद्य कपात"
//               }
//               value={money(feedDeduction)}
//             />

//             <Stat
//               icon={Wallet}
//               label="Advance कपात"
//               value={money(advanceDeduction)}
//             />

//             <Stat
//               icon={IndianRupee}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष निव्वळ देय"
//                   : "प्रस्तावित निव्वळ देय"
//               }
//               value={money(netPayable)}
//             />

//             <Stat
//               icon={ClipboardList}
//               label="पशुखाद्य बाकी"
//               value={money(feedOutstandingBalance)}
//             />

//             <Stat
//               icon={Wheat}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष Feed बाकी"
//                   : "कपातीनंतरची अपेक्षित Feed बाकी"
//               }
//               value={money(remainingFeedBalance)}
//             />
//           </div>

//           {/* Feed account summary */}
//           <div className="stats-grid">
//             <Stat
//               icon={ClipboardList}
//               label="दूध नोंदी"
//               value={summary.milkCollectionCount || 0}
//             />

//             <Stat
//               icon={Wheat}
//               label="पशुखाद्य व्यवहार"
//               value={summary.feedInvoiceCount || 0}
//             />

//             <Stat
//               icon={IndianRupee}
//               label="रोख भरलेली रक्कम"
//               value={money(feedCashPaid)}
//             />

//             <Stat
//               icon={Wallet}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष दूध बिलातून कपात"
//                   : "प्रस्तावित दूध बिलातून कपात"
//               }
//               value={money(feedDeduction)}
//             />
//           </div>

//           {/* Milk Report */}
//           <section className="panel" id="member-milk-report">
//             <div className="section-title">
//               <h2>Member Milk Report / सभासद दूध अहवाल</h2>

//               <div
//                 className="report-actions"
//                 style={{
//                   display: "flex",
//                   gap: 8,
//                   flexWrap: "wrap",
//                 }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportMemberCSV}
//                   disabled={!report.milkCollections?.length}
//                 >
//                   <Download size={16} />
//                   Milk CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "member-milk-report",
//                       "Member Milk Report",
//                     )
//                   }
//                   disabled={!report.milkCollections?.length}
//                 >
//                   <Printer size={16} />
//                   Milk Print / PDF
//                 </button>
//               </div>
//             </div>

//             <EntryTable rows={report.milkCollections || []} />
//           </section>

//           {/* Feed Report */}
//           <section className="panel" id="member-feed-report">
//             <div className="section-title">
//               <h2>Member Cattle Feed Report / सभासद पशुखाद्य अहवाल</h2>

//               <div
//                 className="report-actions"
//                 style={{
//                   display: "flex",
//                   gap: 8,
//                   flexWrap: "wrap",
//                 }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportFeedCSV}
//                   disabled={
//                     !report.feedSales?.length &&
//                     !report.feedTransactions?.length
//                   }
//                 >
//                   <Download size={16} />
//                   Feed CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "member-feed-report",
//                       "Member Cattle Feed Report",
//                     )
//                   }
//                   disabled={
//                     !report.feedSales?.length &&
//                     !report.feedTransactions?.length
//                   }
//                 >
//                   <Printer size={16} />
//                   Feed Print / PDF
//                 </button>
//               </div>
//             </div>

//             <FeedTable rows={report.feedSales || []} />

//             <TransactionTable rows={report.feedTransactions || []} />
//           </section>

//           {/* Settlement Report */}
//           <SettlementTable rows={report.settlements || []} />
//         </>
//       )}

//       {/* General collection report */}
//       {!report && (
//         <EntryTable
//           rows={rows.map((row) => ({
//             ...row,
//             date: row.date || row.collectionDate,
//             amount: row.amount ?? row.totalAmount,
//             memberName: row.memberName || row.fullName || row.member?.fullName,
//           }))}
//         />
//       )}
//     </>
//   );
// }

// // import { useState } from "react";
// // import {
// //   Droplets,
// //   IndianRupee,
// //   ClipboardList,
// //   Search,
// //   Download,
// //   Wheat,
// //   Wallet,
// //   RefreshCw,
// //   Printer,
// //   ArrowDownUp,
// //   Truck,
// //   Building2,
// //   ReceiptText,
// //   Banknote,
// //   Users,
// //   Package,
// //   FileText,
// // } from "lucide-react";

// // import { PageTitle, Stat, Empty } from "../Shared.jsx";
// // import { money, number, request, startOfMonth, today } from "../../utils.js";

// // function PanelTable({ title, columns, rows = [], emptyText }) {
// //   return (
// //     <section className="panel">
// //       <div className="section-title">
// //         <h2>{title}</h2>
// //         <span>{rows.length} नोंदी</span>
// //       </div>

// //       {!rows.length ? (
// //         <Empty>{emptyText}</Empty>
// //       ) : (
// //         <div className="table-wrap">
// //           <table className="data-table">
// //             <thead>
// //               <tr>
// //                 {columns.map((column) => (
// //                   <th key={column.label}>{column.label}</th>
// //                 ))}
// //               </tr>
// //             </thead>

// //             <tbody>
// //               {rows.map((row, index) => (
// //                 <tr key={row.id ?? index}>
// //                   {columns.map((column) => (
// //                     <td key={column.label}>
// //                       {column.render
// //                         ? column.render(row)
// //                         : (row[column.key] ?? "-")}
// //                     </td>
// //                   ))}
// //                 </tr>
// //               ))}
// //             </tbody>
// //           </table>
// //         </div>
// //       )}
// //     </section>
// //   );
// // }

// // function CounterSalesReport({ rows = [] }) {
// //   // Counter Milk Sales are saved by RetailMilkSales with these exact values.
// //   const counterRows = rows.filter(
// //     (row) =>
// //       String(row.saleType || "").toUpperCase() === "RETAIL" &&
// //       String(row.deliveryMode || "").toUpperCase() === "COUNTER",
// //   );

// //   const totalLitres = counterRows.reduce(
// //     (sum, row) => sum + Number(row.litres || 0),
// //     0,
// //   );
// //   const totalSales = counterRows.reduce(
// //     (sum, row) => sum + Number(row.totalAmount || 0),
// //     0,
// //   );
// //   const totalPaid = counterRows.reduce(
// //     (sum, row) => sum + Number(row.paidAmount || 0),
// //     0,
// //   );
// //   const totalBalance = counterRows.reduce(
// //     (sum, row) => sum + Number(row.balance || 0),
// //     0,
// //   );
// //   const cashTotal = counterRows
// //     .filter((row) => String(row.paymentMethod || "").toUpperCase() === "CASH")
// //     .reduce((sum, row) => sum + Number(row.paidAmount || 0), 0);
// //   const upiTotal = counterRows
// //     .filter((row) => String(row.paymentMethod || "").toUpperCase() === "UPI")
// //     .reduce((sum, row) => sum + Number(row.paidAmount || 0), 0);
// //   const onlineTotal = counterRows
// //     .filter((row) =>
// //       ["ONLINE", "BANK", "BANK_TRANSFER", "CARD"].includes(
// //         String(row.paymentMethod || "").toUpperCase(),
// //       ),
// //     )
// //     .reduce((sum, row) => sum + Number(row.paidAmount || 0), 0);

// //   return (
// //     <>
// //       <div className="stats-grid">
// //         <Stat
// //           icon={Droplets}
// //           label="Counter Milk Sold"
// //           value={`${number(totalLitres)} L`}
// //         />
// //         <Stat
// //           icon={IndianRupee}
// //           label="Total Counter Sales"
// //           value={money(totalSales)}
// //         />
// //         <Stat icon={Wallet} label="Cash Collection" value={money(cashTotal)} />
// //         <Stat icon={Wallet} label="UPI Collection" value={money(upiTotal)} />
// //         <Stat
// //           icon={Wallet}
// //           label="Online / Bank / Card"
// //           value={money(onlineTotal)}
// //         />
// //         <Stat
// //           icon={IndianRupee}
// //           label="Customer Outstanding"
// //           value={money(totalBalance)}
// //         />
// //       </div>
// //       <PanelTable
// //         title="Counter Milk Sales Details / काउंटर दूध विक्री तपशील"
// //         rows={counterRows}
// //         emptyText="या कालावधीत Counter Milk Sales नोंदी उपलब्ध नाहीत."
// //         columns={[
// //           { label: "दिनांक", key: "saleDate" },
// //           { label: "ग्राहक", key: "customerName" },
// //           {
// //             label: "दूध प्रकार",
// //             render: (row) =>
// //               row.milkType === "COW"
// //                 ? "गाय"
// //                 : row.milkType === "BUFFALO"
// //                   ? "म्हैस"
// //                   : row.milkType || "-",
// //           },
// //           { label: "लिटर", render: (row) => `${number(row.litres)} L` },
// //           { label: "दर / लिटर", render: (row) => money(row.ratePerLitre) },
// //           { label: "एकूण विक्री", render: (row) => money(row.totalAmount) },
// //           { label: "भरले", render: (row) => money(row.paidAmount) },
// //           { label: "पेमेंट पद्धत", key: "paymentMethod" },
// //           { label: "बाकी", render: (row) => money(row.balance) },
// //           { label: "स्थिती", key: "paymentStatus" },
// //           { label: "नोंद", key: "deliveryNote" },
// //         ]}
// //       />
// //       <div className="notice" style={{ marginTop: 12 }}>
// //         एकूण प्राप्त रक्कम: <strong>{money(totalPaid)}</strong> · एकूण विक्री:{" "}
// //         <strong>{money(totalSales)}</strong>
// //       </div>
// //     </>
// //   );
// // }

// // function EntryTable({ rows = [] }) {
// //   return (
// //     <PanelTable
// //       title="Collection Details / दूध संकलन"
// //       rows={rows}
// //       emptyText="या कालावधीमध्ये दूध संकलनाची नोंद उपलब्ध नाही."
// //       columns={[
// //         { label: "दिनांक", key: "date" },
// //         {
// //           label: "सत्र",
// //           render: (row) =>
// //             row.shift === "MORNING"
// //               ? "सकाळ"
// //               : row.shift === "EVENING"
// //                 ? "संध्याकाळ"
// //                 : row.shift || "-",
// //         },
// //         {
// //           label: "दुधाचा प्रकार",
// //           render: (row) =>
// //             row.milkType === "COW"
// //               ? "गाय"
// //               : row.milkType === "BUFFALO"
// //                 ? "म्हैस"
// //                 : row.milkType || "-",
// //         },
// //         {
// //           label: "लिटर",
// //           render: (row) => number(row.litres),
// //         },
// //         { label: "FAT", key: "fat" },
// //         { label: "SNF", key: "snf" },
// //         {
// //           label: "दर",
// //           render: (row) => money(row.ratePerLitre),
// //         },
// //         {
// //           label: "रक्कम",
// //           render: (row) => money(row.amount),
// //         },
// //       ]}
// //     />
// //   );
// // }

// // function FeedTable({ rows = [] }) {
// //   return (
// //     <PanelTable
// //       title="Cattle Feed Sales / पशुखाद्य खरेदी"
// //       rows={rows}
// //       emptyText="या कालावधीत पशुखाद्य खरेदीची नोंद नाही."
// //       columns={[
// //         { label: "दिनांक", key: "date" },
// //         { label: "Invoice", key: "invoiceNo" },
// //         {
// //           label: "प्रमाण",
// //           render: (row) => number(row.quantity),
// //         },
// //         {
// //           label: "दर",
// //           render: (row) => money(row.unitRate),
// //         },
// //         {
// //           label: "एकूण रक्कम",
// //           render: (row) => money(row.totalAmount),
// //         },
// //         {
// //           label: "भरलेली रक्कम",
// //           render: (row) => money(row.paidAmount),
// //         },
// //         {
// //           label: "बाकी",
// //           render: (row) =>
// //             money(
// //               Math.max(
// //                 0,
// //                 Number(row.totalAmount || 0) - Number(row.paidAmount || 0),
// //               ),
// //             ),
// //         },
// //       ]}
// //     />
// //   );
// // }

// // function TransactionTable({ rows = [] }) {
// //   const transactionNames = {
// //     SALE_DEBIT: "पशुखाद्य उधारी",
// //     CASH_PAYMENT: "रोख भरणा",
// //     MILK_SETTLEMENT_DEDUCTION: "दूध बिलातून कपात",
// //     ADJUSTMENT_CREDIT: "जमा दुरुस्ती",
// //     ADJUSTMENT_DEBIT: "नावे दुरुस्ती",
// //   };

// //   return (
// //     <PanelTable
// //       title="Feed Account Ledger / पशुखाद्य खाते"
// //       rows={rows}
// //       emptyText="खात्यातील व्यवहार उपलब्ध नाहीत."
// //       columns={[
// //         { label: "दिनांक", key: "date" },
// //         {
// //           label: "व्यवहार",
// //           render: (row) => transactionNames[row.type] || row.type || "-",
// //         },
// //         {
// //           label: "रक्कम",
// //           render: (row) => money(row.amount),
// //         },
// //         { label: "तपशील", key: "note" },
// //       ]}
// //     />
// //   );
// // }

// // function SettlementTable({ rows = [] }) {
// //   return (
// //     <PanelTable
// //       title="Milk Bill Settlement / दूध बिल ताळेबंद"
// //       rows={rows}
// //       emptyText="या कालावधीसाठी Settlement नोंद उपलब्ध नाही."
// //       columns={[
// //         { label: "पासून", key: "periodFrom" },
// //         { label: "पर्यंत", key: "periodTo" },
// //         {
// //           label: "एकूण दूध बिल",
// //           render: (row) => money(row.grossAmount),
// //         },
// //         {
// //           label: "पशुखाद्य कपात",
// //           render: (row) => money(row.feedDeduction),
// //         },
// //         {
// //           label: "Advance कपात",
// //           render: (row) => money(row.advanceDeduction),
// //         },
// //         {
// //           label: "निव्वळ रक्कम",
// //           render: (row) => money(row.netAmount),
// //         },
// //         { label: "स्थिती", key: "status" },
// //       ]}
// //     />
// //   );
// // }

// // export function Reports({ t, rows = [], selectedCenter, centerId }) {
// //   const [memberCode, setMemberCode] = useState("");
// //   const [from, setFrom] = useState(startOfMonth());
// //   const [to, setTo] = useState(today());

// //   const [report, setReport] = useState(null);
// //   const [loading, setLoading] = useState(false);
// //   const [error, setError] = useState("");

// //   // Center-wise reports are intentionally kept inside this Reports.jsx file.
// //   const [activeCenterReport, setActiveCenterReport] = useState("");
// //   const [centerReportData, setCenterReportData] = useState(null);
// //   const [centerReportLoading, setCenterReportLoading] = useState(false);
// //   const [centerReportError, setCenterReportError] = useState("");

// //   const total = rows.reduce((sum, row) => sum + Number(row.litres || 0), 0);

// //   const amount = rows.reduce(
// //     (sum, row) => sum + Number(row.amount ?? row.totalAmount ?? 0),
// //     0,
// //   );

// //   const summary = report?.summary || {};

// //   // ------------------------------------------
// //   // MEMBER REPORT SUMMARY
// //   // ------------------------------------------

// //   const milkGrossAmount = Number(summary.milkGrossAmount || 0);

// //   const feedPurchaseAmount = Number(summary.feedPurchaseAmount || 0);

// //   const feedCashPaid = Number(summary.feedCashPaid || 0);

// //   const hasFinalizedSettlement = Boolean(summary.hasFinalizedSettlement);

// //   // Finalized settlement = actual deduction
// //   // Pending settlement = proposed deduction
// //   const feedDeduction = hasFinalizedSettlement
// //     ? Number(
// //         summary.settlementFeedDeduction ??
// //           summary.feedMilkSettlementDeduction ??
// //           0,
// //       )
// //     : Number(summary.pendingFeedDeduction || 0);

// //   const advanceDeduction = hasFinalizedSettlement
// //     ? Number(
// //         summary.settlementAdvanceDeduction ?? summary.advanceDeduction ?? 0,
// //       )
// //     : 0;

// //   const feedOutstandingBalance = Number(summary.feedOutstandingBalance || 0);

// //   // Actual remaining balance after finalization.
// //   // Projected balance before finalization.
// //   const remainingFeedBalance = hasFinalizedSettlement
// //     ? feedOutstandingBalance
// //     : Number(
// //         summary.projectedFeedOutstandingBalance ??
// //           Math.max(0, feedOutstandingBalance - feedDeduction),
// //       );

// //   const netPayable = hasFinalizedSettlement
// //     ? Number(
// //         summary.netPayableAmount ??
// //           Math.max(0, milkGrossAmount - feedDeduction - advanceDeduction),
// //       )
// //     : Number(
// //         summary.pendingNetPayableAmount ??
// //           Math.max(0, milkGrossAmount - feedDeduction),
// //       );

// //   const settlementStatus = hasFinalizedSettlement
// //     ? "Settlement Finalized / प्रत्यक्ष कपात"
// //     : "Pending Settlement / प्रस्तावित कपात";

// //   async function loadMemberReport(event) {
// //     event.preventDefault();

// //     setError("");
// //     setReport(null);

// //     if (!centerId || centerId === "ALL") {
// //       setError("कृपया आधी एक विशिष्ट दूध संकलन केंद्र निवडा.");
// //       return;
// //     }

// //     if (!memberCode.trim()) {
// //       setError("सभासद क्रमांक टाका.");
// //       return;
// //     }

// //     if (!from || !to || from > to) {
// //       setError("कृपया योग्य From Date आणि To Date निवडा.");
// //       return;
// //     }

// //     setLoading(true);

// //     try {
// //       const params = new URLSearchParams({
// //         centerId: String(centerId),
// //         memberCode: memberCode.trim(),
// //         from,
// //         to,
// //       });

// //       const data = await request(`/reports/member?${params.toString()}`);

// //       setReport(data);
// //     } catch (err) {
// //       console.error("MEMBER REPORT API ERROR:", err);
// //       setError(err.message || "Report मिळवताना त्रुटी आली.");
// //     } finally {
// //       setLoading(false);
// //     }
// //   }

// //   function escapeCSV(value) {
// //     return `"${String(value ?? "").replace(/"/g, '""')}"`;
// //   }

// //   function downloadCSV(csvRows, filename) {
// //     const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");

// //     const blob = new Blob(["\uFEFF", csv], {
// //       type: "text/csv;charset=utf-8;",
// //     });

// //     const url = URL.createObjectURL(blob);
// //     const link = document.createElement("a");

// //     link.href = url;
// //     link.download = filename;

// //     document.body.appendChild(link);
// //     link.click();
// //     link.remove();

// //     window.setTimeout(() => URL.revokeObjectURL(url), 1000);
// //   }

// //   function exportMemberCSV() {
// //     if (!report) return;

// //     const headers = [
// //       "Date",
// //       "Shift",
// //       "Milk Type",
// //       "Litres",
// //       "FAT",
// //       "SNF",
// //       "Rate",
// //       "Amount",
// //     ];

// //     const csvRows = (report.milkCollections || []).map((row) => [
// //       row.date,
// //       row.shift,
// //       row.milkType,
// //       row.litres,
// //       row.fat,
// //       row.snf,
// //       row.ratePerLitre,
// //       row.amount,
// //     ]);

// //     downloadCSV([headers, ...csvRows], `member-${memberCode}-milk-report.csv`);
// //   }

// //   function exportFeedCSV() {
// //     if (!report) return;

// //     const feedSales = report.feedSales || [];
// //     const feedTransactions = report.feedTransactions || [];

// //     const csvRows = [
// //       ["DATTA DAIRY - MEMBER CATTLE FEED REPORT"],
// //       ["Member", report.member?.fullName || ""],
// //       ["Member Code", report.member?.memberCode || memberCode],
// //       ["Center", selectedCenter?.name || ""],
// //       ["From", report.from || from, "To", report.to || to],
// //       [],
// //       ["MILK BILL SETTLEMENT SUMMARY"],
// //       ["Settlement Status", settlementStatus],
// //       ["Total Milk Bill", milkGrossAmount],
// //       ["Feed Deduction", feedDeduction],
// //       ["Advance Deduction", advanceDeduction],
// //       ["Net Payable", netPayable],
// //       ["Feed Outstanding", feedOutstandingBalance],
// //       ["Remaining Feed Balance", remainingFeedBalance],
// //       [],
// //       ["FEED SUMMARY"],
// //       ["Feed Purchase Amount", feedPurchaseAmount],
// //       ["Cash Paid", feedCashPaid],
// //       ["Milk Settlement Deduction", feedDeduction],
// //       [],
// //       ["FEED SALES"],
// //       [
// //         "Date",
// //         "Invoice",
// //         "Quantity",
// //         "Unit Rate",
// //         "Total Amount",
// //         "Paid Amount",
// //         "Balance",
// //       ],
// //       ...feedSales.map((row) => [
// //         row.date,
// //         row.invoiceNo,
// //         row.quantity,
// //         row.unitRate,
// //         row.totalAmount,
// //         row.paidAmount,
// //         Math.max(0, Number(row.totalAmount || 0) - Number(row.paidAmount || 0)),
// //       ]),
// //       [],
// //       ["FEED ACCOUNT TRANSACTIONS"],
// //       ["Date", "Transaction Type", "Amount", "Note"],
// //       ...feedTransactions.map((row) => [
// //         row.date,
// //         row.type,
// //         row.amount,
// //         row.note,
// //       ]),
// //     ];

// //     downloadCSV(csvRows, `member-${memberCode}-cattle-feed-report.csv`);
// //   }

// //   const centerReportButtons = [
// //     {
// //       key: "milk",
// //       label: "Milk Collection",
// //       desc: "गाय/म्हैस, सकाळ/संध्याकाळ संकलन",
// //       icon: Droplets,
// //     },
// //     {
// //       key: "inwardOutward",
// //       label: "Milk Inward / Outward",
// //       desc: "दूध Stock जमा, विक्री, wastage आणि शिल्लक",
// //       icon: ArrowDownUp,
// //     },
// //     {
// //       key: "feed",
// //       label: "Cattle Feed",
// //       desc: "पशुखाद्य movements आणि stock ledger",
// //       icon: Wheat,
// //     },
// //     {
// //       key: "payments",
// //       label: "Payments / Accounting",
// //       desc: "जमा-खर्च vouchers आणि accounting entries",
// //       icon: Wallet,
// //     },
// //     {
// //       key: "advance",
// //       label: "Advance",
// //       desc: "सभासद Advance दिले, recovery आणि कपात",
// //       icon: IndianRupee,
// //     },
// //     {
// //       key: "retail",
// //       label: "Counter Milk Sales",
// //       desc: "काउंटरवरील गाय/म्हैस दूध विक्री, Cash, UPI आणि ग्राहकनिहाय व्यवहार",
// //       icon: ReceiptText,
// //     },
// //     {
// //       key: "dairy",
// //       label: "Dairy Company Sales",
// //       desc: "Company shipments आणि payments",
// //       icon: Building2,
// //     },
// //     {
// //       key: "delivery",
// //       label: "Delivery",
// //       desc: "निवडलेल्या तारखेचे delivery tasks",
// //       icon: Truck,
// //     },
// //     {
// //       key: "expenses",
// //       label: "Expenses",
// //       desc: "केंद्राचे सर्व खर्च",
// //       icon: FileText,
// //     },
// //     {
// //       key: "cashbook",
// //       label: "Cash / Bank Book",
// //       desc: "Cashbook मधील जमा आणि खर्च",
// //       icon: Banknote,
// //     },
// //     {
// //       key: "staff",
// //       label: "Staff Finance",
// //       desc: "कर्मचारी, attendance आणि salary",
// //       icon: Users,
// //     },
// //     {
// //       key: "complete",
// //       label: "Complete Center Report",
// //       desc: "उपलब्ध सर्व विभागांचा एकत्रित अहवाल",
// //       icon: Package,
// //     },
// //   ];

// //   function centerQuery(path) {
// //     const params = new URLSearchParams({
// //       centerId: String(centerId),
// //       from,
// //       to,
// //     });
// //     return `${path}?${params.toString()}`;
// //   }

// //   async function getCenterReport(key) {
// //     if (!centerId || centerId === "ALL") {
// //       setCenterReportError("कृपया आधी एक विशिष्ट केंद्र निवडा.");
// //       return;
// //     }
// //     if (!from || !to || from > to) {
// //       setCenterReportError("कृपया योग्य From Date आणि To Date निवडा.");
// //       return;
// //     }

// //     setActiveCenterReport(key);
// //     setCenterReportData(null);
// //     setCenterReportError("");
// //     setCenterReportLoading(true);

// //     try {
// //       const requests = {
// //         milk: () => request(centerQuery("/collections")),
// //         inwardOutward: () => request(centerQuery("/inventory/milk/movements")),
// //         feed: () => request(centerQuery("/feed/movements")),
// //         payments: () => request(centerQuery("/accounting/journals")),
// //         retail: async () => {
// //           const salesRows = await request(centerQuery("/sales"));
// //           return (Array.isArray(salesRows) ? salesRows : []).filter(
// //             (row) =>
// //               String(row.saleType || "").toUpperCase() === "RETAIL" &&
// //               String(row.deliveryMode || "").toUpperCase() === "COUNTER",
// //           );
// //         },
// //         expenses: () => request(centerQuery("/staff-finance/expenses")),
// //         cashbook: () => request(centerQuery("/staff-finance/cashbook")),
// //         dairy: async () => {
// //           const [shipments, payments] = await Promise.all([
// //             request(centerQuery("/dairy-companies/shipments")),
// //             request(centerQuery("/dairy-companies/payments")),
// //           ]);
// //           return { shipments, payments };
// //         },
// //         delivery: () =>
// //           request(
// //             `/delivery/tasks?${new URLSearchParams({ centerId: String(centerId), date: to }).toString()}`,
// //           ),
// //         staff: async () => {
// //           const [employees, attendance, salaries] = await Promise.all([
// //             request(`/staff-finance/employees?centerId=${centerId}`),
// //             request(centerQuery("/staff-finance/attendance")),
// //             request(`/staff-finance/salary?centerId=${centerId}`),
// //           ]);
// //           return { employees, attendance, salaries };
// //         },
// //         advance: async () => {
// //           const membersData = await request(`/members?centerId=${centerId}`);
// //           const members = Array.isArray(membersData)
// //             ? membersData
// //             : membersData?.content || membersData?.members || [];
// //           const all = await Promise.all(
// //             members.map(async (member) => {
// //               const tx = await request(
// //                 `/advances/transactions?centerId=${centerId}&memberId=${member.id}`,
// //               );
// //               return (Array.isArray(tx) ? tx : []).map((row) => ({
// //                 ...row,
// //                 memberCode: member.memberCode || member.code || "",
// //                 memberName: member.fullName || member.name || "",
// //               }));
// //             }),
// //           );
// //           return all.flat().filter((row) => {
// //             const date = String(row.transactionDate || row.date || "").slice(
// //               0,
// //               10,
// //             );
// //             return !date || (date >= from && date <= to);
// //           });
// //         },
// //       };

// //       if (key === "complete") {
// //         const keys = [
// //           "milk",
// //           "inwardOutward",
// //           "feed",
// //           "payments",
// //           "advance",
// //           "retail",
// //           "dairy",
// //           "delivery",
// //           "expenses",
// //           "cashbook",
// //           "staff",
// //         ];
// //         const results = await Promise.allSettled(
// //           keys.map(async (name) => [name, await requests[name]()]),
// //         );
// //         const combined = {};
// //         const failures = [];
// //         results.forEach((result, index) => {
// //           if (result.status === "fulfilled")
// //             combined[result.value[0]] = result.value[1];
// //           else
// //             failures.push(
// //               `${keys[index]}: ${result.reason?.message || "लोड झाले नाही"}`,
// //             );
// //         });
// //         setCenterReportData({ combined, failures });
// //       } else {
// //         if (!requests[key]) throw new Error("हा Report उपलब्ध नाही.");
// //         setCenterReportData(await requests[key]());
// //       }
// //     } catch (err) {
// //       console.error("CENTER REPORT ERROR:", key, err);
// //       setCenterReportError(err.message || "Center Report मिळवताना त्रुटी आली.");
// //     } finally {
// //       setCenterReportLoading(false);
// //     }
// //   }

// //   function dynamicRows(data) {
// //     if (Array.isArray(data)) return data;
// //     if (data && typeof data === "object") {
// //       const arrays = Object.entries(data).filter(([, value]) =>
// //         Array.isArray(value),
// //       );
// //       if (arrays.length === 1) return arrays[0][1];
// //     }
// //     return [];
// //   }

// //   function renderDynamicTable(
// //     title,
// //     data,
// //     emptyText = "या कालावधीमध्ये नोंदी उपलब्ध नाहीत.",
// //   ) {
// //     const rowsForTable = dynamicRows(data);
// //     if (!rowsForTable.length) {
// //       return (
// //         <PanelTable
// //           title={title}
// //           rows={[]}
// //           columns={[]}
// //           emptyText={emptyText}
// //         />
// //       );
// //     }
// //     const keys = [
// //       ...new Set(rowsForTable.flatMap((row) => Object.keys(row || {}))),
// //     ];
// //     const columns = keys.map((key) => ({
// //       label: key
// //         .replace(/([A-Z])/g, " $1")
// //         .replace(/_/g, " ")
// //         .replace(/^./, (c) => c.toUpperCase()),
// //       render: (row) => {
// //         const value = row[key];
// //         if (value === null || value === undefined || value === "") return "-";
// //         if (typeof value === "object") return JSON.stringify(value);
// //         if (
// //           typeof value === "number" &&
// //           /(amount|price|rate|debit|credit|paid|balance|total|salary|expense)/i.test(
// //             key,
// //           )
// //         )
// //           return money(value);
// //         return String(value);
// //       },
// //     }));
// //     return (
// //       <PanelTable
// //         title={title}
// //         rows={rowsForTable}
// //         columns={columns}
// //         emptyText={emptyText}
// //       />
// //     );
// //   }

// //   function exportCenterReport() {
// //     if (!centerReportData) return;
// //     const parts = centerReportData.combined || {
// //       [activeCenterReport]: centerReportData,
// //     };
// //     const csvRows = [
// //       ["DATTA DAIRY CENTER REPORT"],
// //       ["Center", selectedCenter?.name || ""],
// //       ["From", from, "To", to],
// //     ];
// //     Object.entries(parts).forEach(([name, value]) => {
// //       csvRows.push([], [name.toUpperCase()]);
// //       const sections = Array.isArray(value)
// //         ? [[name, value]]
// //         : Object.entries(value || {}).filter(([, rows]) => Array.isArray(rows));
// //       if (!sections.length) {
// //         csvRows.push(["No records"]);
// //         return;
// //       }
// //       sections.forEach(([sectionName, list]) => {
// //         csvRows.push([String(sectionName).toUpperCase()]);
// //         if (!list.length) {
// //           csvRows.push(["No records"]);
// //           return;
// //         }
// //         const keys = [
// //           ...new Set(list.flatMap((row) => Object.keys(row || {}))),
// //         ];
// //         csvRows.push(keys, ...list.map((row) => keys.map((k) => row[k] ?? "")));
// //       });
// //     });
// //     downloadCSV(
// //       csvRows,
// //       `center-${centerId}-${activeCenterReport}-${from}-to-${to}.csv`,
// //     );
// //   }

// //   function printMemberReport(elementId, title) {
// //     const element = document.getElementById(elementId);

// //     if (!element) {
// //       setError("Print करण्यासाठी Report उपलब्ध नाही.");
// //       return;
// //     }

// //     const printWindow = window.open("", "_blank", "width=1100,height=800");

// //     if (!printWindow) {
// //       setError("Print Window उघडले नाही. Browser मध्ये Pop-ups Allow करा.");
// //       return;
// //     }

// //     const printContent = element.innerHTML;

// //     printWindow.document.open();

// //     printWindow.document.write(`
// //       <!doctype html>
// //       <html lang="mr">
// //         <head>
// //           <meta charset="UTF-8" />
// //           <title>${title}</title>
// //           <style>
// //             * { box-sizing: border-box; }
// //             body {
// //               font-family: Arial, "Noto Sans Devanagari", sans-serif;
// //               color: #222;
// //               padding: 18px;
// //             }
// //             h1, .print-heading { text-align: center; }
// //             .print-heading { margin-bottom: 18px; }
// //             .section-title {
// //               display: flex;
// //               justify-content: space-between;
// //               align-items: center;
// //               margin: 12px 0;
// //             }
// //             .table-wrap {
// //               width: 100%;
// //               overflow: visible;
// //             }
// //             table {
// //               width: 100%;
// //               border-collapse: collapse;
// //               margin: 10px 0 22px;
// //             }
// //             th, td {
// //               border: 1px solid #bbb;
// //               padding: 7px;
// //               font-size: 11px;
// //               text-align: left;
// //             }
// //             th { background: #eee; }
// //             .panel { margin-bottom: 18px; }
// //             .report-actions {
// //               display: none !important;
// //             }
// //             @page {
// //               size: A4 landscape;
// //               margin: 12mm;
// //             }
// //           </style>
// //         </head>
// //         <body>
// //           <h1>DATTA DAIRY</h1>
// //           <div class="print-heading">
// //             <strong>${title}</strong>
// //           </div>
// //           ${printContent}
// //         </body>
// //       </html>
// //     `);

// //     printWindow.document.close();
// //     printWindow.focus();

// //     window.setTimeout(() => {
// //       if (!printWindow.closed) {
// //         printWindow.focus();
// //         printWindow.print();
// //       }
// //     }, 500);
// //   }

// //   return (
// //     <>
// //       <PageTitle
// //         title={t.reports}
// //         desc={`${selectedCenter?.name || "Center"} · Reports / अहवाल`}
// //       />

// //       {/* General collection summary */}
// //       <div className="stats-grid">
// //         <Stat
// //           icon={Droplets}
// //           label="Current Month Milk"
// //           value={`${number(total)} L`}
// //         />

// //         <Stat
// //           icon={IndianRupee}
// //           label="Current Month Amount"
// //           value={money(amount)}
// //         />

// //         <Stat
// //           icon={ClipboardList}
// //           label="Collection Entries"
// //           value={rows.length}
// //         />
// //       </div>

// //       {/* Center-wide report launcher: all buttons live in this Reports.jsx */}
// //       <section className="panel">
// //         <div className="section-title">
// //           <div>
// //             <h2>Center-wise Detailed Reports / केंद्रनिहाय सविस्तर अहवाल</h2>
// //             <p>
// //               प्रत्येक बटनावर क्लिक करून त्या विभागाचा पूर्ण व्यवहार अहवाल पाहा.
// //             </p>
// //           </div>
// //         </div>
// //         <div className="form-grid" style={{ marginBottom: 16 }}>
// //           <label>
// //             <span>From Date</span>
// //             <input
// //               type="date"
// //               value={from}
// //               onChange={(e) => setFrom(e.target.value)}
// //             />
// //           </label>
// //           <label>
// //             <span>To Date</span>
// //             <input
// //               type="date"
// //               value={to}
// //               onChange={(e) => setTo(e.target.value)}
// //             />
// //           </label>
// //         </div>
// //         <div
// //           className="report-button-grid"
// //           style={{
// //             display: "grid",
// //             gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
// //             gap: 10,
// //           }}
// //         >
// //           {centerReportButtons.map((item) => {
// //             const Icon = item.icon;
// //             return (
// //               <button
// //                 key={item.key}
// //                 type="button"
// //                 className={
// //                   activeCenterReport === item.key
// //                     ? "primary-btn"
// //                     : "secondary-btn"
// //                 }
// //                 onClick={() => getCenterReport(item.key)}
// //                 disabled={centerReportLoading}
// //               >
// //                 <Icon size={17} /> <span>{item.label}</span>
// //                 <small
// //                   style={{ display: "block", fontWeight: 400, opacity: 0.8 }}
// //                 >
// //                   {item.desc}
// //                 </small>
// //               </button>
// //             );
// //           })}
// //         </div>
// //         {centerReportLoading && (
// //           <div className="notice" style={{ marginTop: 14 }}>
// //             <RefreshCw size={16} /> Report Loading...
// //           </div>
// //         )}
// //         {centerReportError && (
// //           <div className="notice error" style={{ marginTop: 14 }}>
// //             {centerReportError}
// //           </div>
// //         )}
// //         {centerReportData && !centerReportLoading && (
// //           <div id="center-detailed-report" style={{ marginTop: 18 }}>
// //             <div className="section-title">
// //               <div>
// //                 <h2>
// //                   {centerReportButtons.find(
// //                     (item) => item.key === activeCenterReport,
// //                   )?.label || "Center Report"}
// //                 </h2>
// //                 <p>
// //                   {selectedCenter?.name || "Center"} · {from} ते {to}
// //                 </p>
// //               </div>
// //               <div
// //                 className="report-actions"
// //                 style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
// //               >
// //                 <button
// //                   type="button"
// //                   className="text-btn"
// //                   onClick={exportCenterReport}
// //                 >
// //                   <Download size={16} /> CSV Download
// //                 </button>
// //                 <button
// //                   type="button"
// //                   className="text-btn"
// //                   onClick={() =>
// //                     printMemberReport(
// //                       "center-detailed-report",
// //                       "DATTA DAIRY Center Report",
// //                     )
// //                   }
// //                 >
// //                   <Printer size={16} /> Print / PDF
// //                 </button>
// //               </div>
// //             </div>
// //             {centerReportData.combined ? (
// //               <>
// //                 {centerReportData.failures?.length > 0 && (
// //                   <div className="notice" style={{ marginBottom: 12 }}>
// //                     काही विभागांचे API उपलब्ध नाहीत:{" "}
// //                     {centerReportData.failures.join(" | ")}
// //                   </div>
// //                 )}
// //                 {Object.entries(centerReportData.combined).map(
// //                   ([name, value]) => (
// //                     <div key={name} style={{ marginTop: 16 }}>
// //                       {name === "retail" ? (
// //                         <CounterSalesReport rows={value} />
// //                       ) : Array.isArray(value) ? (
// //                         renderDynamicTable(name, value)
// //                       ) : (
// //                         Object.entries(value || {}).map(([sub, list]) => (
// //                           <div key={`${name}-${sub}`}>
// //                             {renderDynamicTable(`${name} / ${sub}`, list)}
// //                           </div>
// //                         ))
// //                       )}
// //                     </div>
// //                   ),
// //                 )}
// //               </>
// //             ) : Array.isArray(centerReportData) ? (
// //               activeCenterReport === "retail" ? (
// //                 <CounterSalesReport rows={centerReportData} />
// //               ) : (
// //                 renderDynamicTable(
// //                   centerReportButtons.find(
// //                     (item) => item.key === activeCenterReport,
// //                   )?.label,
// //                   centerReportData,
// //                 )
// //               )
// //             ) : (
// //               Object.entries(centerReportData || {}).map(([sub, list]) => (
// //                 <div key={`${activeCenterReport}-${sub}`}>
// //                   {renderDynamicTable(`${activeCenterReport} / ${sub}`, list)}
// //                 </div>
// //               ))
// //             )}
// //           </div>
// //         )}
// //       </section>

// //       {/* Existing Member-wise report remains unchanged below */}
// //       <section className="panel">
// //         <div className="section-title">
// //           <h2>सभासदनिहाय अहवाल / Member-wise Report</h2>
// //         </div>

// //         <form onSubmit={loadMemberReport}>
// //           <div className="form-grid">
// //             <label>
// //               <span>सभासद क्रमांक / Member Code</span>

// //               <input
// //                 type="text"
// //                 value={memberCode}
// //                 onChange={(event) => setMemberCode(event.target.value)}
// //                 placeholder="सभासद क्रमांक टाका"
// //               />
// //             </label>

// //             <label>
// //               <span>पासून दिनांक / From Date</span>

// //               <input
// //                 type="date"
// //                 value={from}
// //                 onChange={(event) => setFrom(event.target.value)}
// //                 required
// //               />
// //             </label>

// //             <label>
// //               <span>पर्यंत दिनांक / To Date</span>

// //               <input
// //                 type="date"
// //                 value={to}
// //                 onChange={(event) => setTo(event.target.value)}
// //                 required
// //               />
// //             </label>
// //           </div>

// //           <div className="section-title" style={{ marginTop: 16 }}>
// //             <button type="submit" className="primary-btn" disabled={loading}>
// //               {loading ? (
// //                 <>
// //                   <RefreshCw size={16} />
// //                   Report Loading...
// //                 </>
// //               ) : (
// //                 <>
// //                   <Search size={16} />
// //                   Report पहा
// //                 </>
// //               )}
// //             </button>

// //             <button
// //               type="button"
// //               className="text-btn"
// //               onClick={() => {
// //                 setMemberCode("");
// //                 setReport(null);
// //                 setError("");
// //                 setFrom(startOfMonth());
// //                 setTo(today());
// //               }}
// //             >
// //               Reset
// //             </button>
// //           </div>
// //         </form>

// //         {error && (
// //           <div className="notice error" style={{ marginTop: 16 }}>
// //             {error}
// //           </div>
// //         )}
// //       </section>

// //       {report && (
// //         <>
// //           <section className="panel">
// //             <div className="section-title">
// //               <div>
// //                 <h2>
// //                   {report.member?.fullName || "सभासद"} (
// //                   {report.member?.memberCode || memberCode})
// //                 </h2>

// //                 <p>
// //                   मोबाईल: {report.member?.mobile || "-"} · गाव:{" "}
// //                   {report.member?.village || "-"} · दूध प्रकार:{" "}
// //                   {report.member?.milkType || "-"}
// //                 </p>

// //                 <p>
// //                   कालावधी: {report.from} ते {report.to}
// //                 </p>
// //               </div>
// //             </div>
// //           </section>

// //           {/* Settlement summary */}
// //           <div className="notice" style={{ marginBottom: 16 }}>
// //             {settlementStatus}
// //           </div>

// //           <div className="stats-grid">
// //             <Stat
// //               icon={Droplets}
// //               label="एकूण दूध"
// //               value={`${number(summary.totalMilkLitres)} L`}
// //             />

// //             <Stat
// //               icon={IndianRupee}
// //               label="दूध बिलाची एकूण रक्कम"
// //               value={money(milkGrossAmount)}
// //             />

// //             <Stat
// //               icon={Wheat}
// //               label={
// //                 hasFinalizedSettlement
// //                   ? "प्रत्यक्ष पशुखाद्य कपात"
// //                   : "प्रस्तावित पशुखाद्य कपात"
// //               }
// //               value={money(feedDeduction)}
// //             />

// //             <Stat
// //               icon={Wallet}
// //               label="Advance कपात"
// //               value={money(advanceDeduction)}
// //             />

// //             <Stat
// //               icon={IndianRupee}
// //               label={
// //                 hasFinalizedSettlement
// //                   ? "प्रत्यक्ष निव्वळ देय"
// //                   : "प्रस्तावित निव्वळ देय"
// //               }
// //               value={money(netPayable)}
// //             />

// //             <Stat
// //               icon={ClipboardList}
// //               label="पशुखाद्य बाकी"
// //               value={money(feedOutstandingBalance)}
// //             />

// //             <Stat
// //               icon={Wheat}
// //               label={
// //                 hasFinalizedSettlement
// //                   ? "प्रत्यक्ष Feed बाकी"
// //                   : "कपातीनंतरची अपेक्षित Feed बाकी"
// //               }
// //               value={money(remainingFeedBalance)}
// //             />
// //           </div>

// //           {/* Feed account summary */}
// //           <div className="stats-grid">
// //             <Stat
// //               icon={ClipboardList}
// //               label="दूध नोंदी"
// //               value={summary.milkCollectionCount || 0}
// //             />

// //             <Stat
// //               icon={Wheat}
// //               label="पशुखाद्य व्यवहार"
// //               value={summary.feedInvoiceCount || 0}
// //             />

// //             <Stat
// //               icon={IndianRupee}
// //               label="रोख भरलेली रक्कम"
// //               value={money(feedCashPaid)}
// //             />

// //             <Stat
// //               icon={Wallet}
// //               label={
// //                 hasFinalizedSettlement
// //                   ? "प्रत्यक्ष दूध बिलातून कपात"
// //                   : "प्रस्तावित दूध बिलातून कपात"
// //               }
// //               value={money(feedDeduction)}
// //             />
// //           </div>

// //           {/* Milk Report */}
// //           <section className="panel" id="member-milk-report">
// //             <div className="section-title">
// //               <h2>Member Milk Report / सभासद दूध अहवाल</h2>

// //               <div
// //                 className="report-actions"
// //                 style={{
// //                   display: "flex",
// //                   gap: 8,
// //                   flexWrap: "wrap",
// //                 }}
// //               >
// //                 <button
// //                   type="button"
// //                   className="text-btn"
// //                   onClick={exportMemberCSV}
// //                   disabled={!report.milkCollections?.length}
// //                 >
// //                   <Download size={16} />
// //                   Milk CSV Download
// //                 </button>

// //                 <button
// //                   type="button"
// //                   className="text-btn"
// //                   onClick={() =>
// //                     printMemberReport(
// //                       "member-milk-report",
// //                       "Member Milk Report",
// //                     )
// //                   }
// //                   disabled={!report.milkCollections?.length}
// //                 >
// //                   <Printer size={16} />
// //                   Milk Print / PDF
// //                 </button>
// //               </div>
// //             </div>

// //             <EntryTable rows={report.milkCollections || []} />
// //           </section>

// //           {/* Feed Report */}
// //           <section className="panel" id="member-feed-report">
// //             <div className="section-title">
// //               <h2>Member Cattle Feed Report / सभासद पशुखाद्य अहवाल</h2>

// //               <div
// //                 className="report-actions"
// //                 style={{
// //                   display: "flex",
// //                   gap: 8,
// //                   flexWrap: "wrap",
// //                 }}
// //               >
// //                 <button
// //                   type="button"
// //                   className="text-btn"
// //                   onClick={exportFeedCSV}
// //                   disabled={
// //                     !report.feedSales?.length &&
// //                     !report.feedTransactions?.length
// //                   }
// //                 >
// //                   <Download size={16} />
// //                   Feed CSV Download
// //                 </button>

// //                 <button
// //                   type="button"
// //                   className="text-btn"
// //                   onClick={() =>
// //                     printMemberReport(
// //                       "member-feed-report",
// //                       "Member Cattle Feed Report",
// //                     )
// //                   }
// //                   disabled={
// //                     !report.feedSales?.length &&
// //                     !report.feedTransactions?.length
// //                   }
// //                 >
// //                   <Printer size={16} />
// //                   Feed Print / PDF
// //                 </button>
// //               </div>
// //             </div>

// //             <FeedTable rows={report.feedSales || []} />

// //             <TransactionTable rows={report.feedTransactions || []} />
// //           </section>

// //           {/* Settlement Report */}
// //           <SettlementTable rows={report.settlements || []} />
// //         </>
// //       )}

// //       {/* General collection report */}
// //       {!report && (
// //         <EntryTable
// //           rows={rows.map((row) => ({
// //             ...row,
// //             date: row.date || row.collectionDate,
// //             amount: row.amount ?? row.totalAmount,
// //             memberName: row.memberName || row.fullName || row.member?.fullName,
// //           }))}
// //         />
// //       )}
// //     </>
// //   );
// // }

// import { useState } from "react";
// import "./Reports.css";
// import {
//   Droplets,
//   IndianRupee,
//   ClipboardList,
//   Search,
//   Download,
//   Wheat,
//   Wallet,
//   RefreshCw,
//   Printer,
//   ArrowDownUp,
//   Truck,
//   Building2,
//   ReceiptText,
//   Banknote,
//   Users,
//   Package,
//   FileText,
// } from "lucide-react";

// import { PageTitle, Stat, Empty } from "../Shared.jsx";
// import { money, number, request, startOfMonth, today } from "../../utils.js";

// function PanelTable({ title, columns, rows = [], emptyText }) {
//   return (
//     <section className="panel">
//       <div className="section-title">
//         <h2>{title}</h2>
//         <span>{rows.length} नोंदी</span>
//       </div>

//       {!rows.length ? (
//         <Empty>{emptyText || "नोंदी उपलब्ध नाहीत."}</Empty>
//       ) : (
//         <div className="table-wrap">
//           <table className="data-table">
//             <thead>
//               <tr>
//                 {columns.map((column) => (
//                   <th key={column.label}>{column.label}</th>
//                 ))}
//               </tr>
//             </thead>
//             <tbody>
//               {rows.map((row, index) => (
//                 <tr key={row.id ?? index}>
//                   {columns.map((column) => (
//                     <td key={column.label}>
//                       {column.render
//                         ? column.render(row)
//                         : (row[column.key] ?? "-")}
//                     </td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       )}
//     </section>
//   );
// }

// // function EntryTable({ rows = [] }) {
// //   return (
// //     <PanelTable
// //       title="Collection Details / दूध संकलन"
// //       rows={rows}
// //       emptyText="या कालावधीमध्ये दूध संकलनाची नोंद उपलब्ध नाही."
// //       columns={[
// //         { label: "दिनांक", key: "date" },
// //         {
// //           label: "सभासद",
// //           render: (row) => row.memberName || row.member?.fullName || "-",
// //         },
// //         {
// //           label: "सत्र",
// //           render: (row) =>
// //             row.shift === "MORNING"
// //               ? "सकाळ"
// //               : row.shift === "EVENING"
// //                 ? "संध्याकाळ"
// //                 : row.shift || "-",
// //         },
// //         {
// //           label: "दुधाचा प्रकार",
// //           render: (row) =>
// //             row.milkType === "COW"
// //               ? "गाय"
// //               : row.milkType === "BUFFALO"
// //                 ? "म्हैस"
// //                 : row.milkType || "-",
// //         },
// //         {
// //           label: "लिटर",
// //           render: (row) => number(row.litres),
// //         },
// //         { label: "FAT", key: "fat" },
// //         { label: "SNF", key: "snf" },
// //         {
// //           label: "दर",
// //           render: (row) => money(row.ratePerLitre),
// //         },
// //         {
// //           label: "रक्कम",
// //           render: (row) => money(row.amount ?? row.totalAmount),
// //         },
// //       ]}
// //     />
// //   );
// // }
// function EntryTable({ rows = [] }) {
//   const totalLitres = rows.reduce(
//     (sum, row) => sum + Number(row.litres || 0),
//     0,
//   );

//   const totalAmount = rows.reduce(
//     (sum, row) => sum + Number(row.amount ?? row.totalAmount ?? 0),
//     0,
//   );

//   return (
//     <PanelTable
//       title="Collection Details / दूध संकलन"
//       rows={rows}
//       emptyText="या कालावधीमध्ये दूध संकलनाची नोंद उपलब्ध नाही."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         {
//           label: "सभासद",
//           render: (row) => row.memberName || row.member?.fullName || "-",
//         },
//         {
//           label: "सत्र",
//           render: (row) =>
//             row.shift === "MORNING"
//               ? "सकाळ"
//               : row.shift === "EVENING"
//                 ? "संध्याकाळ"
//                 : row.shift || "-",
//         },
//         {
//           label: "दुधाचा प्रकार",
//           render: (row) =>
//             row.milkType === "COW"
//               ? "गाय"
//               : row.milkType === "BUFFALO"
//                 ? "म्हैस"
//                 : row.milkType || "-",
//         },
//         {
//           label: "लिटर",
//           render: (row) => number(row.litres),
//         },
//         { label: "FAT", key: "fat" },
//         { label: "SNF", key: "snf" },
//         {
//           label: "दर",
//           render: (row) => money(row.ratePerLitre),
//         },
//         {
//           label: "रक्कम",
//           render: (row) => money(row.amount ?? row.totalAmount),
//         },
//       ]}
//     >
//       {null}
//     </PanelTable>
//   );
// }

// function FeedTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Cattle Feed Sales / पशुखाद्य खरेदी"
//       rows={rows}
//       emptyText="या कालावधीत पशुखाद्य खरेदीची नोंद नाही."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         { label: "Invoice", key: "invoiceNo" },
//         {
//           label: "सभासद",
//           render: (row) => row.memberName || row.party || "-",
//         },
//         {
//           label: "प्रमाण",
//           render: (row) => number(row.quantity),
//         },
//         {
//           label: "दर",
//           render: (row) => money(row.unitRate),
//         },
//         {
//           label: "एकूण रक्कम",
//           render: (row) => money(row.totalAmount),
//         },
//         {
//           label: "भरलेली रक्कम",
//           render: (row) => money(row.paidAmount),
//         },
//         {
//           label: "बाकी",
//           render: (row) =>
//             money(
//               row.balanceAmount ??
//                 Math.max(
//                   0,
//                   Number(row.totalAmount || 0) - Number(row.paidAmount || 0),
//                 ),
//             ),
//         },
//       ]}
//     />
//   );
// }

// function TransactionTable({ rows = [] }) {
//   const transactionNames = {
//     SALE_DEBIT: "पशुखाद्य उधारी",
//     CASH_PAYMENT: "रोख भरणा",
//     MILK_SETTLEMENT_DEDUCTION: "दूध बिलातून कपात",
//     ADJUSTMENT_CREDIT: "जमा दुरुस्ती",
//     ADJUSTMENT_DEBIT: "नावे दुरुस्ती",
//   };

//   return (
//     <PanelTable
//       title="Feed Account Ledger / पशुखाद्य खाते"
//       rows={rows}
//       emptyText="खात्यातील व्यवहार उपलब्ध नाहीत."
//       columns={[
//         { label: "दिनांक", key: "date" },
//         {
//           label: "व्यवहार",
//           render: (row) => transactionNames[row.type] || row.type || "-",
//         },
//         {
//           label: "रक्कम",
//           render: (row) => money(row.amount),
//         },
//         { label: "तपशील", key: "note" },
//       ]}
//     />
//   );
// }

// function SettlementTable({ rows = [] }) {
//   return (
//     <PanelTable
//       title="Milk Bill Settlement / दूध बिल ताळेबंद"
//       rows={rows}
//       emptyText="या कालावधीसाठी Settlement नोंद उपलब्ध नाही."
//       columns={[
//         { label: "पासून", key: "periodFrom" },
//         { label: "पर्यंत", key: "periodTo" },
//         {
//           label: "एकूण दूध बिल",
//           render: (row) => money(row.grossAmount),
//         },
//         {
//           label: "पशुखाद्य कपात",
//           render: (row) => money(row.feedDeduction),
//         },
//         {
//           label: "Advance कपात",
//           render: (row) => money(row.advanceDeduction),
//         },
//         {
//           label: "निव्वळ रक्कम",
//           render: (row) => money(row.netAmount),
//         },
//         { label: "स्थिती", key: "status" },
//       ]}
//     />
//   );
// }

// function getRows(data) {
//   if (Array.isArray(data)) return data;
//   if (!data || typeof data !== "object") return [];

//   const arrays = Object.values(data).filter(Array.isArray);
//   return arrays.length === 1 ? arrays[0] : [];
// }

// function FinancialReportTable({ title, data }) {
//   const rows = getRows(data);

//   return (
//     <PanelTable
//       title={title}
//       rows={rows}
//       emptyText="या कालावधीमध्ये नोंदी उपलब्ध नाहीत."
//       columns={[
//         {
//           label: "दिनांक",
//           render: (row) =>
//             row.transactionDate ||
//             row.paymentDate ||
//             row.date ||
//             row.entryDate ||
//             row.saleDate ||
//             row.shipmentDate ||
//             row.salaryMonth ||
//             "-",
//         },
//         {
//           label: "नाव / तपशील",
//           render: (row) =>
//             row.memberName ||
//             row.employeeName ||
//             row.description ||
//             row.note ||
//             row.companyName ||
//             row.customerName ||
//             row.type ||
//             row.voucherNumber ||
//             "-",
//         },
//         {
//           label: "व्यवहार",
//           render: (row) =>
//             row.transactionType ||
//             row.direction ||
//             row.paymentStatus ||
//             row.type ||
//             "-",
//         },
//         {
//           label: "रक्कम",
//           render: (row) =>
//             money(
//               row.amount ??
//                 row.totalAmount ??
//                 row.paidAmount ??
//                 row.net_amount ??
//                 row.netAmount ??
//                 0,
//             ),
//         },
//         {
//           label: "Payment Mode",
//           render: (row) =>
//             row.paymentMode ||
//             row.paymentMethod ||
//             row.mode ||
//             row.accountType ||
//             "-",
//         },
//         {
//           label: "बाकी",
//           render: (row) =>
//             row.balanceAmount != null
//               ? money(row.balanceAmount)
//               : row.balance != null
//                 ? money(row.balance)
//                 : "-",
//         },
//       ]}
//     />
//   );
// }

// export function Reports({ t, rows = [], selectedCenter, centerId }) {
//   const [memberCode, setMemberCode] = useState("");
//   const [from, setFrom] = useState(startOfMonth());
//   const [to, setTo] = useState(today());

//   const [report, setReport] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");

//   const [activeCenterReport, setActiveCenterReport] = useState("");
//   const [reportCategory, setReportCategory] = useState("milk");
//   const [centerReportData, setCenterReportData] = useState(null);
//   const [centerReportLoading, setCenterReportLoading] = useState(false);
//   const [centerReportError, setCenterReportError] = useState("");

//   const total = rows.reduce((sum, row) => sum + Number(row.litres || 0), 0);

//   const amount = rows.reduce(
//     (sum, row) => sum + Number(row.amount ?? row.totalAmount ?? 0),
//     0,
//   );

//   const summary = report?.summary || {};
//   const hasFinalizedSettlement = Boolean(summary.hasFinalizedSettlement);

//   const milkGrossAmount = Number(
//     hasFinalizedSettlement
//       ? (summary.settlementGrossAmount ?? summary.milkGrossAmount ?? 0)
//       : summary.milkGrossAmount || 0,
//   );

//   const actualPaymentSummary = report?.paymentSummary || {};
//   const actualPaidAmount = Number(actualPaymentSummary.paidAmount || 0);
//   const feedPurchaseAmount = Number(summary.feedPurchaseAmount || 0);
//   const feedCashPaid = Number(summary.feedCashPaid || 0);

//   const feedDeduction = hasFinalizedSettlement
//     ? Number(
//         summary.settlementFeedDeduction ??
//           summary.feedMilkSettlementDeduction ??
//           0,
//       )
//     : Number(summary.pendingFeedDeduction || 0);

//   const advanceDeduction = hasFinalizedSettlement
//     ? Number(
//         summary.settlementAdvanceDeduction ?? summary.advanceDeduction ?? 0,
//       )
//     : 0;

//   // const feedOutstandingBalance = Number(summary.feedOutstandingBalance || 0);
//   const feedOutstandingBalance = Number(
//     summary.feedOutstandingBalance ??
//       summary.projectedFeedOutstandingBalance ??
//       0,
//   );

//   const advanceOutstandingBalance = Number(
//     report?.advanceBalance?.outstandingBalance ??
//       report?.advanceBalance?.balance ??
//       summary.advanceOutstandingBalance ??
//       summary.totalAdvanceOutstanding ??
//       0,
//   );

//   const remainingFeedBalance = hasFinalizedSettlement
//     ? feedOutstandingBalance
//     : Number(
//         summary.projectedFeedOutstandingBalance ??
//           Math.max(0, feedOutstandingBalance - feedDeduction),
//       );

//   const netPayable = hasFinalizedSettlement
//     ? Number(
//         summary.netPayableAmount ??
//           Math.max(0, milkGrossAmount - feedDeduction - advanceDeduction),
//       )
//     : Number(
//         summary.pendingNetPayableAmount ??
//           Math.max(0, milkGrossAmount - feedDeduction),
//       );

//   const actualBalanceAmount = hasFinalizedSettlement
//     ? Number(
//         actualPaymentSummary.balanceAmount ??
//           Math.max(0, netPayable - actualPaidAmount),
//       )
//     : 0;

//   const settlementStatus = hasFinalizedSettlement
//     ? "Settlement Finalized / प्रत्यक्ष कपात"
//     : "Pending Settlement / प्रस्तावित कपात";

//   function centerQuery(path) {
//     const params = new URLSearchParams({
//       centerId: String(centerId),
//       from,
//       to,
//     });

//     return `${path}?${params.toString()}`;
//   }

//   function escapeCSV(value) {
//     return `"${String(value ?? "").replace(/"/g, '""')}"`;
//   }

//   function downloadCSV(csvRows, filename) {
//     const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");

//     const blob = new Blob(["\uFEFF", csv], {
//       type: "text/csv;charset=utf-8;",
//     });

//     const url = URL.createObjectURL(blob);
//     const link = document.createElement("a");

//     link.href = url;
//     link.download = filename;

//     document.body.appendChild(link);
//     link.click();
//     link.remove();

//     window.setTimeout(() => URL.revokeObjectURL(url), 1000);
//   }

//   async function loadMemberReport(event) {
//     event.preventDefault();

//     setError("");
//     setReport(null);

//     if (!centerId || centerId === "ALL") {
//       setError("कृपया आधी एक विशिष्ट दूध संकलन केंद्र निवडा.");
//       return;
//     }

//     if (!memberCode.trim()) {
//       setError("सभासद क्रमांक टाका.");
//       return;
//     }

//     if (!from || !to || from > to) {
//       setError("कृपया योग्य From Date आणि To Date निवडा.");
//       return;
//     }

//     setLoading(true);

//     try {
//       const params = new URLSearchParams({
//         centerId: String(centerId),
//         memberCode: memberCode.trim(),
//         from,
//         to,
//       });

//       const data = await request(`/reports/member?${params.toString()}`);

//       const paymentParams = new URLSearchParams({
//         centerId: String(centerId),
//         from,
//         to,
//       });

//       const paymentRows = await request(
//         `/member-milk-payments/settlements?${paymentParams.toString()}`,
//       );

//       // Payments API returns memberId, not memberCode.
//       const memberId = data.member?.id;

//       const matchingPayments = (
//         Array.isArray(paymentRows) ? paymentRows : []
//       ).filter(
//         (row) => memberId != null && Number(row.memberId) === Number(memberId),
//       );

//       const paymentSummary = matchingPayments.reduce(
//         (sum, row) => ({
//           paidAmount: sum.paidAmount + Number(row.paidAmount || 0),
//           balanceAmount: sum.balanceAmount + Number(row.balanceAmount || 0),
//         }),
//         { paidAmount: 0, balanceAmount: 0 },
//       );

//       // Advance balance is loaded separately.
//       // If this endpoint fails, the milk report still loads.
//       let advanceBalance = null;

//       if (memberId != null) {
//         try {
//           advanceBalance = await request(
//             `/advances/balance?centerId=${centerId}&memberId=${memberId}`,
//           );
//         } catch (advanceError) {
//           console.error("ADVANCE BALANCE API ERROR:", advanceError);
//         }
//       }

//       setReport({
//         ...data,
//         paymentSummary,
//         advanceBalance,
//       });
//     } catch (err) {
//       console.error("MEMBER REPORT API ERROR:", err);
//       setError(err.message || "Report मिळवताना त्रुटी आली.");
//     } finally {
//       setLoading(false);
//     }
//   }

//   function exportMemberCSV() {
//     if (!report) return;

//     const headers = [
//       "Date",
//       "Shift",
//       "Milk Type",
//       "Litres",
//       "FAT",
//       "SNF",
//       "Rate",
//       "Amount",
//     ];

//     const csvRows = (report.milkCollections || []).map((row) => [
//       row.date,
//       row.shift,
//       row.milkType,
//       row.litres,
//       row.fat,
//       row.snf,
//       row.ratePerLitre,
//       row.amount,
//     ]);

//     downloadCSV([headers, ...csvRows], `member-${memberCode}-milk-report.csv`);
//   }

//   function exportFeedCSV() {
//     if (!report) return;

//     const feedSales = report.feedSales || [];
//     const feedTransactions = report.feedTransactions || [];

//     const csvRows = [
//       ["DATTA DAIRY - MEMBER CATTLE FEED REPORT"],
//       ["Member", report.member?.fullName || ""],
//       ["Member Code", report.member?.memberCode || memberCode],
//       ["Center", selectedCenter?.name || ""],
//       ["From", report.from || from, "To", report.to || to],
//       [],
//       ["MILK BILL SETTLEMENT SUMMARY"],
//       ["Settlement Status", settlementStatus],
//       ["Total Milk Bill", milkGrossAmount],
//       ["Feed Deduction", feedDeduction],
//       ["Advance Deduction", advanceDeduction],
//       ["Net Payable", netPayable],
//       ["Actual Member Payment", actualPaidAmount],
//       ["Member Payment Balance", actualBalanceAmount],
//       ["Feed Outstanding", feedOutstandingBalance],
//       ["Remaining Feed Balance", remainingFeedBalance],
//       ["Advance Outstanding", advanceOutstandingBalance],
//       [],
//       ["FEED SUMMARY"],
//       ["Feed Purchase Amount", feedPurchaseAmount],
//       ["Cash Paid", feedCashPaid],
//       ["Milk Settlement Deduction", feedDeduction],
//       [],
//       ["FEED SALES"],
//       [
//         "Date",
//         "Invoice",
//         "Quantity",
//         "Unit Rate",
//         "Total Amount",
//         "Paid Amount",
//         "Balance",
//       ],
//       ...feedSales.map((row) => [
//         row.date,
//         row.invoiceNo,
//         row.quantity,
//         row.unitRate,
//         row.totalAmount,
//         row.paidAmount,
//         Math.max(0, Number(row.totalAmount || 0) - Number(row.paidAmount || 0)),
//       ]),
//       [],
//       ["FEED ACCOUNT TRANSACTIONS"],
//       ["Date", "Transaction Type", "Amount", "Note"],
//       ...feedTransactions.map((row) => [
//         row.date,
//         row.type,
//         row.amount,
//         row.note,
//       ]),
//     ];

//     downloadCSV(csvRows, `member-${memberCode}-cattle-feed-report.csv`);
//   }

//   const centerReportButtons = [
//     {
//       key: "milk",
//       label: "Milk Collection",
//       desc: "गाय/म्हैस, सकाळ/संध्याकाळ संकलन",
//       icon: Droplets,
//     },
//     {
//       key: "inwardOutward",
//       label: "Milk Inward / Outward",
//       desc: "दूध Stock जमा, विक्री, wastage आणि शिल्लक",
//       icon: ArrowDownUp,
//     },
//     {
//       key: "feed",
//       label: "Cattle Feed",
//       desc: "पशुखाद्य movements आणि stock ledger",
//       icon: Wheat,
//     },
//     {
//       key: "milkPayment",
//       label: "Milk Payment",
//       desc: "सभासदांचे दूध बिल आणि Settlement",
//       icon: Droplets,
//     },
//     {
//       key: "feedPayment",
//       label: "Feed Payment",
//       desc: "पशुखाद्य विक्री, रोख वसुली आणि बाकी",
//       icon: Wheat,
//     },
//     {
//       key: "advance",
//       label: "Advance Report",
//       desc: "Advance दिले, वसुली आणि कपात",
//       icon: IndianRupee,
//     },
//     {
//       key: "staff",
//       label: "Staff Salary",
//       desc: "कर्मचारी पगार आणि पेमेंट",
//       icon: Users,
//     },
//     {
//       key: "expenses",
//       label: "Expenses Report",
//       desc: "केंद्राचे खर्च",
//       icon: FileText,
//     },
//     {
//       key: "cashbook",
//       label: "Cash / Bank Book",
//       desc: "Cash, Bank आणि UPI व्यवहार",
//       icon: Banknote,
//     },
//     {
//       key: "accounting",
//       label: "Accounting Report",
//       desc: "Journal Entries आणि Vouchers",
//       icon: Wallet,
//     },
//     {
//       key: "retail",
//       label: "Retail Milk Sales",
//       desc: "ग्राहकनिहाय किरकोळ दूध विक्री",
//       icon: ReceiptText,
//     },
//     {
//       key: "dairy",
//       label: "Dairy Company Sales",
//       desc: "Company shipments आणि payments",
//       icon: Building2,
//     },
//     {
//       key: "delivery",
//       label: "Delivery",
//       desc: "निवडलेल्या तारखेचे delivery tasks",
//       icon: Truck,
//     },
//     {
//       key: "complete",
//       label: "Complete Center Report",
//       desc: "उपलब्ध सर्व विभागांचे स्वतंत्र अहवाल",
//       icon: Package,
//     },
//   ];

//   async function getAdvanceReport() {
//     const membersData = await request(`/members?centerId=${centerId}`);

//     const members = Array.isArray(membersData)
//       ? membersData
//       : membersData?.content || membersData?.members || [];

//     const results = await Promise.all(
//       members.map(async (member) => {
//         const tx = await request(
//           `/advances/transactions?centerId=${centerId}&memberId=${member.id}`,
//         );

//         return (Array.isArray(tx) ? tx : []).map((row) => ({
//           ...row,
//           memberCode: member.memberCode || member.code || "",
//           memberName: member.fullName || member.name || "",
//         }));
//       }),
//     );

//     return results.flat().filter((row) => {
//       const date = String(row.transactionDate || row.date || "").slice(0, 10);

//       return !date || (date >= from && date <= to);
//     });
//   }

//   async function getMilkPaymentReport() {
//     const membersData = await request(`/members?centerId=${centerId}`);

//     const members = Array.isArray(membersData)
//       ? membersData
//       : membersData?.content || membersData?.members || [];

//     const params = new URLSearchParams({
//       centerId: String(centerId),
//       from,
//       to,
//     }).toString();

//     const [settlementPayments, memberReports] = await Promise.all([
//       request(`/member-milk-payments/settlements?${params}`),

//       Promise.all(
//         members.map(async (member) => {
//           const memberParams = new URLSearchParams({
//             centerId: String(centerId),
//             memberCode: String(member.memberCode || member.code || ""),
//             from,
//             to,
//           });

//           const [data, advanceData] = await Promise.all([
//             request(`/reports/member?${memberParams.toString()}`),

//             request(
//               `/advances/balance?centerId=${centerId}&memberId=${member.id}`,
//             ).catch((err) => {
//               console.error(
//                 `ADVANCE BALANCE ERROR FOR MEMBER ${member.id}:`,
//                 err,
//               );
//               return null;
//             }),
//           ]);

//           return { member, data, advanceData };
//         }),
//       ),
//     ]);

//     const paymentByMember = new Map();

//     (Array.isArray(settlementPayments) ? settlementPayments : []).forEach(
//       (row) => {
//         const key = String(row.memberId);

//         const current = paymentByMember.get(key) || {
//           paidAmount: 0,
//           balanceAmount: 0,
//         };

//         current.paidAmount += Number(row.paidAmount || 0);
//         current.balanceAmount += Number(row.balanceAmount || 0);

//         paymentByMember.set(key, current);
//       },
//     );

//     return memberReports.map(({ member, data, advanceData }) => {
//       const summary = data?.summary || {};
//       const finalized = Boolean(summary.hasFinalizedSettlement);
//       const payment = paymentByMember.get(String(member.id));

//       const milkBill = finalized
//         ? Number(summary.settlementGrossAmount ?? summary.milkGrossAmount ?? 0)
//         : Number(summary.milkGrossAmount || 0);

//       const feedDeduction = finalized
//         ? Number(
//             summary.settlementFeedDeduction ??
//               summary.feedMilkSettlementDeduction ??
//               0,
//           )
//         : Number(summary.pendingFeedDeduction || 0);

//       const advanceDeduction = finalized
//         ? Number(
//             summary.settlementAdvanceDeduction ?? summary.advanceDeduction ?? 0,
//           )
//         : 0;

//       const netPayable = finalized
//         ? Number(
//             summary.netPayableAmount ??
//               Math.max(0, milkBill - feedDeduction - advanceDeduction),
//           )
//         : Math.max(0, milkBill - feedDeduction - advanceDeduction);

//       // कपातीपूर्वीची एकूण पशुखाद्य बाकी.
//       const feedOutstandingBalance = Number(
//         summary.feedOutstandingBalance ??
//           summary.projectedFeedOutstandingBalance ??
//           0,
//       );

//       // कपातीनंतर उरलेली पशुखाद्य बाकी.
//       const remainingFeedBalance = finalized
//         ? feedOutstandingBalance
//         : Number(
//             summary.projectedFeedOutstandingBalance ??
//               Math.max(0, feedOutstandingBalance - feedDeduction),
//           );

//       // सध्याची Advance बाकी.
//       const advanceOutstandingBalance = Number(
//         advanceData?.outstandingBalance ??
//           advanceData?.balance ??
//           summary.advanceOutstandingBalance ??
//           summary.totalAdvanceOutstanding ??
//           0,
//       );

//       const paidAmount = finalized ? Number(payment?.paidAmount || 0) : 0;

//       const balanceAmount = finalized
//         ? Number(payment?.balanceAmount ?? Math.max(0, netPayable - paidAmount))
//         : 0;

//       return {
//         memberId: member.id,
//         memberCode: member.memberCode || member.code || "",
//         memberName: member.fullName || member.name || "",

//         milkBill,
//         feedDeduction,
//         advanceDeduction,

//         // दोन्ही Feed balances वेगळे ठेवले आहेत.
//         feedOutstandingBalance,
//         remainingFeedBalance,

//         advanceOutstandingBalance,

//         netPayable,
//         paidAmount,
//         balanceAmount,

//         paymentStatus: finalized
//           ? netPayable === 0
//             ? "NO_PAYMENT_DUE"
//             : balanceAmount === 0
//               ? "PAID"
//               : paidAmount > 0
//                 ? "PARTIAL"
//                 : "UNPAID"
//           : "NOT_FINALIZED",

//         status: finalized ? "FINALIZED" : "PENDING",
//       };
//     });
//   }
//   async function getStaffReport() {
//     const [employees, attendance, salaries] = await Promise.all([
//       request(`/staff-finance/employees?centerId=${centerId}`),
//       request(centerQuery("/staff-finance/attendance")),
//       request(`/staff-finance/salary?centerId=${centerId}`),
//     ]);

//     return { employees, attendance, salaries };
//   }

//   const requests = {
//     milk: () => request(centerQuery("/collections")),

//     inwardOutward: () => request(centerQuery("/inventory/milk/movements")),

//     feed: () => request(centerQuery("/feed/movements")),

//     milkPayment: getMilkPaymentReport,

//     feedPayment: () => request(centerQuery("/feed/movements")),

//     advance: getAdvanceReport,

//     staff: getStaffReport,

//     expenses: () => request(centerQuery("/staff-finance/expenses")),

//     cashbook: () => request(centerQuery("/staff-finance/cashbook")),

//     accounting: () => request(centerQuery("/accounting/journals")),

//     retail: () => request(centerQuery("/sales")),

//     dairy: async () => {
//       const [shipments, payments] = await Promise.all([
//         request(centerQuery("/dairy-companies/shipments")),
//         request(centerQuery("/dairy-companies/payments")),
//       ]);

//       return { shipments, payments };
//     },

//     delivery: () =>
//       request(
//         `/delivery/tasks?${new URLSearchParams({
//           centerId: String(centerId),
//           date: to,
//         }).toString()}`,
//       ),
//   };

//   async function getCenterReport(key) {
//     if (!centerId || centerId === "ALL") {
//       setCenterReportError("कृपया आधी एक विशिष्ट केंद्र निवडा.");
//       return;
//     }

//     if (!from || !to || from > to) {
//       setCenterReportError("कृपया योग्य From Date आणि To Date निवडा.");
//       return;
//     }

//     setActiveCenterReport(key);
//     setCenterReportData(null);
//     setCenterReportError("");
//     setCenterReportLoading(true);

//     try {
//       if (key === "complete") {
//         const keys = Object.keys(requests);

//         const results = await Promise.allSettled(
//           keys.map(async (name) => [name, await requests[name]()]),
//         );

//         const combined = {};
//         const failures = [];

//         results.forEach((result, index) => {
//           if (result.status === "fulfilled") {
//             combined[result.value[0]] = result.value[1];
//           } else {
//             failures.push(
//               `${keys[index]}: ${result.reason?.message || "लोड झाले नाही"}`,
//             );
//           }
//         });

//         setCenterReportData({ combined, failures });
//       } else {
//         if (!requests[key]) {
//           throw new Error("हा Report उपलब्ध नाही.");
//         }

//         setCenterReportData(await requests[key]());
//       }
//     } catch (err) {
//       console.error("CENTER REPORT ERROR:", key, err);
//       setCenterReportError(err.message || "Center Report मिळवताना त्रुटी आली.");
//     } finally {
//       setCenterReportLoading(false);
//     }
//   }

//   function dynamicRows(data) {
//     if (Array.isArray(data)) return data;

//     if (data && typeof data === "object") {
//       const arrays = Object.entries(data).filter(([, value]) =>
//         Array.isArray(value),
//       );

//       if (arrays.length === 1) return arrays[0][1];
//     }

//     return [];
//   }

//   function renderDynamicTable(title, data, emptyText) {
//     const rowsForTable = dynamicRows(data);

//     if (!rowsForTable.length) {
//       return (
//         <PanelTable
//           title={title}
//           rows={[]}
//           columns={[]}
//           emptyText={emptyText}
//         />
//       );
//     }

//     const keys = [
//       ...new Set(rowsForTable.flatMap((row) => Object.keys(row || {}))),
//     ];

//     const columns = keys.map((key) => ({
//       label: key
//         .replace(/([A-Z])/g, " $1")
//         .replace(/_/g, " ")
//         .replace(/^./, (c) => c.toUpperCase()),

//       render: (row) => {
//         const value = row[key];

//         if (value === null || value === undefined || value === "") {
//           return "-";
//         }

//         if (typeof value === "object") {
//           return JSON.stringify(value);
//         }

//         if (
//           typeof value === "number" &&
//           /(amount|price|rate|debit|credit|paid|balance|total|salary|expense)/i.test(
//             key,
//           )
//         ) {
//           return money(value);
//         }

//         return String(value);
//       },
//     }));

//     return (
//       <PanelTable
//         title={title}
//         rows={rowsForTable}
//         columns={columns}
//         emptyText={emptyText}
//       />
//     );
//   }

//   function exportCenterReport() {
//     if (!centerReportData) return;

//     const parts = centerReportData.combined || {
//       [activeCenterReport]: centerReportData,
//     };

//     const csvRows = [
//       ["DATTA DAIRY CENTER REPORT"],
//       ["Center", selectedCenter?.name || ""],
//       ["From", from, "To", to],
//     ];

//     Object.entries(parts).forEach(([name, value]) => {
//       csvRows.push([], [name.toUpperCase()]);

//       const sections = Array.isArray(value)
//         ? [[name, value]]
//         : Object.entries(value || {}).filter(([, list]) => Array.isArray(list));

//       if (!sections.length) {
//         csvRows.push(["No records"]);
//         return;
//       }

//       sections.forEach(([sectionName, list]) => {
//         csvRows.push([String(sectionName).toUpperCase()]);

//         if (!list.length) {
//           csvRows.push(["No records"]);
//           return;
//         }

//         const keys = [
//           ...new Set(list.flatMap((row) => Object.keys(row || {}))),
//         ];

//         csvRows.push(keys);

//         csvRows.push(
//           ...list.map((row) =>
//             keys.map((key) =>
//               row[key] != null && typeof row[key] === "object"
//                 ? JSON.stringify(row[key])
//                 : (row[key] ?? ""),
//             ),
//           ),
//         );
//       });
//     });

//     downloadCSV(
//       csvRows,
//       `center-${centerId}-${activeCenterReport}-${from}-to-${to}.csv`,
//     );
//   }

//   function exportFinancialCSV(data, name) {
//     const rows = getRows(data);

//     if (!rows.length) return;

//     const keys = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];

//     downloadCSV(
//       [
//         ["DATTA DAIRY", name],
//         ["Center", selectedCenter?.name || ""],
//         ["From", from, "To", to],
//         [],
//         keys,
//         ...rows.map((row) =>
//           keys.map((key) =>
//             row[key] != null && typeof row[key] === "object"
//               ? JSON.stringify(row[key])
//               : (row[key] ?? ""),
//           ),
//         ),
//       ],
//       `center-${centerId}-${name}-${from}-to-${to}.csv`,
//     );
//   }

//   function printMemberReport(elementId, title) {
//     const element = document.getElementById(elementId);

//     if (!element) {
//       setError("Print करण्यासाठी Report उपलब्ध नाही.");
//       return;
//     }

//     const printWindow = window.open("", "_blank", "width=1100,height=800");

//     if (!printWindow) {
//       setError("Print Window उघडले नाही. Browser मध्ये Pop-ups Allow करा.");
//       return;
//     }

//     printWindow.document.open();

//     printWindow.document.write(`
//       <!doctype html>
//       <html lang="mr">
//         <head>
//           <meta charset="UTF-8" />
//           <title>${title}</title>
//           <style>
//             * { box-sizing: border-box; }
//             body {
//               font-family: Arial, "Noto Sans Devanagari", sans-serif;
//               color: #222;
//               padding: 18px;
//             }
//             h1, .print-heading { text-align: center; }
//             .print-heading { margin-bottom: 18px; }
//             .section-title {
//               display: flex;
//               justify-content: space-between;
//               align-items: center;
//               margin: 12px 0;
//             }
//             .table-wrap { width: 100%; overflow: visible; }
//             table {
//               width: 100%;
//               border-collapse: collapse;
//               margin: 10px 0 22px;
//             }
//             th, td {
//               border: 1px solid #bbb;
//               padding: 7px;
//               font-size: 11px;
//               text-align: left;
//             }
//             th { background: #eee; }
//             .panel { margin-bottom: 18px; }
//             .report-actions { display: none !important; }
//             @page { size: A4 landscape; margin: 12mm; }
//           </style>
//         </head>
//         <body>
//           <h1>DATTA DAIRY</h1>
//           <div class="print-heading">
//             <strong>${title}</strong>
//             <p>${selectedCenter?.name || "Center"} | ${from} ते ${to}</p>
//           </div>
//           ${element.innerHTML}
//         </body>
//       </html>
//     `);

//     printWindow.document.close();
//     printWindow.focus();

//     window.setTimeout(() => {
//       if (!printWindow.closed) {
//         printWindow.focus();
//         printWindow.print();
//       }
//     }, 500);
//   }

//   function renderOneReport(name, value) {
//     const button = centerReportButtons.find((item) => item.key === name);

//     const title = button?.label || name;

//     if (name === "milk") {
//       return <EntryTable rows={Array.isArray(value) ? value : []} />;
//     }

//     if (name === "feed") {
//       return <FeedTable rows={Array.isArray(value) ? value : []} />;
//     }
//     if (name === "milkPayment") {
//       return (
//         <PanelTable
//           title="Milk Payment / सभासद दूध पेमेंट"
//           rows={Array.isArray(value) ? value : []}
//           emptyText="Milk Payment नोंदी उपलब्ध नाहीत."
//           columns={[
//             {
//               label: "सभासद क्रमांक",
//               key: "memberCode",
//             },
//             {
//               label: "सभासद नाव",
//               key: "memberName",
//             },
//             {
//               label: "दूध बिल",
//               render: (row) => money(row.milkBill),
//             },
//             {
//               label: "पशुखाद्य बाकी",
//               render: (row) => money(row.feedOutstandingBalance),
//             },
//             {
//               label: "पशुखाद्य कपात",
//               render: (row) => money(row.feedDeduction),
//             },
//             {
//               label: "कपातीनंतर Feed बाकी",
//               render: (row) => money(row.remainingFeedBalance),
//             },
//             {
//               label: "Advance कपात",
//               render: (row) => money(row.advanceDeduction),
//             },
//             {
//               label: "Advance बाकी",
//               render: (row) => money(row.advanceOutstandingBalance),
//             },
//             {
//               label: "निव्वळ देय",
//               render: (row) => money(row.netPayable),
//             },
//             {
//               label: "प्रत्यक्ष भरले",
//               render: (row) => money(row.paidAmount),
//             },
//             {
//               label: "पेमेंट बाकी",
//               render: (row) => money(row.balanceAmount),
//             },
//             {
//               label: "पेमेंट स्थिती",
//               key: "paymentStatus",
//             },
//             {
//               label: "Settlement",
//               key: "status",
//             },
//           ]}
//         />
//       );
//     }
//     // if (name === "milkPayment") {
//     //   return (
//     //     <PanelTable
//     //       title="Milk Payment / सभासद दूध पेमेंट"
//     //       rows={Array.isArray(value) ? value : []}
//     //       emptyText="Milk Payment नोंदी उपलब्ध नाहीत."
//     //       columns={[
//     //         {
//     //           label: "सभासद क्रमांक",
//     //           key: "memberCode",
//     //         },
//     //         {
//     //           label: "सभासद नाव",
//     //           key: "memberName",
//     //         },
//     //         {
//     //           label: "एकूण दूध बिल",
//     //           render: (row) => money(row.milkBill),
//     //         },
//     //         {
//     //           label: "एकूण पशुखाद्य  बाकी",
//     //           render: (row) => money(row.balanceAmount),
//     //         },
//     //         {
//     //           label: "पशुखाद्य कपात",
//     //           render: (row) => money(row.feedDeduction),
//     //         },
//     //         {
//     //           label: "Advance कपात",
//     //           render: (row) => money(row.advanceDeduction),
//     //         },

//     //         {
//     //           label: "पशुखाद्य बाकी",
//     //           render: (row) => money(row.feedOutstandingBalance),
//     //         },
//     //         {
//     //           label: "Advance बाकी",
//     //           render: (row) => money(row.advanceOutstandingBalance),
//     //         },
//     //         {
//     //           label: "निव्वळ देय",
//     //           render: (row) => money(row.netPayable),
//     //         },

//     //         {
//     //           label: "पेमेंट स्थिती",
//     //           key: "paymentStatus",
//     //         },
//     //         {
//     //           label: "Settlement",
//     //           key: "status",
//     //         },
//     //       ]}
//     //     />
//     //   );
//     // }

//     if (name === "feedPayment") {
//       return <FeedTable rows={Array.isArray(value) ? value : []} />;
//     }

//     if (name === "advance") {
//       return (
//         <PanelTable
//           title="Advance Ledger / सभासद Advance खाते"
//           rows={Array.isArray(value) ? value : []}
//           emptyText="Advance व्यवहार उपलब्ध नाहीत."
//           columns={[
//             { label: "दिनांक", key: "transactionDate" },
//             { label: "सभासद क्रमांक", key: "memberCode" },
//             { label: "सभासद नाव", key: "memberName" },
//             { label: "व्यवहार", key: "transactionType" },
//             {
//               label: "रक्कम",
//               render: (row) => money(row.amount),
//             },
//             { label: "तपशील", key: "note" },
//           ]}
//         />
//       );
//     }

//     if (name === "staff") {
//       return (
//         <>
//           {renderDynamicTable("Employees", value?.employees)}
//           {renderDynamicTable("Attendance", value?.attendance)}
//           {renderDynamicTable("Salary", value?.salaries)}
//         </>
//       );
//     }

//     if (name === "dairy") {
//       return (
//         <>
//           {renderDynamicTable("Dairy Company Shipments", value?.shipments)}
//           {renderDynamicTable("Dairy Company Payments", value?.payments)}
//         </>
//       );
//     }

//     if (name === "retail") {
//       const retailRows = Array.isArray(value)
//         ? value.filter(
//             (row) =>
//               row.saleType === "RETAIL" && row.deliveryMode === "COUNTER",
//           )
//         : [];

//       return renderDynamicTable("Retail Milk Sales", retailRows);
//     }

//     return <FinancialReportTable title={title} data={value} />;
//   }

//   return (
//     <div className="reports-page">
//       <PageTitle
//         title={t.reports}
//         desc={`${selectedCenter?.name || "Center"} · Reports / अहवाल`}
//       />

//       <div className="stats-grid">
//         <Stat
//           icon={Droplets}
//           label="Current Month Milk"
//           value={`${number(total)} L`}
//         />
//         <Stat
//           icon={IndianRupee}
//           label="Current Month Amount"
//           value={money(amount)}
//         />
//         <Stat
//           icon={ClipboardList}
//           label="Collection Entries"
//           value={rows.length}
//         />
//       </div>

//       <section className="panel">
//         <div className="section-title">
//           <div>
//             <h2>Center-wise Detailed Reports / केंद्रनिहाय सविस्तर अहवाल</h2>
//             <p>प्रत्येक बटनावर क्लिक करून त्या विभागाचा स्वतंत्र अहवाल पाहा.</p>
//           </div>
//         </div>

//         <div className="form-grid" style={{ marginBottom: 16 }}>
//           <label>
//             <span>From Date</span>
//             <input
//               type="date"
//               value={from}
//               onChange={(event) => setFrom(event.target.value)}
//             />
//           </label>

//           <label>
//             <span>To Date</span>
//             <input
//               type="date"
//               value={to}
//               onChange={(event) => setTo(event.target.value)}
//             />
//           </label>
//         </div>

//         <div className="reports-quick-filters">
//           <button
//             type="button"
//             onClick={() => {
//               setFrom(startOfMonth());
//               setTo(today());
//             }}
//           >
//             हा महिना
//           </button>

//           <button
//             type="button"
//             onClick={() => {
//               const d = new Date();
//               d.setDate(d.getDate() - 7);
//               setFrom(d.toISOString().slice(0, 10));
//               setTo(today());
//             }}
//           >
//             मागील 7 दिवस
//           </button>

//           <button
//             type="button"
//             onClick={() => {
//               const d = new Date();
//               d.setDate(d.getDate() - 30);
//               setFrom(d.toISOString().slice(0, 10));
//               setTo(today());
//             }}
//           >
//             मागील 30 दिवस
//           </button>
//         </div>

//         <div className="report-category-grid">
//           {[
//             {
//               key: "milk",
//               label: "Milk",
//               desc: "Collection · Retail · Company",
//               icon: Droplets,
//             },
//             {
//               key: "feed",
//               label: "Cattle Feed",
//               desc: "Stock · Member Sales",
//               icon: Wheat,
//             },
//             {
//               key: "payments",
//               label: "Payments",
//               desc: "Members · Employees · Feed",
//               icon: Wallet,
//             },
//             {
//               key: "finance",
//               label: "Finance",
//               desc: "Expenses · Cashbook · Accounts",
//               icon: Banknote,
//             },
//             {
//               key: "all",
//               label: "All Reports",
//               desc: "Complete center report",
//               icon: Package,
//             },
//           ].map((category) => {
//             const Icon = category.icon;

//             return (
//               <button
//                 key={category.key}
//                 type="button"
//                 className={
//                   reportCategory === category.key
//                     ? "report-category active"
//                     : "report-category"
//                 }
//                 onClick={() => setReportCategory(category.key)}
//               >
//                 <Icon size={22} />
//                 <strong>{category.label}</strong>
//                 <small>{category.desc}</small>
//               </button>
//             );
//           })}
//         </div>

//         <div className="report-subbutton-grid">
//           {centerReportButtons
//             .filter((item) => {
//               const groups = {
//                 milk: ["milk", "retail", "dairy", "delivery"],
//                 feed: ["feed", "feedPayment"],
//                 payments: ["milkPayment", "staff", "advance", "feedPayment"],
//                 finance: ["expenses", "cashbook", "accounting"],
//                 operations: ["inwardOutward"],
//                 all: ["complete"],
//               };

//               return (groups[reportCategory] || []).includes(item.key);
//             })
//             .map((item) => {
//               const Icon = item.icon;

//               return (
//                 <button
//                   key={item.key}
//                   type="button"
//                   className={
//                     activeCenterReport === item.key
//                       ? "primary-btn"
//                       : "secondary-btn report-subbutton"
//                   }
//                   onClick={() => getCenterReport(item.key)}
//                   disabled={centerReportLoading}
//                 >
//                   <Icon size={18} />
//                   <span>{item.label}</span>
//                   <small>{item.desc}</small>
//                 </button>
//               );
//             })}
//         </div>

//         {centerReportLoading && (
//           <div className="notice" style={{ marginTop: 14 }}>
//             <RefreshCw size={16} /> Report Loading...
//           </div>
//         )}

//         {centerReportError && (
//           <div className="notice error" style={{ marginTop: 14 }}>
//             {centerReportError}
//           </div>
//         )}

//         {centerReportData && !centerReportLoading && (
//           <div id="center-detailed-report" style={{ marginTop: 18 }}>
//             <div className="section-title">
//               <div>
//                 <h2>
//                   {centerReportButtons.find(
//                     (item) => item.key === activeCenterReport,
//                   )?.label || "Center Report"}
//                 </h2>
//                 <p>
//                   {selectedCenter?.name || "Center"} · {from} ते {to}
//                 </p>
//               </div>

//               <div
//                 className="report-actions"
//                 style={{
//                   display: "flex",
//                   gap: 8,
//                   flexWrap: "wrap",
//                 }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     activeCenterReport === "complete"
//                       ? exportCenterReport()
//                       : exportFinancialCSV(centerReportData, activeCenterReport)
//                   }
//                 >
//                   <Download size={16} /> CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "center-detailed-report",
//                       "DATTA DAIRY Center Report",
//                     )
//                   }
//                 >
//                   <Printer size={16} /> Print / PDF
//                 </button>
//               </div>
//             </div>

//             {centerReportData.combined ? (
//               <>
//                 {centerReportData.failures?.length > 0 && (
//                   <div className="notice" style={{ marginBottom: 12 }}>
//                     काही विभागांचे API उपलब्ध नाहीत:{" "}
//                     {centerReportData.failures.join(" | ")}
//                   </div>
//                 )}

//                 {Object.entries(centerReportData.combined).map(
//                   ([name, value]) => (
//                     <div key={name} style={{ marginTop: 16 }}>
//                       {renderOneReport(name, value)}
//                     </div>
//                   ),
//                 )}
//               </>
//             ) : (
//               renderOneReport(activeCenterReport, centerReportData)
//             )}
//           </div>
//         )}
//       </section>

//       <section className="panel">
//         <div className="section-title">
//           <h2>सभासदनिहाय अहवाल / Member-wise Report</h2>
//         </div>

//         <form onSubmit={loadMemberReport}>
//           <div className="form-grid">
//             <label>
//               <span>सभासद क्रमांक / Member Code</span>
//               <input
//                 type="text"
//                 value={memberCode}
//                 onChange={(event) => setMemberCode(event.target.value)}
//                 placeholder="सभासद क्रमांक टाका"
//               />
//             </label>

//             <label>
//               <span>पासून दिनांक / From Date</span>
//               <input
//                 type="date"
//                 value={from}
//                 onChange={(event) => setFrom(event.target.value)}
//                 required
//               />
//             </label>

//             <label>
//               <span>पर्यंत दिनांक / To Date</span>
//               <input
//                 type="date"
//                 value={to}
//                 onChange={(event) => setTo(event.target.value)}
//                 required
//               />
//             </label>
//           </div>

//           <div className="section-title" style={{ marginTop: 16 }}>
//             <button type="submit" className="primary-btn" disabled={loading}>
//               {loading ? (
//                 <>
//                   <RefreshCw size={16} /> Report Loading...
//                 </>
//               ) : (
//                 <>
//                   <Search size={16} /> Report पहा
//                 </>
//               )}
//             </button>

//             <button
//               type="button"
//               className="text-btn"
//               onClick={() => {
//                 setMemberCode("");
//                 setReport(null);
//                 setError("");
//                 setFrom(startOfMonth());
//                 setTo(today());
//               }}
//             >
//               Reset
//             </button>
//           </div>
//         </form>

//         {error && (
//           <div className="notice error" style={{ marginTop: 16 }}>
//             {error}
//           </div>
//         )}
//       </section>

//       {report && (
//         <>
//           <section className="panel">
//             <div className="section-title">
//               <div>
//                 <h2>
//                   {report.member?.fullName || "सभासद"} (
//                   {report.member?.memberCode || memberCode})
//                 </h2>

//                 <p>
//                   मोबाईल: {report.member?.mobile || "-"} · गाव:{" "}
//                   {report.member?.village || "-"} · दूध प्रकार:{" "}
//                   {report.member?.milkType || "-"}
//                 </p>

//                 <p>
//                   कालावधी: {report.from} ते {report.to}
//                 </p>
//               </div>
//             </div>
//           </section>

//           <div className="notice" style={{ marginBottom: 16 }}>
//             {settlementStatus}
//           </div>

//           <div className="stats-grid">
//             <Stat
//               icon={Droplets}
//               label="एकूण दूध"
//               value={`${number(summary.totalMilkLitres)} L`}
//             />

//             <Stat
//               icon={IndianRupee}
//               label="दूध बिलाची एकूण रक्कम"
//               value={money(milkGrossAmount)}
//             />

//             <Stat
//               icon={Wheat}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष पशुखाद्य कपात"
//                   : "प्रस्तावित पशुखाद्य कपात"
//               }
//               value={money(feedDeduction)}
//             />

//             <Stat
//               icon={Wallet}
//               label="Advance कपात"
//               value={money(advanceDeduction)}
//             />

//             <Stat
//               icon={IndianRupee}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष निव्वळ देय"
//                   : "प्रस्तावित निव्वळ देय"
//               }
//               value={money(netPayable)}
//             />

//             <Stat
//               icon={IndianRupee}
//               label="सभासदाला प्रत्यक्ष दिले"
//               value={money(actualPaidAmount)}
//             />

//             <Stat
//               icon={Wallet}
//               label="सभासद पेमेंट बाकी"
//               value={money(actualBalanceAmount)}
//             />

//             <Stat
//               icon={ClipboardList}
//               label="पशुखाद्य बाकी"
//               value={money(feedOutstandingBalance)}
//             />

//             <Stat
//               icon={Wheat}
//               label={
//                 hasFinalizedSettlement
//                   ? "प्रत्यक्ष Feed बाकी"
//                   : "कपातीनंतरची अपेक्षित Feed बाकी"
//               }
//               value={money(remainingFeedBalance)}
//             />

//             <Stat
//               icon={Wallet}
//               label="Advance Outstanding / Advance बाकी"
//               value={money(advanceOutstandingBalance)}
//             />
//           </div>

//           <div className="stats-grid">
//             <Stat
//               icon={ClipboardList}
//               label="दूध नोंदी"
//               value={summary.milkCollectionCount || 0}
//             />

//             <Stat
//               icon={Wheat}
//               label="पशुखाद्य व्यवहार"
//               value={summary.feedInvoiceCount || 0}
//             />

//             <Stat
//               icon={IndianRupee}
//               label="रोख भरलेली रक्कम"
//               value={money(feedCashPaid)}
//             />

//             <Stat
//               icon={Wallet}
//               label="दूध बिलातून कपात"
//               value={money(feedDeduction)}
//             />
//           </div>

//           <section className="panel" id="member-milk-report">
//             <div className="section-title">
//               <h2>Member Milk Report / सभासद दूध अहवाल</h2>

//               <div
//                 className="report-actions"
//                 style={{
//                   display: "flex",
//                   gap: 8,
//                   flexWrap: "wrap",
//                 }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportMemberCSV}
//                   disabled={!report.milkCollections?.length}
//                 >
//                   <Download size={16} /> Milk CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "member-milk-report",
//                       "Member Milk Report",
//                     )
//                   }
//                   disabled={!report.milkCollections?.length}
//                 >
//                   <Printer size={16} /> Milk Print / PDF
//                 </button>
//               </div>
//             </div>

//             <EntryTable rows={report.milkCollections || []} />
//           </section>

//           <section className="panel" id="member-feed-report">
//             <div className="section-title">
//               <h2>Member Cattle Feed Report / सभासद पशुखाद्य अहवाल</h2>

//               <div
//                 className="report-actions"
//                 style={{
//                   display: "flex",
//                   gap: 8,
//                   flexWrap: "wrap",
//                 }}
//               >
//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={exportFeedCSV}
//                   disabled={
//                     !report.feedSales?.length &&
//                     !report.feedTransactions?.length
//                   }
//                 >
//                   <Download size={16} /> Feed CSV Download
//                 </button>

//                 <button
//                   type="button"
//                   className="text-btn"
//                   onClick={() =>
//                     printMemberReport(
//                       "member-feed-report",
//                       "Member Cattle Feed Report",
//                     )
//                   }
//                   disabled={
//                     !report.feedSales?.length &&
//                     !report.feedTransactions?.length
//                   }
//                 >
//                   <Printer size={16} /> Feed Print / PDF
//                 </button>
//               </div>
//             </div>

//             <FeedTable rows={report.feedSales || []} />
//             <TransactionTable rows={report.feedTransactions || []} />
//           </section>

//           <SettlementTable rows={report.settlements || []} />
//         </>
//       )}
//     </div>
//   );
// }
