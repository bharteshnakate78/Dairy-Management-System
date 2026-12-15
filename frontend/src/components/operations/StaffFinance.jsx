import { useEffect, useState } from "react";
import { Banknote, Receipt, Users, Wallet } from "lucide-react";
import { Field, PageTitle, Stat } from "../Shared.jsx";
import { money, number, request, startOfMonth, today } from "../../utils.js";

export function StaffFinance({ page, centerId, notify }) {
  const [employees, setEmployees] = useState([]),
    [attendance, setAttendance] = useState([]),
    [salaries, setSalaries] = useState([]),
    [expenses, setExpenses] = useState([]),
    [cashRows, setCashRows] = useState([]),
    [summary, setSummary] = useState({});
  const [employee, setEmployee] = useState({
    employeeCode: "",
    fullName: "",
    mobile: "",
    jobTitle: "",
    joiningDate: today(),
    monthlySalary: "",
  });
  const [att, setAtt] = useState({
    employeeId: "",
    attendanceDate: today(),
    status: "PRESENT",
    note: "",
  });
  const [salary, setSalary] = useState({
    employeeId: "",
    salaryMonth: today().slice(0, 7),
    basicAmount: "",
    additions: "0",
    deductions: "0",
    advanceRecovery: "0",
    paidAmount: "",
    paymentDate: today(),
    paymentMode: "BANK",
    note: "",
  });
  const [expense, setExpense] = useState({
    expenseDate: today(),
    category: "ELECTRICITY",
    description: "",
    amount: "",
    paymentMode: "CASH",
    referenceNo: "",
  });
  const [cash, setCash] = useState({
    transactionDate: today(),
    accountType: "CASH",
    direction: "IN",
    category: "OTHER",
    description: "",
    amount: "",
    paymentMode: "CASH",
    referenceNo: "",
  });
  const [from, setFrom] = useState(startOfMonth()),
    [to, setTo] = useState(today());
  async function load() {
    if (!centerId || centerId === "ALL") return;
    try {
      const [e, a, s, x, c, z] = await Promise.all([
        request(`/staff-finance/employees?centerId=${centerId}`),
        request(
          `/staff-finance/attendance?centerId=${centerId}&from=${from}&to=${to}`,
        ),
        request(`/staff-finance/salary?centerId=${centerId}`),
        request(
          `/staff-finance/expenses?centerId=${centerId}&from=${from}&to=${to}`,
        ),
        request(
          `/staff-finance/cashbook?centerId=${centerId}&from=${from}&to=${to}`,
        ),
        request(
          `/staff-finance/summary?centerId=${centerId}&from=${from}&to=${to}`,
        ),
      ]);
      setEmployees(e);
      setAttendance(a);
      setSalaries(s);
      setExpenses(x);
      setCashRows(c);
      setSummary(z);
    } catch (e) {
      notify(e.message, "error");
    }
  }
  useEffect(() => {
    load();
  }, [centerId, from, to]);
  if (!centerId || centerId === "ALL")
    return (
      <section className="panel">
        <h2>एक केंद्र निवडा / Select one center</h2>
        <p>
          Employee, payroll and accounting entries are maintained center-wise.
        </p>
      </section>
    );
  async function post(path, data, success) {
    try {
      await request(path, {
        method: "POST",
        body: JSON.stringify({ ...data, centerId: Number(centerId) }),
      });
      notify(success);
      await load();
    } catch (e) {
      notify(e.message, "error");
    }
  }
  const net = Math.max(
    0,
    Number(salary.basicAmount || 0) +
      Number(salary.additions || 0) -
      Number(salary.deductions || 0) -
      Number(salary.advanceRecovery || 0),
  );
  return (
    <>
      <PageTitle
        title={
          page === "staff"
            ? "Employees & Payroll / कर्मचारी व पगार"
            : page === "expenses"
              ? "Expenses / खर्च नोंद"
              : "Cash & Bank Book / रोकड व बँक वही"
        }
        desc="Center-wise employee, attendance, salary and finance records"
      />
      <section className="panel">
        <div className="form-grid">
          <Field label="From">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <button className="secondary-btn" type="button" onClick={load}>
            Refresh
          </button>
        </div>
      </section>
      {page === "staff" && (
        <>
          <div className="stats-grid">
            <Stat
              icon={Users}
              label="Active Employees"
              value={employees.filter((e) => e.active).length}
            />
            <Stat
              icon={Banknote}
              label="Salary Net"
              value={money(
                salaries.reduce((n, x) => n + Number(x.net_amount || 0), 0),
              )}
            />
            <Stat
              icon={Wallet}
              label="Salary Paid"
              value={money(
                salaries.reduce((n, x) => n + Number(x.paid_amount || 0), 0),
              )}
            />
          </div>
          <section className="panel">
            <h2>Employee Registration / कर्मचारी नोंदणी</h2>
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                post("/staff-finance/employees", employee, "Employee saved");
              }}
            >
              <Field label="Employee Code">
                <input
                  required
                  value={employee.employeeCode}
                  onChange={(e) =>
                    setEmployee({ ...employee, employeeCode: e.target.value })
                  }
                />
              </Field>
              <Field label="Full Name">
                <input
                  required
                  value={employee.fullName}
                  onChange={(e) =>
                    setEmployee({ ...employee, fullName: e.target.value })
                  }
                />
              </Field>
              <Field label="Mobile">
                <input
                  value={employee.mobile}
                  onChange={(e) =>
                    setEmployee({ ...employee, mobile: e.target.value })
                  }
                />
              </Field>
              <Field label="Job Title">
                <input
                  required
                  value={employee.jobTitle}
                  onChange={(e) =>
                    setEmployee({ ...employee, jobTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Joining Date">
                <input
                  type="date"
                  required
                  value={employee.joiningDate}
                  onChange={(e) =>
                    setEmployee({ ...employee, joiningDate: e.target.value })
                  }
                />
              </Field>
              <Field label="Monthly Salary">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={employee.monthlySalary}
                  onChange={(e) =>
                    setEmployee({ ...employee, monthlySalary: e.target.value })
                  }
                />
              </Field>
              <button className="primary-btn">Save Employee</button>
            </form>
          </section>
          <section className="panel">
            <h2>Attendance / हजेरी</h2>
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                post(
                  "/staff-finance/attendance",
                  { ...att, employeeId: Number(att.employeeId) },
                  "Attendance saved",
                );
              }}
            >
              <Field label="Employee">
                <select
                  required
                  value={att.employeeId}
                  onChange={(e) =>
                    setAtt({ ...att, employeeId: e.target.value })
                  }
                >
                  <option value="">Select employee</option>
                  {employees
                    .filter((x) => x.active)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.fullName}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Date">
                <input
                  type="date"
                  value={att.attendanceDate}
                  onChange={(e) =>
                    setAtt({ ...att, attendanceDate: e.target.value })
                  }
                />
              </Field>
              <Field label="Status">
                <select
                  value={att.status}
                  onChange={(e) => setAtt({ ...att, status: e.target.value })}
                >
                  <option>PRESENT</option>
                  <option>ABSENT</option>
                  <option>HALF_DAY</option>
                  <option>LEAVE</option>
                </select>
              </Field>
              <Field label="Note">
                <input
                  value={att.note}
                  onChange={(e) => setAtt({ ...att, note: e.target.value })}
                />
              </Field>
              <button className="primary-btn">Save Attendance</button>
            </form>
          </section>
          <section className="panel">
            <h2>Monthly Salary / मासिक पगार</h2>
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                post(
                  "/staff-finance/salary",
                  {
                    ...salary,
                    employeeId: Number(salary.employeeId),
                    basicAmount: Number(salary.basicAmount),
                    additions: Number(salary.additions),
                    deductions: Number(salary.deductions),
                    advanceRecovery: Number(salary.advanceRecovery),
                    paidAmount: Number(salary.paidAmount),
                  },
                  "Salary record saved",
                );
              }}
            >
              <Field label="Employee">
                <select
                  required
                  value={salary.employeeId}
                  onChange={(e) => {
                    const x = employees.find(
                      (v) => String(v.id) === e.target.value,
                    );
                    setSalary({
                      ...salary,
                      employeeId: e.target.value,
                      basicAmount: x?.monthlySalary || "",
                    });
                  }}
                >
                  <option value="">Select employee</option>
                  {employees.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.fullName}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Salary Month">
                <input
                  type="month"
                  required
                  value={salary.salaryMonth}
                  onChange={(e) =>
                    setSalary({ ...salary, salaryMonth: e.target.value })
                  }
                />
              </Field>
              <Field label="Basic">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={salary.basicAmount}
                  onChange={(e) =>
                    setSalary({ ...salary, basicAmount: e.target.value })
                  }
                />
              </Field>
              <Field label="Additions">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={salary.additions}
                  onChange={(e) =>
                    setSalary({ ...salary, additions: e.target.value })
                  }
                />
              </Field>
              <Field label="Deductions">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={salary.deductions}
                  onChange={(e) =>
                    setSalary({ ...salary, deductions: e.target.value })
                  }
                />
              </Field>
              <Field label="Advance Recovery">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={salary.advanceRecovery}
                  onChange={(e) =>
                    setSalary({ ...salary, advanceRecovery: e.target.value })
                  }
                />
              </Field>
              <Field label="Net Salary">
                <input readOnly value={net.toFixed(2)} />
              </Field>
              <Field label="Paid Amount">
                <input
                  type="number"
                  min="0"
                  max={net}
                  step="0.01"
                  required
                  value={salary.paidAmount}
                  onChange={(e) =>
                    setSalary({ ...salary, paidAmount: e.target.value })
                  }
                />
              </Field>
              <Field label="Payment Date">
                <input
                  type="date"
                  value={salary.paymentDate}
                  onChange={(e) =>
                    setSalary({ ...salary, paymentDate: e.target.value })
                  }
                />
              </Field>
              <Field label="Payment Mode">
                <select
                  value={salary.paymentMode}
                  onChange={(e) =>
                    setSalary({ ...salary, paymentMode: e.target.value })
                  }
                >
                  <option>BANK</option>
                  <option>CASH</option>
                  <option>UPI</option>
                </select>
              </Field>
              <button className="primary-btn">Save Salary</button>
            </form>
          </section>
          <section className="panel">
            <h2>Employee Directory / कर्मचारी यादी</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Mobile</th>
                    <th>Monthly Salary</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((x) => (
                    <tr key={x.id}>
                      <td>{x.employeeCode}</td>
                      <td>{x.fullName}</td>
                      <td>{x.jobTitle}</td>
                      <td>{x.mobile}</td>
                      <td>{money(x.monthlySalary)}</td>
                      <td>{x.active ? "Active" : "Inactive"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <h2>Attendance Register / हजेरी वही</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Employee</th>
                    <th>Status</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {attendance.map((x) => (
                    <tr key={x.id}>
                      <td>{x.attendance_date}</td>
                      <td>{x.employee_name}</td>
                      <td>{x.status}</td>
                      <td>{x.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <h2>Salary Register / पगार वही</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Employee</th>
                    <th>Net</th>
                    <th>Paid</th>
                    <th>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {salaries.map((x) => (
                    <tr key={x.id}>
                      <td>{x.salary_month}</td>
                      <td>{x.employee_name}</td>
                      <td>{money(x.net_amount)}</td>
                      <td>{money(x.paid_amount)}</td>
                      <td>
                        {money(Number(x.net_amount) - Number(x.paid_amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {page === "expenses" && (
        <>
          <div className="stats-grid">
            <Stat
              icon={Receipt}
              label="Expenses in Period"
              value={money(
                expenses.reduce((n, x) => n + Number(x.amount || 0), 0),
              )}
            />
          </div>
          <section className="panel">
            <h2>New Expense / नवीन खर्च</h2>
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                post(
                  "/staff-finance/expenses",
                  { ...expense, amount: Number(expense.amount) },
                  "Expense saved",
                );
              }}
            >
              <Field label="Date">
                <input
                  type="date"
                  value={expense.expenseDate}
                  onChange={(e) =>
                    setExpense({ ...expense, expenseDate: e.target.value })
                  }
                />
              </Field>
              <Field label="Category">
                <select
                  value={expense.category}
                  onChange={(e) =>
                    setExpense({ ...expense, category: e.target.value })
                  }
                >
                  <option>ELECTRICITY</option>
                  <option>TELEPHONE</option>
                  <option>TRANSPORT</option>
                  <option>REPAIR</option>
                  <option>OFFICE</option>
                  <option>TEA_FOOD</option>
                  <option>RENT</option>
                  <option>OTHER</option>
                </select>
              </Field>
              <Field label="Description">
                <input
                  required
                  value={expense.description}
                  onChange={(e) =>
                    setExpense({ ...expense, description: e.target.value })
                  }
                />
              </Field>
              <Field label="Amount">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={expense.amount}
                  onChange={(e) =>
                    setExpense({ ...expense, amount: e.target.value })
                  }
                />
              </Field>
              <Field label="Payment Mode">
                <select
                  value={expense.paymentMode}
                  onChange={(e) =>
                    setExpense({ ...expense, paymentMode: e.target.value })
                  }
                >
                  <option>CASH</option>
                  <option>UPI</option>
                  <option>BANK</option>
                  <option>CHEQUE</option>
                </select>
              </Field>
              <Field label="Reference">
                <input
                  value={expense.referenceNo}
                  onChange={(e) =>
                    setExpense({ ...expense, referenceNo: e.target.value })
                  }
                />
              </Field>
              <button className="primary-btn">Save Expense</button>
            </form>
          </section>
          <section className="panel">
            <h2>Expense Ledger / खर्च वही</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Mode</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((x) => (
                    <tr key={x.id}>
                      <td>{x.expense_date}</td>
                      <td>{x.category}</td>
                      <td>{x.description}</td>
                      <td>{x.payment_mode}</td>
                      <td>{money(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      {page === "cashbook" && (
        <>
          <div className="stats-grid">
            <Stat
              icon={Banknote}
              label="Cash In"
              value={money(summary.cashIn)}
            />
            <Stat
              icon={Wallet}
              label="Cash / Bank Out"
              value={money(summary.cashOut)}
            />
            <Stat
              icon={Receipt}
              label="Expenses"
              value={money(summary.expenses)}
            />
            <Stat
              icon={Users}
              label="Salary Paid"
              value={money(summary.salaryPaid)}
            />
          </div>
          <section className="panel">
            <h2>Cash / Bank Entry / रोकड-बँक नोंद</h2>
            <form
              className="form-grid"
              onSubmit={(e) => {
                e.preventDefault();
                post(
                  "/staff-finance/cashbook",
                  { ...cash, amount: Number(cash.amount) },
                  "Cashbook transaction saved",
                );
              }}
            >
              <Field label="Date">
                <input
                  type="date"
                  value={cash.transactionDate}
                  onChange={(e) =>
                    setCash({ ...cash, transactionDate: e.target.value })
                  }
                />
              </Field>
              <Field label="Account">
                <select
                  value={cash.accountType}
                  onChange={(e) =>
                    setCash({ ...cash, accountType: e.target.value })
                  }
                >
                  <option>CASH</option>
                  <option>BANK</option>
                </select>
              </Field>
              <Field label="Direction">
                <select
                  value={cash.direction}
                  onChange={(e) =>
                    setCash({ ...cash, direction: e.target.value })
                  }
                >
                  <option>IN</option>
                  <option>OUT</option>
                </select>
              </Field>
              <Field label="Category">
                <input
                  required
                  value={cash.category}
                  onChange={(e) =>
                    setCash({ ...cash, category: e.target.value })
                  }
                />
              </Field>
              <Field label="Description">
                <input
                  required
                  value={cash.description}
                  onChange={(e) =>
                    setCash({ ...cash, description: e.target.value })
                  }
                />
              </Field>
              <Field label="Amount">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={cash.amount}
                  onChange={(e) => setCash({ ...cash, amount: e.target.value })}
                />
              </Field>
              <Field label="Payment Mode">
                <select
                  value={cash.paymentMode}
                  onChange={(e) =>
                    setCash({ ...cash, paymentMode: e.target.value })
                  }
                >
                  <option>CASH</option>
                  <option>UPI</option>
                  <option>BANK</option>
                  <option>CHEQUE</option>
                </select>
              </Field>
              <Field label="Reference">
                <input
                  value={cash.referenceNo}
                  onChange={(e) =>
                    setCash({ ...cash, referenceNo: e.target.value })
                  }
                />
              </Field>
              <button className="primary-btn">Save Transaction</button>
            </form>
          </section>
          <section className="panel">
            <h2>Cash & Bank Ledger / रोकड वही</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Account</th>
                    <th>In/Out</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Mode</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {cashRows.map((x) => (
                    <tr key={x.id}>
                      <td>{x.transaction_date}</td>
                      <td>{x.account_type}</td>
                      <td>{x.direction}</td>
                      <td>{x.category}</td>
                      <td>{x.description}</td>
                      <td>{x.payment_mode}</td>
                      <td>{money(x.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
