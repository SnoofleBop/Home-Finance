const incomeCategories = ["دخل عيادة دكتورة آية", "دخل عيادة دكتور محمد", "مرتب دكتورة آية", "مرتب دكتور محمد", "جمعيات", "أخرى"];
const expenseCategories = ["فاتورة دكتورة آية", "فاتورة دكتور محمد", "ملابس", "مستلزمات البيت", "مواصلات", "بنزين", "رفاهيات", "جمعيات", "تبرع", "أخرى"];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/transactions" && request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT id, type, category, amount, date, notes FROM household_transactions ORDER BY date DESC, created_at DESC"
      ).all();
      return json({ transactions: results.map(x => ({ ...x, amount: Number(x.amount) })) });
    }

    if (url.pathname === "/api/transactions" && request.method === "POST") {
      let input;
      try { input = await request.json(); } catch { return json({ error: "بيانات الطلب غير صحيحة" }, 400); }

      if (input.action === "delete") {
        if (!input.id) return json({ error: "رقم العملية غير موجود" }, 400);
        await env.DB.prepare("DELETE FROM household_transactions WHERE id = ?").bind(input.id).run();
        return json({ ok: true });
      }

      const allowed = input.type === "income" ? incomeCategories : input.type === "expense" ? expenseCategories : [];
      const amount = Number(input.amount);
      if (!input.id || !allowed.includes(input.category) || !Number.isFinite(amount) || amount <= 0 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(input.date || "")) {
        return json({ error: "يرجى مراجعة بيانات العملية" }, 400);
      }

      await env.DB.prepare(`
        INSERT INTO household_transactions (id, type, category, amount, date, notes, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(id) DO UPDATE SET
          type = excluded.type, category = excluded.category, amount = excluded.amount,
          date = excluded.date, notes = excluded.notes, updated_at = CURRENT_TIMESTAMP
      `).bind(input.id, input.type, input.category, amount, input.date, String(input.notes || "").trim()).run();

      return json({ ok: true });
    }

    if (url.pathname.startsWith("/api/")) return json({ error: "غير موجود" }, 404);
    return env.ASSETS.fetch(request);
  }
};
