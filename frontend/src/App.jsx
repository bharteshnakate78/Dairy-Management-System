import React, { useCallback, useEffect, useMemo, useState } from "react";

import {
  LayoutDashboard,
  Users,
  Milk,
  Calculator,
  Wallet,
  FileBarChart,
  Languages,
  Menu,
  X,
  LogOut,
  RefreshCw,
  Building2,
  CheckCircle2,
  AlertCircle,
  Truck,
  Package,
  Wheat,
  UserCog,
  Receipt,
  Banknote,
} from "lucide-react";

import { Delivery } from "./components/operations/Delivery.jsx";
import { MilkInventory } from "./components/operations/MilkInventory.jsx";
import { CattleFeed } from "./components/operations/CattleFeed.jsx";
import { StaffFinance } from "./components/operations/StaffFinance.jsx";
import { DairyCompanySales } from "./components/operations/DairyCompanySales.jsx";
import { RetailMilkSales } from "./components/operations/RetailMilkSales.jsx";

import { Login } from "./components/pages/Login.jsx";
import { Dashboard } from "./components/pages/Dashboard.jsx";
import { Members } from "./components/pages/Members.jsx";
import { Collection } from "./components/pages/Collection.jsx";
import { Rates } from "./components/pages/Rates.jsx";
import { Payments } from "./components/pages/Payments.jsx";
import { Reports } from "./components/pages/Reports.jsx";
import { Centers } from "./components/pages/Centers.jsx";
import { MemberAdvance } from "./components/pages/MemberAdvance.jsx";

import { request, startOfMonth, today } from "./utils.js";

const words = {
  mr: {
    dashboard: "डॅशबोर्ड",
    farmers: "सभासद",
    collection: "दूध संकलन",
    rates: "दर पत्रक",
    payments: "पेमेंट / ताळेबंद",
    advance: "सभासद Advance",
    reports: "अहवाल",
    centers: "केंद्र व्यवस्थापन",
    retailSales: "किरकोळ दूध विक्री",
    dairySales: "डेअरी कंपनी विक्री",
    delivery: "घरपोच दूध",
    inventory: "दूध स्टॉक",
    feed: "पशुखाद्य",
    staff: "कर्मचारी व पगार",
    expenses: "खर्च नोंद",
    cashbook: "रोकड वही",
    welcome: "नमस्कार",
    today: "आजचे संकलन",
    cow: "गाय दूध",
    buffalo: "म्हैस दूध",
    amount: "एकूण रक्कम",
    members: "एकूण सभासद",
    quick: "जलद कृती",
    addMember: "सभासद जोडा",
    newCollection: "दूध नोंद करा",
    recent: "अलीकडील नोंदी",
    memberCode: "सभासद क्रमांक",
    name: "नाव",
    mobile: "मोबाईल",
    village: "गाव",
    center: "केंद्र",
    save: "जतन करा",
    date: "दिनांक",
    shift: "सत्र",
    morning: "सकाळ",
    evening: "संध्याकाळ",
    milkType: "दुधाचा प्रकार",
    litres: "लिटर",
    fat: "फॅट",
    snf: "SNF",
    rate: "दर / लिटर",
    login: "लॉगिन",
    email: "ईमेल",
    password: "पासवर्ड",
    logout: "बाहेर पडा",
    selectCenter: "केंद्र निवडा",
    noData: "नोंदी उपलब्ध नाहीत",
    language: "English",
  },

  en: {
    dashboard: "Dashboard",
    farmers: "Members",
    collection: "Milk Collection",
    rates: "Rate Chart",
    payments: "Payments / Settlement",
    advance: "Member Advance",
    reports: "Reports",
    centers: "Center Management",
    retailSales: "Counter Milk Sales",
    dairySales: "Dairy Company Sales",
    delivery: "Home Delivery",
    inventory: "Milk Stock",
    feed: "Cattle Feed",
    staff: "Employees & Payroll",
    expenses: "Expenses",
    cashbook: "Cash / Bank Book",
    welcome: "Welcome",
    today: "Today's Collection",
    cow: "Cow Milk",
    buffalo: "Buffalo Milk",
    amount: "Total Amount",
    members: "Total Members",
    quick: "Quick Actions",
    addMember: "Add Member",
    newCollection: "New Collection",
    recent: "Recent Entries",
    memberCode: "Member Code",
    name: "Name",
    mobile: "Mobile",
    village: "Village",
    center: "Center",
    save: "Save",
    date: "Date",
    shift: "Shift",
    morning: "Morning",
    evening: "Evening",
    milkType: "Milk Type",
    litres: "Litres",
    fat: "FAT",
    snf: "SNF",
    rate: "Rate / Litre",
    login: "Sign in",
    email: "Email",
    password: "Password",
    logout: "Logout",
    selectCenter: "Select center",
    noData: "No records found",
    language: "मराठी",
  },
};

