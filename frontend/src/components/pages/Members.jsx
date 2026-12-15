import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Field, PageTitle } from "../Shared.jsx";
import { request } from "../../utils.js";

const milkTypeLabel = (type) => {
  switch (type) {
    case "COW":
      return "गाय (Cow)";
    case "BUFFALO":
      return "म्हैस (Buffalo)";
    case "BOTH":
    default:
      return "दोन्ही (Both)";
  }
};

export function Members({ t, centers, centerId, rows, reload, notify }) {
  const [form, setForm] = useState({
    memberCode: "",
    fullName: "",
    mobile: "",
    village: "",
    centerId: centerId && centerId !== "ALL" ? centerId : "",
    milkType: "BOTH",
  });

  const [search, setSearch] = useState("");

  useEffect(() => {
    setForm((f) => ({
      ...f,
      centerId: centerId && centerId !== "ALL" ? centerId : "",
    }));
  }, [centerId]);

  async function save(e) {
    e.preventDefault();

    try {
      await request("/members", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          centerId: Number(form.centerId),
          milkType: form.milkType,
        }),
      });

      setForm({
        memberCode: "",
        fullName: "",
        mobile: "",
        village: "",
        centerId: centerId && centerId !== "ALL" ? centerId : "",
        milkType: "BOTH",
      });

      notify("सभासद नोंदणी यशस्वी");
      await reload();
    } catch (e) {
      notify(e.message, "error");
    }
  }

  const filtered = rows.filter((x) =>
    `${x.memberCode} ${x.fullName} ${x.mobile} ${x.village} ${
      x.milkType || "BOTH"
    }`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <>
      <PageTitle
        title={t.farmers}
        desc="Manage society members / सभासद नोंदणी"
      />

      <section className="panel">
        <h2>{t.addMember}</h2>

        <form className="form-grid" onSubmit={save}>
          <Field label={t.memberCode}>
            <input
              value={form.memberCode}
              onChange={(e) => setForm({ ...form, memberCode: e.target.value })}
              required
            />
          </Field>

          <Field label={t.name}>
            <input
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              required
            />
          </Field>

          <Field label={t.mobile}>
            <input
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            />
          </Field>

          <Field label={t.village}>
            <input
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
            />
          </Field>

          <Field label="दूधाचा प्रकार / Milk Type">
            <select
              value={form.milkType}
              onChange={(e) => setForm({ ...form, milkType: e.target.value })}
              required
            >
              <option value="COW">गाय (Cow)</option>
              <option value="BUFFALO">म्हैस (Buffalo)</option>
              <option value="BOTH">दोन्ही (Cow + Buffalo)</option>
            </select>
          </Field>

          <Field label={t.center}>
            <select
              value={form.centerId}
              onChange={(e) => setForm({ ...form, centerId: e.target.value })}
              required
            >
              <option value="">Select center</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>

          <button className="primary-btn" type="submit">
            {t.save} +
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="section-title">
          <h2>सभासद यादी / Member Directory</h2>
          <span className="count-pill">{filtered.length}</span>
        </div>

        <div className="search-box">
          <Search size={17} />
          <input
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t.memberCode}</th>
                <th>{t.name}</th>
                <th>{t.mobile}</th>
                <th>{t.village}</th>
                <th>दूधाचा प्रकार / Milk Type</th>
                <th>{t.center}</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td>
                    <b>{m.memberCode}</b>
                  </td>
                  <td>{m.fullName}</td>
                  <td>{m.mobile}</td>
                  <td>{m.village}</td>
                  <td>
                    <span className="count-pill">
                      {milkTypeLabel(m.milkType)}
                    </span>
                  </td>
                  <td>{m.centerName}</td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center" }}>
                    सभासद सापडले नाहीत / No members found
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
