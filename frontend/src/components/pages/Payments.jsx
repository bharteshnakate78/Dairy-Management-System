import { useMemo, useState } from "react";
import { Field, PageTitle } from "../Shared.jsx";
import { money, number, request, today } from "../../utils.js";

export function Payments({ t, centerId, selectedCenter, notify }) {
  const [from, setFrom] = useState(() => {
    const d = new Date();
    const day = d.getDate();

    return day <= 10
      ? `${today().slice(0, 8)}01`
      : day <= 20
        ? `${today().slice(0, 8)}11`
        : `${today().slice(0, 8)}21`;
  });

  const [to, setTo] = useState(() => {
    const d = new Date();
    const day = d.getDate();

    const endDay =
      day <= 10
        ? 10
        : day <= 20
          ? 20
          : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

    return `${today().slice(0, 8)}${String(endDay).padStart(2, "0")}`;
  });

  const [preview, setPreview] = useState(null);
  const [advanceDeductions, setAdvanceDeductions] = useState({});
  const [busy, setBusy] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  async function loadPreview() {
    if (!centerId || centerId === "ALL") {
      return notify("Settlement preview requires one specific center", "error");
    }

    if (!from || !to || to < from) {
      return notify("Please select a valid settlement period", "error");
    }

    setBusy(true);

    try {
      const result = await request(
        `/settlements/preview?centerId=${centerId}&from=${from}&to=${to}`,
      );

      setPreview(result);
      setAdvanceDeductions({});

      if (!result.members?.length) {
        notify("No milk collection records found for this period", "error");
      }
    } catch (e) {
      setPreview(null);
      setAdvanceDeductions({});
      notify(e.message || "Failed to load settlement preview", "error");
    } finally {
      setBusy(false);
    }
  }

  // Keep the raw input while typing.
  // Allow only numbers with up to two decimal places.
  function updateAdvanceDeduction(member, value) {
    const memberId = String(member.memberId);

    if (value !== "" && !/^\d*\.?\d{0,2}$/.test(value)) {
      return;
    }

    setAdvanceDeductions((previous) => ({
      ...previous,
      [memberId]: value,
    }));
  }

  // Feed deduction is automatic and happens first.
  // Manual advance deduction is calculated only after feed deduction.
  function getMemberValues(member) {
    const gross = Math.max(0, Number(member.grossAmount || 0));

    const feedOutstanding = Math.max(
      0,
      Number(member.feedOutstandingBalance || 0),
    );

    const feedDeduction = Math.min(gross, feedOutstanding);

    const remainingAfterFeed = Math.max(0, gross - feedDeduction);

    const advanceOutstanding = Math.max(
      0,
      Number(member.advanceOutstandingBalance || 0),
    );

    const rawAdvance = advanceDeductions[String(member.memberId)];

    const requestedAdvance =
      rawAdvance === "" || rawAdvance === undefined
        ? 0
        : Math.max(0, Number(rawAdvance || 0));

    const maximumAdvance = Math.min(remainingAfterFeed, advanceOutstanding);

    // Displayed calculation is safely capped.
    // Finalize separately validates the raw entered value.
    const advanceDeduction = Math.min(requestedAdvance, maximumAdvance);

    const netPayable = Math.max(0, remainingAfterFeed - advanceDeduction);

    return {
      gross,
      feedOutstanding,
      feedDeduction,
      remainingAfterFeed,
      advanceOutstanding,
      maximumAdvance,
      requestedAdvance,
      advanceDeduction,
      netPayable,
      remainingFeed: Math.max(0, feedOutstanding - feedDeduction),
      remainingAdvance: Math.max(0, advanceOutstanding - advanceDeduction),
      hasInvalidAdvance:
        rawAdvance !== "" &&
        rawAdvance !== undefined &&
        (!Number.isFinite(Number(rawAdvance)) ||
          Number(rawAdvance) < 0 ||
          Number(rawAdvance) > maximumAdvance),
    };
  }

  const totals = useMemo(() => {
    const members = preview?.members || [];

    return members.reduce(
      (result, member) => {
        const values = getMemberValues(member);

        result.litres += Number(member.litres || 0);
        result.gross += values.gross;
        result.feed += values.feedDeduction;
        result.advance += values.advanceDeduction;
        result.net += values.netPayable;

        return result;
      },
      {
        litres: 0,
        gross: 0,
        feed: 0,
        advance: 0,
        net: 0,
      },
    );
  }, [preview, advanceDeductions]);

  async function finalize() {
    if (!preview || !preview.members?.length) {
      return notify("Please calculate settlement preview first", "error");
    }

    if (!centerId || centerId === "ALL") {
      return notify("Settlement requires one specific center", "error");
    }

    if (busy || finalizing) {
      return;
    }

    // Prevent duplicate settlement.
    if (preview.alreadyFinalized) {
      return notify("This settlement period is already finalized.", "error");
    }

    // Validate every manually entered advance deduction.
    const invalidMember = preview.members.find((member) => {
      const values = getMemberValues(member);
      return values.hasInvalidAdvance;
    });

    if (invalidMember) {
      return notify(
        `Advance deduction for ${invalidMember.memberName} cannot exceed ${money(
          getMemberValues(invalidMember).maximumAdvance,
        )}.`,
        "error",
      );
    }

    // Verify frontend feed calculation against backend preview.
    const backendMismatch = preview.members.find((member) => {
      const values = getMemberValues(member);

      return (
        Math.abs(Number(member.feedDeduction || 0) - values.feedDeduction) >
        0.01
      );
    });

    if (backendMismatch) {
      return notify(
        `Feed deduction mismatch for ${backendMismatch.memberName}. Please refresh preview and check backend calculation.`,
        "error",
      );
    }

    const confirmed = window.confirm(
      `Finalize settlement for ${from} to ${to}?\n\n` +
        `Gross Amount: ${money(totals.gross)}\n` +
        `Feed Deduction: ${money(totals.feed)}\n` +
        `Advance Deduction: ${money(totals.advance)}\n` +
        `Net Payable: ${money(totals.net)}\n\n` +
        "This action cannot be repeated.",
    );

    if (!confirmed) {
      return;
    }

    setFinalizing(true);

    try {
      const deductions = {};

      for (const member of preview.members) {
        const rawAmount = advanceDeductions[String(member.memberId)];

        const amount =
          rawAmount === "" || rawAmount === undefined ? 0 : Number(rawAmount);

        if (amount > 0) {
          deductions[String(member.memberId)] = amount;
        }
      }

      const result = await request("/settlements/finalize", {
        method: "POST",
        body: JSON.stringify({
          centerId: Number(centerId),
          from,
          to,
          advanceDeductions: deductions,
        }),
      });

      notify(
        `${result.message || "Settlement finalized successfully"} · Net Payable: ${money(
          result.netPayable ?? totals.net,
        )}`,
        "success",
      );

      setAdvanceDeductions({});

      // Reload preview so the backend can report finalized status.
      await loadPreview();
    } catch (e) {
      console.error("SETTLEMENT FINALIZE ERROR:", e);

      notify(e.message || "Failed to finalize settlement", "error");
    } finally {
      setFinalizing(false);
    }
  }

  return (
    <>
      <PageTitle
        title={t.payments}
        desc="10-day settlement cycle · 1–10, 11–20, 21–month end"
      />

      <section className="panel">
        <h2>Settlement Preview</h2>

        <p className="muted">
          {selectedCenter?.name || "Select a center"} · Preview is not a payment
          transfer.
        </p>

        <div className="form-grid">
          <Field label="Period From">
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPreview(null);
                setAdvanceDeductions({});
              }}
            />
          </Field>

          <Field label="Period To">
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPreview(null);
                setAdvanceDeductions({});
              }}
            />
          </Field>

          <button
            className="primary-btn"
            onClick={loadPreview}
            disabled={busy || finalizing}
          >
            {busy ? "Loading…" : "Calculate Preview"}
          </button>
        </div>

        {preview && (
          <>
            {preview.alreadyFinalized && (
              <p
                className="muted"
                style={{
                  color: "var(--danger, #dc2626)",
                  fontWeight: 600,
                  marginTop: "14px",
                }}
              >
                This settlement period is already finalized. You cannot finalize
                it again.
              </p>
            )}

            {preview.members?.length > 0 ? (
              <>
                <div className="settlement-result">
                  <div>
                    <small>Total Members</small>
                    <b>{preview.memberCount ?? preview.members.length}</b>
                  </div>

                  <div>
                    <small>Total Litres</small>
                    <b>{number(totals.litres)} L</b>
                  </div>

                  <div>
                    <small>Gross Amount</small>
                    <b>{money(totals.gross)}</b>
                  </div>

                  <div>
                    <small>Feed Deduction</small>
                    <b>{money(totals.feed)}</b>
                  </div>

                  <div>
                    <small>Advance Deduction</small>
                    <b>{money(totals.advance)}</b>
                  </div>

                  <div>
                    <small>Net Payable</small>
                    <b>{money(totals.net)}</b>
                  </div>
                </div>

                <h3>Member-wise Settlement</h3>

                <div
                  style={{
                    display: "grid",
                    gap: "16px",
                    marginTop: "16px",
                  }}
                >
                  {preview.members.map((member) => {
                    const values = getMemberValues(member);

                    return (
                      <article
                        key={member.memberId}
                        className="panel"
                        style={{
                          margin: 0,
                          border: "1px solid var(--border, #ddd)",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "10px",
                          }}
                        >
                          <div>
                            <h3 style={{ margin: 0 }}>{member.memberName}</h3>

                            <small className="muted">
                              Member Code: {member.memberCode}
                            </small>
                          </div>

                          <div>
                            <small className="muted">Milk Quantity</small>
                            <h3 style={{ margin: 0 }}>
                              {number(member.litres)} L
                            </h3>
                          </div>
                        </div>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "repeat(auto-fit, minmax(140px, 1fr))",
                            gap: "12px",
                            marginTop: "18px",
                          }}
                        >
                          <div>
                            <small className="muted">Gross Milk Amount</small>
                            <b style={{ display: "block" }}>
                              {money(values.gross)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">Feed Outstanding</small>
                            <b style={{ display: "block" }}>
                              {money(values.feedOutstanding)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">Feed Deduction</small>
                            <b style={{ display: "block" }}>
                              {money(values.feedDeduction)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">
                              Remaining After Feed
                            </small>
                            <b style={{ display: "block" }}>
                              {money(values.remainingAfterFeed)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">Advance Outstanding</small>
                            <b style={{ display: "block" }}>
                              {money(values.advanceOutstanding)}
                            </b>
                          </div>
                        </div>

                        <div
                          style={{
                            marginTop: "18px",
                            maxWidth: "360px",
                          }}
                        >
                          <Field label="Manual Advance Deduction">
                            <input
                              type="number"
                              min="0"
                              max={values.maximumAdvance}
                              step="0.01"
                              placeholder="Enter deduction amount"
                              value={
                                advanceDeductions[String(member.memberId)] ?? ""
                              }
                              disabled={preview.alreadyFinalized || finalizing}
                              onChange={(e) =>
                                updateAdvanceDeduction(member, e.target.value)
                              }
                            />
                          </Field>

                          <small className="muted">
                            Maximum allowed: {money(values.maximumAdvance)}
                          </small>

                          {values.hasInvalidAdvance && (
                            <p
                              style={{
                                color: "var(--danger, #dc2626)",
                                fontSize: "13px",
                                marginTop: "6px",
                              }}
                            >
                              Enter an amount up to{" "}
                              {money(values.maximumAdvance)}.
                            </p>
                          )}
                        </div>

                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "repeat(auto-fit, minmax(140px, 1fr))",
                            gap: "12px",
                            marginTop: "18px",
                            padding: "14px",
                            borderRadius: "8px",
                            background: "var(--surface, #f5f5f5)",
                          }}
                        >
                          <div>
                            <small className="muted">Advance Deduction</small>
                            <b style={{ display: "block" }}>
                              {money(values.advanceDeduction)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">
                              Remaining Feed Balance
                            </small>
                            <b style={{ display: "block" }}>
                              {money(values.remainingFeed)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">
                              Remaining Advance Balance
                            </small>
                            <b style={{ display: "block" }}>
                              {money(values.remainingAdvance)}
                            </b>
                          </div>

                          <div>
                            <small className="muted">Final Net Payable</small>
                            <b
                              style={{
                                display: "block",
                                fontSize: "18px",
                              }}
                            >
                              {money(values.netPayable)}
                            </b>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div
                  className="settlement-result"
                  style={{ marginTop: "20px" }}
                >
                  <div>
                    <small>Total Gross</small>
                    <b>{money(totals.gross)}</b>
                  </div>

                  <div>
                    <small>Total Feed Deduction</small>
                    <b>{money(totals.feed)}</b>
                  </div>

                  <div>
                    <small>Total Advance Deduction</small>
                    <b>{money(totals.advance)}</b>
                  </div>

                  <div>
                    <small>Total Net Payable</small>
                    <b>{money(totals.net)}</b>
                  </div>

                  <button
                    className="primary-btn"
                    onClick={finalize}
                    disabled={
                      busy ||
                      finalizing ||
                      preview.alreadyFinalized ||
                      preview.members.some(
                        (member) => getMemberValues(member).hasInvalidAdvance,
                      )
                    }
                  >
                    {preview.alreadyFinalized
                      ? "Already Finalized"
                      : finalizing
                        ? "Finalizing…"
                        : "Finalize Settlement"}
                  </button>
                </div>
              </>
            ) : (
              <p className="muted">
                No milk collection records found for this settlement period.
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}