const nav = [
  ["dashboard", LayoutDashboard],
  ["farmers", Users],
  ["collection", Milk],
  ["rates", Calculator],
  ["payments", Wallet],
  ["advance", Wallet],
  ["retailSales", Receipt],
  ["dairySales", Building2],
  ["delivery", Truck],
  ["inventory", Package],
  ["feed", Wheat],
  ["staff", UserCog],
  ["expenses", Receipt],
  ["cashbook", Banknote],
  ["reports", FileBarChart],
  ["centers", Building2],
];

function Notice({ notice, clear }) {
  if (!notice) return null;

  return (
    <div className={`notice ${notice.type}`}>
      <span>
        {notice.type === "error" ? (
          <AlertCircle size={18} />
        ) : (
          <CheckCircle2 size={18} />
        )}
      </span>

      <span>{notice.text}</span>

      <button onClick={clear} aria-label="Close">
        ×
      </button>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState("mr");

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("datta_user") || "null");
    } catch {
      return null;
    }
  });

  const [page, setPage] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState(null);

  const [centers, setCenters] = useState([]);
  const [centerId, setCenterId] = useState("");

  const [members, setMembers] = useState([]);
  const [entries, setEntries] = useState([]);
  const [rates, setRates] = useState([]);

  const [loading, setLoading] = useState(false);

  const t = words[lang];

  const notify = useCallback((text, type = "success") => {
    setNotice({ text, type });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("datta_token");
    localStorage.removeItem("datta_user");

    setUser(null);
    setCenterId("");
    setCenters([]);
    setMembers([]);
    setEntries([]);
    setRates([]);
  }, []);

  useEffect(() => {
    const handler = () => logout();

    window.addEventListener("datta:logout", handler);

    return () => {
      window.removeEventListener("datta:logout", handler);
    };
  }, [logout]);

  // Load base data after login.
  const loadBase = useCallback(async () => {
    if (!user) return;

    setLoading(true);

    try {
      const results = await Promise.allSettled([
        request("/centers"),
        request("/members"),
        request("/rate-chart"),
      ]);

      if (results[0].status === "fulfilled") {
        const centerData = results[0].value || [];

        setCenters(centerData);

        setCenterId((current) => {
          if (current) return current;

          if (user.role === "SUPER_ADMIN") {
            return "ALL";
          }

          return centerData.length > 0
            ? String(centerData[0].id)
            : "";
        });
      } else {
        console.error("CENTERS API ERROR:", results[0].reason);

        notify(
          "Centers load झाले नाहीत: " +
            (results[0].reason?.message || "Unknown error"),
          "error",
        );
      }

      if (results[1].status === "fulfilled") {
        const memberData = results[1].value || [];

        console.log("MEMBERS API DATA:", memberData);

        setMembers(memberData);
      } else {
        console.error("MEMBERS API ERROR:", results[1].reason);

        notify(
          "Members load झाले नाहीत: " +
            (results[1].reason?.message || "Unknown error"),
          "error",
        );
      }

      if (results[2].status === "fulfilled") {
        setRates(results[2].value || []);
      } else {
        console.error("RATE CHART API ERROR:", results[2].reason);
      }
    } catch (error) {
      console.error("LOAD BASE ERROR:", error);
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [user, notify]);

  // Load collection entries for selected center.
  const loadCenterData = useCallback(async () => {
    if (!user || !centerId) {
      setEntries([]);
      return;
    }

    try {
      if (centerId === "ALL") {
        const allRows = await Promise.all(
          centers.map(async (center) => {
            const result = await request(
              `/collections?centerId=${center.id}&from=${startOfMonth()}&to=${today()}`,
            );

            return (result || []).map((row) => ({
              ...row,
              centerName: center.name,
            }));
          }),
        );

        setEntries(allRows.flat());
      } else {
        const result = await request(
          `/collections?centerId=${centerId}&from=${startOfMonth()}&to=${today()}`,
        );

        setEntries(result || []);
      }
    } catch (error) {
      console.error("COLLECTION LOAD ERROR:", error);
      notify(error.message, "error");
    }
  }, [user, centerId, centers, notify]);

  useEffect(() => {
    if (user) {
      loadBase();
    }
  }, [user, loadBase]);

  useEffect(() => {
    if (user && centerId) {
      loadCenterData();
    }
  }, [user, centerId, loadCenterData]);

  const selectedCenter =
    centerId === "ALL"
      ? { name: "All Centers / सर्व केंद्रे" }
      : centers.find((center) => String(center.id) === String(centerId));

  const metrics = useMemo(() => {
    const total = entries.reduce(
      (sum, row) => sum + Number(row.litres || 0),
      0,
    );

    const cow = entries
      .filter((row) => row.milkType === "COW")
      .reduce((sum, row) => sum + Number(row.litres || 0), 0);

    const buffalo = entries
      .filter((row) => row.milkType === "BUFFALO")
      .reduce((sum, row) => sum + Number(row.litres || 0), 0);

    const amount = entries.reduce(
      (sum, row) => sum + Number(row.amount || 0),
      0,
    );

    const todays = entries.filter((row) => row.date === today());

    return {
      total,
      cow,
      buffalo,
      amount,
      todayTotal: todays.reduce(
        (sum, row) => sum + Number(row.litres || 0),
        0,
      ),
    };
  }, [entries]);

  function handleLogin(result) {
    localStorage.setItem("datta_token", result.token);
    localStorage.setItem("datta_user", JSON.stringify(result.user));

    setUser(result.user);
    setPage("dashboard");
  }

  if (!user) {
    return <Login onLogin={handleLogin} lang={lang} setLang={setLang} t={t} />;
  }

  const go = (id) => {
    setPage(id);
    setMobileOpen(false);
    setNotice(null);
  };

  const refresh = async () => {
    await loadBase();
    await loadCenterData();

    notify("Data refreshed");
  };

  const selectedCenterMembers = members.filter((member) => {
    if (!centerId || centerId === "ALL") return false;

    const memberCenterId =
      member.centerId ?? member.center?.id ?? member.center?.centerId;

    return String(memberCenterId) === String(centerId);
  });

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Milk size={24} />
          </div>

          <div>
            <b>दत्त दूध संस्था</b>
            <small>DATTA DAIRY</small>
          </div>

          <button
            className="close-nav"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X />
          </button>
        </div>

        <div className="society-tag">MILK PRODUCERS CO-OP</div>

        <nav>
          {nav.map(([id, Icon]) => (
            <button
              key={id}
              className={`nav-item ${page === id ? "active" : ""}`}
              onClick={() => go(id)}
            >
              <Icon size={18} />
              <span>{t[id]}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="user-avatar">
            {(user.name || "A").slice(0, 1).toUpperCase()}
          </div>

          <div className="user-meta">
            <b>{user.name || user.email}</b>
            <small>{user.role || "STAFF"}</small>
          </div>

          <button className="logout-icon" onClick={logout} title={t.logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="scrim" onClick={() => setMobileOpen(false)} />
      )}

      <main className="main-area">
        <header className="topbar">
          <button
            className="menu-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu />
          </button>

          <div className="crumb">
            दत्त दूध उत्पादक सहकारी संस्था
            <span>/</span>
            {t[page]}
          </div>

          <div className="top-actions">
            <select
              className="center-select"
              value={centerId}
              onChange={(e) => setCenterId(e.target.value)}
              aria-label={t.selectCenter}
            >
              <option value="">{t.selectCenter}</option>

              {user.role === "SUPER_ADMIN" && (
                <option value="ALL">All Centers / सर्व केंद्रे</option>
              )}

              {centers.map((center) => (
                <option value={center.id} key={center.id}>
                  {center.name}
                </option>
              ))}
            </select>

            <button
              className="language-toggle"
              onClick={() =>
                setLang((current) => (current === "mr" ? "en" : "mr"))
              }
            >
              <Languages size={16} />
              {t.language}
            </button>

            <button className="icon-btn" onClick={refresh} title="Refresh">
              <RefreshCw size={17} />
            </button>

            <div className="top-avatar">
              {(user.name || "A").slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="content">
          <Notice notice={notice} clear={() => setNotice(null)} />

          {page === "dashboard" && (
            <Dashboard
              t={t}
              user={user}
              selectedCenter={selectedCenter}
              metrics={metrics}
              entries={entries}
              members={members}
              go={go}
              loading={loading}
            />
          )}

          {page === "farmers" && (
            <Members
              t={t}
              centers={centers}
              centerId={centerId}
              rows={members.filter(
                (member) =>
                  centerId === "ALL" ||
                  !centerId ||
                  String(
                    member.centerId ??
                      member.center?.id ??
                      member.center?.centerId,
                  ) === String(centerId),
              )}
              reload={loadBase}
              notify={notify}
            />
          )}

          {page === "collection" && (
            <Collection
              t={t}
              members={selectedCenterMembers}
              centerId={centerId}
              rows={entries}
              reload={loadCenterData}
              notify={notify}
            />
          )}

          {page === "rates" && (
            <Rates t={t} rows={rates} reload={loadBase} notify={notify} />
          )}

          {page === "payments" && (
            <Payments
              t={t}
              centerId={centerId}
              selectedCenter={selectedCenter}
              notify={notify}
            />
          )}

          {page === "advance" && (
            <MemberAdvance
              centerId={centerId}
              members={selectedCenterMembers}
              notify={notify}
            />
          )}

          {page === "retailSales" && (
            <RetailMilkSales centerId={centerId} notify={notify} />
          )}

          {page === "dairySales" && (
            <DairyCompanySales centerId={centerId} notify={notify} />
          )}

          {page === "delivery" && (
            <Delivery centerId={centerId} notify={notify} />
          )}

          {page === "inventory" && (
            <MilkInventory centerId={centerId} notify={notify} />
          )}

          {page === "feed" && (
            <CattleFeed centerId={centerId} notify={notify} />
          )}

          {(page === "staff" || page === "expenses" || page === "cashbook") && (
            <StaffFinance page={page} centerId={centerId} notify={notify} />
          )}

          {page === "reports" && (
            <Reports
              t={t}
              rows={entries}
              selectedCenter={selectedCenter}
              centerId={centerId}
            />
          )}

          {page === "centers" && (
            <Centers t={t} rows={centers} reload={loadBase} notify={notify} />
          )}
        </div>
      </main>
    </div>
  );
}

