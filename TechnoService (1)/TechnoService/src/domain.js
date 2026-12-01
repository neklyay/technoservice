export const states = [
  "Новая заявка",
  "Принято в сервисный центр",
  "На диагностике",
  "Ожидание согласования",
  "Ожидание запчастей",
  "В процессе ремонта",
  "Готово к выдаче",
  "Выдано клиенту",
  "Отменено",
];
export const transitions = [
  [1, 8],
  [2, 8],
  [3, 4, 5, 8],
  [4, 5, 8],
  [3, 5, 8],
  [4, 6],
  [5, 7],
  [],
  [],
];
export const roles = {
  admin: "Администратор",
  manager: "Менеджер",
  master: "Мастер",
  client: "Клиент",
};
export const rub = (n) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(
    Number(n),
  ) + " ₽";
export const date = (s) =>
  new Date(s).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function totals(data, o) {
  const parts = data.order_parts
    .filter((p) => p.order_id === o.id)
    .reduce((s, p) => s + p.quantity * p.price, 0);
  const paid = data.payments
    .filter((p) => p.order_id === o.id)
    .reduce((s, p) => s + Number(p.amount), 0);
  const total = Math.round((Number(o.labor) + parts) * 100) / 100;
  return {
    parts,
    total,
    paid,
    balance: Math.round((total - paid) * 100) / 100,
  };
}
export function csv(rows) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((v) => {
            let s = String(v ?? "");
            if (/^\s*[=+@\-\t\r]/.test(s)) s = "'" + s;
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(";"),
      )
      .join("\r\n")
  );
}
