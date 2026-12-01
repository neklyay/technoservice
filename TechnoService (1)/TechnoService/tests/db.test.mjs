import { localAuthenticate } from "../src/local-auth.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { totals, transitions, csv } from "../src/domain.js";
test("Сервисный центр: сценарии PostgreSQL", async (t) => {
  const db = new PGlite();
  const id = (n) => "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const as = (n, sql, params = []) =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
        id(n),
      ]);
      await tx.exec("set local role authenticated");
      return (await tx.query(sql, params)).rows[0]?.v;
    });
  const workspace = (n) => as(n, "select public.ts_workspace() as v");
  const run = (n, op, d) =>
    as(n, "select public.ts_action($1,$2) as v", [op, JSON.stringify(d)]);
  let order,
    version = 1;
  const change = (n, op, d) => run(n, op, { order_id: order, version, ...d });
  const ok = async (n, op, d) => {
    await change(n, op, d);
    version++;
  };
  try {
    for (const name of [
      "demo_auth",
      "001_schema",
      "demo_accounts",
      "002_demo_data",
    ])
      await db.exec(
        await readFile(
          new URL("../sql/" + name + ".sql", import.meta.url),
          "utf8",
        ),
      );
    await t.test(
      "48 заказов, RLS всех таблиц и связанные справочники",
      async () => {
        const d = await workspace(1);
        assert.equal(d.repair_orders.length, 48);
        assert.equal(d.services.length, 6);
        const result = await db.query(
          "select bool_and(relrowsecurity) as r from pg_class where relnamespace='workshop'::regnamespace and relkind='r'",
        );
        assert.equal(result.rows[0].r, true);
      },
    );
    await t.test(
      "Автономная авторизация: регистрация, вход, неверный пароль и повторная почта",
      async () => {
        const password = crypto.randomUUID(),
          email = "local@example.test";
        const uid = await localAuthenticate(
          db,
          true,
          email,
          password,
          "Тестовый пользователь",
        );
        assert.equal(await localAuthenticate(db, false, email, password), uid);
        await assert.rejects(
          localAuthenticate(db, false, email, "wrong"),
          /Неверная/,
        );
        await assert.rejects(
          localAuthenticate(db, true, email, password, "Другой"),
          /unique/,
        );
      },
    );
    await t.test(
      "Доступ клиента, мастера, менеджера и анонимного посетителя",
      async () => {
        const c = await workspace(4),
          m = await workspace(3),
          manager = await workspace(2);
        assert.equal(c.clients.length, 1);
        assert.equal(c.repair_orders.length, 1);
        assert.equal(c.spare_parts.length, 0);
        assert.equal(c.employees.length, 0);
        assert.equal(m.employees.length, 1);
        assert.ok(
          m.repair_orders.every((o) => o.master_id === m.employees[0].id),
        );
        assert.ok(
          m.devices.every((d) =>
            m.repair_orders.some((o) => o.device_id === d.id),
          ),
        );
        assert.equal(manager.repair_orders.length, 48);
        assert.equal(manager.audit_logs.length, 0);
        await assert.rejects(
          as(4, "update workshop.profiles set role='admin'"),
          /permission denied/,
        );
        await assert.rejects(
          db.transaction(async (tx) => {
            await tx.exec("set local role anon");
            await tx.query("select public.ts_workspace()");
          }),
          /permission denied/,
        );
      },
    );
    await t.test(
      "Регистрация выдаёт роль клиента, даже при передаче роли в метаданных",
      async () => {
        await db.query(
          "insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",
          [
            id(6),
            "test@example.test",
            '{"name":"Новый клиент","role":"admin"}',
          ],
        );
        assert.equal((await workspace(6)).profiles[0].role, "client");
        await assert.rejects(
          run(6, "account", { id: id(6), role: "admin", active: true }),
          /запрещено/,
        );
      },
    );
    await t.test(
      "Приём, защита принадлежности устройства и исходная история",
      async () => {
        const c = (await workspace(6)).clients[0];
        await assert.rejects(
          run(6, "new_order", { device_id: 1, issue: "Тест" }),
          /foreign key/,
        );
        order = Number(
          await run(6, "new_order", {
            client_id: 1,
            model: "Камера",
            category: "Другое",
            issue: "Не заряжается",
          }),
        );
        const d = await workspace(6);
        assert.equal(d.repair_orders[0].client_id, c.id);
        assert.equal(d.status_history[0].status, 0);
        await assert.rejects(
          change(4, "comment", { body: "Проверка" }),
          /недоступен/,
        );
      },
    );
    await t.test(
      "Назначение мастера, переходы и отклонение устаревшей карточки",
      async () => {
        const emp = (await workspace(3)).employees[0];
        await assert.rejects(change(2, "status", { status: 7 }), /переход/);
        await ok(2, "edit_order", {
          master_id: emp.id,
          service_id: 1,
          issue: "Не заряжается",
          diagnosis: "",
        });
        await ok(2, "status", { status: 1 });
        await ok(3, "status", { status: 2 });
        await assert.rejects(
          change(5, "edit_order", { diagnosis: "Проверка" }),
          /недоступен/,
        );
        await assert.rejects(
          change(3, "comment", { body: "Ответ", version: 1 }),
          /изменён/,
        );
        await ok(3, "edit_order", { diagnosis: "Повреждён разъём" });
        await ok(3, "comment", { body: "Диагностика завершена" });
      },
    );
    await t.test(
      "Склад не уходит в минус, тариф и цена детали фиксируются",
      async () => {
        await assert.rejects(
          change(3, "part", { part_id: 3, quantity: 1000 }),
          /остаток/,
        );
        await ok(3, "part", { part_id: 3, quantity: 2 });
        await run(1, "stock", {
          id: 3,
          name: "Разъём USB-C",
          price: 950,
          stock: 0,
        });
        const d = await workspace(1),
          o = d.repair_orders.find((x) => x.id === order);
        assert.equal(d.spare_parts.find((x) => x.id === 3).stock, 30);
        assert.equal(totals(d, o).total, 4100);
      },
    );
    await t.test(
      "Оплата, запрет переплаты, выдача после погашения остатка",
      async () => {
        await ok(3, "status", { status: 5 });
        await ok(3, "status", { status: 6 });
        await assert.rejects(
          change(2, "status", { status: 7 }),
          /задолженность/,
        );
        await assert.rejects(
          change(3, "payment", { amount: 1, method: "Карта" }),
          /сумму/,
        );
        await assert.rejects(
          change(2, "payment", { amount: 4101, method: "Карта" }),
          /сумму/,
        );
        await ok(2, "payment", { amount: 4000, method: "Карта" });
        await ok(2, "payment", { amount: 100, method: "Наличные" });
        await ok(2, "status", { status: 7 });
        const d = await workspace(6);
        assert.equal(totals(d, d.repair_orders[0]).balance, 0);
        assert.equal(d.status_history.at(-1).status, 7);
        assert.equal(d.comments.length, 1);
        assert.equal(d.audit_logs.length, 0);
        assert.ok((await workspace(1)).audit_logs.length > 0);
      },
    );
    await t.test("Защита связей, управление доступом, блокировка", async () => {
      await assert.rejects(
        run(1, "delete", { table: "services", id: 1 }),
        /foreign key/,
      );
      const k = await run(1, "service", {
        name: "Тестовая услуга",
        price: 155,
      });
      await run(1, "delete", { table: "services", id: k });
      await assert.rejects(
        run(1, "account", { id: id(1), active: false, role: "client" }),
        /Свой доступ/,
      );
      await run(1, "account", { id: id(6), active: false, role: "client" });
      await assert.rejects(workspace(6), /закрыт/);
      await assert.rejects(
        run(6, "profile", { name: "Клиент", phone: "" }),
        /активная/,
      );
    });
    await t.test(
      "Переходы интерфейса соответствуют всем 81 парам в SQL",
      async () => {
        const { rows } = await db.query(
          "select i,j,workshop.next_status(i,j) allowed from generate_series(0,8)i,generate_series(0,8)j",
        );
        for (const { i, j, allowed } of rows)
          assert.equal(allowed, transitions[i].includes(j));
      },
    );
  } finally {
    await db.close();
  }
});
test("CSV сохраняет кириллицу, кавычки и нейтрализует формулы", () => {
  assert.equal(csv([["=1+1", 'Чек "А"']]), '\uFEFF"\'=1+1";"Чек ""А"""');
});
