import { useState } from "react";
import {
  Pencil,
  Trash2,
  UserPlus,
  X,
  Save,
  ShieldCheck,
  Users,
  UserRound,
  Power,
  RefreshCw,
} from "lucide-react";
import { Empty, Field, PageTitle } from "../Shared.jsx";
import { request } from "../../utils.js";

const emptyCenter = {
  name: "",
  centerType: "COLLECTION",
  address: "",
};

const emptyAccount = {
  name: "",
  email: "",
  username: "",
  password: "",
  confirmPassword: "",
  role: "COLLECTION_OPERATOR",
};

const roleLabels = {
  CENTER_ADMIN: "Center Admin",
  COLLECTION_OPERATOR: "Collection Operator",
  ACCOUNTANT: "Accountant",
};

export function Centers({ t, rows = [], reload, notify }) {
  const [form, setForm] = useState(emptyCenter);
  const [editingId, setEditingId] = useState(null);
  const [accountCenter, setAccountCenter] = useState(null);
  const [account, setAccount] = useState(emptyAccount);
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [saving, setSaving] = useState(false);

  const isCenterAdmin = account.role === "CENTER_ADMIN";

  function updateForm(key, value) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  function updateAccount(key, value) {
    setAccount((old) => ({ ...old, [key]: value }));
  }

  function startEdit(center) {
    setEditingId(center.id);
    setForm({
      name: center.name || "",
      centerType: center.centerType || "COLLECTION",
      address: center.address || "",
    });
    setAccountCenter(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyCenter);
  }

  async function saveCenter(e) {
    e.preventDefault();
    setSaving(true);

    try {
      if (editingId) {
        await request(`/centers/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(form),
        });
        notify("Center updated successfully");
      } else {
        await request("/centers", {
          method: "POST",
          body: JSON.stringify(form),
        });
        notify("Center created successfully");
      }

      cancelEdit();
      await reload();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function deactivateCenter(center) {
    const confirmed = window.confirm(
      `Deactivate "${center.name}"? All its Sub User logins will also be disabled. Existing data will be preserved.`,
    );

    if (!confirmed) return;

    try {
      await request(`/centers/${center.id}`, {
        method: "DELETE",
      });

      notify("Center deactivated. Existing records were preserved.");

      if (editingId === center.id) cancelEdit();
      if (accountCenter?.id === center.id) closeAccounts();

      await reload();
    } catch (error) {
      notify(error.message, "error");
    }
  }

  function closeAccounts() {
    setAccountCenter(null);
    setAccount(emptyAccount);
    setAccounts([]);
  }

  async function openAccount(center) {
    setAccountCenter(center);
    setAccount(emptyAccount);
    setAccounts([]);
    setLoadingAccounts(true);

    try {
      const result = await request(`/centers/${center.id}/accounts`);
      setAccounts(Array.isArray(result) ? result : []);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoadingAccounts(false);
    }
  }

  async function loadAccounts() {
    if (!accountCenter) return;

    setLoadingAccounts(true);

    try {
      const result = await request(`/centers/${accountCenter.id}/accounts`);
      setAccounts(Array.isArray(result) ? result : []);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoadingAccounts(false);
    }
  }

  async function createAccount(e) {
    e.preventDefault();

    const name = account.name.trim();
    const username = account.username.trim().toLowerCase();
    const email = account.email.trim().toLowerCase();
    const password = account.password;

    if (!name) {
      notify("Please enter Full Name", "error");
      return;
    }

    if (isCenterAdmin) {
      if (!email) {
        notify("Please enter Center Admin Email", "error");
        return;
      }

      if (password.length < 8 || password.length > 72) {
        notify(
          "Center Admin password must contain 8 to 72 characters",
          "error",
        );
        return;
      }
    } else {
      if (!username) {
        notify("Please enter Username", "error");
        return;
      }

      if (!/^[a-zA-Z0-9._-]{3,60}$/.test(username)) {
        notify(
          "Username must be 3 to 60 characters. Use letters, numbers, dot, underscore or hyphen.",
          "error",
        );
        return;
      }

      if (password.length < 2 || password.length > 4) {
        notify("Password must contain 2 to 4 characters", "error");
        return;
      }
    }

    if (password !== account.confirmPassword) {
      notify("Password and Confirm Password do not match", "error");
      return;
    }

    if (!accountCenter?.active) {
      notify("Cannot create account for an inactive center", "error");
      return;
    }

    const payload = {
      name,
      password,
      role: account.role,
      ...(isCenterAdmin ? { email } : { username }),
    };

    setSaving(true);

    try {
      await request(`/centers/${accountCenter.id}/accounts`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      notify("User account created successfully");

      setAccount(emptyAccount);

      await loadAccounts();
      await reload();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAccountStatus(user) {
    const action = user.active ? "Deactivate" : "Activate";

    const confirmed = window.confirm(`${action} login for ${user.name}?`);

    if (!confirmed) return;

    try {
      await request(`/centers/${accountCenter.id}/accounts/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          active: !user.active,
        }),
      });

      notify(
        user.active
          ? "Sub User deactivated successfully"
          : "Sub User activated successfully",
      );

      await loadAccounts();
      await reload();
    } catch (error) {
      notify(error.message, "error");
    }
  }

  return (
    <>
      <PageTitle
        title={t.centers}
        desc="Manage centers and create multiple Sub User accounts for each center."
      />

      <section className="panel">
        <h2>{editingId ? "Edit Center" : "Create Center"}</h2>

        <form className="form-grid" onSubmit={saveCenter}>
          <Field label="Center Name">
            <input
              value={form.name}
              onChange={(e) => updateForm("name", e.target.value)}
              maxLength={120}
              required
            />
          </Field>

          <Field label="Center Type">
            <select
              value={form.centerType}
              onChange={(e) => updateForm("centerType", e.target.value)}
            >
              <option value="COLLECTION">Milk Collection</option>
              <option value="SALES">Milk Sales</option>
            </select>
          </Field>

          <Field label="Address">
            <input
              value={form.address}
              onChange={(e) => updateForm("address", e.target.value)}
              maxLength={255}
            />
          </Field>

          <div
            className="form-actions"
            style={{ display: "flex", gap: 10, alignItems: "end" }}
          >
            <button className="primary-btn" type="submit" disabled={saving}>
              <Save
                size={16}
                style={{ marginRight: 6, verticalAlign: "middle" }}
              />
              {saving
                ? "Saving..."
                : editingId
                  ? "Update Center"
                  : "Create Center"}
            </button>

            {editingId && (
              <button
                className="secondary-btn"
                type="button"
                onClick={cancelEdit}
              >
                <X size={16} /> Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {accountCenter && (
        <section className="panel">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h2 style={{ marginBottom: 4 }}>
                <Users
                  size={21}
                  style={{ verticalAlign: "middle", marginRight: 7 }}
                />
                Manage Sub Users
              </h2>

              <p style={{ margin: 0, color: "var(--muted, #64748b)" }}>
                Center: <strong>{accountCenter.name}</strong>
              </p>
            </div>

            <button
              className="secondary-btn"
              type="button"
              onClick={closeAccounts}
              aria-label="Close Sub Users"
            >
              <X size={18} /> Close
            </button>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 22,
              marginBottom: 12,
              gap: 10,
            }}
          >
            <h3 style={{ margin: 0 }}>User Accounts ({accounts.length})</h3>

            <button
              className="secondary-btn"
              type="button"
              onClick={loadAccounts}
              disabled={loadingAccounts}
            >
              <RefreshCw size={15} /> Refresh
            </button>
          </div>

          {loadingAccounts ? (
            <p>Loading accounts...</p>
          ) : accounts.length > 0 ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Login ID</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {accounts.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <strong>{user.name}</strong>
                        <div
                          style={{
                            color: "var(--muted, #64748b)",
                            fontSize: 12,
                          }}
                        >
                          ID: {user.id}
                        </div>
                      </td>

                      <td>{user.username || user.email || "—"}</td>

                      <td>{roleLabels[user.role] || user.role}</td>

                      <td>
                        <span className="status-pill">
                          {user.active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <button
                          className="secondary-btn"
                          type="button"
                          onClick={() => toggleAccountStatus(user)}
                          style={{
                            color: user.active ? "#b42318" : "#15803d",
                          }}
                        >
                          <Power size={15} />
                          {user.active ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No Sub Users created for this center yet.</Empty>
          )}

          <div style={{ marginTop: 28 }}>
            <h3>
              <UserPlus
                size={19}
                style={{ verticalAlign: "middle", marginRight: 7 }}
              />
              Create New User
            </h3>

            <form
              className="form-grid"
              onSubmit={createAccount}
              style={{ marginTop: 16 }}
            >
              <Field label="Full Name">
                <input
                  value={account.name}
                  onChange={(e) => updateAccount("name", e.target.value)}
                  maxLength={120}
                  autoComplete="name"
                  required
                />
              </Field>

              <Field label="User Role">
                <select
                  value={account.role}
                  onChange={(e) => {
                    setAccount({
                      ...emptyAccount,
                      role: e.target.value,
                    });
                  }}
                >
                  <option value="CENTER_ADMIN">Center Admin</option>
                  <option value="COLLECTION_OPERATOR">
                    Collection Operator
                  </option>
                  <option value="ACCOUNTANT">Accountant</option>
                </select>
              </Field>

              {isCenterAdmin ? (
                <Field label="Login Email">
                  <input
                    type="email"
                    value={account.email}
                    onChange={(e) => updateAccount("email", e.target.value)}
                    maxLength={180}
                    autoComplete="username"
                    required
                  />
                </Field>
              ) : (
                <Field label="Username">
                  <input
                    type="text"
                    value={account.username}
                    onChange={(e) => updateAccount("username", e.target.value)}
                    minLength={3}
                    maxLength={60}
                    pattern="[A-Za-z0-9._-]{3,60}"
                    title="Use 3 to 60 letters, numbers, dot, underscore or hyphen"
                    autoComplete="username"
                    required
                  />
                </Field>
              )}

              <Field
                label={
                  isCenterAdmin
                    ? "Password (8 to 72 characters)"
                    : "Password (2 to 4 characters)"
                }
              >
                <input
                  type="password"
                  value={account.password}
                  onChange={(e) => updateAccount("password", e.target.value)}
                  minLength={isCenterAdmin ? 8 : 2}
                  maxLength={isCenterAdmin ? 72 : 4}
                  autoComplete="new-password"
                  required
                />
              </Field>

              <Field label="Confirm Password">
                <input
                  type="password"
                  value={account.confirmPassword}
                  onChange={(e) =>
                    updateAccount("confirmPassword", e.target.value)
                  }
                  minLength={isCenterAdmin ? 8 : 2}
                  maxLength={isCenterAdmin ? 72 : 4}
                  autoComplete="new-password"
                  required
                />
              </Field>

              <div>
                <button
                  className="primary-btn"
                  type="submit"
                  disabled={saving || !accountCenter.active}
                >
                  <ShieldCheck
                    size={16}
                    style={{ marginRight: 6, verticalAlign: "middle" }}
                  />
                  {saving ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>

            <p
              style={{
                marginBottom: 0,
                color: "var(--muted, #64748b)",
                fontSize: 13,
              }}
            >
              {isCenterAdmin
                ? "Center Admin logs in using Email and Password."
                : "Operator and Accountant log in using Username and a 2 to 4 character Password. Email is not required."}{" "}
              Each account is linked only to this center.
            </p>
          </div>
        </section>
      )}

      <section className="panel">
        <h2>Centers</h2>

        {rows.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Center</th>
                  <th>Type</th>
                  <th>Address</th>
                  <th>Status</th>
                  <th>Sub Users</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((center) => {
                  const active = center.active !== false;

                  return (
                    <tr key={center.id}>
                      <td>
                        <strong>{center.name}</strong>
                        <div
                          style={{
                            color: "var(--muted, #64748b)",
                            fontSize: 12,
                          }}
                        >
                          ID: {center.id}
                        </div>
                      </td>

                      <td>
                        {center.centerType === "SALES"
                          ? "Milk Sales"
                          : "Milk Collection"}
                      </td>

                      <td>{center.address || "—"}</td>

                      <td>
                        <span className="status-pill">
                          {active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <span
                          style={{
                            display: "inline-flex",
                            gap: 5,
                            alignItems: "center",
                          }}
                        >
                          <UserRound size={15} />
                          {center.accountCount ?? (center.hasAccount ? 1 : 0)}
                        </span>
                        <div
                          style={{
                            color: "var(--muted, #64748b)",
                            fontSize: 12,
                          }}
                        >
                          {center.activeAccountCount ?? "—"} active
                        </div>
                      </td>

                      <td>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 7,
                          }}
                        >
                          {active && (
                            <>
                              <button
                                className="secondary-btn"
                                type="button"
                                onClick={() => startEdit(center)}
                                title="Edit center"
                              >
                                <Pencil size={15} /> Edit
                              </button>

                              <button
                                className="primary-btn"
                                type="button"
                                onClick={() => openAccount(center)}
                              >
                                <Users size={15} /> Manage Sub Users
                              </button>

                              <button
                                className="secondary-btn"
                                type="button"
                                onClick={() => deactivateCenter(center)}
                                title="Deactivate center"
                                style={{ color: "#b42318" }}
                              >
                                <Trash2 size={15} /> Delete
                              </button>
                            </>
                          )}

                          {!active && (
                            <span style={{ color: "var(--muted, #64748b)" }}>
                              Deactivated
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No centers created yet.</Empty>
        )}
      </section>
    </>
  );
}
