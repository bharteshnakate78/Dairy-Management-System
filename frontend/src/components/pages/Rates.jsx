import { useState } from "react";
import {
  Milk,
} from "lucide-react";
import { Field, PageTitle } from "../Shared.jsx";
import { money, number, request, today } from "../../utils.js";

export function Rates({ t, rows, reload, notify }) {
  const [form, setForm] = useState({
    milkType: "COW",
    fat: "3.5",
    snf: "8.5",
    ratePerLitre: "",
    validFrom: today(),
    validTo: "",
  });
  async function save(e) {
    e.preventDefault();
    try {
      await request("/rate-chart", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          fat: Number(form.fat),
          snf: Number(form.snf),
          ratePerLitre: Number(form.ratePerLitre),
          validTo: form.validTo || null,
        }),
      });
      notify("Rate chart row saved");
      await reload();
    } catch (e) {
      notify(e.message, "error");
    }
  }
  return (
    <>
      <PageTitle
        title={t.rates}
        desc="Admin-managed FAT + SNF rate policy · गाय व म्हैस स्वतंत्र"
      />
      <div className="notice info">
        दर पत्रकातील अचूक FAT/SNF जोडी उपलब्ध असणे आवश्यक आहे. जुने संकलन
        नोंदींवरील लागू दर बदलत नाही.
      </div>
      <section className="panel">
        <form className="form-grid" onSubmit={save}>
          <Field label={t.milkType}>
            <select
              value={form.milkType}
              onChange={(e) => setForm({ ...form, milkType: e.target.value })}
            >
              <option value="COW">गाय / Cow</option>
              <option value="BUFFALO">म्हैस / Buffalo</option>
            </select>
          </Field>
          <Field label={t.fat}>
            <input
              type="number"
              min="0"
              step="0.1"
              value={form.fat}
              onChange={(e) => setForm({ ...form, fat: e.target.value })}
              required
            />
          </Field>
          <Field label={t.snf}>
            <input
              type="number"
              min="0"
              step="0.1"
              value={form.snf}
              onChange={(e) => setForm({ ...form, snf: e.target.value })}
              required
            />
          </Field>
          <Field label={t.rate}>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.ratePerLitre}
              onChange={(e) =>
                setForm({ ...form, ratePerLitre: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Valid From">
            <input
              type="date"
              value={form.validFrom}
              onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
              required
            />
          </Field>
          <Field label="Valid To">
            <input
              type="date"
              value={form.validTo}
              onChange={(e) => setForm({ ...form, validTo: e.target.value })}
            />
          </Field>
          <button className="primary-btn">Save Rate</button>
        </form>
      </section>
      <section className="panel">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Milk</th>
                <th>FAT</th>
                <th>SNF</th>
                <th>Rate / L</th>
                <th>Valid From</th>
                <th>Valid To</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.milkType}</td>
                  <td>{r.fat}</td>
                  <td>{r.snf}</td>
                  <td>
                    <b>{money(r.ratePerLitre)}</b>
                  </td>
                  <td>{r.validFrom}</td>
                  <td>{r.validTo || "Open"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
