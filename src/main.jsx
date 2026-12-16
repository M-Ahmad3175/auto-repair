import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  CarFront,
  Bike,
  Truck,
  Zap,
  Plus,
  Search,
  ChevronRight,
  ArrowLeft,
  Download,
  Trash2,
  Sun,
  Moon,
  Languages,
  Wrench,
  Check,
  OctagonAlert,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";

const kinds = { Car: CarFront, Bike, EV: Zap, Van: Truck };
const urdu = { Car: "کار", Bike: "موٹر سائیکل", EV: "الیکٹرک", Van: "وین" };
const empty = { registration: "", make: "", model: "", year: "", kind: "Car" };
const plate = (s) => s.toUpperCase().replace(/[ -]/g, "");
function App() {
  const [rtl, setRtl] = useState(false),
    [dark, setDark] = useState(false);
  const [list, setList] = useState(null),
    [draft, setDraft] = useState(null);
  const [filter, setFilter] = useState("all"),
    [q, setQ] = useState(""),
    [page, setPage] = useState(0);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [notice, setNotice] = useState("");
  const t = (en, ur) => (rtl ? ur : en);
  const messages = {
    invalid: t(
      "Check the plate, make, model and year.",
      "رجسٹریشن، کمپنی، ماڈل اور سال چیک کریں۔",
    ),
    duplicate: t(
      "This registration is already in your fleet.",
      "یہ نمبر پہلے ہی درج ہے۔",
    ),
    active: t(
      "Finish the open booking before deleting this vehicle.",
      "پہلے بکنگ مکمل کریں۔",
    ),
    failed: t(
      "Could not complete the request. Please refresh.",
      "درخواست مکمل نہیں ہوئی۔ صفحہ دوبارہ کھولیں۔",
    ),
    saved: t("Vehicle saved", "گاڑی محفوظ ہوگئی"),
    removed: t("Vehicle removed", "گاڑی حذف ہوگئی"),
  };
  const label = (k) => (rtl ? urdu[k] : k);
  useEffect(() => {
    document.documentElement.lang = rtl ? "ur" : "en";
    document.documentElement.dir = rtl ? "rtl" : "ltr";
  }, [rtl]);
  async function load() {
    const res = await fetch("/api/vehicles");
    if (!res.ok) throw Error();
    setList(await res.json());
  }
  useEffect(() => {
    load().catch(() => setError("failed"));
  }, []);
  const fleet = list || [];
  const active = (v) => v.bookings?.some((b) => b.active);
  const count = fleet.filter(active).length;
  const rows = fleet.filter(
    (v) =>
      (filter === "all" || filter === v.kind) &&
      [v.make + " " + v.model, v.registration, v.year + "", label(v.kind)].some(
        (s) => plate(s).includes(plate(q.trim())),
      ),
  );
  function open(v) {
    setDraft(v);
    setError("");
    setConfirm(false);
    setNotice("");
    window.scrollTo(0, 0);
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        "/api/vehicles" + (draft.id ? "/" + draft.id : ""),
        {
          method: confirm ? "DELETE" : draft.id ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: confirm
            ? undefined
            : JSON.stringify({ ...draft, year: Number(draft.year) }),
        },
      );
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "failed");
        return;
      }
      await load();
      open(null);
      setQ("");
      setFilter("all");
      setPage(0);
      setNotice(confirm ? "removed" : "saved");
    } catch {
      setError("failed");
    } finally {
      setBusy(false);
    }
  }
  function csv() {
    const data = [
      ["Registration", "Make", "Model", "Type", "Year", "Open booking"],
      ...rows.map((v) => [
        v.registration,
        v.make,
        v.model,
        v.kind,
        v.year,
        active(v) ? "Yes" : "No",
      ]),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + data.map((row) => row.join(",")).join("\r\n")], {
        type: "text/csv",
      }),
    );
    a.download = "fleet.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const back = (
    <button type="button" disabled={busy} onClick={() => open(null)}>
      <ArrowLeft className="mirror" />
      {t("Back to fleet", "فہرست پر واپس")}
    </button>
  );
  return (
    <div className={dark ? "app night" : "app"}>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="logo">
              <Wrench />
            </span>
            <strong dir="ltr">Auto Repair</strong>
            <span className="site hidden sm:block">
              {t("Fleet management", "فلیٹ مینجمنٹ")}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setRtl(!rtl)}>
              <Languages />
              {rtl ? "English" : "اردو"}
            </button>
            <button
              aria-label={t("Toggle theme", "رنگ تبدیل کریں")}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {error && (
          <p role="alert">
            <OctagonAlert />
            {messages[error]}
          </p>
        )}
        {notice && (
          <p role="status">
            <Check />
            {messages[notice]}
          </p>
        )}
        {!draft ? (
          <>
            <section className="hero">
              <div>
                <div className="eyebrow">
                  {t("Fleet overview", "فلیٹ کا خلاصہ")}
                </div>
                <h1>{t("My vehicles", "میری گاڑیاں")}</h1>
                <div className="metrics flex">
                  {[
                    [fleet.length, t("Total vehicles", "کل گاڑیاں")],
                    [fleet.length - count, t("Available", "دستیاب")],
                    [count, t("In service", "زیر مرمت")],
                  ].map(([n, s]) => (
                    <div key={s}>
                      <b>{list ? n : "–"}</b>
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </div>
              <img alt="" src="/fleet.svg" />
            </section>
            <section className="panel">
              <div className="tools flex flex-wrap gap-3">
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    aria-label={t("Search", "تلاش")}
                    placeholder={t(
                      "Search make, model or plate",
                      "کمپنی، ماڈل یا نمبر تلاش کریں",
                    )}
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(0);
                    }}
                  />
                </label>
                <select
                  aria-label={t("Vehicle type", "قسم")}
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">{t("All types", "تمام اقسام")}</option>
                  {Object.keys(kinds).map((k) => (
                    <option value={k} key={k}>
                      {label(k)}
                    </option>
                  ))}
                </select>
                <button
                  className="outline"
                  disabled={!rows.length}
                  onClick={csv}
                >
                  <Download />
                  {t("Export CSV", "CSV حاصل کریں")}
                </button>
                <button
                  className="primary"
                  disabled={!list}
                  onClick={() => open(empty)}
                >
                  <Plus />
                  {t("Add vehicle", "گاڑی شامل کریں")}
                </button>
              </div>
              <div className="row labels">
                {[
                  t("Vehicle", "گاڑی"),
                  t("Registration", "رجسٹریشن"),
                  t("Type", "قسم"),
                  t("Status", "حالت"),
                ].map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
              {rows.slice(page * 6, page * 6 + 6).map((v) => {
                const Icon = kinds[v.kind];
                return (
                  <button
                    key={v.id}
                    className="row entry"
                    onClick={() => open(v)}
                  >
                    <span className="flex gap-3 items-center">
                      <i>
                        <Icon />
                      </i>
                      <span>
                        <b>
                          {v.make} {v.model}
                        </b>
                        <small>{v.year}</small>
                      </span>
                    </span>
                    <span className="plate" dir="ltr">
                      {v.registration}
                    </span>
                    <span className="type">{label(v.kind)}</span>
                    <span className={active(v) ? "badge amber" : "badge"}>
                      {active(v)
                        ? t("In service", "زیر مرمت")
                        : t("Available", "دستیاب")}
                    </span>
                    <ChevronRight className="mirror" />
                  </button>
                );
              })}
              {!rows.length && (
                <div className="p-10 text-center">
                  {!list
                    ? t("Loading…", "انتظار کریں")
                    : t("No matching vehicles", "کوئی گاڑی نہیں ملی")}
                </div>
              )}
              <div className="foot flex items-center justify-between">
                <span>
                  {t("Vehicles", "گاڑیاں")} · {rows.length}
                </span>
                {rows.length > 6 && (
                  <div className="flex">
                    <button disabled={!page} onClick={() => setPage(page - 1)}>
                      {t("Previous", "پچھلا")}
                    </button>
                    <button
                      disabled={(page + 1) * 6 >= rows.length}
                      onClick={() => setPage(page + 1)}
                    >
                      {t("Next", "اگلا")}
                    </button>
                  </div>
                )}
              </div>
            </section>
          </>
        ) : (
          <div className="editor">
            {back}
            <form className="panel" onSubmit={save}>
              <div className="eyebrow">
                {" "}
                {draft.id
                  ? draft.registration
                  : t("New registration", "نئی رجسٹریشن")}
              </div>
              <h1>
                {confirm
                  ? t("Delete vehicle?", "گاڑی حذف کریں؟")
                  : draft.id
                    ? t("Manage vehicle", "گاڑی کی تفصیل")
                    : t("Add vehicle", "گاڑی شامل کریں")}
              </h1>
              {confirm ? (
                <p>
                  {draft.make} {draft.model} ·{" "}
                  {t(
                    "This permanently removes the vehicle from your fleet.",
                    "یہ گاڑی فہرست سے ہمیشہ کے لیے حذف ہو جائے گی۔",
                  )}
                </p>
              ) : (
                <>
                  <fieldset disabled={busy}>
                    <legend>{t("Vehicle type", "گاڑی کی قسم")}</legend>
                    <div className="grid grid-cols-4 gap-2">
                      {Object.entries(kinds).map(([k, Icon]) => (
                        <button
                          key={k}
                          type="button"
                          aria-pressed={draft.kind === k}
                          className="choice"
                          onClick={() => setDraft({ ...draft, kind: k })}
                        >
                          <Icon />
                          {label(k)}
                        </button>
                      ))}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-5 mt-6">
                      {[
                        ["make", t("Make", "کمپنی"), "Toyota"],
                        ["model", t("Model", "ماڈل"), "Corolla"],
                        ["year", t("Model year", "ماڈل کا سال"), "2023"],
                        [
                          "registration",
                          t("Registration", "رجسٹریشن"),
                          "LEA-123",
                        ],
                      ].map(([key, name, hint]) => (
                        <label key={key}>
                          {name}
                          <input
                            required
                            dir="ltr"
                            type={key === "year" ? "number" : "text"}
                            min="1900"
                            max={new Date().getFullYear() + 1}
                            maxLength={key === "registration" ? 18 : 40}
                            placeholder={hint}
                            value={draft[key]}
                            onChange={(e) =>
                              setDraft({ ...draft, [key]: e.target.value })
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {draft.id && (
                    <div className="history">
                      <b>{t("Booking history", "بکنگ کی تفصیل")}</b>
                      {draft.bookings.length ? (
                        draft.bookings.map((b, i) => (
                          <p key={i}>
                            {t(b.service, "تیل کی تبدیلی")} ·{" "}
                            {b.active
                              ? t("In service", "زیر مرمت")
                              : t("Completed", "مکمل")}
                          </p>
                        ))
                      ) : (
                        <p>{t("No bookings yet", "ابھی کوئی بکنگ نہیں")}</p>
                      )}
                      {active(draft) && <p>{messages.active}</p>}
                    </div>
                  )}
                </>
              )}
              <div className="actions flex items-center gap-2 flex-wrap">
                {draft.id && !confirm && (
                  <button
                    className="danger"
                    key="delete"
                    type="button"
                    disabled={busy || active(draft)}
                    onClick={() => setConfirm(true)}
                  >
                    <Trash2 />
                    {t("Delete", "حذف کریں")}
                  </button>
                )}
                <button
                  className="ms-auto"
                  key="cancel"
                  type="button"
                  disabled={busy}
                  onClick={() => (confirm ? setConfirm(false) : open(null))}
                >
                  {t("Cancel", "منسوخ")}
                </button>
                <button
                  key="save"
                  className={confirm ? "primary red" : "primary"}
                  disabled={busy}
                >
                  {busy
                    ? "…"
                    : confirm
                      ? t("Confirm deletion", "حذف کی تصدیق")
                      : t("Save vehicle", "محفوظ کریں")}
                </button>
              </div>
            </form>
          </div>
        )}
        <footer>
          {t(
            "Demo fleet · Use sample vehicle details only",
            "نمونہ فلیٹ · صرف فرضی معلومات استعمال کریں",
          )}
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
