import { useEffect, useState } from "react";
import {
  Milk,
  Package,
} from "lucide-react";
import { Field, PageTitle, Stat } from "../Shared.jsx";
import { number, request, startOfMonth, today } from "../../utils.js";

export function MilkInventory({ centerId, notify }) {
  const [balance, setBalance] = useState({
      cowLitres: 0,
      buffaloLitres: 0,
      totalLitres: 0,
    }),
    [rows, setRows] = useState([]),
    [form, setForm] = useState({
      movementDate: today(),
      milkType: "COW",
      movementType: "INWARD",
      quantityLitres: "",
      referenceNote: "",
    });
  async function load() {
    if (!centerId || centerId === "ALL") return;
    try {
      const [b, r] = await Promise.all([
        request(`/inventory/milk/balance?centerId=${centerId}`),
        request(
          `/inventory/milk/movements?centerId=${centerId}&from=${startOfMonth()}&to=${today()}`,
        ),
      ]);
      setBalance(b);
      setRows(r);
    } catch (e) {
      notify(e.message, "error");
    }
  }
  useEffect(() => {
    load();
  }, [centerId]);
  async function save(e) {
    e.preventDefault();
    try {
      await request("/inventory/milk/movements", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          centerId: Number(centerId),
          quantityLitres: Number(form.quantityLitres),
        }),
      });
      notify("Stock movement saved");
      setForm((f) => ({ ...f, quantityLitres: "", referenceNote: "" }));
      load();
    } catch (e) {
      notify(e.message, "error");
    }
  }
  if (!centerId || centerId === "ALL")
    return (
      <section className="panel">
        <h2>कृपया एक दूध विक्री केंद्र निवडा</h2>
        <p>Milk stock is maintained separately for each center.</p>
      </section>
    );
  return (
    <>
      <PageTitle
        title="Milk Stock / दूध साठा"
        desc="Cow and buffalo milk inward, outward and wastage ledger"
      />
      <div className="stats-grid">
        <Stat
          icon={Milk}
          label="Cow Milk"
          value={`${number(balance.cowLitres)} L`}
        />
        <Stat
          icon={Milk}
          label="Buffalo Milk"
          value={`${number(balance.buffaloLitres)} L`}
        />
        <Stat
          icon={Package}
          label="Total Available"
          value={`${number(balance.totalLitres)} L`}
        />
      </div>
      <section className="panel">
        <h2>Stock Movement / साठा नोंद</h2>
        <form className="form-grid" onSubmit={save}>
          <Field label="Date">
            <input
              type="date"
              value={form.movementDate}
              onChange={(e) =>
                setForm({ ...form, movementDate: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Milk Type">
            <select
              value={form.milkType}
              onChange={(e) => setForm({ ...form, milkType: e.target.value })}
            >
              <option value="COW">Cow</option>
              <option value="BUFFALO">Buffalo</option>
            </select>
          </Field>
          <Field label="Movement">
            <select
              value={form.movementType}
              onChange={(e) =>
                setForm({ ...form, movementType: e.target.value })
              }
            >
              <option value="OPENING">Opening</option>
              <option value="INWARD">Inward</option>
              <option value="OUTWARD">Outward</option>
              <option value="WASTAGE">Wastage</option>
              <option value="ADJUSTMENT">Adjustment / Add</option>
            </select>
          </Field>
          <Field label="Quantity (L)">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={form.quantityLitres}
              onChange={(e) =>
                setForm({ ...form, quantityLitres: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Note">
            <input
              value={form.referenceNote}
              onChange={(e) =>
                setForm({ ...form, referenceNote: e.target.value })
              }
            />
          </Field>
          <button className="primary-btn">Save Movement</button>
        </form>
      </section>
      <section className="panel">
        <h2>Stock Ledger / साठा वही</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Milk</th>
                <th>Movement</th>
                <th>Quantity</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.date}</td>
                  <td>{r.milkType}</td>
                  <td>{r.movementType}</td>
                  <td>{r.quantityLitres} L</td>
                  <td>{r.referenceNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
