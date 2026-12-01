import { localAuthenticate } from "./local-auth.js";
import { createClient } from "@supabase/supabase-js";
const cfg = window.TS_CONFIG;
export const demo = cfg.mode === "demo";
const base = new URL("./", document.baseURI);
let db, cloud, uid;
export const current = () => uid;
const demoSession = "technoservice.session.1";
export async function init() {
  if (demo) {
    const { PGlite } = await import(new URL("assets/pg/index.js", base).href);
    db = new PGlite("idb://technoservice-v1");
    if (
      !(await db.query("select to_regclass('workshop.profiles') as table_name"))
        .rows[0].table_name
    ) {
      const files = [
        "demo_auth",
        "001_schema",
        "demo_accounts",
        "002_demo_data",
      ];
      const scripts = await Promise.all(
        files.map(async (name) => {
          const res = await fetch(new URL("assets/sql/" + name + ".sql", base));
          if (!res.ok) throw Error("Не удалось загрузить учебную базу");
          return res.text();
        }),
      );
      await db.transaction(async (tx) => {
        for (const sql of scripts)
          await tx.exec(sql.replace(/^begin;|^commit;/gim, ""));
      });
    }
    uid =
      sessionStorage.getItem(demoSession) ||
      "00000000-0000-4000-8000-000000000001";
    if (uid === "guest") uid = null;
  } else {
    if (
      cfg.mode !== "supabase" ||
      !cfg.publishableKey?.startsWith("sb_publishable_") ||
      !/^https:\/\//.test(cfg.url)
    )
      throw Error("Проверьте публичные параметры в config.js");
    cloud = createClient(cfg.url, cfg.publishableKey);
    const { data, error } = await cloud.auth.getSession();
    if (error) throw error;
    uid = data.session?.user.id;
    cloud.auth.onAuthStateChange((_event, s) => {
      const previous = uid;
      uid = s?.user.id;
      if (previous && previous !== uid) location.reload();
    });
  }
}
async function rpc(name, args = {}) {
  if (!demo) {
    const { data, error } = await cloud.rpc(name, args);
    if (error) throw error;
    return data;
  }
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [
      uid || "",
    ]);
    await tx.exec("set local role authenticated");
    const q =
      name === "ts_workspace"
        ? "select public.ts_workspace() as data"
        : "select public.ts_action($1,$2::jsonb) as data";
    return (
      await tx.query(
        q,
        name === "ts_workspace" ? [] : [args.op, JSON.stringify(args.d)],
      )
    ).rows[0].data;
  });
}
export const load = () => rpc("ts_workspace");
export const act = (op, d) => rpc("ts_action", { op, d });
export function demoLogin(number) {
  if (!demo) throw Error("Учебный режим отключён");
  uid = "00000000-0000-4000-8000-00000000000" + number;
  sessionStorage.setItem(demoSession, uid);
}
export async function authenticate(register, email, password, name) {
  email = email.trim().toLowerCase();
  if (demo) {
    uid = await localAuthenticate(db, register, email, password, name);
    sessionStorage.setItem(demoSession, uid);
    return true;
  }
  const { data, error } = register
    ? await cloud.auth.signUp({
        email,
        password,
        options: { data: { name }, emailRedirectTo: new URL("./", base).href },
      })
    : await cloud.auth.signInWithPassword({ email, password });
  if (error) throw error;
  uid = data.session?.user.id;
  return !!uid;
}
export async function logout() {
  if (demo) {
    sessionStorage.setItem(demoSession, "guest");
    uid = null;
  } else {
    const { error } = await cloud.auth.signOut();
    if (error) throw error;
    uid = null;
  }
}
