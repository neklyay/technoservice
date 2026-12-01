import Chart from "chart.js/auto";
import {
  createIcons,
  LayoutDashboard,
  ClipboardList,
  Users,
  ContactRound,
  MonitorSmartphone,
  Layers3,
  Boxes,
  Wallet,
  ChartNoAxesCombined,
  History,
  Settings,
  LogOut,
  SunMoon,
  Bell,
  Plus,
  Search,
  ChevronRight,
  CalendarDays,
  Activity,
  Wrench,
  PackageCheck,
  Menu,
  X,
  Download,
  Printer,
  Trash2,
  Pencil,
  Smartphone,
  Laptop,
  Tablet,
  Gamepad2,
  CircleCheck,
  Check,
  ArrowUpRight,
  SlidersHorizontal,
  ShieldCheck,
  UserRound,
  Clock3,
  CircuitBoard,
} from "lucide";
import {
  demo,
  init,
  load,
  current,
  act,
  logout,
  demoLogin,
  authenticate,
} from "./store.js";
import {
  states,
  transitions,
  roles,
  rub,
  date,
  esc,
  totals,
  csv,
} from "./domain.js";
const iconSet = {
  LayoutDashboard,
  ClipboardList,
  Users,
  ContactRound,
  MonitorSmartphone,
  Layers3,
  Boxes,
  Wallet,
  ChartNoAxesCombined,
  History,
  Settings,
  LogOut,
  SunMoon,
  Bell,
  Plus,
  Search,
  ChevronRight,
  CalendarDays,
  Activity,
  Wrench,
  PackageCheck,
  Menu,
  X,
  Download,
  Printer,
  Trash2,
  Pencil,
  Smartphone,
  Laptop,
  Tablet,
  Gamepad2,
  CircleCheck,
  Check,
  ArrowUpRight,
  SlidersHorizontal,
  ShieldCheck,
  UserRound,
  Clock3,
  CircuitBoard,
};
const glyph = (name) => '<i data-lucide="' + name + '" aria-hidden="true"></i>';
const icons = () =>
  createIcons({ icons: iconSet, attrs: { "stroke-width": 1.7 } });
const app = document.querySelector("#app"),
  dlg = document.querySelector("#dialog");
const nav = [
  ["home", "Обзор", "layout-dashboard", "Рабочее место"],
  ["orders", "Заказы на ремонт", "clipboard-list", "Рабочее место"],
  ["clients", "Клиенты", "users", "Рабочее место", "admin manager"],
  ["devices", "Устройства", "monitor-smartphone", "Рабочее место"],
  ["services", "Каталог услуг", "layers-3", "Ресурсы"],
  ["stock", "Склад запчастей", "boxes", "Ресурсы", "admin manager master"],
  ["employees", "Сотрудники", "contact-round", "Ресурсы", "admin manager"],
  ["finance", "Финансы", "wallet", "Управление", "admin manager"],
  [
    "analytics",
    "Аналитика",
    "chart-no-axes-combined",
    "Управление",
    "admin manager",
  ],
  ["logs", "Журнал действий", "history", "Управление", "admin"],
  ["accounts", "Пользователи", "shield-check", "Управление", "admin"],
  ["profile", "Мой профиль", "settings", "Кабинет"],
];
const actions = {
  new_order: "Создание заказа",
  edit_order: "Изменение заказа",
  status: "Смена статуса",
  part: "Списание запчасти",
  payment: "Приём оплаты",
  comment: "Комментарий",
  client: "Карточка клиента",
  service: "Каталог услуг",
  stock: "Складская операция",
  delete: "Удаление записи",
  account: "Изменение доступа",
  employee: "Карточка сотрудника",
  profile: "Изменение профиля",
};
const colors = [
  "blue",
  "slate",
  "violet",
  "amber",
  "amber",
  "cyan",
  "green",
  "green",
  "slate",
];
let data,
  me,
  route = "home",
  query = "",
  filter = "",
  sort = "desc",
  months = 6,
  chart,
  register = false,
  timer,
  busy = false,
  notifyTimer,
  refreshing = false;
const by = (table, id) =>
  data[table].find((row) => String(row.id) === String(id));
const own = () => data.clients.find((c) => c.profile_id === current());
const office = () => ["admin", "manager"].includes(me.role);
const employeeName = (e) => by("profiles", e?.profile_id)?.name || "Мастер";
const masterName = (id) =>
  id ? employeeName(by("employees", id)) : "Не назначен";
const allowed = () =>
  nav.filter((n) => !n[4] || n[4].split(" ").includes(me.role));
const badge = (s) =>
  '<span class="badge ' + colors[s] + '"><b></b>' + states[s] + "</span>";
const initials = (name) =>
  esc(
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0])
      .join(""),
  );
const button = (a, label, icon = "", kind = "secondary", id = "") =>
  '<button class="' +
  kind +
  '" data-a="' +
  a +
  '" data-id="' +
  esc(id) +
  '">' +
  (icon ? glyph(icon) : "") +
  esc(label) +
  "</button>";
const ib = (a, title, icon, id = "") =>
  '<button class="iconbtn" title="' +
  title +
  '" aria-label="' +
  title +
  '" data-a="' +
  a +
  '" data-id="' +
  esc(id) +
  '">' +
  glyph(icon) +
  "</button>";
const brand =
  '<div class="brand"><img src="./assets/brand.svg" alt=""><div>ТехноСервис<small>Сервисный центр</small></div></div>';
const empty = (msg) =>
  '<div class="empty">' + glyph("clipboard-list") + esc(msg) + "</div>";
