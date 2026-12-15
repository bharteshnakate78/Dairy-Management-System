import { useEffect, useState } from "react";
import {
  Building2,
  IndianRupee,
  Milk,
  Truck,
  Wallet,
} from "lucide-react";
import { Field, PageTitle, Stat } from "../Shared.jsx";
import { money, number, request, startOfMonth, today } from "../../utils.js";

export function DairyCompanySales({ centerId, notify }) {
  const [companies, setCompanies] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [payments, setPayments] = useState([]);
  const [company, setCompany] = useState({
    companyName: "",
    contactPerson: "",
    mobile: "",
    address: "",
  });
  const [shipment, setShipment] = useState({
    companyId: "",
    shipmentDate: today(),
    milkType: "COW",
    litres: "",
    fat: "",
    snf: "",
    ratePerLitre: "",
    invoiceNumber: "",
    vehicleNumber: "",
    note: "",
  });
  const [payment, setPayment] = useState({
    shipmentId: "",
    paymentDate: today(),
    amount: "",
    paymentMethod: "BANK",
    referenceNumber: "",
    note: "",
  });
  const from = startOfMonth(),
    to = today();
  async function load() {
    if (!centerId || centerId === "ALL") return;
    try {
      const [c, s, p] = await Promise.all([
        request(`/dairy-companies/companies?centerId=${centerId}`),
        request(
          `/dairy-companies/shipments?centerId=${centerId}&from=${from}&to=${to}`,
        ),
        request(
          `/dairy-companies/payments?centerId=${centerId}&from=${from}&to=${to}`,
        ),
      ]);
      setCompanies(c || []);
      setShipments(s || []);
      setPayments(p || []);
      if (!shipment.companyId && c?.length)
        setShipment((v) => ({ ...v, companyId: String(c[0].id) }));
    } catch (e) {
      notify(e.message, "error");
    }
  }
  useEffect(() => {
    load();
  }, [centerId]);
  async function saveCompany(e) {
    e.preventDefault();
    try {
      const saved = await request("/dairy-companies/companies", {
        method: "POST",
        body: JSON.stringify({ ...company, centerId: Number(centerId) }),
      });
      setCompany({
        companyName: "",
        contactPerson: "",
        mobile: "",
        address: "",
      });
      setShipment((v) => ({ ...v, companyId: String(saved.id) }));
      notify("Dairy company added");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }
  async function saveShipment(e) {
    e.preventDefault();
    try {
      await request("/dairy-companies/shipments", {
        method: "POST",
        body: JSON.stringify({
          ...shipment,
          centerId: Number(centerId),
          companyId: Number(shipment.companyId),
          litres: Number(shipment.litres),
          fat: Number(shipment.fat),
          snf: Number(shipment.snf),
          ratePerLitre: Number(shipment.ratePerLitre),
        }),
      });
      setShipment((v) => ({
        ...v,
        litres: "",
        fat: "",
        snf: "",
        invoiceNumber: "",
        vehicleNumber: "",
        note: "",
      }));
      notify("Company milk dispatch saved; stock reduced automatically");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }
  async function savePayment(e) {
    e.preventDefault();
    const selected = shipments.find(
      (x) => String(x.id) === String(payment.shipmentId),
    );
    if (!selected) return notify("Select a shipment first", "error");
    try {
      await request("/dairy-companies/payments", {
        method: "POST",
        body: JSON.stringify({
          ...payment,
          centerId: Number(centerId),
          companyId: Number(selected.companyId),
          shipmentId: Number(payment.shipmentId),
          amount: Number(payment.amount),
        }),
      });
      setPayment((v) => ({ ...v, amount: "", referenceNumber: "", note: "" }));
      notify("Company payment recorded");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }
  if (!centerId || centerId === "ALL")
    return (
      <>
        <PageTitle
          title="डेअरी कंपनी विक्री"
          desc="प्रथम एक विशिष्ट दूध संकलन केंद्र निवडा."
        />
        <div className="notice error">
          कंपनी व्यवहारांसाठी वरून स्वतंत्र केंद्र निवडा.
        </div>
      </>
    );
  const outstanding = shipments.reduce((a, x) => a + Number(x.balance || 0), 0);
  return (
    <>
      <PageTitle
        title="डेअरी कंपनी विक्री / Dairy Company Dispatch"
        desc="Gokul is preloaded for each center. Add, deactivate or switch companies without changing old dispatch records."
      />
      <div className="stats-grid">
        <Stat
          icon={Building2}
          label="Active Companies"
          value={companies.length}
        />
        <Stat
          icon={Truck}
          label="Milk Dispatched (this month)"
          value={`${number(shipments.reduce((a, x) => a + Number(x.litres || 0), 0))} L`}
        />
        <Stat
          icon={IndianRupee}
          label="Dispatch Value"
          value={money(
            shipments.reduce((a, x) => a + Number(x.totalAmount || 0), 0),
          )}
        />
        <Stat
          icon={Wallet}
          label="Company Outstanding"
          value={money(outstanding)}
        />
      </div>
      <section className="panel">
        <h2>कंपनी व्यवस्थापन / Dairy Company Master</h2>
        <p className="muted">
          सध्या Gokul उपलब्ध आहे. भविष्यात Warana किंवा इतर कंपनी जोडा; जुने
          व्यवहार कंपनीच्या नावासह सुरक्षित राहतील.
        </p>
        <form className="form-grid" onSubmit={saveCompany}>
          <Field label="Company Name">
            <input
              value={company.companyName}
              onChange={(e) =>
                setCompany({ ...company, companyName: e.target.value })
              }
              placeholder="Gokul / Warana / Other"
              required
            />
          </Field>
          <Field label="Contact Person">
            <input
              value={company.contactPerson}
              onChange={(e) =>
                setCompany({ ...company, contactPerson: e.target.value })
              }
            />
          </Field>
          <Field label="Mobile">
            <input
              value={company.mobile}
              onChange={(e) =>
                setCompany({ ...company, mobile: e.target.value })
              }
            />
          </Field>
          <Field label="Address">
            <input
              value={company.address}
              onChange={(e) =>
                setCompany({ ...company, address: e.target.value })
              }
            />
          </Field>
          <button className="primary-btn">Add Company</button>
        </form>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Contact</th>
                <th>Mobile</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id}>
                  <td>{c.companyName}</td>
                  <td>{c.contactPerson || "—"}</td>
                  <td>{c.mobile || "—"}</td>
                  <td>{c.active ? "Active" : "Inactive"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>कंपनीला दूध पाठवा / Record Milk Dispatch</h2>
        <form className="form-grid" onSubmit={saveShipment}>
          <Field label="Dairy Company">
            <select
              value={shipment.companyId}
              onChange={(e) =>
                setShipment({ ...shipment, companyId: e.target.value })
              }
              required
            >
              <option value="">Select company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input
              type="date"
              value={shipment.shipmentDate}
              onChange={(e) =>
                setShipment({ ...shipment, shipmentDate: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Milk Type">
            <select
              value={shipment.milkType}
              onChange={(e) =>
                setShipment({ ...shipment, milkType: e.target.value })
              }
            >
              <option value="COW">Cow</option>
              <option value="BUFFALO">Buffalo</option>
            </select>
          </Field>
          <Field label="Litres">
            <input
              type="number"
              min="0.001"
              step="0.001"
              value={shipment.litres}
              onChange={(e) =>
                setShipment({ ...shipment, litres: e.target.value })
              }
              required
            />
          </Field>
          <Field label="FAT">
            <input
              type="number"
              min="0"
              step="0.1"
              value={shipment.fat}
              onChange={(e) =>
                setShipment({ ...shipment, fat: e.target.value })
              }
              required
            />
          </Field>
          <Field label="SNF">
            <input
              type="number"
              min="0"
              step="0.1"
              value={shipment.snf}
              onChange={(e) =>
                setShipment({ ...shipment, snf: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Company Rate / Litre">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={shipment.ratePerLitre}
              onChange={(e) =>
                setShipment({ ...shipment, ratePerLitre: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Invoice / Slip No">
            <input
              value={shipment.invoiceNumber}
              onChange={(e) =>
                setShipment({ ...shipment, invoiceNumber: e.target.value })
              }
            />
          </Field>
          <Field label="Vehicle No">
            <input
              value={shipment.vehicleNumber}
              onChange={(e) =>
                setShipment({ ...shipment, vehicleNumber: e.target.value })
              }
            />
          </Field>
          <Field label="Note">
            <input
              value={shipment.note}
              onChange={(e) =>
                setShipment({ ...shipment, note: e.target.value })
              }
            />
          </Field>
          <button className="primary-btn">Save Dispatch & Reduce Stock</button>
        </form>
        <p className="muted">
          Dispatch is saved against the selected company. Cow/buffalo stock is
          checked and reduced in the same database transaction; negative stock
          is rejected.
        </p>
      </section>
      <section className="panel">
        <h2>Company Dispatch Ledger / कंपनी व्यवहार</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Company</th>
                <th>Milk</th>
                <th>Litres</th>
                <th>FAT / SNF</th>
                <th>Rate</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Slip</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((x) => (
                <tr key={x.id}>
                  <td>{x.shipmentDate}</td>
                  <td>{x.companyName}</td>
                  <td>{x.milkType}</td>
                  <td>{number(x.litres)}</td>
                  <td>
                    {x.fat} / {x.snf}
                  </td>
                  <td>{money(x.ratePerLitre)}</td>
                  <td>{money(x.totalAmount)}</td>
                  <td>{money(x.paidAmount)}</td>
                  <td>{money(x.balance)}</td>
                  <td>{x.invoiceNumber || `#${x.id}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <h2>कंपनी पेमेंट / Record Company Payment</h2>
        <form className="form-grid" onSubmit={savePayment}>
          <Field label="Shipment">
            <select
              value={payment.shipmentId}
              onChange={(e) =>
                setPayment({ ...payment, shipmentId: e.target.value })
              }
              required
            >
              <option value="">Select outstanding shipment</option>
              {shipments
                .filter((x) => Number(x.balance) > 0)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    #{x.id} · {x.companyName} · Balance {money(x.balance)}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Payment Date">
            <input
              type="date"
              value={payment.paymentDate}
              onChange={(e) =>
                setPayment({ ...payment, paymentDate: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Amount">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={payment.amount}
              onChange={(e) =>
                setPayment({ ...payment, amount: e.target.value })
              }
              required
            />
          </Field>
          <Field label="Method">
            <select
              value={payment.paymentMethod}
              onChange={(e) =>
                setPayment({ ...payment, paymentMethod: e.target.value })
              }
            >
              <option value="BANK">Bank</option>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
            </select>
          </Field>
          <Field label="Reference No">
            <input
              value={payment.referenceNumber}
              onChange={(e) =>
                setPayment({ ...payment, referenceNumber: e.target.value })
              }
            />
          </Field>
          <Field label="Note">
            <input
              value={payment.note}
              onChange={(e) => setPayment({ ...payment, note: e.target.value })}
            />
          </Field>
          <button className="primary-btn">Save Payment</button>
        </form>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Company</th>
                <th>Shipment</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.paymentDate}</td>
                  <td>{p.companyName}</td>
                  <td>#{p.shipmentId}</td>
                  <td>{money(p.amount)}</td>
                  <td>{p.paymentMethod}</td>
                  <td>{p.referenceNumber || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
