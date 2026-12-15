import { useEffect, useState } from "react";
import { IndianRupee, Milk, Receipt, Wallet, Save } from "lucide-react";
import { Field, PageTitle, Stat } from "../Shared.jsx";
import { money, number, request, startOfMonth, today } from "../../utils.js";

const PACKS = [
  { value: "1L", label: "1 Litre", litres: 1 },
  { value: "750ML", label: "750 ML", litres: 0.75 },
  { value: "500ML", label: "500 ML", litres: 0.5 },
  { value: "250ML", label: "250 ML", litres: 0.25 },
];

const emptyRates = () => ({
  COW: { "1L": "", "750ML": "", "500ML": "", "250ML": "" },
  BUFFALO: { "1L": "", "750ML": "", "500ML": "", "250ML": "" },
});

const emptyCustomer = () => ({
  customerCode: "",
  fullName: "",
  mobile: "",
  address: "",
});

export function RetailMilkSales({ centerId, notify }) {
  const [customers, setCustomers] = useState([]);
  const [sales, setSales] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [rates, setRates] = useState(emptyRates());
  const [savingRate, setSavingRate] = useState("");
  const [customerForm, setCustomerForm] = useState(emptyCustomer());

  const [form, setForm] = useState({
    customerId: "",
    customerName: "",
    saleDate: today(),
    milkType: "COW",
    packSize: "1L",
    packCount: "1",
    saleType: "RETAIL",
    deliveryMode: "COUNTER",
    paidAmount: "",
    paymentMethod: "CASH",
    deliveryNote: "",
  });

  const pack = PACKS.find((p) => p.value === form.packSize) || PACKS[0];
  const packPrice = Number(rates[form.milkType]?.[form.packSize] || 0);
  const packCount = Number(form.packCount || 0);
  const totalLitres = pack.litres * packCount;
  const totalAmount = packPrice * packCount;
  const ratePerLitre = packPrice / pack.litres;
  const paidAmount =
    form.paidAmount === "" ? totalAmount : Number(form.paidAmount);

  // LOAD EACH API INDEPENDENTLY
  async function loadCustomers() {
    try {
      const data = await request(`/sales/customers?centerId=${centerId}`);
      setCustomers(data || []);
    } catch (e) {
      notify(e.message, "error");
    }
  }

  async function loadSales() {
    try {
      const data = await request(
        `/sales?centerId=${centerId}&from=${startOfMonth()}&to=${today()}`,
      );
      setSales(data || []);
    } catch (e) {
      setSales([]);
      notify("Sales list load failed: " + e.message, "error");
    }
  }

  async function loadRates() {
    try {
      const data = await request(`/sales/counter-rates?centerId=${centerId}`);
      const next = emptyRates();

      (data || []).forEach((x) => {
        if (next[x.milkType] && Object.hasOwn(next[x.milkType], x.packSize)) {
          next[x.milkType][x.packSize] = String(x.packPrice);
        }
      });

      setRates(next);
    } catch (e) {
      notify("Rates load failed: " + e.message, "error");
    }
  }

  async function load() {
    if (!centerId || centerId === "ALL") return;

    await Promise.allSettled([loadCustomers(), loadSales(), loadRates()]);
  }

  useEffect(() => {
    load();
  }, [centerId]);

  // SAVE PACK RATE
  async function saveRate(milkType, packSize) {
    if (!centerId || centerId === "ALL") return;

    const value = rates[milkType]?.[packSize];

    if (value === "" || !Number.isFinite(Number(value)) || Number(value) <= 0) {
      notify("दर 0 पेक्षा जास्त असावा.", "error");
      return;
    }

    const key = `${milkType}-${packSize}`;
    setSavingRate(key);

    try {
      const saved = await request("/sales/counter-rates", {
        method: "PUT",
        body: JSON.stringify({
          centerId: Number(centerId),
          milkType,
          packSize,
          packPrice: Number(value),
        }),
      });

      setRates((old) => ({
        ...old,
        [milkType]: {
          ...old[milkType],
          [packSize]: String(saved.packPrice),
        },
      }));

      notify(
        `${milkType === "COW" ? "Cow" : "Buffalo"} ${packSize} दर Save झाला.`,
        "success",
      );
    } catch (e) {
      notify("Rate save failed: " + e.message, "error");
    } finally {
      setSavingRate("");
    }
  }

  // ADD CUSTOMER
  async function addCustomer(e) {
    e.preventDefault();

    if (!centerId || centerId === "ALL") return;

    if (!customerForm.customerCode.trim() || !customerForm.fullName.trim()) {
      notify("Customer Code आणि Name आवश्यक आहे.", "error");
      return;
    }

    try {
      const saved = await request("/sales/customers", {
        method: "POST",
        body: JSON.stringify({
          centerId: Number(centerId),
          customerCode: customerForm.customerCode.trim(),
          fullName: customerForm.fullName.trim(),
          mobile: customerForm.mobile.trim(),
          address: customerForm.address.trim(),
        }),
      });

      setCustomers((old) => [...old, saved]);
      setCustomerForm(emptyCustomer());
      notify("Customer successfully added.", "success");
    } catch (e) {
      notify(e.message, "error");
    }
  }

  // SAVE RETAIL SALE
  async function saveSale(e) {
    e.preventDefault();

    if (!centerId || centerId === "ALL") return;

    if (packPrice <= 0) {
      notify("या Milk Type आणि Pack Size चा rate आधी Save करा.", "error");
      return;
    }

    if (!Number.isInteger(packCount) || packCount <= 0 || totalLitres <= 0) {
      notify("Pack संख्या योग्य भरा.", "error");
      return;
    }

    if (
      !Number.isFinite(paidAmount) ||
      paidAmount < 0 ||
      paidAmount > totalAmount
    ) {
      notify(
        "Paid Amount हा Total पेक्षा जास्त किंवा 0 पेक्षा कमी असू शकत नाही.",
        "error",
      );
      return;
    }

    if (paidAmount < totalAmount && !form.customerId) {
      notify("Credit Sale साठी Customer निवडणे आवश्यक आहे.", "error");
      return;
    }

    try {
      const saved = await request("/sales", {
        method: "POST",
        body: JSON.stringify({
          centerId: Number(centerId),
          customerId: form.customerId ? Number(form.customerId) : null,
          customerName: form.customerId
            ? null
            : form.customerName.trim() || null,
          saleDate: form.saleDate,
          milkType: form.milkType,
          saleType: "RETAIL",
          deliveryMode: "COUNTER",
          litres: Number(totalLitres.toFixed(3)),
          ratePerLitre: Number(ratePerLitre.toFixed(2)),
          paidAmount: Number(paidAmount.toFixed(2)),
          paymentMethod: form.paymentMethod,
          deliveryNote: form.deliveryNote,
        }),
      });

      setReceipt({
        ...saved,
        packSize: form.packSize,
        packCount,
      });

      setForm((old) => ({
        ...old,
        customerId: "",
        customerName: "",
        packCount: "1",
        paidAmount: "",
        deliveryNote: "",
      }));

      notify("Retail sale saved successfully.", "success");
      await loadSales();
    } catch (e) {
      notify("Sale save failed: " + e.message, "error");
    }
  }

  function printReceipt() {
    if (receipt) window.print();
  }

  if (!centerId || centerId === "ALL") {
    return (
      <PageTitle
        title="किरकोळ दूध विक्री"
        desc="कृपया एक दूध संकलन केंद्र निवडा."
      />
    );
  }

  return (
    <>
      <PageTitle
        title="किरकोळ दूध विक्री / Counter Milk Sales"
        desc="Cow आणि Buffalo चे स्वतंत्र Pack Rates, Milk Stock deduction आणि Receipt."
      />

      {/* PACK RATE SETUP */}
      <section className="panel">
        <h2>Counter Milk Rate Setup / पॅकेटचे दर</h2>
        <p className="muted">
          प्रत्येक केंद्रासाठी Cow आणि Buffalo चे स्वतंत्र दर Save करा. Save
          केलेले दर Database मध्ये कायम राहतील.
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Milk Type</th>
                <th>Pack Size</th>
                <th>Rate / Pack (₹)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {["COW", "BUFFALO"].flatMap((type) =>
                PACKS.map((p) => {
                  const key = `${type}-${p.value}`;

                  return (
                    <tr key={key}>
                      <td>{type === "COW" ? "Cow Milk" : "Buffalo Milk"}</td>
                      <td>{p.label}</td>
                      <td>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={rates[type][p.value]}
                          placeholder="दर भरा"
                          onChange={(e) =>
                            setRates((old) => ({
                              ...old,
                              [type]: {
                                ...old[type],
                                [p.value]: e.target.value,
                              },
                            }))
                          }
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={savingRate === key}
                          onClick={() => saveRate(type, p.value)}
                        >
                          <Save size={15} />
                          {savingRate === key ? "Saving..." : "Save Rate"}
                        </button>
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SALES SUMMARY */}
      <div className="stats-grid">
        <Stat
          icon={Receipt}
          label="Today's Sales"
          value={sales.filter((x) => x.saleDate === today()).length}
        />
        <Stat
          icon={Milk}
          label="Litres Sold"
          value={`${number(
            sales.reduce((a, x) => a + Number(x.litres || 0), 0),
          )} L`}
        />
        <Stat
          icon={IndianRupee}
          label="Sales Value"
          value={money(
            sales.reduce((a, x) => a + Number(x.totalAmount || 0), 0),
          )}
        />
        <Stat
          icon={Wallet}
          label="Outstanding"
          value={money(sales.reduce((a, x) => a + Number(x.balance || 0), 0))}
        />
      </div>

      {/* CUSTOMER REGISTRATION */}
      <section className="panel">
        <h2>ग्राहक नोंदणी / Optional Customer Registration</h2>

        <form className="form-grid" onSubmit={addCustomer}>
          <Field label="Customer Code">
            <input
              value={customerForm.customerCode}
              onChange={(e) =>
                setCustomerForm((old) => ({
                  ...old,
                  customerCode: e.target.value,
                }))
              }
              required
            />
          </Field>

          <Field label="Name">
            <input
              value={customerForm.fullName}
              onChange={(e) =>
                setCustomerForm((old) => ({
                  ...old,
                  fullName: e.target.value,
                }))
              }
              required
            />
          </Field>

          <Field label="Mobile">
            <input
              value={customerForm.mobile}
              onChange={(e) =>
                setCustomerForm((old) => ({
                  ...old,
                  mobile: e.target.value,
                }))
              }
            />
          </Field>

          <Field label="Address">
            <input
              value={customerForm.address}
              onChange={(e) =>
                setCustomerForm((old) => ({
                  ...old,
                  address: e.target.value,
                }))
              }
            />
          </Field>

          <button type="submit" className="secondary-btn">
            Add Customer
          </button>
        </form>
      </section>

      {/* NEW SALE */}
      <section className="panel">
        <h2>दूध विक्री नोंद / New Counter Sale</h2>

        <form className="form-grid" onSubmit={saveSale}>
          <Field label="Customer (optional)">
            <select
              value={form.customerId}
              onChange={(e) =>
                setForm((old) => ({
                  ...old,
                  customerId: e.target.value,
                  customerName: "",
                }))
              }
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} · {c.mobile}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Manual Customer Name (optional)">
            <input
              value={form.customerName}
              disabled={Boolean(form.customerId)}
              placeholder={
                form.customerId
                  ? "Registered customer selected"
                  : "ग्राहकाचे नाव"
              }
              onChange={(e) =>
                setForm((old) => ({ ...old, customerName: e.target.value }))
              }
            />
          </Field>

          <Field label="Date">
            <input
              type="date"
              value={form.saleDate}
              onChange={(e) =>
                setForm((old) => ({ ...old, saleDate: e.target.value }))
              }
              required
            />
          </Field>

          <Field label="Milk Type">
            <select
              value={form.milkType}
              onChange={(e) =>
                setForm((old) => ({ ...old, milkType: e.target.value }))
              }
            >
              <option value="COW">Cow Milk</option>
              <option value="BUFFALO">Buffalo Milk</option>
            </select>
          </Field>

          <Field label="Pack Size">
            <select
              value={form.packSize}
              onChange={(e) =>
                setForm((old) => ({ ...old, packSize: e.target.value }))
              }
            >
              {PACKS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Number of Packs">
            <input
              type="number"
              min="1"
              step="1"
              value={form.packCount}
              onChange={(e) =>
                setForm((old) => ({ ...old, packCount: e.target.value }))
              }
              required
            />
          </Field>

          <Field label="Rate / Pack">
            <input
              value={packPrice > 0 ? money(packPrice) : "Rate not set"}
              readOnly
            />
          </Field>

          <Field label="Total Litres">
            <input
              value={totalLitres ? `${number(totalLitres)} L` : "0 L"}
              readOnly
            />
          </Field>

          <Field label="Total Amount">
            <input value={money(totalAmount)} readOnly />
          </Field>

          <Field label="Paid Amount (blank = full paid)">
            <input
              type="number"
              min="0"
              step="0.01"
              max={totalAmount}
              value={form.paidAmount}
              onChange={(e) =>
                setForm((old) => ({ ...old, paidAmount: e.target.value }))
              }
            />
          </Field>

          <Field label="Payment Method">
            <select
              value={form.paymentMethod}
              onChange={(e) =>
                setForm((old) => ({
                  ...old,
                  paymentMethod: e.target.value,
                }))
              }
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI / GPay / PhonePe</option>
              <option value="BANK">Bank</option>
            </select>
          </Field>

          <Field label="Note">
            <input
              value={form.deliveryNote}
              onChange={(e) =>
                setForm((old) => ({
                  ...old,
                  deliveryNote: e.target.value,
                }))
              }
            />
          </Field>

          <button
            type="submit"
            className="primary-btn"
            disabled={packPrice <= 0}
          >
            Save Sale & Print Receipt
          </button>
        </form>

        <p className="muted">
          विक्री Save केल्यावर उपलब्ध Milk Stock मधून Total Litres आपोआप कमी
          होतील. विक्री करण्याआधी Rate Setup मध्ये दर Save करा.
        </p>
      </section>

      {/* RECEIPT */}
      {receipt && (
        <section className="panel" id="retail-receipt">
          <div className="section-title">
            <h2>पावती / Sales Receipt #{receipt.id}</h2>
            <button
              type="button"
              className="primary-btn"
              onClick={printReceipt}
            >
              Print Receipt
            </button>
          </div>

          <div className="receipt-paper">
            <div className="receipt-head">
              <h2>दत्त दूध संस्था</h2>
              <p>DATTA DAIRY · Retail Milk Receipt</p>
            </div>

            <div className="receipt-row">
              <span>Receipt No.</span>
              <b>#{receipt.id}</b>
            </div>

            <div className="receipt-row">
              <span>Date</span>
              <b>{receipt.saleDate}</b>
            </div>

            <div className="receipt-row">
              <span>Customer</span>
              <b>{receipt.customerName || "Walk-in Customer"}</b>
            </div>

            <div className="receipt-row">
              <span>Milk</span>
              <b>{receipt.milkType === "COW" ? "Cow" : "Buffalo"}</b>
            </div>

            <div className="receipt-row">
              <span>Pack</span>
              <b>
                {receipt.packCount} × {receipt.packSize}
              </b>
            </div>

            <div className="receipt-row">
              <span>Quantity</span>
              <b>{number(receipt.litres)} L</b>
            </div>

            <div className="receipt-row">
              <span>Rate / Litre</span>
              <b>{money(receipt.ratePerLitre)}</b>
            </div>

            <div className="receipt-row total">
              <span>Total</span>
              <b>{money(receipt.totalAmount)}</b>
            </div>

            <div className="receipt-row">
              <span>Paid ({receipt.paymentMethod})</span>
              <b>{money(receipt.paidAmount)}</b>
            </div>

            <div className="receipt-row">
              <span>Balance</span>
              <b>{money(receipt.balance)}</b>
            </div>

            <p className="receipt-thanks">धन्यवाद! पुन्हा भेट द्या.</p>
          </div>
        </section>
      )}

      {/* SALES LEDGER */}
      <section className="panel">
        <h2>आजपर्यंतची किरकोळ विक्री / Sales Ledger</h2>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Receipt</th>
                <th>Customer</th>
                <th>Milk</th>
                <th>Litres</th>
                <th>Rate / L</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Method</th>
              </tr>
            </thead>

            <tbody>
              {sales.map((x) => (
                <tr key={x.id}>
                  <td>{x.saleDate}</td>
                  <td>#{x.id}</td>
                  <td>{x.customerName}</td>
                  <td>{x.milkType}</td>
                  <td>{number(x.litres)}</td>
                  <td>{money(x.ratePerLitre)}</td>
                  <td>{money(x.totalAmount)}</td>
                  <td>{money(x.paidAmount)}</td>
                  <td>{money(x.balance)}</td>
                  <td>{x.paymentMethod}</td>
                </tr>
              ))}

              {sales.length === 0 && (
                <tr>
                  <td colSpan="10">No sales available for this period.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

// import { useEffect, useState } from "react";
// import { IndianRupee, Milk, Receipt, Wallet, Save } from "lucide-react";
// import { Field, PageTitle, Stat } from "../Shared.jsx";
// import { money, number, request, startOfMonth, today } from "../../utils.js";

// const PACKS = [
//   { value: "1L", label: "1 Litre", litres: 1 },
//   { value: "750ML", label: "750 ML", litres: 0.75 },
//   { value: "500ML", label: "500 ML", litres: 0.5 },
//   { value: "250ML", label: "250 ML", litres: 0.25 },
// ];

// const emptyRates = () => ({
//   COW: { "1L": "", "750ML": "", "500ML": "", "250ML": "" },
//   BUFFALO: { "1L": "", "750ML": "", "500ML": "", "250ML": "" },
// });

// const emptyCustomer = () => ({
//   customerCode: "",
//   fullName: "",
//   mobile: "",
//   address: "",
// });

// export function RetailMilkSales({ centerId, notify }) {
//   const [customers, setCustomers] = useState([]);
//   const [sales, setSales] = useState([]);
//   const [receipt, setReceipt] = useState(null);
//   const [rates, setRates] = useState(emptyRates());
//   const [savingRate, setSavingRate] = useState("");
//   const [customerForm, setCustomerForm] = useState(emptyCustomer());

//   const [form, setForm] = useState({
//     customerId: "",
//     saleDate: today(),
//     milkType: "COW",
//     packSize: "1L",
//     packCount: "1",
//     saleType: "RETAIL",
//     deliveryMode: "COUNTER",
//     paidAmount: "",
//     paymentMethod: "CASH",
//     deliveryNote: "",
//   });

//   const pack = PACKS.find((p) => p.value === form.packSize) || PACKS[0];
//   const packPrice = Number(rates[form.milkType]?.[form.packSize] || 0);
//   const packCount = Number(form.packCount || 0);
//   const totalLitres = pack.litres * packCount;
//   const totalAmount = packPrice * packCount;
//   const ratePerLitre = packPrice / pack.litres;
//   const paidAmount =
//     form.paidAmount === "" ? totalAmount : Number(form.paidAmount);

//   // LOAD EACH API INDEPENDENTLY
//   async function loadCustomers() {
//     try {
//       const data = await request(`/sales/customers?centerId=${centerId}`);
//       setCustomers(data || []);
//     } catch (e) {
//       notify(e.message, "error");
//     }
//   }

//   async function loadSales() {
//     try {
//       const data = await request(
//         `/sales?centerId=${centerId}&from=${startOfMonth()}&to=${today()}`,
//       );
//       setSales(data || []);
//     } catch (e) {
//       setSales([]);
//       notify("Sales list load failed: " + e.message, "error");
//     }
//   }

//   async function loadRates() {
//     try {
//       const data = await request(`/sales/counter-rates?centerId=${centerId}`);
//       const next = emptyRates();

//       (data || []).forEach((x) => {
//         if (next[x.milkType] && Object.hasOwn(next[x.milkType], x.packSize)) {
//           next[x.milkType][x.packSize] = String(x.packPrice);
//         }
//       });

//       setRates(next);
//     } catch (e) {
//       notify("Rates load failed: " + e.message, "error");
//     }
//   }

//   async function load() {
//     if (!centerId || centerId === "ALL") return;

//     await Promise.allSettled([loadCustomers(), loadSales(), loadRates()]);
//   }

//   useEffect(() => {
//     load();
//   }, [centerId]);

//   // SAVE PACK RATE
//   async function saveRate(milkType, packSize) {
//     if (!centerId || centerId === "ALL") return;

//     const value = rates[milkType]?.[packSize];

//     if (value === "" || !Number.isFinite(Number(value)) || Number(value) <= 0) {
//       notify("दर 0 पेक्षा जास्त असावा.", "error");
//       return;
//     }

//     const key = `${milkType}-${packSize}`;
//     setSavingRate(key);

//     try {
//       const saved = await request("/sales/counter-rates", {
//         method: "PUT",
//         body: JSON.stringify({
//           centerId: Number(centerId),
//           milkType,
//           packSize,
//           packPrice: Number(value),
//         }),
//       });

//       setRates((old) => ({
//         ...old,
//         [milkType]: {
//           ...old[milkType],
//           [packSize]: String(saved.packPrice),
//         },
//       }));

//       notify(
//         `${milkType === "COW" ? "Cow" : "Buffalo"} ${packSize} दर Save झाला.`,
//         "success",
//       );
//     } catch (e) {
//       notify("Rate save failed: " + e.message, "error");
//     } finally {
//       setSavingRate("");
//     }
//   }

//   // ADD CUSTOMER
//   async function addCustomer(e) {
//     e.preventDefault();

//     if (!centerId || centerId === "ALL") return;

//     if (!customerForm.customerCode.trim() || !customerForm.fullName.trim()) {
//       notify("Customer Code आणि Name आवश्यक आहे.", "error");
//       return;
//     }

//     try {
//       const saved = await request("/sales/customers", {
//         method: "POST",
//         body: JSON.stringify({
//           centerId: Number(centerId),
//           customerCode: customerForm.customerCode.trim(),
//           fullName: customerForm.fullName.trim(),
//           mobile: customerForm.mobile.trim(),
//           address: customerForm.address.trim(),
//         }),
//       });

//       setCustomers((old) => [...old, saved]);
//       setCustomerForm(emptyCustomer());
//       notify("Customer successfully added.", "success");
//     } catch (e) {
//       notify(e.message, "error");
//     }
//   }

//   // SAVE RETAIL SALE
//   async function saveSale(e) {
//     e.preventDefault();

//     if (!centerId || centerId === "ALL") return;

//     if (packPrice <= 0) {
//       notify("या Milk Type आणि Pack Size चा rate आधी Save करा.", "error");
//       return;
//     }

//     if (!Number.isInteger(packCount) || packCount <= 0 || totalLitres <= 0) {
//       notify("Pack संख्या योग्य भरा.", "error");
//       return;
//     }

//     if (
//       !Number.isFinite(paidAmount) ||
//       paidAmount < 0 ||
//       paidAmount > totalAmount
//     ) {
//       notify(
//         "Paid Amount हा Total पेक्षा जास्त किंवा 0 पेक्षा कमी असू शकत नाही.",
//         "error",
//       );
//       return;
//     }

//     if (paidAmount < totalAmount && !form.customerId) {
//       notify("Credit Sale साठी Customer निवडणे आवश्यक आहे.", "error");
//       return;
//     }

//     try {
//       const saved = await request("/sales", {
//         method: "POST",
//         body: JSON.stringify({
//           centerId: Number(centerId),
//           customerId: form.customerId ? Number(form.customerId) : null,
//           saleDate: form.saleDate,
//           milkType: form.milkType,
//           saleType: "RETAIL",
//           deliveryMode: "COUNTER",
//           litres: Number(totalLitres.toFixed(3)),
//           ratePerLitre: Number(ratePerLitre.toFixed(2)),
//           paidAmount: Number(paidAmount.toFixed(2)),
//           paymentMethod: form.paymentMethod,
//           deliveryNote: form.deliveryNote,
//         }),
//       });

//       setReceipt({
//         ...saved,
//         packSize: form.packSize,
//         packCount,
//       });

//       setForm((old) => ({
//         ...old,
//         customerId: "",
//         packCount: "1",
//         paidAmount: "",
//         deliveryNote: "",
//       }));

//       notify("Retail sale saved successfully.", "success");
//       await loadSales();
//     } catch (e) {
//       notify("Sale save failed: " + e.message, "error");
//     }
//   }

//   function printReceipt() {
//     if (receipt) window.print();
//   }

//   if (!centerId || centerId === "ALL") {
//     return (
//       <PageTitle
//         title="किरकोळ दूध विक्री"
//         desc="कृपया एक दूध संकलन केंद्र निवडा."
//       />
//     );
//   }

//   return (
//     <>
//       <PageTitle
//         title="किरकोळ दूध विक्री / Counter Milk Sales"
//         desc="Cow आणि Buffalo चे स्वतंत्र Pack Rates, Milk Stock deduction आणि Receipt."
//       />

//       {/* PACK RATE SETUP */}
//       <section className="panel">
//         <h2>Counter Milk Rate Setup / पॅकेटचे दर</h2>
//         <p className="muted">
//           प्रत्येक केंद्रासाठी Cow आणि Buffalo चे स्वतंत्र दर Save करा. Save
//           केलेले दर Database मध्ये कायम राहतील.
//         </p>

//         <div className="table-wrap">
//           <table>
//             <thead>
//               <tr>
//                 <th>Milk Type</th>
//                 <th>Pack Size</th>
//                 <th>Rate / Pack (₹)</th>
//                 <th>Action</th>
//               </tr>
//             </thead>
//             <tbody>
//               {["COW", "BUFFALO"].flatMap((type) =>
//                 PACKS.map((p) => {
//                   const key = `${type}-${p.value}`;

//                   return (
//                     <tr key={key}>
//                       <td>{type === "COW" ? "Cow Milk" : "Buffalo Milk"}</td>
//                       <td>{p.label}</td>
//                       <td>
//                         <input
//                           type="number"
//                           min="0.01"
//                           step="0.01"
//                           value={rates[type][p.value]}
//                           placeholder="दर भरा"
//                           onChange={(e) =>
//                             setRates((old) => ({
//                               ...old,
//                               [type]: {
//                                 ...old[type],
//                                 [p.value]: e.target.value,
//                               },
//                             }))
//                           }
//                         />
//                       </td>
//                       <td>
//                         <button
//                           type="button"
//                           className="secondary-btn"
//                           disabled={savingRate === key}
//                           onClick={() => saveRate(type, p.value)}
//                         >
//                           <Save size={15} />
//                           {savingRate === key ? "Saving..." : "Save Rate"}
//                         </button>
//                       </td>
//                     </tr>
//                   );
//                 }),
//               )}
//             </tbody>
//           </table>
//         </div>
//       </section>

//       {/* SALES SUMMARY */}
//       <div className="stats-grid">
//         <Stat
//           icon={Receipt}
//           label="Today's Sales"
//           value={sales.filter((x) => x.saleDate === today()).length}
//         />
//         <Stat
//           icon={Milk}
//           label="Litres Sold"
//           value={`${number(
//             sales.reduce((a, x) => a + Number(x.litres || 0), 0),
//           )} L`}
//         />
//         <Stat
//           icon={IndianRupee}
//           label="Sales Value"
//           value={money(
//             sales.reduce((a, x) => a + Number(x.totalAmount || 0), 0),
//           )}
//         />
//         <Stat
//           icon={Wallet}
//           label="Outstanding"
//           value={money(sales.reduce((a, x) => a + Number(x.balance || 0), 0))}
//         />
//       </div>

//       {/* CUSTOMER REGISTRATION */}
//       <section className="panel">
//         <h2>ग्राहक नोंदणी / Optional Customer Registration</h2>

//         <form className="form-grid" onSubmit={addCustomer}>
//           <Field label="Customer Code">
//             <input
//               value={customerForm.customerCode}
//               onChange={(e) =>
//                 setCustomerForm((old) => ({
//                   ...old,
//                   customerCode: e.target.value,
//                 }))
//               }
//               required
//             />
//           </Field>

//           <Field label="Name">
//             <input
//               value={customerForm.fullName}
//               onChange={(e) =>
//                 setCustomerForm((old) => ({
//                   ...old,
//                   fullName: e.target.value,
//                 }))
//               }
//               required
//             />
//           </Field>

//           <Field label="Mobile">
//             <input
//               value={customerForm.mobile}
//               onChange={(e) =>
//                 setCustomerForm((old) => ({
//                   ...old,
//                   mobile: e.target.value,
//                 }))
//               }
//             />
//           </Field>

//           <Field label="Address">
//             <input
//               value={customerForm.address}
//               onChange={(e) =>
//                 setCustomerForm((old) => ({
//                   ...old,
//                   address: e.target.value,
//                 }))
//               }
//             />
//           </Field>

//           <button type="submit" className="secondary-btn">
//             Add Customer
//           </button>
//         </form>
//       </section>

//       {/* NEW SALE */}
//       <section className="panel">
//         <h2>दूध विक्री नोंद / New Counter Sale</h2>

//         <form className="form-grid" onSubmit={saveSale}>
//           <Field label="Customer (optional)">
//             <select
//               value={form.customerId}
//               onChange={(e) =>
//                 setForm((old) => ({
//                   ...old,
//                   customerId: e.target.value,
//                 }))
//               }
//             >
//               <option value="">Walk-in Customer</option>
//               {customers.map((c) => (
//                 <option key={c.id} value={c.id}>
//                   {c.fullName} · {c.mobile}
//                 </option>
//               ))}
//             </select>
//           </Field>

//           <Field label="Date">
//             <input
//               type="date"
//               value={form.saleDate}
//               onChange={(e) =>
//                 setForm((old) => ({ ...old, saleDate: e.target.value }))
//               }
//               required
//             />
//           </Field>

//           <Field label="Milk Type">
//             <select
//               value={form.milkType}
//               onChange={(e) =>
//                 setForm((old) => ({ ...old, milkType: e.target.value }))
//               }
//             >
//               <option value="COW">Cow Milk</option>
//               <option value="BUFFALO">Buffalo Milk</option>
//             </select>
//           </Field>

//           <Field label="Pack Size">
//             <select
//               value={form.packSize}
//               onChange={(e) =>
//                 setForm((old) => ({ ...old, packSize: e.target.value }))
//               }
//             >
//               {PACKS.map((p) => (
//                 <option key={p.value} value={p.value}>
//                   {p.label}
//                 </option>
//               ))}
//             </select>
//           </Field>

//           <Field label="Number of Packs">
//             <input
//               type="number"
//               min="1"
//               step="1"
//               value={form.packCount}
//               onChange={(e) =>
//                 setForm((old) => ({ ...old, packCount: e.target.value }))
//               }
//               required
//             />
//           </Field>

//           <Field label="Rate / Pack">
//             <input
//               value={packPrice > 0 ? money(packPrice) : "Rate not set"}
//               readOnly
//             />
//           </Field>

//           <Field label="Total Litres">
//             <input
//               value={totalLitres ? `${number(totalLitres)} L` : "0 L"}
//               readOnly
//             />
//           </Field>

//           <Field label="Total Amount">
//             <input value={money(totalAmount)} readOnly />
//           </Field>

//           <Field label="Paid Amount (blank = full paid)">
//             <input
//               type="number"
//               min="0"
//               step="0.01"
//               max={totalAmount}
//               value={form.paidAmount}
//               onChange={(e) =>
//                 setForm((old) => ({ ...old, paidAmount: e.target.value }))
//               }
//             />
//           </Field>

//           <Field label="Payment Method">
//             <select
//               value={form.paymentMethod}
//               onChange={(e) =>
//                 setForm((old) => ({
//                   ...old,
//                   paymentMethod: e.target.value,
//                 }))
//               }
//             >
//               <option value="CASH">Cash</option>
//               <option value="UPI">UPI / GPay / PhonePe</option>
//               <option value="BANK">Bank</option>
//             </select>
//           </Field>

//           <Field label="Note">
//             <input
//               value={form.deliveryNote}
//               onChange={(e) =>
//                 setForm((old) => ({
//                   ...old,
//                   deliveryNote: e.target.value,
//                 }))
//               }
//             />
//           </Field>

//           <button
//             type="submit"
//             className="primary-btn"
//             disabled={packPrice <= 0}
//           >
//             Save Sale & Print Receipt
//           </button>
//         </form>

//         <p className="muted">
//           विक्री Save केल्यावर उपलब्ध Milk Stock मधून Total Litres आपोआप कमी
//           होतील. विक्री करण्याआधी Rate Setup मध्ये दर Save करा.
//         </p>
//       </section>

//       {/* RECEIPT */}
//       {receipt && (
//         <section className="panel" id="retail-receipt">
//           <div className="section-title">
//             <h2>पावती / Sales Receipt #{receipt.id}</h2>
//             <button
//               type="button"
//               className="primary-btn"
//               onClick={printReceipt}
//             >
//               Print Receipt
//             </button>
//           </div>

//           <div className="receipt-paper">
//             <div className="receipt-head">
//               <h2>दत्त दूध संस्था</h2>
//               <p>DATTA DAIRY · Retail Milk Receipt</p>
//             </div>

//             <div className="receipt-row">
//               <span>Receipt No.</span>
//               <b>#{receipt.id}</b>
//             </div>

//             <div className="receipt-row">
//               <span>Date</span>
//               <b>{receipt.saleDate}</b>
//             </div>

//             <div className="receipt-row">
//               <span>Customer</span>
//               <b>{receipt.customerName || "Walk-in Customer"}</b>
//             </div>

//             <div className="receipt-row">
//               <span>Milk</span>
//               <b>{receipt.milkType === "COW" ? "Cow" : "Buffalo"}</b>
//             </div>

//             <div className="receipt-row">
//               <span>Pack</span>
//               <b>
//                 {receipt.packCount} × {receipt.packSize}
//               </b>
//             </div>

//             <div className="receipt-row">
//               <span>Quantity</span>
//               <b>{number(receipt.litres)} L</b>
//             </div>

//             <div className="receipt-row">
//               <span>Rate / Litre</span>
//               <b>{money(receipt.ratePerLitre)}</b>
//             </div>

//             <div className="receipt-row total">
//               <span>Total</span>
//               <b>{money(receipt.totalAmount)}</b>
//             </div>

//             <div className="receipt-row">
//               <span>Paid ({receipt.paymentMethod})</span>
//               <b>{money(receipt.paidAmount)}</b>
//             </div>

//             <div className="receipt-row">
//               <span>Balance</span>
//               <b>{money(receipt.balance)}</b>
//             </div>

//             <p className="receipt-thanks">धन्यवाद! पुन्हा भेट द्या.</p>
//           </div>
//         </section>
//       )}

//       {/* SALES LEDGER */}
//       <section className="panel">
//         <h2>आजपर्यंतची किरकोळ विक्री / Sales Ledger</h2>

//         <div className="table-wrap">
//           <table>
//             <thead>
//               <tr>
//                 <th>Date</th>
//                 <th>Receipt</th>
//                 <th>Customer</th>
//                 <th>Milk</th>
//                 <th>Litres</th>
//                 <th>Rate / L</th>
//                 <th>Total</th>
//                 <th>Paid</th>
//                 <th>Balance</th>
//                 <th>Method</th>
//               </tr>
//             </thead>

//             <tbody>
//               {sales.map((x) => (
//                 <tr key={x.id}>
//                   <td>{x.saleDate}</td>
//                   <td>#{x.id}</td>
//                   <td>{x.customerName}</td>
//                   <td>{x.milkType}</td>
//                   <td>{number(x.litres)}</td>
//                   <td>{money(x.ratePerLitre)}</td>
//                   <td>{money(x.totalAmount)}</td>
//                   <td>{money(x.paidAmount)}</td>
//                   <td>{money(x.balance)}</td>
//                   <td>{x.paymentMethod}</td>
//                 </tr>
//               ))}

//               {sales.length === 0 && (
//                 <tr>
//                   <td colSpan="10">No sales available for this period.</td>
//                 </tr>
//               )}
//             </tbody>
//           </table>
//         </div>
//       </section>
//     </>
//   );
// }

// import { useEffect, useState } from "react";
// import { IndianRupee, Milk, Receipt, Wallet, Save } from "lucide-react";
// import { Field, PageTitle, Stat } from "../Shared.jsx";
// import { money, number, request, startOfMonth, today } from "../../utils.js";

// const PACKS = [
//   { value: "1L", label: "1 Litre", litres: 1 },
//   { value: "750ML", label: "750 ML", litres: 0.75 },
//   { value: "500ML", label: "500 ML", litres: 0.5 },
//   { value: "250ML", label: "250 ML", litres: 0.25 },
// ];

// const emptyRates = () => ({
//   COW: { "1L": "", "750ML": "", "500ML": "", "250ML": "" },
//   BUFFALO: { "1L": "", "750ML": "", "500ML": "", "250ML": "" },
// });

// export function RetailMilkSales({ centerId, notify }) {
//   const [customers, setCustomers] = useState([]);
//   const [sales, setSales] = useState([]);
//   const [receipt, setReceipt] = useState(null);
//   const [rates, setRates] = useState(emptyRates());
//   const [savingRate, setSavingRate] = useState("");
//   const [customerForm, setCustomerForm] = useState({
//     customerCode: "",
//     fullName: "",
//     mobile: "",
//     address: "",
//   });
//   const [form, setForm] = useState({
//     customerId: "",
//     saleDate: today(),
//     milkType: "COW",
//     packSize: "1L",
//     packCount: "1",
//     saleType: "RETAIL",
//     deliveryMode: "COUNTER",
//     paidAmount: "",
//     paymentMethod: "CASH",
//     deliveryNote: "",
//   });

//   const pack = PACKS.find((p) => p.value === form.packSize) || PACKS[0];
//   const packPrice = Number(rates[form.milkType]?.[form.packSize] || 0);
//   const packCount = Number(form.packCount || 0);
//   const totalLitres = pack.litres * packCount;
//   const totalAmount = packPrice * packCount;
//   const ratePerLitre = packPrice / pack.litres;
//   const paidAmount =
//     form.paidAmount === "" ? totalAmount : Number(form.paidAmount);

//   async function load() {
//     if (!centerId || centerId === "ALL") return;
//     try {
//       const [c, s, r] = await Promise.all([
//         request(`/sales/customers?centerId=${centerId}`),
//         request(
//           `/sales?centerId=${centerId}&from=${startOfMonth()}&to=${today()}`,
//         ),
//         request(`/sales/counter-rates?centerId=${centerId}`),
//       ]);
//       setCustomers(c || []);
//       setSales(s || []);
//       const next = emptyRates();
//       (r || []).forEach((x) => {
//         if (next[x.milkType] && Object.hasOwn(next[x.milkType], x.packSize))
//           next[x.milkType][x.packSize] = String(x.packPrice);
//       });
//       setRates(next);
//     } catch (e) {
//       notify(e.message, "error");
//     }
//   }

//   useEffect(() => {
//     load();
//   }, [centerId]);

//   async function saveRate(milkType, packSize) {
//     const value = rates[milkType][packSize];
//     if (value === "" || !Number.isFinite(Number(value)) || Number(value) <= 0) {
//       notify("दर 0 पेक्षा जास्त भरा.", "error");
//       return;
//     }
//     const key = `${milkType}-${packSize}`;
//     setSavingRate(key);
//     try {
//       await request("/sales/counter-rates", {
//         method: "PUT",
//         body: JSON.stringify({
//           centerId: Number(centerId),
//           milkType,
//           packSize,
//           packPrice: Number(value),
//         }),
//       });
//       notify(
//         `${milkType === "COW" ? "Cow" : "Buffalo"} ${packSize} दर Save झाला.`,
//       );
//       await load();
//     } catch (e) {
//       notify(e.message, "error");
//     } finally {
//       setSavingRate("");
//     }
//   }

//   async function addCustomer(e) {
//     e.preventDefault();
//     try {
//       await request("/sales/customers", {
//         method: "POST",
//         body: JSON.stringify({ ...customerForm, centerId: Number(centerId) }),
//       });
//       setCustomerForm({
//         customerCode: "",
//         fullName: "",
//         mobile: "",
//         address: "",
//       });
//       notify("Customer added");
//       load();
//     } catch (e) {
//       notify(e.message, "error");
//     }
//   }

//   async function saveSale(e) {
//     e.preventDefault();
//     if (packPrice <= 0) {
//       notify(
//         "या Milk Type आणि Pack Size चा दर आधी Rate Setup मध्ये Save करा.",
//         "error",
//       );
//       return;
//     }
//     if (packCount <= 0 || totalLitres <= 0) {
//       notify("पॅकेटची संख्या योग्य भरा.", "error");
//       return;
//     }
//     if (paidAmount < 0 || paidAmount > totalAmount) {
//       notify("Paid Amount हा Total पेक्षा जास्त असू शकत नाही.", "error");
//       return;
//     }
//     try {
//       const saved = await request("/sales", {
//         method: "POST",
//         body: JSON.stringify({
//           centerId: Number(centerId),
//           customerId: form.customerId ? Number(form.customerId) : null,
//           saleDate: form.saleDate,
//           milkType: form.milkType,
//           saleType: "RETAIL",
//           deliveryMode: "COUNTER",
//           litres: Number(totalLitres.toFixed(3)),
//           ratePerLitre: Number(ratePerLitre.toFixed(2)),
//           paidAmount: Number(paidAmount.toFixed(2)),
//           paymentMethod: form.paymentMethod,
//           deliveryNote: form.deliveryNote,
//         }),
//       });
//       setReceipt({ ...saved, packSize: form.packSize, packCount });
//       setForm((v) => ({
//         ...v,
//         customerId: "",
//         packCount: "1",
//         paidAmount: "",
//         deliveryNote: "",
//       }));
//       notify("Retail sale saved. Receipt is ready to print.");
//       load();
//     } catch (e) {
//       notify(e.message, "error");
//     }
//   }

//   function printReceipt() {
//     if (receipt) window.print();
//   }

//   if (!centerId || centerId === "ALL") {
//     return (
//       <PageTitle
//         title="किरकोळ दूध विक्री"
//         desc="कृपया एक दूध संकलन केंद्र निवडा."
//       />
//     );
//   }

//   return (
//     <>
//       <PageTitle
//         title="किरकोळ दूध विक्री / Counter Milk Sales"
//         desc="Cow आणि Buffalo चे स्वतंत्र पॅक दर · Automatic stock deduction · Printable receipt"
//       />

//       <section className="panel">
//         <h2>Counter Milk Rate Setup / पॅकेटचे दर सेट करा</h2>
//         <p className="muted">
//           प्रत्येक केंद्रासाठी Cow आणि Buffalo चे दर स्वतंत्रपणे भरा. Save
//           केल्यानंतर दर Database मध्ये कायम राहतील.
//         </p>
//         <div className="table-wrap">
//           <table>
//             <thead>
//               <tr>
//                 <th>Milk Type</th>
//                 <th>Pack Size</th>
//                 <th>Rate / Pack (₹)</th>
//                 <th>Action</th>
//               </tr>
//             </thead>
//             <tbody>
//               {["COW", "BUFFALO"].flatMap((type) =>
//                 PACKS.map((p) => {
//                   const key = `${type}-${p.value}`;
//                   return (
//                     <tr key={key}>
//                       <td>{type === "COW" ? "Cow Milk" : "Buffalo Milk"}</td>
//                       <td>{p.label}</td>
//                       <td>
//                         <input
//                           type="number"
//                           min="0.01"
//                           step="0.01"
//                           value={rates[type][p.value]}
//                           placeholder="दर भरा"
//                           onChange={(e) =>
//                             setRates((old) => ({
//                               ...old,
//                               [type]: {
//                                 ...old[type],
//                                 [p.value]: e.target.value,
//                               },
//                             }))
//                           }
//                         />
//                       </td>
//                       <td>
//                         <button
//                           type="button"
//                           className="secondary-btn"
//                           disabled={savingRate === key}
//                           onClick={() => saveRate(type, p.value)}
//                         >
//                           <Save size={15} />{" "}
//                           {savingRate === key ? "Saving..." : "Save Rate"}
//                         </button>
//                       </td>
//                     </tr>
//                   );
//                 }),
//               )}
//             </tbody>
//           </table>
//         </div>
//       </section>

//       <div className="stats-grid">
//         <Stat
//           icon={Receipt}
//           label="Today's Sales"
//           value={sales.filter((x) => x.saleDate === today()).length}
//         />
//         <Stat
//           icon={Milk}
//           label="Litres Sold"
//           value={`${number(sales.reduce((a, x) => a + Number(x.litres || 0), 0))} L`}
//         />
//         <Stat
//           icon={IndianRupee}
//           label="Sales Value"
//           value={money(
//             sales.reduce((a, x) => a + Number(x.totalAmount || 0), 0),
//           )}
//         />
//         <Stat
//           icon={Wallet}
//           label="Outstanding"
//           value={money(sales.reduce((a, x) => a + Number(x.balance || 0), 0))}
//         />
//       </div>

//       <section className="panel">
//         <h2>ग्राहक नोंदणी / Optional Customer Registration</h2>
//         <form className="form-grid" onSubmit={addCustomer}>
//           <Field label="Customer Code">
//             <input
//               value={customerForm.customerCode}
//               onChange={(e) =>
//                 setCustomerForm({
//                   ...customerForm,
//                   customerCode: e.target.value,
//                 })
//               }
//               required
//             />
//           </Field>
//           <Field label="Name">
//             <input
//               value={customerForm.fullName}
//               onChange={(e) =>
//                 setCustomerForm({ ...customerForm, fullName: e.target.value })
//               }
//               required
//             />
//           </Field>
//           <Field label="Mobile">
//             <input
//               value={customerForm.mobile}
//               onChange={(e) =>
//                 setCustomerForm({ ...customerForm, mobile: e.target.value })
//               }
//             />
//           </Field>
//           <Field label="Address">
//             <input
//               value={customerForm.address}
//               onChange={(e) =>
//                 setCustomerForm({ ...customerForm, address: e.target.value })
//               }
//             />
//           </Field>
//           <button className="secondary-btn">Add Customer</button>
//         </form>
//       </section>

//       <section className="panel">
//         <h2>दूध विक्री नोंद / New Counter Sale</h2>
//         <form className="form-grid" onSubmit={saveSale}>
//           <Field label="Customer (optional)">
//             <select
//               value={form.customerId}
//               onChange={(e) => setForm({ ...form, customerId: e.target.value })}
//             >
//               <option value="">Walk-in Customer</option>
//               {customers.map((c) => (
//                 <option key={c.id} value={c.id}>
//                   {c.fullName} · {c.mobile}
//                 </option>
//               ))}
//             </select>
//           </Field>
//           <Field label="Date">
//             <input
//               type="date"
//               value={form.saleDate}
//               onChange={(e) => setForm({ ...form, saleDate: e.target.value })}
//               required
//             />
//           </Field>
//           <Field label="Milk Type">
//             <select
//               value={form.milkType}
//               onChange={(e) => setForm({ ...form, milkType: e.target.value })}
//             >
//               <option value="COW">Cow Milk</option>
//               <option value="BUFFALO">Buffalo Milk</option>
//             </select>
//           </Field>
//           <Field label="Pack Size">
//             <select
//               value={form.packSize}
//               onChange={(e) => setForm({ ...form, packSize: e.target.value })}
//             >
//               {PACKS.map((p) => (
//                 <option key={p.value} value={p.value}>
//                   {p.label}
//                 </option>
//               ))}
//             </select>
//           </Field>
//           <Field label="Number of Packs">
//             <input
//               type="number"
//               min="1"
//               step="1"
//               value={form.packCount}
//               onChange={(e) => setForm({ ...form, packCount: e.target.value })}
//               required
//             />
//           </Field>
//           <Field label="Rate / Pack">
//             <input
//               value={packPrice ? money(packPrice) : "Rate not set"}
//               readOnly
//             />
//           </Field>
//           <Field label="Total Litres">
//             <input
//               value={totalLitres ? `${number(totalLitres)} L` : "0 L"}
//               readOnly
//             />
//           </Field>
//           <Field label="Total Amount">
//             <input value={money(totalAmount)} readOnly />
//           </Field>
//           <Field label="Paid Amount (blank = full paid)">
//             <input
//               type="number"
//               min="0"
//               step="0.01"
//               max={totalAmount}
//               value={form.paidAmount}
//               onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
//             />
//           </Field>
//           <Field label="Payment Method">
//             <select
//               value={form.paymentMethod}
//               onChange={(e) =>
//                 setForm({ ...form, paymentMethod: e.target.value })
//               }
//             >
//               <option value="CASH">Cash</option>
//               <option value="UPI">UPI / GPay / PhonePe</option>
//               <option value="BANK">Bank</option>
//             </select>
//           </Field>
//           <Field label="Note">
//             <input
//               value={form.deliveryNote}
//               onChange={(e) =>
//                 setForm({ ...form, deliveryNote: e.target.value })
//               }
//             />
//           </Field>
//           <button className="primary-btn" disabled={packPrice <= 0}>
//             Save Sale & Print Receipt
//           </button>
//         </form>
//         <p className="muted">
//           Cow/buffalo milk stock तपासून Total Litres प्रमाणे आपोआप कमी होईल. दर
//           आधी Rate Setup मध्ये Save करा.
//         </p>
//       </section>

//       {receipt && (
//         <section className="panel" id="retail-receipt">
//           <div className="section-title">
//             <h2>पावती / Sales Receipt #{receipt.id}</h2>
//             <button className="primary-btn" onClick={printReceipt}>
//               Print Receipt
//             </button>
//           </div>
//           <div className="receipt-paper">
//             <div className="receipt-head">
//               <h2>दत्त दूध संकलन केंद्र</h2>
//               <p>DATTA DAIRY · Retail Milk Receipt</p>
//             </div>
//             <div className="receipt-row">
//               <span>Receipt No.</span>
//               <b>#{receipt.id}</b>
//             </div>
//             <div className="receipt-row">
//               <span>Date</span>
//               <b>{receipt.saleDate}</b>
//             </div>
//             <div className="receipt-row">
//               <span>Customer</span>
//               <b>{receipt.customerName || "Walk-in Customer"}</b>
//             </div>
//             <div className="receipt-row">
//               <span>Milk</span>
//               <b>{receipt.milkType === "COW" ? "Cow" : "Buffalo"}</b>
//             </div>
//             <div className="receipt-row">
//               <span>Pack</span>
//               <b>
//                 {receipt.packCount} × {receipt.packSize}
//               </b>
//             </div>
//             <div className="receipt-row">
//               <span>Quantity</span>
//               <b>{number(receipt.litres)} L</b>
//             </div>
//             <div className="receipt-row">
//               <span>Rate / Litre</span>
//               <b>{money(receipt.ratePerLitre)}</b>
//             </div>
//             <div className="receipt-row total">
//               <span>Total</span>
//               <b>{money(receipt.totalAmount)}</b>
//             </div>
//             <div className="receipt-row">
//               <span>Paid ({receipt.paymentMethod})</span>
//               <b>{money(receipt.paidAmount)}</b>
//             </div>
//             <div className="receipt-row">
//               <span>Balance</span>
//               <b>{money(receipt.balance)}</b>
//             </div>
//             <p className="receipt-thanks">धन्यवाद! पुन्हा भेट द्या.</p>
//           </div>
//         </section>
//       )}

//       <section className="panel">
//         <h2>आजपर्यंतची किरकोळ विक्री / Sales Ledger</h2>
//         <div className="table-wrap">
//           <table>
//             <thead>
//               <tr>
//                 <th>Date</th>
//                 <th>Receipt</th>
//                 <th>Customer</th>
//                 <th>Milk</th>
//                 <th>Litres</th>
//                 <th>Rate / L</th>
//                 <th>Total</th>
//                 <th>Paid</th>
//                 <th>Balance</th>
//                 <th>Method</th>
//               </tr>
//             </thead>
//             <tbody>
//               {sales.map((x) => (
//                 <tr key={x.id}>
//                   <td>{x.saleDate}</td>
//                   <td>#{x.id}</td>
//                   <td>{x.customerName}</td>
//                   <td>{x.milkType}</td>
//                   <td>{number(x.litres)}</td>
//                   <td>{money(x.ratePerLitre)}</td>
//                   <td>{money(x.totalAmount)}</td>
//                   <td>{money(x.paidAmount)}</td>
//                   <td>{money(x.balance)}</td>
//                   <td>{x.paymentMethod}</td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </section>
//     </>
//   );
// }