function toast(msg) {
  const t = document.querySelector("#toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove("on"), 4200);
}
function fail(e) {
  let msg = e.message || String(e);
  if (/foreign key|violates.*foreign/i.test(msg))
    msg = "Запись связана с другими данными. Проверьте выбранные значения.";
  if (/unique constraint/.test(msg)) msg = "Такая запись уже существует.";
  if (/check constraint|domain .*does not allow|out of range/.test(msg))
    msg = "Проверьте длину текста, сумму и количество.";
  return msg;
}
function modal(title, body) {
  dlg.innerHTML =
    "<header><h2>" +
    esc(title) +
    "</h2>" +
    ib("close", "Закрыть", "x") +
    '</header><div class="modalbody">' +
    body +
    "</div>";
  if (!dlg.open) dlg.showModal();
  icons();
}
function theme() {
  document.documentElement.dataset.theme =
    localStorage.getItem("technoservice.theme") || "light";
}
theme();
async function refresh() {
  data = await load();
  me = by("profiles", current());
}
function seenKey() {
  return "ts.seen." + (demo ? "demo" : window.TS_CONFIG.url) + current();
}
const unread = () =>
  data.status_history.filter(
    (h) => h.id > Number(localStorage.getItem(seenKey()) || 0),
  );
function draw() {
  if (!me) {
    authPage();
    return;
  }
  route = location.hash.slice(1) || "home";
  if (!allowed().some((n) => n[0] === route)) route = "home";
  const selected = allowed().find((n) => n[0] === route);
  let group = "";
  const links = allowed()
    .map(([key, label, ic, g]) => {
      let h = g === group ? "" : '<small class="group">' + g + "</small>";
      group = g;
      return (
        h +
        '<a class="' +
        (key === route ? "active" : "") +
        '" href="#' +
        key +
        '">' +
        glyph(ic) +
        label +
        (key === "orders" ? "<em>" + data.repair_orders.length + "</em>" : "") +
        "</a>"
      );
    })
    .join("");
  app.innerHTML =
    '<div class="shell"><aside>' +
    brand +
    "<nav>" +
    links +
    '</nav><button class="person" data-a="profile"><b>' +
    initials(me.name) +
    "</b><span>" +
    esc(me.name) +
    "<small>" +
    roles[me.role] +
    "</small></span>" +
    glyph("chevron-right") +
    '</button></aside><button class="shade" aria-label="Закрыть меню" data-a="menu"></button><main><div class="top"><div>' +
    ib("menu", "Меню", "menu") +
    "Рабочее пространство " +
    glyph("chevron-right") +
    " <strong>" +
    selected[1] +
    '</strong></div><div><span class="mode"><b></b>' +
    (demo ? "Деморежим" : "Онлайн") +
    "</span>" +
    ib("theme", "Сменить тему", "sun-moon") +
    '<span class="bell">' +
    ib("notifications", "Уведомления", "bell") +
    (unread().length ? "<i></i>" : "") +
    '</span></div></div><section id="page"></section></main></div>';
  renderPage();
  icons();
}
const captions = {
  home: "Текущие показатели и последние заказы сервисного центра.",
  orders: "Приём, диагностика и история ремонта устройств.",
  clients: "Контактные данные и обращения клиентов.",
  devices: "Устройства, зарегистрированные при приёме в ремонт.",
  services: "Работы сервисного центра и базовые тарифы.",
  stock: "Стоимость деталей и доступные остатки.",
  employees: "Команда сервисного центра и специализации.",
  finance: "Поступления и остатки по заказам.",
  analytics: "Доходы, выполненные ремонты и загрузка команды.",
  logs: "История операций сотрудников и клиентов.",
  accounts: "Роли и доступ к системе.",
  profile: "Личные данные и параметры рабочего места.",
};
function heading(name, tag, controls = "") {
  return (
    '<div class="heading"><div><div class="eyebrow"><i></i>' +
    tag +
    "</div><h1>" +
    name +
    "</h1><p>" +
    captions[route] +
    '</p></div><div class="headbuttons">' +
    controls +
    "</div></div>"
  );
}
function renderPage() {
  chart?.destroy();
  chart = null;
  const p = document.querySelector("#page");
  if (route === "home" || route === "analytics") {
    dashboard(p);
    return;
  }
  const title = nav.find((n) => n[0] === route)[1];
  let control = "";
  if (route === "orders" && me.role !== "master")
    control = button("new", "Новый заказ", "plus", "primary");
  if (office() && ["clients", "stock", "services"].includes(route))
    control = button(
      "add",
      {
        clients: "Новый клиент",
        stock: "Новая запчасть",
        services: "Новая услуга",
      }[route],
      "plus",
      "primary",
    );
  if (route === "finance" || route === "logs")
    control = button("export", "Скачать CSV", "download");
  p.innerHTML = heading(
    title,
    route === "profile" ? "Личный кабинет" : "ТехноСервис",
    control,
  );
  if (route === "finance") {
    const orders = data.repair_orders.filter((o) => o.status !== 8);
    const received = data.payments.reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );
    const balance = orders.reduce((sum, o) => sum + totals(data, o).balance, 0);
    p.innerHTML +=
      '<div class="finance-summary card">' +
      info("Получено платежей", rub(received)) +
      info("Остаток к оплате", rub(balance)) +
      info("Операций", data.payments.length) +
      "</div>";
  }
  if (route === "profile") {
    p.innerHTML +=
      '<article class="card profile"><span class="avatar big">' +
      initials(me.name) +
      "</span><h2>" +
      esc(me.name) +
      "</h2><p>" +
      roles[me.role] +
      "</p>" +
      button("editProfile", "Редактировать", "pencil") +
      button("theme", "Сменить тему", "sun-moon") +
      button("logout", "Выйти", "log-out") +
      "</article>";
    return;
  }
  p.innerHTML +=
    '<article class="card"><div class="tools"><label class="search">' +
    glyph("search") +
    '<input id="query" type="search" placeholder="Поиск по записям" aria-label="Поиск" value="' +
    esc(query) +
    '"></label>' +
    (route === "orders"
      ? '<select id="filter" aria-label="Статус заказа"><option value="">Все статусы</option>' +
        states
          .map(
            (s, i) =>
              '<option value="' +
              i +
              '" ' +
              (filter === String(i) ? "selected" : "") +
              ">" +
              s +
              "</option>",
          )
          .join("") +
        "</select>"
      : "") +
    '<select id="sort" aria-label="Сортировка"><option value="desc">Сначала новые</option><option value="asc" ' +
    (sort === "asc" ? "selected" : "") +
    '>Сначала старые</option><option value="name" ' +
    (sort === "name" ? "selected" : "") +
    '>По названию</option></select></div><div id="records"></div></article>';
  records();
}
function orderRows(os) {
  return os.map((o) => {
    const d = by("devices", o.device_id),
      cl = by("clients", o.client_id);
    const symbol =
      {
        Смартфон: "smartphone",
        Планшет: "tablet",
        Ноутбук: "laptop",
        Консоль: "gamepad-2",
      }[d?.category] || "monitor-smartphone";
    return [
      '<button class="link mono" data-a="detail" data-id="' +
        o.id +
        '">ТС-' +
        o.id +
        "</button>",
      '<div class="device"><i>' +
        glyph(symbol) +
        "</i><div><strong>" +
        esc(d?.model) +
        "</strong><small>" +
        esc(d?.category) +
        "</small></div></div>",
      esc(cl?.name),
      badge(o.status),
      "<strong>" + rub(totals(data, o).total) + "</strong>",
      ib("detail", "Открыть заказ", "chevron-right", o.id),
    ];
  });
}
const orderHeaders = [
  "Заказ",
  "Устройство",
  "Клиент",
  "Статус",
  "Стоимость",
  "",
];
function table(headers, rows) {
  return rows.length
    ? '<div class="tablewrap"><table><thead><tr>' +
        headers.map((h) => "<th>" + esc(h) + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows
          .map(
            (r) =>
              "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
          )
          .join("") +
        "</tbody></table></div>"
    : empty("Нет записей по выбранным условиям");
}
const tableMap = {
  orders: "repair_orders",
  stock: "spare_parts",
  finance: "payments",
  logs: "audit_logs",
  accounts: "profiles",
};
function gridRows() {
  let rows = [...data[tableMap[route] || route]];
  const device = (o) => by("devices", o.device_id)?.model || "";
  const label = (o) =>
    ({
      orders: [
        device(o),
        by("clients", o.client_id)?.name,
        "ТС-" + o.id,
        states[o.status],
        o.issue,
      ].join(" "),
      employees: employeeName(o) + " " + (o.specialty || ""),
      finance: "ТС-" + o.order_id + " " + o.method + " " + o.amount,
      logs:
        (actions[o.action] || "") +
        " " +
        (by("profiles", o.actor)?.name || "") +
        " " +
        o.record_id,
      devices: [
        o.model,
        o.serial,
        o.category,
        by("clients", o.client_id)?.name,
      ].join(" "),
      accounts: o.name + " " + roles[o.role],
    })[route] || [o.name, o.phone].join(" ");
  rows = rows.filter(
    (o) =>
      label(o).toLowerCase().includes(query.toLowerCase().trim()) &&
      (route !== "orders" || filter === "" || String(o.status) === filter),
  );
  if (route === "employees")
    rows = rows.filter((o) => {
      const u = by("profiles", o.profile_id);
      return u && u.role !== "client";
    });
  rows.sort((a, b) =>
    sort === "name"
      ? label(a).localeCompare(label(b), "ru")
      : String(a.id).localeCompare(String(b.id), "en", { numeric: true }) *
        (sort === "asc" ? 1 : -1),
  );
  return rows;
}
const cols = {
  clients: ["Клиент", "Телефон", "Обращения", ""],
  devices: ["Устройство", "Тип", "Серийный номер", "Клиент"],
  services: ["Услуга", "Стоимость", ""],
  stock: ["Запчасть", "Цена за единицу", "Остаток", ""],
  employees: ["Сотрудник", "Специализация", "Роль", ""],
  finance: ["Дата", "Заказ", "Способ оплаты", "Сумма"],
  logs: ["Дата", "Пользователь", "Операция", "Запись"],
  accounts: ["Имя", "Роль", "Доступ", ""],
};
function records() {
  const rows = gridRows();
  if (route === "orders") {
    document.querySelector("#records").innerHTML = table(
      orderHeaders,
      orderRows(rows),
    );
    icons();
    return;
  }
  const edits = (o) =>
    button("edit", "Изменить", "pencil", "textbtn", o.id) +
    (me.role === "admin" && ["stock", "clients", "services"].includes(route)
      ? ib("remove", "Удалить", "trash-2", o.id)
      : "");
  const r = rows.map((o) => {
    switch (route) {
      case "clients":
        return [
          esc(o.name),
          esc(o.phone || "—"),
          data.repair_orders.filter((v) => v.client_id === o.id).length,
          edits(o),
        ];
      case "devices":
        return [
          esc(o.model),
          esc(o.category),
          esc(o.serial || "—"),
          esc(by("clients", o.client_id)?.name),
        ];
      case "services":
        return [esc(o.name), rub(o.price), office() ? edits(o) : ""];
      case "stock":
        return [
          esc(o.name),
          rub(o.price),
          o.stock + " шт.",
          office() ? edits(o) : "",
        ];
      case "employees":
        return [
          esc(employeeName(o)),
          esc(o.specialty),
          roles[by("profiles", o.profile_id)?.role],
          me.role === "admin" ? edits(o) : "",
        ];
      case "accounts":
        return [
          esc(o.name),
          roles[o.role],
          o.active ? "Активен" : "Заблокирован",
          o.id !== current() ? edits(o) : "",
        ];
      case "finance":
        return [
          date(o.created_at),
          button("detail", "ТС-" + o.order_id, "", "link", o.order_id),
          esc(o.method),
          rub(o.amount),
        ];
      case "logs":
        return [
          date(o.created_at),
          esc(by("profiles", o.actor)?.name),
          esc(actions[o.action] || o.action),
          esc(o.record_id),
        ];
    }
  });
  document.querySelector("#records").innerHTML = table(cols[route], r);
  icons();
}
function dashboard(p) {
  const os = data.repair_orders,
    personal = me.role === "client",
    allRevenue = data.payments.reduce((s, v) => s + Number(v.amount), 0);
  const cards = [
    ["clipboard-list", "Всего заказов", os.length, "За всё время", "mint"],
    [
      "wrench",
      "В работе",
      os.filter((o) => o.status > 0 && o.status < 6).length,
      "Приняты в мастерскую",
      "blue",
    ],
    [
      "package-check",
      "Готово к выдаче",
      os.filter((o) => o.status === 6).length,
      "Ожидают получения",
      "amber",
    ],
    [
      office() ? "wallet" : "circle-check",
      office() ? "Выручка" : "Завершено",
      office() ? rub(allRevenue) : os.filter((o) => o.status === 7).length,
      office() ? "Полученные платежи" : "Выдано клиенту",
      "violet",
    ],
  ];
  const buttons =
    route === "analytics"
      ? button("export", "Скачать отчёт", "download")
      : me.role !== "master"
        ? button("new", "Новый заказ", "plus", "primary")
        : "";
  p.innerHTML =
    heading(
      route === "analytics"
        ? "Аналитика центра"
        : personal
          ? "Мой кабинет"
          : "Обзор центра",
      "Рабочая панель",
      buttons,
    ) +
    '<div class="kpis">' +
    cards
      .map(
        ([ic, name, val, note, color]) =>
          '<article class="card kpi"><div class="statlabel"><span class="tile ' +
          color +
          '">' +
          glyph(ic) +
          "</span>" +
          name +
          "</div><strong>" +
          val +
          "</strong><small>" +
          note +
          "</small></article>",
      )
      .join("") +
    "</div>";
  const chartTitle = office() ? "Динамика выручки" : "Динамика обращений";
  const active = os.filter((o) => o.status < 7),
    groups = [
      ["Новые", 0, "#6092de"],
      ["Принятые", 1, "#8297aa"],
      ["На диагностике", 2, "#9b81c5"],
      ["Согласование", 3, "#e7ad55"],
      ["Ожидают запчастей", 4, "#d28c52"],
      ["В ремонте", 5, "#3a9996"],
      ["Готовы к выдаче", 6, "#53b58d"],
    ].map(([label, key, color]) => ({
      label,
      v: active.filter((o) => o.status === key).length,
      color,
    }));
  const strip = groups
    .filter((g) => g.v)
    .map((g) => '<i style="flex:' + g.v + ";background:" + g.color + '"></i>')
    .join("");
  p.innerHTML +=
    '<div class="panels"><article class="card chartcard"><div class="cardhead"><div><h2>' +
    chartTitle +
    "</h2><small>" +
    (office() ? "Поступления по месяцам, ₽" : "Новые заказы по месяцам") +
    '</small></div><select id="months" aria-label="Период отчёта">' +
    [3, 6, 12]
      .map(
        (n) =>
          "<option " +
          (months === n ? "selected" : "") +
          ' value="' +
          n +
          '">' +
          n +
          " мес.</option>",
      )
      .join("") +
    '</select></div><div class="plot"><canvas id="trend" aria-label="' +
    chartTitle +
    '"></canvas></div></article><article class="card spread"><div class="cardhead"><div><h2>Статусы заказов</h2><small>Открытые заказы в центре</small></div>' +
    glyph("sliders-horizontal") +
    '</div><div class="strip">' +
    strip +
    '</div><div class="legend">' +
    groups
      .filter((g) => g.v)
      .map(
        (g) =>
          '<button data-a="byStatus" data-id="' +
          groups.indexOf(g) +
          '"><i style="background:' +
          g.color +
          '"></i>' +
          g.label +
          "<b>" +
          g.v +
          "</b></button>",
      )
      .join("") +
    (active.length ? "" : empty("Открытых заказов пока нет")) +
    "</div></article></div>";
  if (route === "analytics") {
    const rows = data.employees
      .filter((e) => by("profiles", e.profile_id)?.role === "master")
      .map((e) => [
        esc(employeeName(e)),
        os.filter((o) => o.master_id === e.id && o.status < 7).length,
        os.filter((o) => o.master_id === e.id && o.status === 7).length,
      ]);
    p.innerHTML +=
      '<article class="card"><div class="cardhead"><h2>Загрузка мастеров</h2></div>' +
      table(["Мастер", "Открытые ремонты", "Выдано клиенту"], rows) +
      "</article>";
  } else
    p.innerHTML +=
      '<article class="card"><div class="cardhead"><div><h2>Последние заказы</h2><small>Недавние обращения в сервисный центр</small></div><a class="textbtn" href="#orders">Все заказы ' +
      glyph("chevron-right") +
      "</a></div>" +
      table(orderHeaders, orderRows(os.slice(-5).reverse())) +
      "</article>";
  const dates = Array.from({ length: months }, (_, i) => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() - months + 1 + i, 1);
  });
  const vals = dates.map((d) =>
    (office() ? data.payments : os)
      .filter((v) => {
        const day = new Date(v.created_at);
        return (
          day.getMonth() === d.getMonth() &&
          day.getFullYear() === d.getFullYear()
        );
      })
      .reduce((s, v) => s + (office() ? Number(v.amount) : 1), 0),
  );
  const ctx = document.querySelector("#trend").getContext("2d"),
    fill = ctx.createLinearGradient(0, 0, 0, 175);
  fill.addColorStop(0, "rgba(39,155,119,.26)");
  fill.addColorStop(1, "rgba(39,155,119,.015)");
  const tone = getComputedStyle(document.documentElement)
    .getPropertyValue("--muted")
    .trim();
  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: dates.map((d) =>
        d.toLocaleDateString("ru-RU", { month: "short" }),
      ),
      datasets: [
        {
          label: office() ? "Выручка" : "Заказы",
          data: vals,
          borderColor: "#2f9e78",
          backgroundColor: fill,
          fill: true,
          tension: 0.32,
          pointRadius: 3,
          pointBackgroundColor: "#2f9e78",
          borderWidth: 2.5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: tone } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: "rgba(135,155,148,.18)" },
          ticks: { color: tone, maxTicksLimit: 5, precision: 0 },
        },
      },
    },
  });
}
const opt = (v, t) => [v, t];
function field(
  key,
  title,
  type = "text",
  value = "",
  choices = null,
  extra = "",
) {
  const v = esc(value ?? "");
  let input;
  if (choices)
    input =
      '<select name="' +
      key +
      '" ' +
      extra +
      ">" +
      choices
        .map(
          ([k, label]) =>
            '<option value="' +
            esc(k) +
            '" ' +
            (String(k) === String(value) ? "selected" : "") +
            ">" +
            esc(label) +
            "</option>",
        )
        .join("") +
      "</select>";
  else if (type === "area")
    input = '<textarea name="' + key + '" ' + extra + ">" + v + "</textarea>";
  else
    input =
      '<input name="' +
      key +
      '" type="' +
      type +
      '" value="' +
      v +
      '" ' +
      extra +
      ">";
  return '<label class="field"><span>' + title + "</span>" + input + "</label>";
}
const form = (op, fields, label = "Сохранить", meta = {}) =>
  '<form data-op="' +
  op +
  '">' +
  Object.entries(meta)
    .map(
      ([k, v]) =>
        '<input type="hidden" name="' + k + '" value="' + esc(v) + '">',
    )
    .join("") +
  fields +
  '<div class="error" role="alert"></div><button class="primary" type="submit">' +
  esc(label) +
  "</button></form>";
