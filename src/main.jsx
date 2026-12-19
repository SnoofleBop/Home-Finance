import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const incomeCategories = ["دخل عيادة دكتورة آية", "دخل عيادة دكتور محمد", "مرتب دكتورة آية", "مرتب دكتور محمد", "جمعيات", "أخرى"];
const expenseCategories = ["فاتورة دكتورة آية", "فاتورة دكتور محمد", "ملابس", "مستلزمات البيت", "مواصلات", "بنزين", "رفاهيات", "جمعيات", "تبرع", "أخرى"];
const today = () => new Date().toLocaleDateString("en-CA");
const money = n => `${Number(n || 0).toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ج.م`;

function App() {
  const [page, setPage] = useState("home");
  const [entries, setEntries] = useState([]);
  const [kind, setKind] = useState("income");
  const [category, setCategory] = useState(incomeCategories[0]);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [reportType, setReportType] = useState("all");
  const [reportCategory, setReportCategory] = useState("all");

  async function refresh() {
    try {
      const r = await fetch("/api/transactions");
      if (!r.ok) throw new Error();
      const data = await r.json();
      setEntries(data.transactions || []);
      setError("");
    } catch { setError("تعذر تحميل البيانات من السحابة. تحقق من إعداد قاعدة البيانات."); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);

  const income = entries.filter(x => x.type === "income").reduce((s, x) => s + Number(x.amount), 0);
  const expense = entries.filter(x => x.type === "expense").reduce((s, x) => s + Number(x.amount), 0);
  const monthEntries = entries.filter(x => x.date.startsWith(month));
  const reportIncome = monthEntries.filter(x => x.type === "income").reduce((s, x) => s + Number(x.amount), 0);
  const reportExpense = monthEntries.filter(x => x.type === "expense").reduce((s, x) => s + Number(x.amount), 0);
  const reportItems = monthEntries.filter(x => (reportType === "all" || x.type === reportType) && (reportCategory === "all" || x.category === reportCategory)).sort((a,b) => b.date.localeCompare(a.date));

  function startForm(type, item) {
    setKind(type);
    setEditing(item?.id || null);
    setCategory(item?.category || (type === "income" ? incomeCategories[0] : expenseCategories[0]));
    setAmount(item ? String(item.amount) : "");
    setDate(item?.date || today());
    setNotes(item?.notes || "");
    setShowForm(true);
  }

  async function saveEntry(e) {
    e.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || !date) return;
    const item = { id: editing || crypto.randomUUID(), type: kind, category, amount: value, date, notes: notes.trim() };
    try {
      const r = await fetch("/api/transactions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "save", ...item }) });
      if (!r.ok) throw new Error();
      setEntries(old => editing ? old.map(x => x.id === editing ? item : x) : [item, ...old]);
      setError(""); setShowForm(false); setEditing(null); setAmount(""); setNotes("");
    } catch { setError("لم يتم حفظ العملية. تحقق من الاتصال وحاول مرة أخرى."); }
  }

  async function removeEntry(id) {
    if (!window.confirm("هل تريد حذف هذه العملية؟")) return;
    try {
      const r = await fetch("/api/transactions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "delete", id }) });
      if (!r.ok) throw new Error();
      setEntries(old => old.filter(x => x.id !== id)); setError("");
    } catch { setError("تعذر حذف العملية. حاول مرة أخرى."); }
  }

  function Table({ items }) {
    if (!items.length) return <p className="empty">لا توجد عمليات مسجلة</p>;
    return <div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>البند والتفاصيل</th><th>المبلغ</th><th>إجراءات</th></tr></thead>
      <tbody>{items.map(x => <tr key={x.id}><td>{x.date}</td><td>{x.category}{x.notes && <small>{x.notes}</small>}</td>
        <td className={x.type === "income" ? "income" : "expense"}>{x.type === "income" ? "+ " : "− "}{money(x.amount)}</td>
        <td><div className="row-actions"><button className="small" onClick={() => { if (page === "reports") setPage("home"); startForm(x.type, x); }}>تعديل</button><button className="small ghost" onClick={() => removeEntry(x.id)}>حذف</button></div></td>
      </tr>)}</tbody></table></div>;
  }

  const categories = kind === "income" ? incomeCategories : expenseCategories;
  const filterCategories = reportType === "income" ? incomeCategories : reportType === "expense" ? expenseCategories : [...incomeCategories, ...expenseCategories];

  return <main className="app" dir="rtl">
    <header><h1>حساب البيت</h1><nav><button className={page === "home" ? "active" : "outline"} onClick={() => setPage("home")}>الرئيسية</button><button className={page === "reports" ? "active" : "outline"} onClick={() => setPage("reports")}>التقارير</button></nav></header>
    {error && <p className="error">{error}</p>}
    {page === "home" ? <>
      <section className="summary">
        <div><span>إجمالي الدخل</span><strong className="income">{money(income)}</strong></div>
        <div><span>إجمالي الصرف</span><strong className="expense">{money(expense)}</strong></div>
        <div><span>الصافي الحالي</span><strong>{money(income - expense)}</strong></div>
      </section>
      <div className="actions"><button onClick={() => startForm("income")}>تسجيل دخل</button><button className="danger" onClick={() => startForm("expense")}>تسجيل صرف</button></div>
      {showForm && <form className="panel form" onSubmit={saveEntry}>
        <h2>{editing ? "تعديل العملية" : kind === "income" ? "تسجيل دخل" : "تسجيل صرف"}</h2>
        <label>البند<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>المبلغ بالجنيه<input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required /></label>
        <label>التاريخ<input type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
        <label className="wide">ملاحظات (اختياري)<textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="اكتب أي تفاصيل إضافية" /></label>
        <div className="form-actions"><button type="submit">حفظ</button><button type="button" className="outline" onClick={() => setShowForm(false)}>إلغاء</button></div>
      </form>}
      <section className="panel"><h2>كل العمليات</h2>{loading ? <p className="empty">جاري تحميل البيانات...</p> : <Table items={[...entries].sort((a,b) => b.date.localeCompare(a.date))} />}</section>
    </> : <>
      <section className="panel"><h2>التقرير الشهري</h2>
        <div className="filters"><label>الشهر<input type="month" value={month} onChange={e => setMonth(e.target.value)} /></label>
          <label>نوع العملية<select value={reportType} onChange={e => { setReportType(e.target.value); setReportCategory("all"); }}><option value="all">الكل</option><option value="income">الدخل</option><option value="expense">الصرف</option></select></label>
          <label className="wide">البند<select value={reportCategory} onChange={e => setReportCategory(e.target.value)}><option value="all">كل البنود</option>{[...new Set(filterCategories)].map(c => <option key={c}>{c}</option>)}</select></label>
        </div>
        <section className="summary"><div><span>إجمالي الدخل</span><strong className="income">{money(reportIncome)}</strong></div><div><span>إجمالي الصرف</span><strong className="expense">{money(reportExpense)}</strong></div><div><span>صافي الشهر</span><strong>{money(reportIncome - reportExpense)}</strong></div></section>
      </section>
      <section className="panel"><h2>تفاصيل العمليات</h2>{loading ? <p className="empty">جاري تحميل البيانات...</p> : <Table items={reportItems} />}</section>
    </>}
    <footer>حساب البيت · البيانات محفوظة سحابيًا</footer>
  </main>;
}

createRoot(document.getElementById("root")).render(<App />);
