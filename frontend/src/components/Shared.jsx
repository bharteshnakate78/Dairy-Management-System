export function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Stat({ icon: Icon, label, value, note }) {
  return (
    <article className="stat-card">
      <div className="stat-icon">
        <Icon size={20} />
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {note && <div className="stat-note">{note}</div>}
    </article>
  );
}

export function Empty({ children }) {
  return <div className="empty-state">{children}</div>;
}

export function PageTitle({ title, desc }) {
  return (
    <div className="page-heading compact">
      <div>
        <div className="eyebrow">DATTA DAIRY • OPERATIONS</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
    </div>
  );
}
