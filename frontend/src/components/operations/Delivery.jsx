import { useCallback, useEffect, useState } from "react";
import { Pencil, Save, X, RefreshCw } from "lucide-react";
import { Field, PageTitle } from "../Shared.jsx";
import { money, request, today } from "../../utils.js";

const emptyPlan = () => ({
  customerId: "",
  customerName: "",
  customerMobile: "",
  deliveryAgentId: "",
  milkType: "COW",
  deliveryMode: "FIXED_DAILY",
  fixedLitres: "1",
  ratePerLitre: "",
  startDate: today(),
  endDate: "",
  note: "",
});

const emptyAgent = () => ({
  fullName: "",
  mobile: "",
});

export function Delivery({ centerId, notify }) {
  const [customers, setCustomers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [plans, setPlans] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [date, setDate] = useState(today());

  const [agent, setAgent] = useState(emptyAgent);
  const [plan, setPlan] = useState(emptyPlan);

  const [editingPlan, setEditingPlan] = useState(null);
  const [editingTask, setEditingTask] = useState(null);

  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);

  const selectedCenter = centerId && centerId !== "ALL";

  // --------------------------------------------------
  // LOAD ALL DATA
  // --------------------------------------------------

  const load = useCallback(async () => {
    if (!selectedCenter) {
      setCustomers([]);
      setAgents([]);
      setPlans([]);
      setTasks([]);
      return false;
    }

    setLoading(true);

    try {
      const params = new URLSearchParams({
        centerId: String(centerId),
      });

      const taskParams = new URLSearchParams({
        centerId: String(centerId),
        date,
      });

      const [customerData, agentData, planData, taskData] = await Promise.all([
        request(`/sales/customers?${params.toString()}`),
        request(`/delivery/agents?${params.toString()}`),
        request(`/delivery/plans?${params.toString()}`),
        request(`/delivery/tasks?${taskParams.toString()}`),
      ]);

      setCustomers(Array.isArray(customerData) ? customerData : []);
      setAgents(Array.isArray(agentData) ? agentData : []);
      setPlans(Array.isArray(planData) ? planData : []);
      setTasks(Array.isArray(taskData) ? taskData : []);

      return true;
    } catch (error) {
      notify(error?.message || "Delivery data load failed", "error");
      return false;
    } finally {
      setLoading(false);
    }
  }, [centerId, date, selectedCenter, notify]);

  useEffect(() => {
    load();
  }, [load]);

  // --------------------------------------------------
  // REFRESH
  // --------------------------------------------------

  async function handleRefresh() {
    if (refreshing || loading || saving) return;

    setRefreshing(true);

    try {
      const success = await load();

      if (success) {
        notify("Delivery data refreshed successfully");
      }
    } finally {
      setRefreshing(false);
    }
  }

  // --------------------------------------------------
  // SAVE DELIVERY BOY
  // --------------------------------------------------

  async function saveAgent(e) {
    e.preventDefault();

    if (!agent.fullName.trim() || !agent.mobile.trim()) {
      notify("Delivery Boy चे नाव आणि Mobile आवश्यक आहे.", "error");
      return;
    }

    try {
      setSaving(true);

      await request("/delivery/agents", {
        method: "POST",
        body: JSON.stringify({
          fullName: agent.fullName.trim(),
          mobile: agent.mobile.trim(),
          centerId: Number(centerId),
        }),
      });

      setAgent(emptyAgent());

      notify("Delivery Boy saved successfully");

      await load();
    } catch (error) {
      notify(error?.message || "Delivery Boy save failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // SAVE DELIVERY PLAN
  // --------------------------------------------------

  async function savePlan(e) {
    e.preventDefault();

    if (!plan.customerId && !plan.customerName.trim()) {
      notify("Customer निवडा किंवा नवीन Customer Name लिहा.", "error");
      return;
    }

    if (!plan.ratePerLitre || Number(plan.ratePerLitre) <= 0) {
      notify("योग्य Rate Per Litre लिहा.", "error");
      return;
    }

    if (plan.deliveryMode === "FIXED_DAILY" && Number(plan.fixedLitres) <= 0) {
      notify("Fixed litres योग्य लिहा.", "error");
      return;
    }

    if (plan.endDate && plan.startDate && plan.endDate < plan.startDate) {
      notify("End Date ही Start Date पेक्षा आधी असू शकत नाही.", "error");
      return;
    }

    try {
      setSaving(true);

      await request("/delivery/plans", {
        method: "POST",
        body: JSON.stringify({
          ...plan,
          centerId: Number(centerId),
          customerId: plan.customerId ? Number(plan.customerId) : null,
          customerName: plan.customerName.trim() || null,
          customerMobile: plan.customerMobile.trim() || null,
          deliveryAgentId: plan.deliveryAgentId
            ? Number(plan.deliveryAgentId)
            : null,
          fixedLitres: Number(plan.fixedLitres || 0),
          ratePerLitre: Number(plan.ratePerLitre),
          endDate: plan.endDate || null,
        }),
      });

      setPlan(emptyPlan());

      notify("Delivery plan saved successfully");

      await load();
    } catch (error) {
      notify(error?.message || "Delivery plan save failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // PLAN INLINE EDIT
  // --------------------------------------------------

  function startPlanEdit(p) {
    setEditingPlan({
      ...p,
      deliveryAgentId: p.deliveryAgentId || "",
      fixedLitres: String(p.fixedLitres ?? 0),
      ratePerLitre: String(p.ratePerLitre ?? ""),
      startDate: p.startDate || today(),
      endDate: p.endDate || "",
      note: p.note || "",
    });

    setEditingTask(null);
  }

  async function savePlanEdit(id) {
    if (!editingPlan) return;

    if (
      editingPlan.deliveryMode === "FIXED_DAILY" &&
      Number(editingPlan.fixedLitres) <= 0
    ) {
      notify("Fixed litres योग्य लिहा.", "error");
      return;
    }

    if (Number(editingPlan.ratePerLitre) <= 0) {
      notify("Rate योग्य लिहा.", "error");
      return;
    }

    if (
      editingPlan.endDate &&
      editingPlan.startDate &&
      editingPlan.endDate < editingPlan.startDate
    ) {
      notify("End Date ही Start Date पेक्षा आधी असू शकत नाही.", "error");
      return;
    }

    try {
      setSaving(true);

      await request(`/delivery/plans/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          deliveryAgentId: editingPlan.deliveryAgentId
            ? Number(editingPlan.deliveryAgentId)
            : null,
          milkType: editingPlan.milkType,
          deliveryMode: editingPlan.deliveryMode,
          fixedLitres: Number(editingPlan.fixedLitres),
          ratePerLitre: Number(editingPlan.ratePerLitre),
          startDate: editingPlan.startDate,
          endDate: editingPlan.endDate || null,
          note: editingPlan.note || null,
        }),
      });

      setEditingPlan(null);

      notify("Delivery plan updated successfully");

      await load();
    } catch (error) {
      notify(error?.message || "Plan update failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // GENERATE FIXED DELIVERY
  // --------------------------------------------------

  async function generate() {
    if (!selectedCenter) return;

    try {
      setSaving(true);

      const result = await request("/delivery/generate", {
        method: "POST",
        body: JSON.stringify({
          centerId: Number(centerId),
          date,
        }),
      });

      notify(`${result?.created ?? 0} fixed delivery tasks generated`);

      await load();
    } catch (error) {
      notify(error?.message || "Generate delivery failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // ADD VARIABLE DELIVERY
  // --------------------------------------------------

  async function addVariable(planId) {
    const qty = window.prompt("आज किती लिटर द्यायचे?");

    if (qty === null || qty.trim() === "") return;

    const litres = Number(qty);

    if (!Number.isFinite(litres) || litres <= 0) {
      notify("योग्य Litres लिहा.", "error");
      return;
    }

    try {
      setSaving(true);

      const params = new URLSearchParams({
        date,
        litres: String(litres),
      });

      await request(`/delivery/plans/${planId}/tasks?${params.toString()}`, {
        method: "POST",
      });

      notify("Variable delivery task added");

      await load();
    } catch (error) {
      notify(error?.message || "Variable delivery failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // TASK INLINE EDIT
  // --------------------------------------------------

  function startTaskEdit(task) {
    if (task.status !== "PENDING") {
      notify("Processed delivery साठी सामान्य Edit उपलब्ध नाही.", "error");
      return;
    }

    setEditingTask({
      ...task,
      plannedLitres: String(task.plannedLitres ?? ""),
      deliveredLitres: String(task.deliveredLitres ?? ""),
      deliveryAgentId: task.deliveryAgentId || "",
      note: task.note || "",
    });

    setEditingPlan(null);
  }

  async function saveTaskEdit(id) {
    if (!editingTask) return;

    const planned = Number(editingTask.plannedLitres);

    if (!Number.isFinite(planned) || planned <= 0) {
      notify("Planned litres योग्य लिहा.", "error");
      return;
    }

    try {
      setSaving(true);

      await request(`/delivery/tasks/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          plannedLitres: planned,
          deliveryAgentId: editingTask.deliveryAgentId
            ? Number(editingTask.deliveryAgentId)
            : null,
          note: editingTask.note || null,
        }),
      });

      setEditingTask(null);

      notify("Delivery task updated successfully");

      await load();
    } catch (error) {
      notify(error?.message || "Task update failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // COMPLETE DELIVERY
  // --------------------------------------------------

  async function finish(task) {
    const qty = window.prompt(
      "प्रत्यक्ष दिलेले लिटर",
      String(task.plannedLitres),
    );

    if (qty === null) return;

    const litres = Number(qty);
    const planned = Number(task.plannedLitres);

    if (!Number.isFinite(litres) || litres <= 0) {
      notify("योग्य Delivered Litres लिहा.", "error");
      return;
    }

    if (litres > planned) {
      notify(
        "Delivered quantity planned quantity पेक्षा जास्त असू शकत नाही.",
        "error",
      );
      return;
    }

    const status = litres === planned ? "DELIVERED" : "PARTIAL";

    try {
      setSaving(true);

      await request(`/delivery/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          deliveredLitres: litres,
          status,
          note: task.note || "",
        }),
      });

      notify(
        status === "DELIVERED"
          ? "Delivery completed successfully"
          : "Partial delivery saved successfully",
      );

      await load();
    } catch (error) {
      notify(error?.message || "Delivery completion failed", "error");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // STATUS BADGE
  // --------------------------------------------------

  function StatusBadge({ status }) {
    const value = status || "PENDING";

    return (
      <span className={`delivery-status ${value.toLowerCase()}`}>{value}</span>
    );
  }

  // --------------------------------------------------
  // CENTER VALIDATION
  // --------------------------------------------------

  if (!selectedCenter) {
    return (
      <section className="panel">
        <h2>कृपया एक दूध विक्री केंद्र निवडा</h2>
        <p>Delivery records are managed center-wise.</p>
      </section>
    );
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <>
      <PageTitle
        title="Home Delivery / घरपोच दूध"
        desc="Fixed daily and variable daily customer delivery"
      />

      {/* DELIVERY BOY */}

      <section className="panel">
        <h2>Delivery Boy / डिलिव्हरी कर्मचारी</h2>

        <form className="form-grid" onSubmit={saveAgent}>
          <Field label="Full Name">
            <input
              value={agent.fullName}
              onChange={(e) => setAgent({ ...agent, fullName: e.target.value })}
              placeholder="Delivery Boy Name"
              required
            />
          </Field>

          <Field label="Mobile">
            <input
              type="tel"
              value={agent.mobile}
              onChange={(e) => setAgent({ ...agent, mobile: e.target.value })}
              placeholder="Mobile Number"
              required
            />
          </Field>

          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Saving..." : "Add Delivery Boy"}
          </button>
        </form>

        <p className="muted">Active Delivery Boys: {agents.length}</p>
      </section>

      {/* CUSTOMER DELIVERY PLAN */}

      <section className="panel">
        <h2>Customer Delivery Plan</h2>

        <form className="form-grid" onSubmit={savePlan}>
          <Field label="Existing Customer">
            <select
              value={plan.customerId}
              onChange={(e) =>
                setPlan({
                  ...plan,
                  customerId: e.target.value,
                  customerName: "",
                  customerMobile: "",
                })
              }
            >
              <option value="">Select customer</option>

              {customers.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.fullName} · {c.mobile}
                </option>
              ))}
            </select>
          </Field>

          <Field label="New Customer Name">
            <input
              value={plan.customerName}
              onChange={(e) =>
                setPlan({
                  ...plan,
                  customerName: e.target.value,
                  customerId: "",
                })
              }
              placeholder="नवीन Customer नाव"
            />
          </Field>

          <Field label="New Customer Mobile">
            <input
              type="tel"
              value={plan.customerMobile}
              onChange={(e) =>
                setPlan({ ...plan, customerMobile: e.target.value })
              }
              disabled={!plan.customerName.trim()}
              placeholder="Mobile Number"
            />
          </Field>

          <Field label="Delivery Boy">
            <select
              value={plan.deliveryAgentId}
              onChange={(e) =>
                setPlan({ ...plan, deliveryAgentId: e.target.value })
              }
            >
              <option value="">Not assigned</option>

              {agents.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.fullName}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Milk Type">
            <select
              value={plan.milkType}
              onChange={(e) => setPlan({ ...plan, milkType: e.target.value })}
            >
              <option value="COW">Cow</option>
              <option value="BUFFALO">Buffalo</option>
            </select>
          </Field>

          <Field label="Plan Type">
            <select
              value={plan.deliveryMode}
              onChange={(e) =>
                setPlan({ ...plan, deliveryMode: e.target.value })
              }
            >
              <option value="FIXED_DAILY">Fixed Daily</option>
              <option value="VARIABLE_DAILY">Variable Daily</option>
            </select>
          </Field>

          <Field label="Fixed Litres / Day">
            <input
              type="number"
              min="0.01"
              step="0.25"
              value={plan.fixedLitres}
              onChange={(e) =>
                setPlan({ ...plan, fixedLitres: e.target.value })
              }
              disabled={plan.deliveryMode === "VARIABLE_DAILY"}
            />
          </Field>

          <Field label="Rate / Litre">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={plan.ratePerLitre}
              onChange={(e) =>
                setPlan({ ...plan, ratePerLitre: e.target.value })
              }
              required
            />
          </Field>

          <Field label="Start Date">
            <input
              type="date"
              value={plan.startDate}
              onChange={(e) => setPlan({ ...plan, startDate: e.target.value })}
              required
            />
          </Field>

          <Field label="End Date">
            <input
              type="date"
              value={plan.endDate}
              onChange={(e) => setPlan({ ...plan, endDate: e.target.value })}
            />
          </Field>

          <Field label="Note">
            <input
              value={plan.note}
              onChange={(e) => setPlan({ ...plan, note: e.target.value })}
              placeholder="Optional note"
            />
          </Field>

          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? "Saving..." : "Save Plan"}
          </button>
        </form>

        {/* PLAN TABLE */}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Milk</th>
                <th>Mode</th>
                <th>Litres</th>
                <th>Rate</th>
                <th>Delivery Boy</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {plans.map((p) => {
                const editing = editingPlan?.id === p.id;

                return (
                  <tr key={p.id}>
                    <td>{p.customerName || "—"}</td>

                    <td>
                      {editing ? (
                        <select
                          value={editingPlan.milkType}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              milkType: e.target.value,
                            })
                          }
                        >
                          <option value="COW">Cow</option>
                          <option value="BUFFALO">Buffalo</option>
                        </select>
                      ) : (
                        p.milkType
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <select
                          value={editingPlan.deliveryMode}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              deliveryMode: e.target.value,
                            })
                          }
                        >
                          <option value="FIXED_DAILY">Fixed Daily</option>
                          <option value="VARIABLE_DAILY">Variable Daily</option>
                        </select>
                      ) : (
                        p.deliveryMode
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <input
                          type="number"
                          min="0.01"
                          step="0.25"
                          value={editingPlan.fixedLitres}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              fixedLitres: e.target.value,
                            })
                          }
                          disabled={
                            editingPlan.deliveryMode === "VARIABLE_DAILY"
                          }
                        />
                      ) : (
                        p.fixedLitres
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={editingPlan.ratePerLitre}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              ratePerLitre: e.target.value,
                            })
                          }
                        />
                      ) : (
                        money(p.ratePerLitre)
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <select
                          value={editingPlan.deliveryAgentId}
                          onChange={(e) =>
                            setEditingPlan({
                              ...editingPlan,
                              deliveryAgentId: e.target.value,
                            })
                          }
                        >
                          <option value="">Not assigned</option>

                          {agents.map((a) => (
                            <option value={a.id} key={a.id}>
                              {a.fullName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        p.agentName || "—"
                      )}
                    </td>

                    <td>
                      {editing ? (
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="primary-btn"
                            disabled={saving}
                            onClick={() => savePlanEdit(p.id)}
                          >
                            <Save size={15} /> Save
                          </button>

                          <button
                            type="button"
                            className="text-btn"
                            onClick={() => setEditingPlan(null)}
                          >
                            <X size={15} /> Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="text-btn"
                            onClick={() => startPlanEdit(p)}
                          >
                            <Pencil size={15} /> Update
                          </button>

                          {p.deliveryMode === "VARIABLE_DAILY" && (
                            <button
                              type="button"
                              className="text-btn"
                              disabled={saving}
                              onClick={() => addVariable(p.id)}
                            >
                              Add Today
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {plans.length === 0 && (
                <tr>
                  <td colSpan="7">
                    {loading
                      ? "Loading delivery plans..."
                      : "No delivery plans found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* DAILY DELIVERY SHEET */}

      <section className="panel">
        <div className="section-title">
          <h2>Daily Delivery Sheet</h2>

          <Field label="Date">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>

          <button
            type="button"
            className="primary-btn"
            onClick={generate}
            disabled={saving || refreshing || loading}
          >
            Generate Fixed Deliveries
          </button>

          <button
            type="button"
            className="text-btn"
            onClick={handleRefresh}
            disabled={refreshing || loading || saving}
          >
            <RefreshCw
              size={15}
              className={refreshing || loading ? "delivery-spin" : ""}
            />

            {refreshing || loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Mobile</th>
                <th>Delivery Boy</th>
                <th>Milk</th>
                <th>Planned L</th>
                <th>Delivered L</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {tasks.map((t) => {
                const editing = editingTask?.id === t.id;

                return (
                  <tr key={t.id}>
                    <td>{t.customerName || "—"}</td>
                    <td>{t.customerMobile || "—"}</td>

                    <td>
                      {editing ? (
                        <select
                          value={editingTask.deliveryAgentId}
                          onChange={(e) =>
                            setEditingTask({
                              ...editingTask,
                              deliveryAgentId: e.target.value,
                            })
                          }
                        >
                          <option value="">Not assigned</option>

                          {agents.map((a) => (
                            <option value={a.id} key={a.id}>
                              {a.fullName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        t.agentName || "—"
                      )}
                    </td>

                    <td>{t.milkType}</td>

                    <td>
                      {editing ? (
                        <input
                          type="number"
                          min="0.01"
                          step="0.25"
                          value={editingTask.plannedLitres}
                          onChange={(e) =>
                            setEditingTask({
                              ...editingTask,
                              plannedLitres: e.target.value,
                            })
                          }
                        />
                      ) : (
                        t.plannedLitres
                      )}
                    </td>

                    <td>{t.deliveredLitres ?? "—"}</td>

                    <td>
                      <StatusBadge status={t.status} />
                    </td>

                    <td>
                      {editing ? (
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="primary-btn"
                            disabled={saving}
                            onClick={() => saveTaskEdit(t.id)}
                          >
                            <Save size={15} /> Save
                          </button>

                          <button
                            type="button"
                            className="text-btn"
                            onClick={() => setEditingTask(null)}
                          >
                            <X size={15} /> Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-actions">
                          {t.status === "PENDING" ? (
                            <>
                              <button
                                type="button"
                                className="text-btn"
                                disabled={saving}
                                onClick={() => startTaskEdit(t)}
                              >
                                <Pencil size={15} /> Update
                              </button>

                              <button
                                type="button"
                                className="primary-btn"
                                disabled={saving}
                                onClick={() => finish(t)}
                              >
                                Complete
                              </button>
                            </>
                          ) : (
                            <span className="muted">Processed</span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}

              {tasks.length === 0 && (
                <tr>
                  <td colSpan="8">
                    {loading
                      ? "Loading delivery tasks..."
                      : "No delivery tasks for this date."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
