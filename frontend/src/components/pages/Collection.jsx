import { useCallback, useEffect, useMemo, useState } from "react";
import { Field, PageTitle, Empty } from "../Shared.jsx";
import { money, number, request, today } from "../../utils.js";

const initialForm = {
  collectionDate: today(),
  fatMode: "",
  shift: "",
  milkType: "COW",
  memberCode: "",
  litres: "",
  fat: "",
  snf: "",
};

function shiftLabel(value) {
  if (value === "MORNING") return "सकाळ";
  if (value === "EVENING") return "संध्याकाळ";
  return "-";
}

function milkLabel(value) {
  if (value === "COW") return "गाय";
  if (value === "BUFFALO") return "म्हैस";
  return "-";
}

function memberMilkTypeLabel(value) {
  if (value === "COW") return "गाय / Cow";
  if (value === "BUFFALO") return "म्हैस / Buffalo";
  return "गाय आणि म्हैस / Both";
}

function getMemberName(row) {
  return (
    row?.memberName ||
    row?.fullName ||
    row?.member?.fullName ||
    row?.member ||
    "-"
  );
}

// Recent collection table.
function EntryTable({ rows, onEdit, onDelete }) {
  if (!rows?.length) {
    return <Empty>अद्याप दूध संकलनाची नोंद उपलब्ध नाही.</Empty>;
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>दिनांक</th>
            <th>सभासद क्रमांक</th>
            <th>सभासद नाव</th>
            <th>सत्र</th>
            <th>दूध प्रकार</th>
            <th>लिटर</th>
            <th>FAT</th>
            <th>SNF</th>
            <th>दर / लिटर</th>
            <th>एकूण रक्कम</th>
            <th>कृती</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.date || row.collectionDate || "-"}</td>
              <td>{row.memberCode || "-"}</td>
              <td>{getMemberName(row)}</td>
              <td>{shiftLabel(row.shift)}</td>
              <td>{milkLabel(row.milkType)}</td>
              <td>{number(row.litres)}</td>
              <td>{number(row.fat)}</td>
              <td>{number(row.snf)}</td>
              <td>{money(row.rate ?? row.ratePerLitre)}</td>
              <td>{money(row.amount ?? row.totalAmount)}</td>

              <td>
                <div className="table-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => onEdit(row)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="danger-btn"
                    onClick={() => onDelete(row)}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Absent members table.
function AbsentGroup({ title, rows }) {
  return (
    <div className="absent-group">
      <div className="section-title">
        <h3>{title}</h3>
        <span className="count-pill">{filteredRows.length}</span>
      </div>

      {!rows?.length ? (
        <div className="empty-state">सर्व सभासदांचे संकलन झाले आहे.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>सभासद क्रमांक</th>
                <th>सभासद नाव</th>
                <th>मोबाईल</th>
                <th>गाव</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((member) => (
                <tr key={member.memberId ?? member.id}>
                  <td>{member.memberCode || "-"}</td>
                  <td>{member.fullName || member.member || "-"}</td>
                  <td>{member.mobile || "-"}</td>
                  <td>{member.village || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function Collection({
  t,
  members = [],
  centerId,
  rows = [],
  reload,
  notify,
}) {
  const [form, setForm] = useState(initialForm);

  // Step 1: Date, Auto/Manual, Shift.
  // Step 2: Collection Details, Recent Collection and Absent List.
  const [step, setStep] = useState(1);

  const [autoFillStatus, setAutoFillStatus] = useState("");
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);

  const [editForm, setEditForm] = useState({
    memberCode: "",
    litres: "",
    fat: "",
    snf: "",
  });

  const [updating, setUpdating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [absentDate, setAbsentDate] = useState(today());
  const [absentData, setAbsentData] = useState(null);
  const [absentLoading, setAbsentLoading] = useState(false);
  const [absentVisible, setAbsentVisible] = useState(false);

  // Members belonging to the selected center.
  const centerMembers = useMemo(() => {
    if (!centerId || centerId === "ALL") return [];

    return members.filter((member) => {
      const memberCenterId =
        member.centerId ?? member.center?.id ?? member.center?.centerId;

      return String(memberCenterId) === String(centerId);
    });
  }, [members, centerId]);

  // Currently edited collection row.
  const editingRow = useMemo(
    () => rows.find((row) => String(row.id) === String(editingId)) || null,
    [rows, editingId],
  );
  // Filter recent entries by selected date and shift.
  const filteredRows = useMemo(() => {
    if (!form.collectionDate || !form.shift) {
      return [];
    }

    return (rows || []).filter((row) => {
      const rowShift = String(row.shift || "")
        .trim()
        .toUpperCase();

      const rowDate = String(row.date || row.collectionDate || "").slice(0, 10);

      return (
        rowDate === form.collectionDate &&
        rowShift === String(form.shift).trim().toUpperCase()
      );
    });
  }, [rows, form.collectionDate, form.shift]);

  // const filteredRows = useMemo(() => {
  //   if (!form.shift) return [];

  //   return (rows || []).filter(
  //     (row) =>
  //       String(row.shift || "")
  //         .trim()
  //         .toUpperCase() === String(form.shift).trim().toUpperCase(),
  //   );
  // }, [rows, form.shift]);

  // Find selected member using member code.
  const selectedMember = useMemo(() => {
    const code = String(form.memberCode || "").trim();

    if (!code) return null;

    return (
      centerMembers.find(
        (member) => String(member.memberCode || "").trim() === code,
      ) || null
    );
  }, [centerMembers, form.memberCode]);

  // Find member selected in edit form.
  const editingMember = useMemo(() => {
    const code = String(editForm.memberCode || "").trim();

    if (!code) return null;

    return (
      centerMembers.find(
        (member) => String(member.memberCode || "").trim() === code,
      ) || null
    );
  }, [centerMembers, editForm.memberCode]);

  // Registered milk type for normal collection.
  const rawMemberMilkType = String(selectedMember?.milkType || "BOTH")
    .trim()
    .toUpperCase();

  const memberMilkType = ["COW", "BUFFALO", "BOTH"].includes(rawMemberMilkType)
    ? rawMemberMilkType
    : "BOTH";

  // Actual milk type for this collection.
  const collectionMilkType =
    memberMilkType === "BOTH" ? form.milkType : memberMilkType;

  // Registered milk type for edited member.
  const editingMemberMilkType = String(editingMember?.milkType || "BOTH")
    .trim()
    .toUpperCase();

  const updateField = useCallback((name, value) => {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }, []);

  // Continue from Step 1 to Step 2.
  function continueCollection() {
    if (!centerId || centerId === "ALL") {
      return notify("कृपया एक दूध संकलन केंद्र निवडा.", "error");
    }

    if (!form.collectionDate) {
      return notify("कृपया दिनांक निवडा.", "error");
    }

    if (!form.fatMode) {
      return notify("कृपया Auto किंवा Manual निवडा.", "error");
    }

    if (!form.shift) {
      return notify("कृपया सकाळ किंवा संध्याकाळ Shift निवडा.", "error");
    }

    setAbsentDate(form.collectionDate);
    setAbsentData(null);
    setAbsentVisible(false);
    setStep(2);
  }

  // Auto Mode: Load previous calendar day's FAT/SNF.
  useEffect(() => {
    let cancelled = false;

    if (
      step !== 2 ||
      form.fatMode !== "AUTO" ||
      !selectedMember ||
      !form.collectionDate ||
      !form.shift
    ) {
      setAutoFillStatus("");

      return () => {
        cancelled = true;
      };
    }

    setForm((previous) => ({
      ...previous,
      fat: "",
      snf: "",
    }));

    async function loadPreviousValues() {
      setAutoFillStatus("मागील दिवसाची FAT/SNF नोंद तपासत आहे...");

      try {
        const params = new URLSearchParams({
          memberId: String(selectedMember.id),
          collectionDate: form.collectionDate,
          shift: form.shift,
          milkType: collectionMilkType,
        });

        const previous = await request(
          `/collections/previous-values?${params.toString()}`,
        );

        if (cancelled) return;

        if (previous?.found && previous.fat != null && previous.snf != null) {
          setForm((current) => ({
            ...current,
            fat: String(previous.fat),
            snf: String(previous.snf),
          }));

          setAutoFillStatus(
            "✓ मागील दिवसाची FAT/SNF मूल्ये भरली आहेत. गरजेनुसार बदलू शकता.",
          );
        } else {
          setAutoFillStatus(
            "मागील दिवसाची नोंद उपलब्ध नाही. FAT आणि SNF स्वतः भरा.",
          );
        }
      } catch (error) {
        if (cancelled) return;

        setAutoFillStatus("Auto-Fill उपलब्ध नाही. FAT आणि SNF स्वतः भरा.");

        console.error("Previous values error:", error);
      }
    }

    loadPreviousValues();

    return () => {
      cancelled = true;
    };
  }, [
    step,
    form.fatMode,
    form.collectionDate,
    form.shift,
    collectionMilkType,
    selectedMember?.id,
  ]);

  // Save collection.
  async function save(e) {
    e.preventDefault();

    if (!centerId || centerId === "ALL") {
      return notify("कृपया एक दूध संकलन केंद्र निवडा.", "error");
    }

    if (step !== 2) {
      return notify("कृपया आधी Continue करा.", "error");
    }

    if (!selectedMember) {
      return notify("योग्य सभासद क्रमांक टाका.", "error");
    }

    if (!["COW", "BUFFALO"].includes(collectionMilkType)) {
      return notify("कृपया योग्य दूध प्रकार निवडा.", "error");
    }

    if (memberMilkType !== "BOTH" && collectionMilkType !== memberMilkType) {
      return notify(
        "या सभासदासाठी नोंदणीकृत दूध प्रकारच निवडता येईल.",
        "error",
      );
    }

    if (!form.litres || form.fat === "" || form.snf === "") {
      return notify("कृपया Litres, FAT आणि SNF भरा.", "error");
    }

    if (
      Number(form.litres) <= 0 ||
      Number(form.fat) < 0 ||
      Number(form.snf) < 0 ||
      !Number.isFinite(Number(form.litres)) ||
      !Number.isFinite(Number(form.fat)) ||
      !Number.isFinite(Number(form.snf))
    ) {
      return notify("कृपया योग्य Litres, FAT आणि SNF मूल्ये भरा.", "error");
    }

    try {
      setSaving(true);

      const result = await request("/collections", {
        method: "POST",
        body: JSON.stringify({
          memberId: Number(selectedMember.id),
          collectionDate: form.collectionDate,
          shift: form.shift,
          milkType: collectionMilkType,
          litres: Number(form.litres),
          fat: Number(form.fat),
          snf: Number(form.snf),
        }),
      });

      notify(
        `नोंद जतन झाली · ${money(
          result.ratePerLitre,
        )} / L · Total ${money(result.totalAmount)}`,
      );

      setForm((previous) => ({
        ...previous,
        memberCode: "",
        milkType: "COW",
        litres: "",
        fat: "",
        snf: "",
      }));

      setAutoFillStatus("");
      setAbsentData(null);
      setAbsentVisible(false);
      setStep(2);

      if (reload) await reload();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  // Start editing an existing collection.
  function startEdit(row) {
    setEditingId(row.id);

    setEditForm({
      memberCode: String(row.memberCode || ""),
      litres: String(row.litres ?? ""),
      fat: String(row.fat ?? ""),
      snf: String(row.snf ?? ""),
    });
  }

  // Cancel edit.
  function cancelEdit() {
    setEditingId(null);

    setEditForm({
      memberCode: "",
      litres: "",
      fat: "",
      snf: "",
    });
  }

  // Update collection, including member reassignment.
  async function saveEdit() {
    if (!editingRow) {
      return notify("Edit करण्यासाठी नोंद सापडली नाही.", "error");
    }

    if (!editingMember) {
      return notify("योग्य सभासद क्रमांक निवडा.", "error");
    }

    if (
      editingMember.isActive === false ||
      String(editingMember.status || "").toUpperCase() === "INACTIVE"
    ) {
      return notify("Inactive सभासदाची नोंद करता येणार नाही.", "error");
    }

    const rowMilkType = String(editingRow.milkType || "").toUpperCase();

    if (!["COW", "BUFFALO"].includes(rowMilkType)) {
      return notify("या नोंदीचा दूध प्रकार योग्य नाही.", "error");
    }

    if (!["BOTH", rowMilkType].includes(editingMemberMilkType)) {
      return notify(
        "नवीन सभासदाचा नोंदणीकृत दूध प्रकार या नोंदीशी जुळत नाही.",
        "error",
      );
    }

    if (!editForm.litres || editForm.fat === "" || editForm.snf === "") {
      return notify("कृपया Litres, FAT आणि SNF भरा.", "error");
    }

    if (
      Number(editForm.litres) <= 0 ||
      Number(editForm.fat) < 0 ||
      Number(editForm.snf) < 0 ||
      !Number.isFinite(Number(editForm.litres)) ||
      !Number.isFinite(Number(editForm.fat)) ||
      !Number.isFinite(Number(editForm.snf))
    ) {
      return notify("कृपया योग्य मूल्ये भरा.", "error");
    }

    try {
      setUpdating(true);

      await request(`/collections/${editingRow.id}`, {
        method: "PUT",
        body: JSON.stringify({
          memberId: Number(editingMember.id),
          litres: Number(editForm.litres),
          fat: Number(editForm.fat),
          snf: Number(editForm.snf),
        }),
      });

      notify(
        `${editingMember.fullName} (${editingMember.memberCode}) यांची नोंद अपडेट झाली.`,
      );

      cancelEdit();

      if (reload) await reload();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setUpdating(false);
    }
  }

  // Delete collection.
  async function deleteEntry(row) {
    const memberName = getMemberName(row);

    const confirmed = window.confirm(
      `${memberName} (${row.memberCode || "-"}) यांची ${
        row.date || row.collectionDate || ""
      } रोजीची ${milkLabel(row.milkType)} दूध संकलन नोंद Delete करायची आहे का?`,
    );

    if (!confirmed) return;

    try {
      setDeletingId(row.id);

      await request(`/collections/${row.id}`, {
        method: "DELETE",
      });

      if (String(editingId) === String(row.id)) {
        cancelEdit();
      }

      notify(`${memberName} यांची दूध संकलन नोंद Delete झाली.`);

      if (reload) await reload();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setDeletingId(null);
    }
  }

  // Load absent members list only when user clicks the button.
  async function loadAbsentList(date = absentDate) {
    if (!centerId || centerId === "ALL") {
      setAbsentData(null);
      setAbsentVisible(false);

      return notify("कृपया एक दूध संकलन केंद्र निवडा.", "error");
    }

    if (!date) {
      return notify("कृपया दिनांक निवडा.", "error");
    }

    if (!form.shift) {
      return notify("कृपया आधी Shift निवडा.", "error");
    }

    try {
      setAbsentLoading(true);

      const params = new URLSearchParams({
        centerId: String(centerId),
        date,
      });

      const result = await request(`/collections/absent?${params.toString()}`);

      setAbsentData(result || null);
      setAbsentVisible(true);
    } catch (error) {
      setAbsentData(null);
      setAbsentVisible(false);
      notify(error.message, "error");
    } finally {
      setAbsentLoading(false);
    }
  }

  // Show only the selected shift's absent groups.
  const absentGroups =
    form.shift === "MORNING"
      ? [
          {
            key: "morningCow",
            title: "सकाळ - गाय दूध",
          },
          {
            key: "morningBuffalo",
            title: "सकाळ - म्हैस दूध",
          },
        ]
      : form.shift === "EVENING"
        ? [
            {
              key: "eveningCow",
              title: "संध्याकाळ - गाय दूध",
            },
            {
              key: "eveningBuffalo",
              title: "संध्याकाळ - म्हैस दूध",
            },
          ]
        : [];

  return (
    <>
      <PageTitle
        title={t.collection}
        desc="दूध संकलन · Auto / Manual FAT-SNF · सकाळ / संध्याकाळ"
      />

      {/* STEP 1 AND STEP 2 COLLECTION */}
      <section className="panel collection-panel">
        <div className="section-title">
          <h2>दूध संकलन नोंद</h2>
          <span className="count-pill">Step {step} / 2</span>
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <>
            <div className="form-grid">
              <Field label="1. दिनांक / Collection Date">
                <input
                  type="date"
                  value={form.collectionDate}
                  onChange={(e) =>
                    updateField("collectionDate", e.target.value)
                  }
                  required
                />
              </Field>

              <Field label="2. FAT / SNF Mode">
                <select
                  value={form.fatMode}
                  onChange={(e) => {
                    setForm((previous) => ({
                      ...previous,
                      fatMode: e.target.value,
                      memberCode: "",
                      litres: "",
                      fat: "",
                      snf: "",
                    }));

                    setAutoFillStatus("");
                  }}
                  required
                >
                  <option value="">Mode निवडा</option>
                  <option value="AUTO">Auto</option>
                  <option value="MANUAL">Manual</option>
                </select>
              </Field>

              <Field label="3. Shift / सत्र">
                <select
                  value={form.shift}
                  onChange={(e) => {
                    updateField("shift", e.target.value);
                    setAbsentData(null);
                    setAbsentVisible(false);
                  }}
                  required
                >
                  <option value="">Shift निवडा</option>
                  <option value="MORNING">सकाळ / Morning</option>
                  <option value="EVENING">संध्याकाळ / Evening</option>
                </select>
              </Field>
            </div>

            <button
              type="button"
              className="primary-btn"
              onClick={continueCollection}
            >
              Continue →
            </button>
          </>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <>
            <div className="section-title">
              <h3>Collection Details</h3>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => setStep(1)}
              >
                ← Back
              </button>
            </div>

            <div className="form-hint">
              Date: {form.collectionDate} | Mode: {form.fatMode} | Shift:{" "}
              {shiftLabel(form.shift)}
            </div>

            <form onSubmit={save} className="form-grid">
              {/* MILK TYPE */}
              <Field label="4. दुधाचा प्रकार / Milk Type">
                <select
                  value={collectionMilkType}
                  disabled={!selectedMember || memberMilkType !== "BOTH"}
                  onChange={(e) => {
                    updateField("milkType", e.target.value);

                    setForm((previous) => ({
                      ...previous,
                      fat: "",
                      snf: "",
                    }));

                    setAutoFillStatus("");
                  }}
                >
                  {memberMilkType === "COW" && (
                    <option value="COW">गाय / Cow</option>
                  )}

                  {memberMilkType === "BUFFALO" && (
                    <option value="BUFFALO">म्हैस / Buffalo</option>
                  )}

                  {memberMilkType === "BOTH" && (
                    <>
                      <option value="COW">गाय / Cow</option>
                      <option value="BUFFALO">म्हैस / Buffalo</option>
                    </>
                  )}
                </select>

                {selectedMember && (
                  <div className="form-hint">
                    नोंदणीकृत दूध प्रकार: {memberMilkTypeLabel(memberMilkType)}
                  </div>
                )}

                {!selectedMember && (
                  <div className="form-hint">
                    दूध प्रकार पाहण्यासाठी आधी सभासद क्रमांक निवडा.
                  </div>
                )}
              </Field>

              {/* MEMBER NUMBER */}
              <Field label="5. सभासद क्रमांक / Member Number">
                <input
                  type="text"
                  inputMode="numeric"
                  list="member-number-list"
                  placeholder="सभासद क्रमांक टाका"
                  value={form.memberCode}
                  onChange={(e) => {
                    const value = e.target.value;

                    setForm((previous) => ({
                      ...previous,
                      memberCode: value,
                      litres: "",
                      fat: "",
                      snf: "",
                    }));

                    setAutoFillStatus("");
                  }}
                  autoComplete="off"
                  required
                />

                <datalist id="member-number-list">
                  {centerMembers.map((member) => (
                    <option
                      key={member.id}
                      value={member.memberCode}
                      label={member.fullName}
                    />
                  ))}
                </datalist>
              </Field>

              {/* MEMBER LOOKUP */}
              {form.memberCode.trim() !== "" && (
                <div className="member-lookup-result">
                  {selectedMember ? (
                    <div className="success-message">
                      <strong>सभासद सापडला ✓</strong>
                      <div>नाव: {selectedMember.fullName}</div>
                      <div>क्रमांक: {selectedMember.memberCode}</div>
                      <div>
                        दूध प्रकार: {memberMilkTypeLabel(memberMilkType)}
                      </div>
                    </div>
                  ) : (
                    <div className="error-message">
                      हा सभासद क्रमांक सापडला नाही.
                    </div>
                  )}
                </div>
              )}

              {/* LITRES */}
              <Field label="6. लिटर / Litres">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.litres}
                  onChange={(e) => updateField("litres", e.target.value)}
                  required
                />
              </Field>

              {/* FAT */}
              <Field label="7. FAT">
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="FAT टाका"
                  value={form.fat}
                  onChange={(e) => updateField("fat", e.target.value)}
                  required
                />
              </Field>

              {/* SNF */}
              <Field label="8. SNF">
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  placeholder="SNF टाका"
                  value={form.snf}
                  onChange={(e) => updateField("snf", e.target.value)}
                  required
                />
              </Field>

              {form.fatMode === "AUTO" && autoFillStatus && (
                <div className="form-hint" style={{ gridColumn: "1 / -1" }}>
                  {autoFillStatus}
                </div>
              )}

              {form.fatMode === "MANUAL" && (
                <div className="form-hint" style={{ gridColumn: "1 / -1" }}>
                  Manual Mode: FAT आणि SNF स्वतः भरा.
                </div>
              )}

              <button
                type="submit"
                className="primary-btn"
                disabled={
                  !selectedMember ||
                  saving ||
                  !["COW", "BUFFALO"].includes(collectionMilkType)
                }
              >
                {saving ? "जतन होत आहे..." : "Save Collection"}
              </button>
            </form>
          </>
        )}
      </section>

      {/* RECENT COLLECTION AND ABSENT LIST */}
      {step === 2 && (
        <>
          {/* RECENT COLLECTION */}
          <section className="panel">
            <div className="section-title">
              <h2>{t.recent || "अलीकडील नोंदी"}</h2>
              <span className="count-pill">{rows.length}</span>
            </div>

            {/* EDIT COLLECTION */}
            {editingId && editingRow && (
              <div className="panel">
                <h3>दूध संकलन नोंद Edit करा</h3>

                <div className="form-hint">
                  <strong>सभासद:</strong> {getMemberName(editingRow)}
                  {" | "}
                  <strong>सभासद क्रमांक:</strong> {editingRow.memberCode || "-"}
                  {" | "}
                  <strong>दिनांक:</strong>{" "}
                  {editingRow.date || editingRow.collectionDate || "-"}
                  {" | "}
                  <strong>Shift:</strong> {shiftLabel(editingRow.shift)}
                  {" | "}
                  <strong>दूध प्रकार:</strong> {milkLabel(editingRow.milkType)}
                </div>

                {/* EDIT MEMBER NUMBER */}
                <div className="form-grid">
                  <Field label="सभासद क्रमांक / Member Number">
                    <input
                      type="text"
                      inputMode="numeric"
                      list="edit-member-number-list"
                      placeholder="नवीन सभासद क्रमांक टाका"
                      value={editForm.memberCode}
                      onChange={(e) =>
                        setEditForm((previous) => ({
                          ...previous,
                          memberCode: e.target.value,
                        }))
                      }
                      autoComplete="off"
                    />

                    <datalist id="edit-member-number-list">
                      {centerMembers.map((member) => (
                        <option
                          key={member.id}
                          value={member.memberCode}
                          label={member.fullName}
                        />
                      ))}
                    </datalist>
                  </Field>

                  {editForm.memberCode.trim() !== "" && (
                    <div className="form-hint">
                      {editingMember ? (
                        <div className="success-message">
                          <strong>सभासद सापडला ✓</strong>
                          <div>नाव: {editingMember.fullName}</div>
                          <div>क्रमांक: {editingMember.memberCode}</div>
                          <div>
                            दूध प्रकार:{" "}
                            {memberMilkTypeLabel(editingMemberMilkType)}
                          </div>
                        </div>
                      ) : (
                        <div className="error-message">
                          हा सभासद क्रमांक सापडला नाही.
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="form-grid">
                  <Field label="Litres">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={editForm.litres}
                      onChange={(e) =>
                        setEditForm((previous) => ({
                          ...previous,
                          litres: e.target.value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="FAT">
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={editForm.fat}
                      onChange={(e) =>
                        setEditForm((previous) => ({
                          ...previous,
                          fat: e.target.value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="SNF">
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={editForm.snf}
                      onChange={(e) =>
                        setEditForm((previous) => ({
                          ...previous,
                          snf: e.target.value,
                        }))
                      }
                    />
                  </Field>
                </div>

                <div className="table-actions">
                  <button
                    type="button"
                    className="primary-btn"
                    disabled={updating || !editingMember}
                    onClick={saveEdit}
                  >
                    {updating ? "Updating..." : "Update"}
                  </button>

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={cancelEdit}
                    disabled={updating}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* <EntryTable rows={rows} onEdit={startEdit} onDelete={deleteEntry} /> */}
            <EntryTable
              rows={filteredRows}
              onEdit={startEdit}
              onDelete={deleteEntry}
            />

            {deletingId && (
              <div className="form-hint">नोंद Delete होत आहे...</div>
            )}
          </section>

          {/* ABSENT MILK LIST */}
          <section className="panel">
            <div className="section-title">
              <h2>दूध न भरणारे सभासद / Absent Milk List</h2>

              <span className="count-pill">{shiftLabel(form.shift)}</span>
            </div>

            <div className="form-grid">
              <Field label="दिनांक / Date">
                <input
                  type="date"
                  value={absentDate}
                  onChange={(e) => {
                    setAbsentDate(e.target.value);
                    setAbsentData(null);
                    setAbsentVisible(false);
                  }}
                />
              </Field>

              <div className="form-hint">
                निवडलेले सत्र: <strong>{shiftLabel(form.shift)}</strong>
                <br />
                फक्त या सत्रातील अनुपस्थित सभासदांची यादी दिसेल.
              </div>

              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  if (absentVisible) {
                    setAbsentVisible(false);
                  } else {
                    loadAbsentList(absentDate);
                  }
                }}
                disabled={absentLoading}
              >
                {absentLoading
                  ? "तपासत आहे..."
                  : absentVisible
                    ? "Absent List लपवा"
                    : "Absent List पहा"}
              </button>
            </div>

            {absentVisible && absentData && (
              <div className="absent-list">
                {absentGroups.map((group) => (
                  <AbsentGroup
                    key={group.key}
                    title={group.title}
                    rows={absentData[group.key] || []}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}
