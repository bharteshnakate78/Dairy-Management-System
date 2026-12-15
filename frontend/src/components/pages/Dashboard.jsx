import {
  Users,
  Milk,
  Plus,
  AlertCircle,
  CalendarDays,
  Droplets,
  IndianRupee,
  ClipboardList,
} from "lucide-react";
import { Empty, Stat } from "../Shared.jsx";
import { money, number, today } from "../../utils.js";

export function Dashboard({
  t,
  user,
  selectedCenter,
  metrics,
  entries,
  members,
  go,
  loading,
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">DATTA DAIRY • COMMAND CENTER</div>
          <h1>
            {t.welcome}, {user.name || "Admin"}
          </h1>
          <p>
            {selectedCenter
              ? selectedCenter.name
              : "केंद्र निवडून काम सुरू करा"}{" "}
            · {new Date().toLocaleDateString("en-IN", { dateStyle: "full" })}
          </p>
        </div>
        <div className="date-chip">
          <CalendarDays size={16} />
          {today()}
        </div>
      </div>
      {!selectedCenter && (
        <div className="notice error">
          <AlertCircle size={18} /> प्रथम Center Management मधून दूध संकलन
          केंद्र तयार करा आणि वरून निवडा.
        </div>
      )}
      <div className="stats-grid">
        <Stat
          icon={Droplets}
          label={t.today}
          value={`${number(metrics.todayTotal)} L`}
          note="Selected center"
        />
        <Stat
          icon={Milk}
          label={t.cow}
          value={`${number(metrics.cow)} L`}
          note="This month"
        />
        <Stat
          icon={Milk}
          label={t.buffalo}
          value={`${number(metrics.buffalo)} L`}
          note="This month"
        />
        <Stat
          icon={Users}
          label={t.members}
          value={members.length}
          note="Registered members"
        />
        <Stat
          icon={IndianRupee}
          label={t.amount}
          value={money(metrics.amount)}
          note="This month · gross"
        />
      </div>
      <section className="panel quick-panel">
        <div className="section-title">
          <div>
            <h2>{t.quick}</h2>
            <p>Common dairy operations</p>
          </div>
        </div>
        <div className="quick-actions">
          <button onClick={() => go("farmers")}>
            <span className="quick-icon green">
              <Plus />
            </span>
            <b>{t.addMember}</b>
            <small>Register a society member</small>
          </button>
          <button onClick={() => go("collection")}>
            <span className="quick-icon blue">
              <Milk />
            </span>
            <b>{t.newCollection}</b>
            <small>Morning / Evening</small>
          </button>
          <button onClick={() => go("payments")}>
            <span className="quick-icon amber">
              <ClipboardList />
            </span>
            <b>{t.payments}</b>
            <small>10-day settlement cycle</small>
          </button>
        </div>
      </section>
      <section className="panel">
        <div className="section-title">
          <div>
            <h2>{t.recent}</h2>
            <p>Current month activity · {entries.length} records</p>
          </div>
          <button className="text-btn" onClick={() => go("reports")}>
            View report →
          </button>
        </div>
        <EntryTable rows={entries.slice(0, 8)} t={t} />
        {loading && <p className="muted">Loading…</p>}
      </section>
    </>
  );
}
function EntryTable({ rows, t }) {
  if (!rows.length) return <Empty>{t.noData}</Empty>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t.date}</th>
            {rows.some((r) => r.centerName) && <th>{t.center}</th>}
            <th>{t.memberCode}</th>
            <th>{t.name}</th>
            <th>{t.shift}</th>
            <th>{t.milkType}</th>
            <th>{t.litres}</th>
            <th>{t.rate}</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.date}</td>
              {r.centerName && <td>{r.centerName}</td>}
              <td>{r.memberCode}</td>
              <td>{r.member}</td>
              <td>{r.shift}</td>
              <td>{r.milkType === "COW" ? "गाय / Cow" : "म्हैस / Buffalo"}</td>
              <td>{number(r.litres)}</td>
              <td>{money(r.rate)}</td>
              <td>
                <b>{money(r.amount)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
