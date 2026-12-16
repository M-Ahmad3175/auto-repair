import express from "express";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";

async function connect() {
  if (process.env.DATABASE_URL)
    return new pg.Pool({ connectionString: process.env.DATABASE_URL });
  if (!process.env.RENDER && !process.env.NATIVE_DEMO)
    return new PGlite(process.env.DATA_DIR || "./data");
  // Render's free container has little RAM. Run PostgreSQL natively on loopback.
  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  const password = randomUUID();
  const port = 55432;
  const cluster = new EmbeddedPostgres({
    databaseDir: "./data/demo-" + randomUUID(),
    user: "postgres",
    password,
    port,
    persistent: false,
    authMethod: "scram-sha-256",
    postgresFlags: [
      "-c",
      "listen_addresses=127.0.0.1",
      "-c",
      "shared_buffers=16MB",
      "-c",
      "unix_socket_directories=",
      "-c",
      "max_connections=15",
    ],
  });
  await cluster.initialise();
  await cluster.start();
  return new pg.Pool({
    host: "127.0.0.1",
    port,
    password,
    user: "postgres",
    database: "postgres",
    max: 4,
  });
}
const db = await connect();
const schema = await readFile("schema.sql", "utf8");
if (db.exec) await db.exec(schema);
else await db.query(schema);
if (process.env.RENDER)
  await db.query(
    "CREATE TABLE IF NOT EXISTS demo_sessions(fleet uuid PRIMARY KEY)",
  );
const app = express();
app.use(express.static("dist"));
app.use("/api", express.json({ limit: "5kb" }), (req, res, next) => {
  res.set("Cache-Control", "no-store");
  let key = req.headers.cookie?.match(
    /(?:^|; )fleet=([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})(?:;|$)/,
  )?.[1];
  if (!key) {
    if (req.method !== "GET") return res.sendStatus(401);
    key = randomUUID();
    res.cookie("fleet", key, {
      httpOnly: true,
      sameSite: "strict",
      secure: !!process.env.RENDER,
      maxAge: 604800000,
    });
    req.newFleet = true;
  }
  req.fleet = key;
  next();
});
app.get("/api/vehicles", async (req, res) => {
  if (!req.newFleet && process.env.RENDER) {
    const known = await db.query("SELECT 1 FROM demo_sessions WHERE fleet=$1", [
      req.fleet,
    ]);
    req.newFleet = !known.rows.length;
  }
  if (req.newFleet) {
    if (process.env.RENDER)
      await db.query(
        "INSERT INTO demo_sessions(fleet) VALUES ($1) ON CONFLICT DO NOTHING",
        [req.fleet],
      );
    await db.query(
      `WITH added AS (
      INSERT INTO vehicles(fleet,registration,make,model,year,kind) VALUES
      ($1,'LEA421','Toyota','Corolla',2022,'Car'),($1,'LHR117','Honda','CD 70',2023,'Bike'),
      ($1,'ICT808','BYD','Atto 3',2025,'EV'),($1,'LHE512','Suzuki','Every',2024,'Van')
      RETURNING id,registration)
      INSERT INTO bookings(vehicle,service,active)
      SELECT id,'Oil change',registration='LEA421' FROM added WHERE registration IN ('LEA421','LHR117')`,
      [req.fleet],
    );
  }
  const { rows } = await db.query(
    `SELECT v.*,coalesce((SELECT json_agg(json_build_object('service',service,'active',active))
    FROM bookings WHERE vehicle=v.id),'[]') AS bookings FROM vehicles v WHERE fleet=$1 ORDER BY id DESC`,
    [req.fleet],
  );
  res.json(rows.map(({ fleet, ...record }) => record));
});
async function save(req, res) {
  const { make, model, registration, year, kind } = req.body || {};
  const validName = (s) =>
    typeof s === "string" && /^[\p{L}\d][\p{L}\d .-]{0,39}$/u.test(s.trim());
  const plate =
    typeof registration === "string"
      ? registration.toUpperCase().replace(/[ -]/g, "")
      : "";
  if (
    !validName(make) ||
    !validName(model) ||
    !/^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{3,12}$/.test(plate) ||
    !Number.isInteger(year) ||
    year < 1900 ||
    year > new Date().getFullYear() + 1 ||
    !["Car", "Bike", "EV", "Van"].includes(kind)
  )
    return res.status(400).json({ error: "invalid" });
  const values = [req.fleet, plate, make.trim(), model.trim(), year, kind];
  const update = req.method === "PUT";
  if (update) values.push(req.params.id);
  const sql = update
    ? "UPDATE vehicles SET registration=$2,make=$3,model=$4,year=$5,kind=$6 WHERE fleet=$1 AND id=$7"
    : "INSERT INTO vehicles(fleet,registration,make,model,year,kind) VALUES($1,$2,$3,$4,$5,$6)";
  const { rows } = await db.query(sql + " RETURNING id", values);
  if (!rows.length) return res.sendStatus(404);
  res.status(update ? 200 : 201).json(rows[0]);
}
app.post("/api/vehicles", save);
app.param("id", (req, res, next, id) =>
  /^[1-9]\d{0,8}$/.test(id) ? next() : res.sendStatus(400),
);
app.put("/api/vehicles/:id", save);
app.delete("/api/vehicles/:id", async (req, res) => {
  const { rows } = await db.query(
    `DELETE FROM vehicles WHERE fleet=$1 AND id=$2
    AND NOT EXISTS(SELECT FROM bookings WHERE vehicle=$2 AND active) RETURNING id`,
    [req.fleet, req.params.id],
  );
  if (rows.length) return res.sendStatus(204);
  const existing = await db.query(
    "SELECT id FROM vehicles WHERE fleet=$1 AND id=$2",
    [req.fleet, req.params.id],
  );
  if (existing.rows.length) return res.status(409).json({ error: "active" });
  res.sendStatus(404);
});
app.use((err, req, res, next) => {
  if (err.code === "23505") return res.status(409).json({ error: "duplicate" });
  res.status(err.status || 500).json({ error: "failed" });
});
export { app, db };
if (process.env.NODE_ENV !== "test") app.listen(process.env.PORT || 3000);