function newOrder() {
  if (office() && !data.clients.length) {
    modal(
      "Первый заказ",
      "<p>Для приёма устройства зарегистрируйте клиента.</p>" +
        button("firstClient", "Зарегистрировать клиента", "plus", "primary"),
    );
    return;
  }
  const c = office()
    ? field(
        "client_id",
        "Клиент",
        "",
        data.clients[0]?.id,
        data.clients.map((o) => opt(o.id, o.name)),
        "required",
      )
    : "";
  modal(
    "Новый заказ",
    form(
      "new_order",
      c +
        '<div id="devicePick"></div><div id="deviceFields">' +
        field(
          "category",
          "Тип устройства",
          "",
          "Смартфон",
          ["Смартфон", "Ноутбук", "Планшет", "Консоль", "Другое"].map((s) =>
            opt(s, s),
          ),
        ) +
        field(
          "model",
          "Модель",
          "text",
          "",
          null,
          'required maxlength="160" placeholder="Например, Samsung Galaxy S22"',
        ) +
        field("serial", "Серийный номер", "text", "", null, 'maxlength="120"') +
        "</div>" +
        field(
          "issue",
          "Описание неисправности",
          "area",
          "",
          null,
          'required maxlength="3000"',
        ),
      "Создать заказ",
    ),
  );
  deviceOptions();
}
function deviceOptions() {
  const c = dlg.querySelector("[name=client_id]")?.value || own()?.id;
  document.querySelector("#devicePick").innerHTML = field(
    "device_id",
    "Устройство",
    "",
    "",
    [
      opt("", "Принять новое устройство"),
      ...data.devices
        .filter((v) => v.client_id == c)
        .map((v) => opt(v.id, v.model + " · " + (v.serial || v.id))),
    ],
  );
  toggleDevice();
}
function toggleDevice() {
  const hidden = !!dlg.querySelector("[name=device_id]").value,
    box = document.querySelector("#deviceFields");
  box.hidden = hidden;
  box.querySelectorAll("input,select").forEach((x) => (x.disabled = hidden));
}
function editRecord(o) {
  let op,
    fields,
    meta = o ? { id: o.id } : {};
  switch (route) {
    case "clients":
      op = "client";
      fields =
        field(
          "name",
          "ФИО",
          "text",
          o?.name,
          null,
          'required maxlength="160"',
        ) + field("phone", "Телефон", "tel", o?.phone, null, 'maxlength="24"');
      break;
    case "services":
    case "stock":
      op = route === "stock" ? "stock" : "service";
      fields =
        field(
          "name",
          "Наименование",
          "text",
          o?.name,
          null,
          'required maxlength="160"',
        ) +
        field(
          "price",
          "Цена, ₽",
          "number",
          o?.price ?? "",
          null,
          'min="0" step=".01" required',
        );
      if (route === "stock")
        fields += field(
          "stock",
          o
            ? "Изменение остатка, шт. (приход + / расход −)"
            : "Начальный остаток, шт.",
          "number",
          0,
          null,
          (o ? "" : 'min="0" ') + 'step="1" required',
        );
      break;
    case "employees":
      op = "employee";
      fields = field(
        "specialty",
        "Специализация",
        "text",
        o.specialty,
        null,
        'required maxlength="160"',
      );
      break;
    case "accounts":
      op = "account";
      fields =
        field("role", "Роль", "", o.role, Object.entries(roles)) +
        field("active", "Доступ", "", o.active, [
          [true, "Активен"],
          [false, "Заблокирован"],
        ]);
      break;
  }
  modal(
    o ? "Редактирование записи" : "Новая запись",
    form(op, fields, "Сохранить", meta),
  );
}
const info = (k, v) =>
  '<div class="info"><small>' +
  k +
  "</small><strong>" +
  esc(v ?? "—") +
  "</strong></div>";
