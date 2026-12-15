import { useEffect, useMemo, useState } from "react";
import { Wallet, IndianRupee, History, RefreshCw, PlusCircle } from "lucide-react";
import { Field, PageTitle, Empty } from "../Shared.jsx";
import { money, request, today } from "../../utils.js";

const transactionLabels = {
  ADVANCE_GIVEN: "Advance दिले",
  CASH_RECOVERY: "Cash Recovery",
  MILK_SETTLEMENT_DEDUCTION: "दूध बिलातून कपात",
  ADJUSTMENT_DEBIT: "Adjustment Debit",
  ADJUSTMENT_CREDIT: "Adjustment Credit",
};

export function MemberAdvance({ centerId, members = [], notify }) {
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [transactionDate, setTransactionDate] = useState(today());
  const [note, setNote] = useState("");
  const [mode, setMode] = useState("give");

  const [balance, setBalance] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedMember = useMemo(
    () => members.find((m) => String(m.id) === String(memberId)),
    [members, memberId],
  );

  const loadMemberData = async (id = memberId) => {
    if (!centerId || centerId === "ALL" || !id) {
      setBalance(null);
      setTransactions([]);
      return;
    }

    setLoading(true);

    try {
      const [balanceData, transactionData] = await Promise.all([
        request(
          `/advances/balance?centerId=${centerId}&memberId=${id}`,
        ),
        request(
          `/advances/transactions?centerId=${centerId}&memberId=${id}`,
        ),
      ]);

      setBalance(balanceData);
      setTransactions(transactionData || []);
    } catch (error) {
      setBalance(null);
      setTransactions([]);
      notify?.(error.message || "Advance data load failed", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMemberId("");
    setBalance(null);
    setTransactions([]);
    setAmount("");
    setNote("");
  }, [centerId]);

  useEffect(() => {
    if (memberId && centerId && centerId !== "ALL") {
      loadMemberData(memberId);
    } else {
      setBalance(null);
      setTransactions([]);
    }
  }, [memberId, centerId]);

  const submit = async (e) => {
    e.preventDefault();

    if (!centerId || centerId === "ALL") {
      notify?.("कृपया एक केंद्र निवडा.", "error");
      return;
    }

    if (!memberId) {
      notify?.("कृपया सभासद निवडा.", "error");
      return;
    }

    const parsedAmount = Number(amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      notify?.("रक्कम शून्यापेक्षा जास्त असावी.", "error");
      return;
    }

    if (
      mode === "recover" &&
      parsedAmount > Number(balance?.outstandingBalance || 0)
    ) {
      notify?.("Recovery रक्कम बाकी advance पेक्षा जास्त असू शकत नाही.", "error");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        centerId: Number(centerId),
        memberId: Number(memberId),
        amount: parsedAmount,
        transactionDate: transactionDate || today(),
        note: note.trim(),
      };

      const result = await request(
        mode === "give" ? "/advances/give" : "/advances/recover",
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      notify?.(result?.message || "Transaction saved successfully");

      setAmount("");
      setNote("");

      await loadMemberData(memberId);
    } catch (error) {
      notify?.(error.message || "Transaction failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const outstanding = Number(balance?.outstandingBalance || 0);

  const totalGiven = transactions
    .filter((row) => row.transactionType === "ADVANCE_GIVEN")
    .reduce((sum, row) => sum + Number(row.amount || 0), 0);

  const totalRecovered = transactions
    .filter((row) =>
      [
        "CASH_RECOVERY",
        "MILK_SETTLEMENT_DEDUCTION",
        "ADJUSTMENT_CREDIT",
      ].includes(row.transactionType),
    )
    .reduce((sum, row) => sum + Number(row.amount || 0), 0);

  return (
    <div className="page-stack">
      <PageTitle
        title="सभासद Advance / आगाऊ रक्कम"
        desc="सभासदाला आगाऊ रक्कम द्या, Cash Recovery नोंदवा आणि बाकी तपासा."
      />

      {centerId === "ALL" ? (
        <div className="notice error">
          कृपया वरच्या Center Selector मधून एक केंद्र निवडा.
        </div>
      ) : !centerId ? (
        <Empty>कृपया केंद्र निवडा.</Empty>
      ) : (
        <>
          <div className="panel">
            <div className="panel-header">
              <h3>सभासद निवडा</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => loadMemberData()}
                disabled={!memberId || loading}
                title="Refresh"
              >
                <RefreshCw size={17} />
              </button>
            </div>

            <Field label="सभासद">
              <select
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
              >
                <option value="">सभासद निवडा</option>

                {members
                  .filter((m) => m.active !== false && m.isActive !== false)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.memberCode || m.code || m.id} -{" "}
                      {m.fullName || m.name}
                    </option>
                  ))}
              </select>
            </Field>

            {selectedMember && (
              <div className="muted" style={{ marginTop: 8 }}>
                {selectedMember.mobile || selectedMember.phone || ""}
              </div>
            )}
          </div>

          {memberId && (
            <>
              <div className="stats-grid">
                <article className="stat-card">
                  <div className="stat-icon">
                    <Wallet size={20} />
                  </div>
                  <div className="stat-label">Advance बाकी</div>
                  <div className="stat-value">{money(outstanding)}</div>
                </article>

                <article className="stat-card">
                  <div className="stat-icon">
                    <PlusCircle size={20} />
                  </div>
                  <div className="stat-label">एकूण Advance दिले</div>
                  <div className="stat-value">{money(totalGiven)}</div>
                </article>

                <article className="stat-card">
                  <div className="stat-icon">
                    <IndianRupee size={20} />
                  </div>
                  <div className="stat-label">एकूण Recovery</div>
                  <div className="stat-value">{money(totalRecovered)}</div>
                </article>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3>Advance व्यवहार</h3>
                </div>

                <div className="tabs" style={{ marginBottom: 16 }}>
                  <button
                    type="button"
                    className={`tab ${mode === "give" ? "active" : ""}`}
                    onClick={() => setMode("give")}
                  >
                    Advance द्या
                  </button>

                  <button
                    type="button"
                    className={`tab ${mode === "recover" ? "active" : ""}`}
                    onClick={() => setMode("recover")}
                  >
                    Cash Recovery
                  </button>
                </div>

                <form onSubmit={submit}>
                  <div className="form-grid">
                    <Field label="रक्कम (₹)">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="रक्कम"
                        required
                      />
                    </Field>

                    <Field label="दिनांक">
                      <input
                        type="date"
                        value={transactionDate}
                        onChange={(e) => setTransactionDate(e.target.value)}
                        required
                      />
                    </Field>

                    <Field label="Note / कारण">
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Advance कारण किंवा नोंद"
                      />
                    </Field>
                  </div>

                  {mode === "recover" && (
                    <div className="muted" style={{ margin: "10px 0" }}>
                      <b>Recovery साठी उपलब्ध बाकी:</b> {money(outstanding)}
                    </div>
                  )}

                  <button
                    className="primary-btn"
                    type="submit"
                    disabled={
                      saving ||
                      loading ||
                      !amount ||
                      (mode === "recover" && outstanding <= 0)
                    }
                  >
                    {saving
                      ? "जतन होत आहे..."
                      : mode === "give"
                        ? "Advance जतन करा"
                        : "Recovery जतन करा"}
                  </button>
                </form>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h3>
                    <History size={18} /> Advance Ledger / व्यवहार इतिहास
                  </h3>
                </div>

                {loading ? (
                  <Empty>Loading transactions...</Empty>
                ) : transactions.length === 0 ? (
                  <Empty>या सभासदाचे Advance व्यवहार उपलब्ध नाहीत.</Empty>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>दिनांक</th>
                          <th>व्यवहार</th>
                          <th>रक्कम</th>
                          <th>Note</th>
                        </tr>
                      </thead>

                      <tbody>
                        {[...transactions]
                          .sort(
                            (a, b) =>
                              String(b.transactionDate || "").localeCompare(
                                String(a.transactionDate || ""),
                              ) || Number(b.id || 0) - Number(a.id || 0),
                          )
                          .map((row) => (
                            <tr key={row.id}>
                              <td>{row.transactionDate || "-"}</td>
                              <td>
                                {transactionLabels[row.transactionType] ||
                                  row.transactionType}
                              </td>
                              <td>{money(row.amount)}</td>
                              <td>{row.note || "-"}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}