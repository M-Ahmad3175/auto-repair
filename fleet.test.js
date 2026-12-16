import test from "node:test";
import assert from "node:assert/strict";
process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;
process.env.DATA_DIR = "memory://";
const { app, db } = await import("./server.js");
const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/api/vehicles";
test.after(async () => {
  server.close();
  await db.close();
});
async function session() {
  const result = await fetch(url);
  assert.equal(result.status, 200);
  const cookie = result.headers.get("set-cookie").split(";")[0];
  return (method = "GET", path = "", body) =>
    fetch(url + path, {
      method,
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
}
const car = {
  make: "Honda",
  model: "City",
  year: 2022,
  registration: "ABC-123",
  kind: "Car",
};
test("F44 creates, reads, edits and removes a fleet vehicle", async () => {
  const api = await session();
  const result = await api("POST", "", car);
  assert.equal(result.status, 201);
  const { id } = await result.json();
  assert.equal(
    (await api("PUT", "/" + id, { ...car, year: 2023 })).status,
    200,
  );
  const rows = await (await api()).json();
  assert.equal(rows.find((v) => v.id === id).year, 2023);
  assert.equal((await api("DELETE", "/" + id)).status, 204);
  assert.equal(
    (await (await api()).json()).some((v) => v.id === id),
    false,
  );
});
test("F44 rejects duplicate plates after normalization and rejects invalid years", async () => {
  const api = await session();
  assert.equal(
    (await api("POST", "", { ...car, registration: "lea 421" })).status,
    409,
  );
  assert.equal((await api("POST", "", { ...car, year: 1800 })).status, 400);
});
test("F44 protects open bookings and isolates two browsers", async () => {
  const api = await session(),
    other = await session();
  const rows = await (await api()).json();
  const path = "/" + rows.find((v) => v.bookings.some((b) => b.active)).id;
  assert.equal((await api("DELETE", path)).status, 409);
  assert.equal((await other("PUT", path, car)).status, 404);
  assert.equal((await other("DELETE", path)).status, 404);
});

test("F44 preserves completed service history when a vehicle is removed", async () => {
  const api = await session();
  const fleet = await (await api()).json();
  const bike = fleet.find((row) => row.registration === "LHR117");
  const before = await db.query(
    "SELECT id, service, active FROM bookings WHERE vehicle = $1",
    [bike.id],
  );
  assert.equal(before.rows.length, 1);
  const booking = before.rows[0];
  assert.equal(booking.active, false);

  assert.equal((await api("DELETE", "/" + bike.id)).status, 204);
  const after = await db.query(
    "SELECT id, service, active, vehicle FROM bookings WHERE id = $1",
    [booking.id],
  );
  assert.deepEqual(after.rows, [{ ...booking, vehicle: null }]);
  assert.equal((await api("DELETE", "/" + bike.id)).status, 404);
});
