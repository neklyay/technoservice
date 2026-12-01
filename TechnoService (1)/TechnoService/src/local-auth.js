// Только автономная демонстрация. В облаке используется Supabase Auth.
async function digest(password, id) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 210000,
      salt: enc.encode(id),
    },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
export async function localAuthenticate(db, register, email, password, name) {
  if (register) {
    if (password.length < 12)
      throw Error("Минимальная длина пароля — 12 символов");
    if (!/^\S+@\S+\.\S+$/.test(email) || !name?.trim())
      throw Error("Проверьте имя и почту");
    const id = crypto.randomUUID();
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data,local_digest) values($1,$2,$3,$4)",
      [id, email, JSON.stringify({ name }), await digest(password, id)],
    );
    return id;
  }
  const row = (
    await db.query("select id,local_digest from auth.users where email=$1", [
      email,
    ])
  ).rows[0];
  if (
    !row?.local_digest ||
    row.local_digest !== (await digest(password, row.id))
  )
    throw Error("Неверная почта или пароль");
  return row.id;
}
