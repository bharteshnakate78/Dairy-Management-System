
import { useState } from "react";
import { Languages, Milk } from "lucide-react";
import { Field } from "../Shared.jsx";
import { request } from "../../utils.js";

export function Login({ onLogin, lang, setLang, t }) {
  const [loginType, setLoginType] = useState("admin");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");

    try {
      const endpoint =
        loginType === "admin"
          ? "/auth/login"
          : "/auth/sub-user-login";

      const body =
        loginType === "admin"
          ? { email, password }
          : { username, password };

      const result = await request(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });

      onLogin(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-card">

        <div className="login-brand">
          <div className="brand-mark">
            <Milk size={27} />
          </div>
          <div>
            <b>दत्त दूध संस्था</b>
            <small>DATTA DAIRY MANAGEMENT</small>
          </div>
        </div>

        <button
          className="language-toggle login-language"
          onClick={() => setLang(lang === "mr" ? "en" : "mr")}
        >
          <Languages size={16} />
          {t.language}
        </button>

        <h1>{t.login}</h1>
        <p>दत्त दूध उत्पादक सहकारी संस्था</p>

        <div className="login-type-switch">
          <button
            type="button"
            className={loginType === "admin" ? "active" : ""}
            onClick={() => {
              setLoginType("admin");
              setError("");
              setPassword("");
            }}
          >
            Main Admin
          </button>

          <button
            type="button"
            className={loginType === "staff" ? "active" : ""}
            onClick={() => {
              setLoginType("staff");
              setError("");
              setPassword("");
            }}
          >
            Operator / Accountant
          </button>
        </div>

        {error && <div className="inline-error">{error}</div>}

        <form onSubmit={submit} className="stack-form">

          {loginType === "admin" ? (
            <Field label={t.email}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
              />
            </Field>
          ) : (
            <Field label="Username">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                minLength={3}
                maxLength={60}
              />
            </Field>
          )}

          <Field label={t.password}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              minLength={loginType === "staff" ? 2 : undefined}
              maxLength={loginType === "staff" ? 4 : undefined}
            />
          </Field>

          <button className="primary-btn" disabled={busy}>
            {busy ? "Please wait…" : t.login}
          </button>
        </form>

        <small className="login-foot">
          Secure staff access · JWT authentication
        </small>

      </section>
    </main>
  );
}

