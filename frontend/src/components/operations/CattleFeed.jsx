import { useEffect, useMemo, useState } from "react";
import {
  IndianRupee,
  Package,
  Wheat,
  Plus,
  Trash2,
  Printer,
  Pencil,
  FileText,
} from "lucide-react";
import { Field, PageTitle, Stat } from "../Shared.jsx";
import { money, number, request, startOfMonth, today } from "../../utils.js";

const emptyLine = () => ({
  productId: "",
  quantity: "1",
  unitRate: "",
});

function InvoiceTable({ invoices, onEdit, onDelete }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Invoice No.</th>
            <th>Member</th>
            <th>Items</th>
            <th>Total</th>
            <th>Paid</th>
            <th>Balance</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {invoices.map((invoice) => (
            <tr key={invoice.invoiceNo}>
              <td>{invoice.date}</td>
              <td>{invoice.invoiceNo}</td>
              <td>{invoice.memberName || "—"}</td>
              <td>{invoice.items.length}</td>
              <td>{money(invoice.totalAmount)}</td>
              <td>{money(invoice.paidAmount)}</td>
              <td>{money(invoice.balanceAmount)}</td>

              <td>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Edit Invoice"
                    disabled={Number(invoice.paidAmount) > 0}
                    onClick={() => onEdit(invoice)}
                  >
                    <Pencil size={16} />
                  </button>

                  <button
                    type="button"
                    className="icon-btn"
                    title="Delete Invoice"
                    disabled={Number(invoice.paidAmount) > 0}
                    onClick={() => onDelete(invoice)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </td>
            </tr>
          ))}

          {invoices.length === 0 && (
            <tr>
              <td colSpan="8" style={{ textAlign: "center" }}>
                No invoices found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function CattleFeed({ centerId, notify }) {
  const [products, setProducts] = useState([]);
  const [stock, setStock] = useState([]);
  const [rows, setRows] = useState([]);
  const [members, setMembers] = useState([]);
  const [receipt, setReceipt] = useState(null);

  const [product, setProduct] = useState({
    productCode: "",
    name: "",
    unit: "bag",
    purchaseRate: "",
    sellingRate: "",
  });

  const [move, setMove] = useState({
    productId: "",
    movementDate: today(),
    type: "PURCHASE",
    quantity: "",
    unitRate: "",
    paidAmount: "0",
    partyName: "",
    note: "",
  });

  const [sale, setSale] = useState({
    memberId: "",
    movementDate: today(),
    paidAmount: "0",
    note: "",
    items: [emptyLine()],
  });

  // Invoice Edit and Sales History
  const [editInvoice, setEditInvoice] = useState(null);
  const [historyFrom, setHistoryFrom] = useState(startOfMonth());
  const [historyTo, setHistoryTo] = useState(today());

  async function load() {
    if (!centerId || centerId === "ALL") return;

    try {
      const [p, s, r, m] = await Promise.all([
        request(`/feed/products?centerId=${centerId}`),

        request(`/feed/stock?centerId=${centerId}`),

        request(
          `/feed/movements?centerId=${centerId}&from=${historyFrom}&to=${historyTo}`,
        ),

        request("/members"),
      ]);

      setProducts(p);
      setStock(s);
      setRows(r);
      setMembers(m.filter((x) => String(x.centerId) === String(centerId)));
    } catch (e) {
      notify(e.message, "error");
    }
  }

  useEffect(() => {
    if (
      centerId &&
      centerId !== "ALL" &&
      historyFrom &&
      historyTo &&
      historyFrom <= historyTo
    ) {
      load();
    }
  }, [centerId, historyFrom, historyTo]);

  // Product Master
  async function saveProduct(e) {
    e.preventDefault();

    try {
      await request("/feed/products", {
        method: "POST",
        body: JSON.stringify({
          ...product,
          centerId: Number(centerId),
          purchaseRate: Number(product.purchaseRate),
          sellingRate: Number(product.sellingRate),
        }),
      });

      setProduct({
        productCode: "",
        name: "",
        unit: "bag",
        purchaseRate: "",
        sellingRate: "",
      });

      notify("पशुखाद्य प्रकार जतन केला");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }

  // Stock Movement
  async function saveMove(e) {
    e.preventDefault();

    try {
      await request("/feed/movements", {
        method: "POST",
        body: JSON.stringify({
          ...move,
          centerId: Number(centerId),
          productId: Number(move.productId),
          quantity: Number(move.quantity),
          unitRate: Number(move.unitRate),
          paidAmount: Number(move.paidAmount || 0),
        }),
      });

      setMove((v) => ({
        ...v,
        quantity: "",
        paidAmount: "0",
        partyName: "",
        note: "",
      }));

      notify("स्टॉक व्यवहार जतन झाला");
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }

  // New Sale Item
  function updateLine(index, patch) {
    setSale((v) => ({
      ...v,
      items: v.items.map((line, i) =>
        i === index ? { ...line, ...patch } : line,
      ),
    }));
  }

  function chooseProduct(index, productId) {
    const p = products.find((x) => String(x.id) === String(productId));

    updateLine(index, {
      productId,
      unitRate: p?.sellingRate ?? "",
    });
  }

  const saleTotal = useMemo(
    () =>
      sale.items.reduce(
        (sum, line) =>
          sum + Number(line.quantity || 0) * Number(line.unitRate || 0),
        0,
      ),
    [sale.items],
  );

  const saleDue = Math.max(0, saleTotal - Number(sale.paidAmount || 0));

  // Save New Sale
  async function saveSale(e) {
    e.preventDefault();

    if (!sale.memberId) {
      return notify("सभासद निवडा", "error");
    }

    const validItems = sale.items.filter(
      (x) => x.productId && Number(x.quantity) > 0 && Number(x.unitRate) >= 0,
    );

    if (!validItems.length) {
      return notify("किमान एक पशुखाद्य निवडा", "error");
    }

    if (Number(sale.paidAmount || 0) > saleTotal) {
      return notify("भरलेली रक्कम बिलापेक्षा जास्त असू शकत नाही", "error");
    }

    try {
      const result = await request("/feed/sales", {
        method: "POST",
        body: JSON.stringify({
          centerId: Number(centerId),
          memberId: Number(sale.memberId),
          movementDate: sale.movementDate,
          paidAmount: Number(sale.paidAmount || 0),
          note: sale.note,
          items: validItems.map((x) => ({
            productId: Number(x.productId),
            quantity: Number(x.quantity),
            unitRate: Number(x.unitRate),
          })),
        }),
      });

      setReceipt(result);

      setSale({
        memberId: "",
        movementDate: today(),
        paidAmount: "0",
        note: "",
        items: [emptyLine()],
      });

      notify("पशुखाद्य विक्री व पावती तयार झाली");

      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }

  // Group Sale Movements by Invoice Number
  const invoices = useMemo(() => {
    const grouped = new Map();

    rows
      .filter((x) => x.type === "SALE" && x.invoiceNo)
      .forEach((x) => {
        if (!grouped.has(x.invoiceNo)) {
          grouped.set(x.invoiceNo, {
            invoiceNo: x.invoiceNo,
            date: x.date,
            memberId: x.memberId,
            memberName: x.memberName || x.partyName || "",
            items: [],
            totalAmount: 0,
            paidAmount: 0,
            balanceAmount: 0,
            note: x.note || "",
          });
        }

        const invoice = grouped.get(x.invoiceNo);

        invoice.items.push(x);
        invoice.totalAmount += Number(x.totalAmount || 0);
        invoice.paidAmount += Number(x.paidAmount || 0);
        invoice.balanceAmount += Number(x.balanceAmount || 0);
      });

    return Array.from(grouped.values()).sort((a, b) =>
      String(b.date).localeCompare(String(a.date)),
    );
  }, [rows]);

  // Start Editing Invoice
  function startEditInvoice(invoice) {
    if (Number(invoice.paidAmount) > 0) {
      return notify("भरलेली पावती Edit करता येणार नाही", "error");
    }

    setEditInvoice({
      invoiceNo: invoice.invoiceNo,
      memberId: String(invoice.memberId || ""),
      movementDate: invoice.date,
      note: invoice.note || "",
      items: invoice.items.map((x) => ({
        productId: String(x.productId),
        quantity: String(x.quantity),
        unitRate: String(x.unitRate),
      })),
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  // Update Edit Invoice Item
  function updateEditLine(index, patch) {
    setEditInvoice((v) => ({
      ...v,
      items: v.items.map((line, i) =>
        i === index ? { ...line, ...patch } : line,
      ),
    }));
  }

  // Update Existing Invoice
  async function updateInvoice(e) {
    e.preventDefault();

    if (!editInvoice.memberId) {
      return notify("सभासद निवडा", "error");
    }

    const validItems = editInvoice.items.filter(
      (x) => x.productId && Number(x.quantity) > 0 && Number(x.unitRate) >= 0,
    );

    if (!validItems.length) {
      return notify("किमान एक पशुखाद्य निवडा", "error");
    }

    try {
      await request(
        `/feed/sales/${encodeURIComponent(editInvoice.invoiceNo)}`,
        {
          method: "PUT",
          body: JSON.stringify({
            centerId: Number(centerId),
            memberId: Number(editInvoice.memberId),
            movementDate: editInvoice.movementDate,
            paidAmount: 0,
            note: editInvoice.note,
            items: validItems.map((x) => ({
              productId: Number(x.productId),
              quantity: Number(x.quantity),
              unitRate: Number(x.unitRate),
            })),
          }),
        },
      );

      setEditInvoice(null);
      setReceipt(null);

      notify("Invoice यशस्वीपणे Update झाले");

      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }

  // Delete Complete Invoice
  async function deleteInvoice(invoice) {
    if (Number(invoice.paidAmount) > 0) {
      return notify("भरलेली पावती Delete करता येणार नाही", "error");
    }

    const confirmed = window.confirm(
      `तुम्हाला ${invoice.invoiceNo} ही पूर्ण पावती Delete करायची आहे का?`,
    );

    if (!confirmed) return;

    try {
      await request(
        `/feed/sales/${encodeURIComponent(invoice.invoiceNo)}?centerId=${centerId}`,
        {
          method: "DELETE",
        },
      );

      if (receipt?.invoiceNo === invoice.invoiceNo) {
        setReceipt(null);
      }

      if (editInvoice?.invoiceNo === invoice.invoiceNo) {
        setEditInvoice(null);
      }

      notify("Invoice Delete झाले");

      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }

  if (!centerId || centerId === "ALL") {
    return (
      <section className="panel">
        <h2>कृपया एक केंद्र निवडा / Select one center</h2>
        <p>पशुखाद्य व्यवहार केंद्रनिहाय नोंदवले जातात.</p>
      </section>
    );
  }

  return (
    <>
      <PageTitle
        title="Cattle Feed / पशुखाद्य व्यवस्थापन"
        desc="एकाच पावतीमध्ये अनेक पशुखाद्य प्रकारांची विक्री"
      />

      {/* Edit Invoice Form */}
      {editInvoice && (
        <section className="panel">
          <div className="section-title">
            <h2>
              <Pencil size={18} /> Edit Invoice / पावती बदला
            </h2>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setEditInvoice(null)}
            >
              Cancel
            </button>
          </div>

          <p>
            <b>Invoice No:</b> {editInvoice.invoiceNo}
          </p>

          <form onSubmit={updateInvoice}>
            <div className="form-grid">
              <Field label="सभासद / Member">
                <select
                  value={editInvoice.memberId}
                  onChange={(e) =>
                    setEditInvoice((v) => ({
                      ...v,
                      memberId: e.target.value,
                    }))
                  }
                  required
                >
                  <option value="">सभासद निवडा</option>

                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.memberCode} - {m.fullName}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Date">
                <input
                  type="date"
                  value={editInvoice.movementDate}
                  onChange={(e) =>
                    setEditInvoice((v) => ({
                      ...v,
                      movementDate: e.target.value,
                    }))
                  }
                  required
                />
              </Field>

              <Field label="Note">
                <input
                  value={editInvoice.note}
                  onChange={(e) =>
                    setEditInvoice((v) => ({
                      ...v,
                      note: e.target.value,
                    }))
                  }
                />
              </Field>
            </div>

            <h3>Invoice Items / वस्तू</h3>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Quantity</th>
                    <th>Rate</th>
                    <th>Amount</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {editInvoice.items.map((line, index) => (
                    <tr key={index}>
                      <td>
                        <select
                          value={line.productId}
                          onChange={(e) => {
                            const selected = products.find(
                              (p) => String(p.id) === e.target.value,
                            );

                            updateEditLine(index, {
                              productId: e.target.value,
                              unitRate: selected?.sellingRate ?? "",
                            });
                          }}
                          required
                        >
                          <option value="">Select Product</option>

                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0.001"
                          step="0.001"
                          value={line.quantity}
                          onChange={(e) =>
                            updateEditLine(index, {
                              quantity: e.target.value,
                            })
                          }
                          required
                        />
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitRate}
                          onChange={(e) =>
                            updateEditLine(index, {
                              unitRate: e.target.value,
                            })
                          }
                          required
                        />
                      </td>

                      <td>
                        {money(
                          Number(line.quantity || 0) *
                            Number(line.unitRate || 0),
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Remove Item"
                          disabled={editInvoice.items.length === 1}
                          onClick={() =>
                            setEditInvoice((v) => ({
                              ...v,
                              items: v.items.filter((_, i) => i !== index),
                            }))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              className="secondary-btn"
              style={{ marginTop: 12 }}
              onClick={() =>
                setEditInvoice((v) => ({
                  ...v,
                  items: [...v.items, emptyLine()],
                }))
              }
            >
              <Plus size={16} /> Add Item
            </button>

            <div style={{ marginTop: 16 }}>
              <b>
                Updated Total:{" "}
                {money(
                  editInvoice.items.reduce(
                    (sum, x) =>
                      sum + Number(x.quantity || 0) * Number(x.unitRate || 0),
                    0,
                  ),
                )}
              </b>
            </div>

            <button
              type="submit"
              className="primary-btn"
              style={{ marginTop: 14 }}
            >
              Update Invoice
            </button>
          </form>
        </section>
      )}

      {/* Dashboard Stats */}
      <div className="stats-grid">
        <Stat icon={Package} label="Feed Products" value={products.length} />

        <Stat
          icon={Wheat}
          label="Stock Items"
          value={stock.filter((x) => Number(x.stock) > 0).length}
        />

        <Stat
          icon={IndianRupee}
          label="This Month Transactions"
          value={money(
            rows.reduce((a, x) => a + Number(x.totalAmount || 0), 0),
          )}
        />
      </div>

      {/* Product Master */}
      <section className="panel">
        <h2>Product Master / पशुखाद्य प्रकार</h2>

        <form className="form-grid" onSubmit={saveProduct}>
          <Field label="Product Code">
            <input
              value={product.productCode}
              onChange={(e) =>
                setProduct({
                  ...product,
                  productCode: e.target.value,
                })
              }
              required
            />
          </Field>

          <Field label="Product Name">
            <input
              value={product.name}
              onChange={(e) =>
                setProduct({
                  ...product,
                  name: e.target.value,
                })
              }
              required
            />
          </Field>

          <Field label="Unit">
            <select
              value={product.unit}
              onChange={(e) =>
                setProduct({
                  ...product,
                  unit: e.target.value,
                })
              }
            >
              <option value="bag">Bag</option>
              <option value="kg">Kg</option>
              <option value="packet">Packet</option>
              <option value="ton">Ton</option>
            </select>
          </Field>

          <Field label="Purchase Rate">
            <input
              type="number"
              min="0"
              step="0.01"
              value={product.purchaseRate}
              onChange={(e) =>
                setProduct({
                  ...product,
                  purchaseRate: e.target.value,
                })
              }
              required
            />
          </Field>

          <Field label="Selling Rate">
            <input
              type="number"
              min="0"
              step="0.01"
              value={product.sellingRate}
              onChange={(e) =>
                setProduct({
                  ...product,
                  sellingRate: e.target.value,
                })
              }
              required
            />
          </Field>

          <button className="primary-btn">Save Product</button>
        </form>
      </section>

      {/* Member Feed Sale */}
      <section className="panel">
        <h2>सभासद पशुखाद्य विक्री / Member Feed Sale</h2>

        <form onSubmit={saveSale}>
          <div className="form-grid">
            <Field label="सभासद निवडा / Select Member">
              <select
                value={sale.memberId}
                onChange={(e) =>
                  setSale({
                    ...sale,
                    memberId: e.target.value,
                  })
                }
                required
              >
                <option value="">सभासद निवडा</option>

                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.memberCode} - {m.fullName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="सभासद क्रमांक / Member Code">
              <input
                value={
                  members.find((m) => String(m.id) === String(sale.memberId))
                    ?.memberCode || ""
                }
                readOnly
                placeholder="सभासद निवडल्यानंतर क्रमांक दिसेल"
              />
            </Field>

            <Field label="सभासदाचे नाव / Member Name">
              <input
                value={
                  members.find((m) => String(m.id) === String(sale.memberId))
                    ?.fullName || ""
                }
                readOnly
                placeholder="सभासद निवडल्यानंतर नाव दिसेल"
              />
            </Field>

            <Field label="दिनांक / Date">
              <input
                type="date"
                value={sale.movementDate}
                onChange={(e) =>
                  setSale({
                    ...sale,
                    movementDate: e.target.value,
                  })
                }
                required
              />
            </Field>

            <Field label="भरलेली रक्कम / Paid Amount">
              <input
                type="number"
                min="0"
                step="0.01"
                max={saleTotal}
                value={sale.paidAmount}
                onChange={(e) =>
                  setSale({
                    ...sale,
                    paidAmount: e.target.value,
                  })
                }
              />
            </Field>

            <Field label="नोंद / Note">
              <input
                value={sale.note}
                onChange={(e) =>
                  setSale({
                    ...sale,
                    note: e.target.value,
                  })
                }
              />
            </Field>
          </div>

          <div className="section-title" style={{ marginTop: 18 }}>
            <h3>वस्तूंची यादी / Items</h3>

            <button
              type="button"
              className="secondary-btn"
              onClick={() =>
                setSale((v) => ({
                  ...v,
                  items: [...v.items, emptyLine()],
                }))
              }
            >
              <Plus size={16} /> वस्तू जोडा
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>पशुखाद्य प्रकार</th>
                  <th>संख्या (बॅग/पॅकेट)</th>
                  <th>दर</th>
                  <th>एकूण</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {sale.items.map((line, index) => {
                  const available =
                    stock.find((x) => String(x.id) === String(line.productId))
                      ?.stock ?? 0;

                  return (
                    <tr key={index}>
                      <td>
                        <select
                          value={line.productId}
                          onChange={(e) => chooseProduct(index, e.target.value)}
                          required
                        >
                          <option value="">वस्तू निवडा</option>

                          {products.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name} (साठा:{" "}
                              {number(
                                stock.find((y) => String(y.id) === String(x.id))
                                  ?.stock || 0,
                              )}{" "}
                              {x.unit})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0.001"
                          step="0.001"
                          max={available}
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(index, {
                              quantity: e.target.value,
                            })
                          }
                          required
                        />
                      </td>

                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitRate}
                          onChange={(e) =>
                            updateLine(index, {
                              unitRate: e.target.value,
                            })
                          }
                          required
                        />
                      </td>

                      <td>
                        {money(
                          Number(line.quantity || 0) *
                            Number(line.unitRate || 0),
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Remove item"
                          disabled={sale.items.length === 1}
                          onClick={() =>
                            setSale((v) => ({
                              ...v,
                              items: v.items.filter((_, i) => i !== index),
                            }))
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="form-grid" style={{ marginTop: 16 }}>
            <div>
              <b>एकूण बिल: {money(saleTotal)}</b>
            </div>

            <div>
              <b>बाकी उधारी: {money(saleDue)}</b>
            </div>

            <button className="primary-btn">
              विक्री जतन करा व पावती तयार करा
            </button>
          </div>
        </form>
      </section>

      {/* Feed Receipt */}
      {receipt && (
        <section className="panel" id="feed-receipt">
          <div className="section-title">
            <h2>पशुखाद्य पावती / Feed Receipt</h2>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => window.print()}
            >
              <Printer size={16} /> Print Receipt
            </button>
          </div>

          <div className="receipt-print">
            <h2 style={{ textAlign: "center" }}>DATTA DAIRY</h2>

            <p>
              <b>पावती क्रमांक:</b> {receipt.invoiceNo}
              {"　 "}
              <b>दिनांक:</b> {receipt.date}
            </p>

            <p>
              <b>सभासद:</b> {receipt.memberCode} - {receipt.memberName}
            </p>

            <table>
              <thead>
                <tr>
                  <th>वस्तू</th>
                  <th>प्रमाण</th>
                  <th>दर</th>
                  <th>रक्कम</th>
                </tr>
              </thead>

              <tbody>
                {receipt.items.map((x) => (
                  <tr key={x.id}>
                    <td>{x.productName}</td>

                    <td>
                      {number(x.quantity)}{" "}
                      {products.find(
                        (p) => String(p.id) === String(x.productId),
                      )?.unit || ""}
                    </td>

                    <td>{money(x.unitRate)}</td>
                    <td>{money(x.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p>
              <b>एकूण:</b> {money(receipt.totalAmount)}
              {"　 "}
              <b>भरले:</b> {money(receipt.paidAmount)}
              {"　 "}
              <b>बाकी:</b> {money(receipt.balanceAmount)}
            </p>

            <p style={{ textAlign: "center" }}>धन्यवाद!</p>
          </div>
        </section>
      )}

      {/* Invoice List */}
      <section className="panel">
        <div className="section-title">
          <h2>
            <FileText size={18} /> Invoice List / पावती यादी
          </h2>

          <b>Total: {invoices.length}</b>
        </div>

        <InvoiceTable
          invoices={invoices}
          onEdit={startEditInvoice}
          onDelete={deleteInvoice}
        />
      </section>

      {/* Sales History */}
      <section className="panel">
        <h2>Sales History / विक्री इतिहास</h2>

        <div className="form-grid">
          <Field label="From Date">
            <input
              type="date"
              value={historyFrom}
              max={historyTo}
              onChange={(e) => setHistoryFrom(e.target.value)}
            />
          </Field>

          <Field label="To Date">
            <input
              type="date"
              value={historyTo}
              min={historyFrom}
              max={today()}
              onChange={(e) => setHistoryTo(e.target.value)}
            />
          </Field>
        </div>

        <div style={{ marginTop: 16 }}>
          <InvoiceTable
            invoices={invoices}
            onEdit={startEditInvoice}
            onDelete={deleteInvoice}
          />
        </div>
      </section>

      {/* Current Feed Stock */}
      <section className="panel">
        <h2>Current Feed Stock / पशुखाद्य साठा</h2>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Product</th>
                <th>Unit</th>
                <th>Stock</th>
                <th>Buy Rate</th>
                <th>Sell Rate</th>
              </tr>
            </thead>

            <tbody>
              {stock.map((x) => (
                <tr key={x.id}>
                  <td>{x.productCode}</td>
                  <td>{x.name}</td>
                  <td>{x.unit}</td>
                  <td>{number(x.stock)}</td>
                  <td>{money(x.purchaseRate)}</td>
                  <td>{money(x.sellingRate)}</td>
                </tr>
              ))}

              {stock.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center" }}>
                    No stock found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Feed Ledger */}
      <section className="panel">
        <h2>Feed Ledger / व्यवहार वही</h2>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Invoice</th>
                <th>Product</th>
                <th>Type</th>
                <th>Qty</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Party</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <td>{x.date}</td>
                  <td>{x.invoiceNo || "—"}</td>
                  <td>{x.productName}</td>
                  <td>{x.type}</td>
                  <td>{number(x.quantity)}</td>
                  <td>{money(x.totalAmount)}</td>
                  <td>{money(x.paidAmount)}</td>
                  <td>{money(x.balanceAmount)}</td>
                  <td>{x.memberName || x.partyName || "—"}</td>
                </tr>
              ))}

              {rows.length === 0 && (
                <tr>
                  <td colSpan="9" style={{ textAlign: "center" }}>
                    No transactions found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          #feed-receipt,
          #feed-receipt * {
            visibility: visible !important;
          }

          #feed-receipt {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }

          #feed-receipt button {
            display: none !important;
          }
        }
      `}</style>
    </>
  );
}