function detail(id) {
  const o = by("repair_orders", id);
  if (!o) return;
  const dev = by("devices", o.device_id),
    c = by("clients", o.client_id),
    sum = totals(data, o),
    open = o.status < 7;
  const parts = data.order_parts.filter((x) => x.order_id === o.id),
    history = data.status_history.filter((x) => x.order_id === o.id),
    comments = data.comments.filter((x) => x.order_id === o.id);
  let controls = button("receipt", "Квитанция", "printer", "secondary", id);
  if (open && me.role !== "client")
    controls += button("orderEdit", "Редактировать", "pencil", "secondary", id);
  const next = transitions[o.status].filter(
    (s) => office() || (me.role === "master" && [2, 3, 4, 5, 6].includes(s)),
  );
  if (next.length)
    controls += button(
      "orderStatus",
      "Сменить статус",
      "activity",
      "primary",
      id,
    );
  if (open && me.role !== "client" && o.status >= 1 && o.status <= 5)
    controls += button(
      "orderPart",
      "Списать запчасть",
      "boxes",
      "secondary",
      id,
    );
  if (office() && open && sum.balance > 0)
    controls += button("orderPay", "Принять оплату", "wallet", "secondary", id);
  modal(
    "Заказ ТС-" + id,
    badge(o.status) +
      '<div class="infogrid">' +
      info("Устройство", dev?.model) +
      info("Клиент", c?.name) +
      info("Принят", date(o.created_at)) +
      info(
        "Мастер",
        o.master_id && !by("employees", o.master_id)
          ? "Назначен"
          : masterName(o.master_id),
      ) +
      info("Неисправность", o.issue) +
      info("Диагностика", o.diagnosis || "Ещё не проведена") +
      "</div><h3>Стоимость ремонта</h3>" +
      info(by("services", o.service_id)?.name || "Работы", rub(o.labor)) +
      parts
        .map((x) =>
          info(x.name + " × " + x.quantity, rub(x.price * x.quantity)),
        )
        .join("") +
      '<div class="sum"><b>Итого ' +
      rub(sum.total) +
      "</b><span>К оплате " +
      rub(sum.balance) +
      '</span></div><div class="actionrow">' +
      controls +
      "</div><h3>История статусов</h3>" +
      history
        .map(
          (h) =>
            '<div class="event">' +
            glyph("clock-3") +
            esc(states[h.status]) +
            "<small>" +
            date(h.created_at) +
            "</small></div>",
        )
        .join("") +
      "<h3>Комментарии</h3>" +
      comments
        .map(
          (x) =>
            '<div class="comment"><strong>' +
            esc(x.author) +
            "</strong><small>" +
            date(x.created_at) +
            "</small><p>" +
            esc(x.body) +
            "</p></div>",
        )
        .join("") +
      form(
        "comment",
        field(
          "body",
          "Новый комментарий",
          "area",
          "",
          null,
          'required maxlength="2000"',
        ),
        "Добавить комментарий",
        { order_id: id, version: o.version },
      ),
  );
}
function orderForm(a, id) {
  const o = by("repair_orders", id),
    meta = { order_id: id, version: o.version };
  let fields, op, title;
  if (a === "orderEdit") {
    op = "edit_order";
    title = "Данные ремонта";
    fields = field(
      "diagnosis",
      "Результат диагностики",
      "area",
      o.diagnosis,
      null,
      'maxlength="3000"',
    );
    if (office())
      fields =
        field(
          "issue",
          "Неисправность",
          "area",
          o.issue,
          null,
          'required maxlength="3000"',
        ) +
        field("master_id", "Ответственный мастер", "", o.master_id ?? "", [
          opt("", "Не назначен"),
          ...data.employees
            .filter((e) => {
              const p = by("profiles", e.profile_id);
              return p?.role === "master" && p.active;
            })
            .map((e) => opt(e.id, employeeName(e))),
        ]) +
        field("service_id", "Услуга", "", o.service_id ?? "", [
          opt("", "Не выбрана"),
          ...data.services.map((s) => opt(s.id, s.name + " · " + rub(s.price))),
        ]) +
        fields;
  } else if (a === "orderStatus") {
    op = "status";
    title = "Изменение статуса";
    fields = field(
      "status",
      "Следующий статус",
      "",
      "",
      transitions[o.status]
        .filter((s) => office() || [2, 3, 4, 5, 6].includes(s))
        .map((s) => opt(s, states[s])),
    );
  } else if (a === "orderPart") {
    op = "part";
    title = "Списание запчасти";
    fields =
      field(
        "part_id",
        "Со склада",
        "",
        "",
        data.spare_parts
          .filter((p) => p.stock > 0)
          .map((p) =>
            opt(p.id, p.name + " · " + rub(p.price) + " · " + p.stock + " шт."),
          ),
        "required",
      ) +
      field(
        "quantity",
        "Количество",
        "number",
        1,
        null,
        'min="1" step="1" required',
      );
  } else {
    op = "payment";
    title = "Приём оплаты";
    const max = totals(data, o).balance;
    fields =
      field(
        "amount",
        "Сумма, ₽",
        "number",
        max,
        null,
        'min=".01" max="' + max + '" step=".01" required',
      ) +
      field(
        "method",
        "Способ оплаты",
        "",
        "Карта",
        ["Карта", "Наличные", "Перевод"].map((s) => opt(s, s)),
      );
  }
  modal(title, form(op, fields, "Сохранить", meta));
}
function receipt(id) {
  const o = by("repair_orders", id),
    dev = by("devices", o.device_id),
    s = totals(data, o);
  const html =
    '<div class="receipt"><h2>ТехноСервис</h2><p>Квитанция по заказу ТС-' +
    o.id +
    " от " +
    date(o.created_at) +
    "</p>" +
    info("Клиент", by("clients", o.client_id)?.name) +
    info("Устройство", dev?.model) +
    info("Серийный номер", dev?.serial || "—") +
    info("Неисправность", o.issue) +
    info("Статус", states[o.status]) +
    table(
      ["Работа / запчасть", "Кол-во", "Сумма"],
      [
        [esc(by("services", o.service_id)?.name || "Работы"), 1, rub(o.labor)],
        ...data.order_parts
          .filter((v) => v.order_id === o.id)
          .map((v) => [esc(v.name), v.quantity, rub(v.price * v.quantity)]),
      ],
    ) +
    info("Стоимость ремонта", rub(s.total)) +
    info("Оплачено", rub(s.paid)) +
    info("К оплате", rub(s.balance)) +
    "<p>Принял __________________ &nbsp; Клиент __________________</p></div>";
  document.querySelector("#print").innerHTML = html;
  modal(
    "Квитанция",
    html + button("print", "Печать / PDF", "printer", "primary"),
  );
}
function exportReport() {
  let rows;
  if (route === "analytics") {
    rows = [
      [
        "Заказ",
        "Устройство",
        "Мастер",
        "Статус",
        "Стоимость, ₽",
        "Оплачено, ₽",
        "Остаток, ₽",
      ],
      ...data.repair_orders.map((o) => {
        const s = totals(data, o);
        return [
          "ТС-" + o.id,
          by("devices", o.device_id)?.model,
          masterName(o.master_id),
          states[o.status],
          s.total,
          s.paid,
          s.balance,
        ];
      }),
    ];
  } else
    rows = [
      cols[route],
      ...gridRows().map((o) =>
        route === "finance"
          ? [date(o.created_at), "ТС-" + o.order_id, o.method, o.amount]
          : [
              date(o.created_at),
              by("profiles", o.actor)?.name,
              actions[o.action],
              o.record_id,
            ],
      ),
    ];
  const url = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "ТехноСервис-" + nav.find((n) => n[0] === route)[1] + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function authPage() {
  app.innerHTML =
    '<main class="auth"><article>' +
    brand +
    "<h1>" +
    (register ? "Регистрация клиента" : "Вход в систему") +
    "</h1>" +
    form(
      register ? "register" : "login",
      (register
        ? field(
            "name",
            "ФИО",
            "text",
            "",
            null,
            'required maxlength="160" autocomplete="name"',
          )
        : "") +
        field(
          "email",
          "Электронная почта",
          "email",
          "",
          null,
          'required autocomplete="email"',
        ) +
        field(
          "password",
          "Пароль",
          "password",
          "",
          null,
          "required " +
            (register
              ? 'minlength="12" autocomplete="new-password"'
              : 'autocomplete="current-password"'),
        ),
      register ? "Зарегистрироваться" : "Войти",
    ) +
    button(
      "switchAuth",
      register ? "Уже есть аккаунт? Войти" : "Зарегистрироваться",
      "",
      "textbtn",
    ) +
    (demo
      ? '<hr><h3>Учебные кабинеты</h3><div class="actionrow">' +
        Object.values(roles)
          .map((r, i) => button("demoLogin", r, "", "secondary", i + 1))
          .join("") +
        "</div>"
      : "") +
    "</article></main>";
  icons();
}
async function entered() {
  await refresh();
  draw();
}
function notifications() {
  const items = [...data.status_history].reverse();
  const fresh = unread().length;
  localStorage.setItem(seenKey(), String(items[0]?.id || 0));
  draw();
  modal(
    "Уведомления",
    "<p>" +
      fresh +
      " новых изменений статуса</p>" +
      items
        .slice(0, 40)
        .map(
          (h) =>
            '<button class="notice" data-a="detail" data-id="' +
            h.order_id +
            '"><strong>ТС-' +
            h.order_id +
            "</strong> " +
            states[h.status] +
            "<small>" +
            date(h.created_at) +
            "</small></button>",
        )
        .join("") +
      (items.length ? "" : empty("История пуста")),
  );
}
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a,
    id = b.dataset.id;
  try {
    switch (a) {
      case "menu":
        document.querySelector(".shell").classList.toggle("expanded");
        break;
      case "close":
        dlg.close();
        break;
      case "theme":
        localStorage.setItem(
          "technoservice.theme",
          document.documentElement.dataset.theme === "dark" ? "light" : "dark",
        );
        theme();
        draw();
        break;
      case "notifications":
        notifications();
        break;
      case "profile":
        location.hash = "profile";
        break;
      case "new":
        newOrder();
        break;
      case "firstClient":
        dlg.close();
        location.hash = "clients";
        setTimeout(() => editRecord(), 50);
        break;
      case "edit":
        editRecord(by(tableMap[route] || route, id));
        break;
      case "add":
        editRecord();
        break;
      case "detail":
        detail(id);
        break;
      case "receipt":
        receipt(id);
        break;
      case "print":
        window.print();
        break;
      case "orderEdit":
      case "orderStatus":
      case "orderPart":
      case "orderPay":
        orderForm(a, id);
        break;
      case "remove":
        modal(
          "Удалить запись?",
          form(
            "delete",
            "<p>Удаление окончательное. Записи, связанные с ремонтом, защищены от удаления.</p>",
            "Удалить",
            { id, table: tableMap[route] || route },
          ),
        );
        break;
      case "editProfile":
        modal(
          "Настройки профиля",
          form(
            "profile",
            field(
              "name",
              "ФИО",
              "text",
              me.name,
              null,
              'required maxlength="160"',
            ) +
              field(
                "phone",
                "Телефон",
                "tel",
                own()?.phone || "",
                null,
                'maxlength="24"',
              ),
          ),
        );
        break;
      case "export":
        exportReport();
        break;
      case "byStatus":
        query = "";
        sort = "desc";
        location.hash = "orders";
        pendingFilter = id;
        break;
      case "logout":
        await logout();
        me = null;
        data = null;
        draw();
        break;
      case "switchAuth":
        register = !register;
        authPage();
        break;
      case "demoLogin":
        demoLogin(id);
        location.hash = "home";
        await entered();
        break;
    }
  } catch (e) {
    toast(fail(e));
  }
});
let pendingFilter = "";
window.addEventListener("hashchange", () => {
  query = "";
  sort = "desc";
  filter = pendingFilter;
  pendingFilter = "";
  if (dlg.open) dlg.close();
  draw();
  window.scrollTo(0, 0);
});
document.addEventListener("input", (e) => {
  if (e.target.id === "query") {
    query = e.target.value;
    records();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "filter") {
    filter = e.target.value;
    records();
  }
  if (e.target.id === "sort") {
    sort = e.target.value;
    records();
  }
  if (e.target.id === "months") {
    months = Number(e.target.value);
    renderPage();
    icons();
  }
  if (e.target.name === "client_id") deviceOptions();
  if (e.target.name === "device_id") toggleDevice();
});
document.addEventListener("submit", async (ev) => {
  const f = ev.target.closest("form[data-op]");
  if (!f) return;
  ev.preventDefault();
  if (busy) return;
  const d = Object.fromEntries(new FormData(f)),
    op = f.dataset.op;
  busy = true;
  const submit = f.querySelector("[type=submit]");
  submit.disabled = true;
  try {
    if (["login", "register"].includes(op)) {
      if (await authenticate(op === "register", d.email, d.password, d.name)) {
        location.hash = "home";
        await entered();
      } else {
        register = false;
        authPage();
        toast("Подтвердите почту по ссылке и войдите в систему");
      }
      return;
    }
    const id = await act(op, d);
    await refresh();
    dlg.close();
    draw();
    if (d.order_id || op === "new_order") detail(d.order_id || id);
    toast(op === "new_order" ? "Заказ создан" : "Изменения сохранены");
  } catch (e) {
    f.querySelector(".error").textContent = fail(e);
    if (/Заказ изменён/.test(e.message)) {
      await refresh();
      detail(d.order_id);
      toast("Карточка обновлена. Повторите изменение.");
    }
  } finally {
    busy = false;
    submit.disabled = false;
  }
});
try {
  await init();
  if (current()) await entered();
  else authPage();
  notifyTimer = setInterval(async () => {
    if (!me || document.hidden || busy || dlg.open || refreshing) return;
    refreshing = true;
    try {
      const prev = data.status_history.at(-1)?.id || 0;
      const previousRole = me.role;
      await refresh();
      const latest = data.status_history.at(-1);
      if (previousRole !== me.role) draw();
      if (latest && latest.id > prev) {
        draw();
        toast("ТС-" + latest.order_id + " · " + states[latest.status]);
      }
    } catch (e) {
      if (/Доступ к системе закрыт/.test(fail(e))) {
        await logout();
        me = null;
        data = null;
        draw();
      }
      toast(fail(e));
    } finally {
      refreshing = false;
    }
  }, 30000);
} catch (e) {
  app.innerHTML =
    '<main class="auth"><article>' +
    brand +
    "<h2>Не удалось открыть кабинет</h2><p>" +
    esc(fail(e)) +
    "</p>" +
    button("logout", "Вернуться ко входу", "log-out") +
    "</article></main>";
  icons();
}
