import React, { useEffect, useMemo, useState } from "react";

const uid = () => Math.random().toString(36).slice(2, 9);
const todayISO = () => new Date().toISOString().slice(0, 10);
const classNames = (...arr) => arr.filter(Boolean).join(" ");

function downloadBlob(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const LS_KEY = "bakeryComplianceMVP_v1";

const defaultData = {
  org: { name: "The Bakery Queenstown", address: "" },
  users: [
    { id: uid(), name: "Manager", role: "manager" },
    { id: uid(), name: "Staff", role: "staff" },
    { id: uid(), name: "Verifier", role: "verifier" },
  ],
  settings: {
    tempPoints: [
      { id: uid(), label: "Fridge 1 (Display)", min: 0, max: 5 },
      { id: uid(), label: "Freezer 1 (Back)", min: -24, max: -18 },
      { id: uid(), label: "Chiller (Prep)", min: 0, max: 5 },
    ],
    cleaningTasks: [
      { id: uid(), name: "Sanitise benches", frequency: "daily" },
      { id: uid(), name: "Mop floors", frequency: "daily" },
      { id: uid(), name: "Deep clean oven", frequency: "weekly" },
      { id: uid(), name: "Detail clean display", frequency: "weekly" },
      { id: uid(), name: "Hood filters", frequency: "monthly" },
    ],
    deliveryChecks: [
      { id: uid(), name: "Packaging intact" },
      { id: uid(), name: "Use-by dates valid" },
      { id: uid(), name: "Temp on receipt OK" },
    ],
  },
  tempLogs: [],
  cleaningLogs: [],
  deliveryLogs: [],
};

function loadData() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultData;
    const parsed = JSON.parse(raw);
    return {
      ...defaultData,
      ...parsed,
      settings: { ...defaultData.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return defaultData;
  }
}
function saveData(data) {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

const Pill = ({ children }) => (
  <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100">
    {children}
  </span>
);
const Card = ({ title, actions, children }) => (
  <div className="rounded-2xl shadow-sm border border-gray-200 bg-white p-5">
    <div className="flex items-start justify-between gap-4 mb-4">
      <h3 className="text-lg font-semibold">{title}</h3>
      {actions}
    </div>
    {children}
  </div>
);
const Button = ({ as: As = "button", className, ...props }) => (
  <As
    className={classNames(
      "inline-flex items-center justify-center h-10 rounded-xl px-4 text-sm font-medium",
      "shadow-sm border border-gray-200 bg-white hover:bg-gray-50 active:bg-gray-100 transition",
      className
    )}
    {...props}
  />
);

const PrimaryButton = (props) => (
  <Button
    {...props}
    className={classNames(
      "bg-black text-white border-black hover:bg-gray-900",
      props.className
    )}
  />
);
const Input = (props) => (
  <input
    {...props}
    className={classNames(
      "w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black",
      props.className
    )}
  />
);
const Select = (props) => (
  <select
    {...props}
    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
  />
);
const Textarea = (props) => (
  <textarea
    {...props}
    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
  />
);

function toCSV(rows, headers) {
  const escape = (v) => {
    if (v == null) return "";
    const s = String(v).replaceAll('"', '""');
    if (/[",\n]/.test(s)) return '"' + s + '"';
    return s;
  };
  const head = headers.map(escape).join(",");
  const body = rows.map((r) => r.map(escape).join(",")).join("\n");
  return head + "\n" + body;
}

export default function BakeryComplianceApp() {
  const [db, setDb] = useState(loadData);
  const [role, setRole] = useState("manager");
  const [tab, setTab] = useState("dashboard");
  const [showAddFridge, setShowAddFridge] = useState(false);
  useEffect(() => saveData(db), [db]);

  const tempPointById = useMemo(
    () => Object.fromEntries(db.settings.tempPoints.map((t) => [t.id, t])),
    [db.settings.tempPoints]
  );
  const cleaningTaskById = useMemo(
    () => Object.fromEntries(db.settings.cleaningTasks.map((t) => [t.id, t])),
    [db.settings.cleaningTasks]
  );

  const today = todayISO();

  const overdueCleaning = useMemo(() => {
    const lastDoneByTask = new Map();
    for (const log of db.cleaningLogs) {
      if (log.done) lastDoneByTask.set(log.taskId, log.date);
    }
    const out = [];
    for (const t of db.settings.cleaningTasks) {
      const last = lastDoneByTask.get(t.id);
      const isDue = isTaskDue(t.frequency, last, today);
      if (isDue) out.push(t);
    }
    return out;
  }, [db.cleaningLogs, db.settings.cleaningTasks]);

  const outOfRangeTemps = useMemo(
    () =>
      db.tempLogs
        .filter((l) => {
          const pt = tempPointById[l.pointId];
          if (!pt) return false;
          return l.temp < pt.min || l.temp > pt.max;
        })
        .slice(-10)
        .reverse(),
    [db.tempLogs, tempPointById]
  );

  function addTempLog(entry) {
    setDb((d) => ({ ...d, tempLogs: [...d.tempLogs, { id: uid(), ...entry }] }));
  }
  function addCleaningLog(entry) {
    setDb((d) => ({
      ...d,
      cleaningLogs: [...d.cleaningLogs, { id: uid(), ...entry }],
    }));
  }
  function addDeliveryLog(entry) {
    setDb((d) => ({
      ...d,
      deliveryLogs: [...d.deliveryLogs, { id: uid(), ...entry }],
    }));
  }
  function addTempPoint(tp) {
    setDb((d) => ({
      ...d,
      settings: {
        ...d.settings,
        tempPoints: [...d.settings.tempPoints, { id: uid(), ...tp }],
      },
    }));
  }
  function addCleaningTask(ct) {
    setDb((d) => ({
      ...d,
      settings: {
        ...d.settings,
        cleaningTasks: [...d.settings.cleaningTasks, { id: uid(), ...ct }],
      },
    }));
  }
  function deleteTempPoint(id) {
    setDb((d) => ({
      ...d,
      settings: {
        ...d.settings,
        tempPoints: d.settings.tempPoints.filter((t) => t.id !== id),
      },
    }));
  }
  function deleteCleaningTask(id) {
    setDb((d) => ({
      ...d,
      settings: {
        ...d.settings,
        cleaningTasks: d.settings.cleaningTasks.filter((t) => t.id !== id),
      },
    }));
  }
  function backupJSON() {
    downloadBlob(
      `bakery-compliance-backup-${today}.json`,
      JSON.stringify(db, null, 2),
      "application/json"
    );
  }
  function restoreJSON(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || ""));
        setDb(parsed);
      } catch {
        alert("Invalid backup file");
      }
    };
    reader.readAsText(file);
  }
  function exportCSV(kind) {
    if (kind === "temp") {
      const headers = ["Date", "Point", "Temp (°C)", "Pass", "Corrective Action", "User"];
      const rows = db.tempLogs.map((l) => [
        l.date,
        tempPointById[l.pointId]?.label || l.pointId,
        l.temp,
        l.pass ? "Yes" : "No",
        l.action || "",
        l.user || "",
      ]);
      downloadBlob(`temperature-logs-${today}.csv`, toCSV(rows, headers), "text/csv");
    }
    if (kind === "cleaning") {
      const headers = ["Date", "Task", "Done", "Notes", "User"];
      const rows = db.cleaningLogs.map((l) => [
        l.date,
        cleaningTaskById[l.taskId]?.name || l.taskId,
        l.done ? "Yes" : "No",
        l.notes || "",
        l.user || "",
      ]);
      downloadBlob(`cleaning-logs-${today}.csv`, toCSV(rows, headers), "text/csv");
    }
    if (kind === "delivery") {
      const headers = ["Date", "Supplier", "Items", "Checks", "Action", "User"];
      const rows = db.deliveryLogs.map((l) => [
        l.date,
        l.supplier,
        l.items,
        Object.entries(l.checks || {})
          .map(([k, v]) => `${k}:${v ? "OK" : "Fail"}`)
          .join("; "),
        l.action || "",
        l.user || "",
      ]);
      downloadBlob(`delivery-logs-${today}.csv`, toCSV(rows, headers), "text/csv");
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white text-gray-900">
      <header className="sticky top-0 z-10 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white/90 border-b border-gray-200">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-2xl bg-black text-white grid place-items-center font-bold">BQ</div>
            <div>
              <div className="text-sm text-gray-500">Food Act 2014 – Digital Records</div>
              <h1 className="text-xl font-semibold">{db.org.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="staff">Staff</option>
              <option value="manager">Manager</option>
              <option value="verifier">Verifier</option>
            </Select>
            <PrimaryButton onClick={backupJSON}>Backup</PrimaryButton>
            <label className="relative cursor-pointer">
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && restoreJSON(e.target.files[0])}
              />
              <Button>Restore</Button>
            </label>
          </div>
        </div>
      </header>

     <main className="mx-auto max-w-6xl px-4 py-6 grid gap-6">
  {/* ---- TOP NAV (buttons) ---- */}
  <Nav tab={tab} setTab={setTab} role={role} />

  {/* ---- DASHBOARD ---- */}
  {tab === "dashboard" && (
    <div className="grid md:grid-cols-2 gap-6">
      <Card title="Today's Snapshot" actions={<Pill>{today}</Pill>}>
        <div className="grid sm:grid-cols-2 gap-3">
          <Stat label="Temp logs (today)" value={db.tempLogs.filter((l) => l.date === today).length} />
          <Stat label="Cleaning done (today)" value={db.cleaningLogs.filter((l) => l.date === today && l.done).length} />
          <Stat label="Deliveries logged (today)" value={db.deliveryLogs.filter((l) => l.date === today).length} />
          <Stat label="Overdue cleaning tasks" value={overdueCleaning.length} highlight={overdueCleaning.length > 0} />
        </div>
      </Card>

      <Card title="Recent Issues (Temps out of range)">
        {outOfRangeTemps.length === 0 ? (
          <Empty text="No recent temperature issues" />
        ) : (
          <ul className="space-y-2">
            {outOfRangeTemps.map((l) => (
              <li key={l.id} className="p-3 rounded-xl border border-gray-200 flex items-center justify-between">
                <div>
                  <div className="font-medium">{tempPointById[l.pointId]?.label || l.pointId}</div>
                  <div className="text-sm text-gray-600">
                    {l.date} – {l.temp}°C
                  </div>
                </div>
                <Pill>{l.pass ? "Pass" : "Fail"}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Quick Actions">
        <div className="grid sm:grid-cols-3 gap-3">
          <PrimaryButton onClick={() => setTab("temps")}>Record Temperature</PrimaryButton>
          <PrimaryButton onClick={() => setTab("cleaning")}>Log Cleaning</PrimaryButton>
          <PrimaryButton onClick={() => setTab("delivery")}>Log Delivery</PrimaryButton>
        </div>
      </Card>

      <Card title="Overdue Cleaning">
        {overdueCleaning.length === 0 ? (
          <Empty text="You're all up to date" />
        ) : (
          <ul className="grid gap-2">
            {overdueCleaning.map((t) => (
              <li key={t.id} className="p-3 rounded-xl border border-gray-200 flex items-center justify-between">
                <div>
                  <div className="font-medium">{t.name}</div>
                  <div className="text-sm text-gray-600">Frequency: {t.frequency}</div>
                </div>
                <Button onClick={() => setTab("cleaning")}>Log now</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )}

  {/* ---- TEMPERATURES ---- */}
  {tab === "temps" && (
    <div className="grid gap-6">
      <Card
        title="Record Temperature"
        actions={
          <PrimaryButton onClick={() => setShowAddFridge(true)}>
            + Add Fridge / Chiller
          </PrimaryButton>
        }
      >
        <TempForm points={db.settings.tempPoints} onSubmit={addTempLog} role={role} />
      </Card>

      <Card
        title="Recent Temperature Logs"
        actions={<Button onClick={() => exportCSV("temp")}>Export CSV</Button>}
      >
        <TempTable logs={db.tempLogs} map={tempPointById} />
      </Card>

      <AddFridgeModal
        open={showAddFridge}
        onClose={() => setShowAddFridge(false)}
        onSave={(tp) => addTempPoint(tp)}
      />
    </div>
  )}

  {/* ---- CLEANING ---- */}
  {tab === "cleaning" && (
    <div className="grid gap-6">
      <Card title="Log Cleaning">
        <CleaningForm tasks={db.settings.cleaningTasks} onSubmit={addCleaningLog} role={role} />
      </Card>
      <Card title="Cleaning Records" actions={<Button onClick={() => exportCSV("cleaning")}>Export CSV</Button>}>
        <CleaningTable logs={db.cleaningLogs} map={cleaningTaskById} />
      </Card>
    </div>
  )}

  {/* ---- DELIVERIES ---- */}
  {tab === "delivery" && (
    <div className="grid gap-6">
      <Card title="Log Delivery">
        <DeliveryForm checks={db.settings.deliveryChecks} onSubmit={addDeliveryLog} role={role} />
      </Card>
      <Card title="Delivery Records" actions={<Button onClick={() => exportCSV("delivery")}>Export CSV</Button>}>
        <DeliveryTable logs={db.deliveryLogs} />
      </Card>
    </div>
  )}

  {/* ---- REPORTS ---- */}
  {tab === "reports" && (
    <div className="grid gap-6">
      <Card title="Verifier-Ready Report (Print View)">
        <ReportView db={db} tempMap={tempPointById} cleanMap={cleaningTaskById} />
        <div className="mt-4 flex gap-2">
          <Button onClick={() => window.print()}>Print / Save PDF</Button>
        </div>
      </Card>
    </div>
  )}

  {/* ---- SETTINGS ---- */}
  {tab === "settings" && (
    <div className="grid gap-6">
      <Card title="Organisation">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="text-sm">Name</label>
            <Input value={db.org.name} onChange={(e) => setDb((d) => ({ ...d, org: { ...d.org, name: e.target.value } }))} />
          </div>
          <div>
            <label className="text-sm">Address</label>
            <Input value={db.org.address} onChange={(e) => setDb((d) => ({ ...d, org: { ...d.org, address: e.target.value } }))} />
          </div>
        </div>
      </Card>

      <Card title="Temperature Points">
        <TempPointsManager list={db.settings.tempPoints} addItem={addTempPoint} removeItem={deleteTempPoint} />
      </Card>

      <Card title="Cleaning Tasks">
        <CleaningTasksManager list={db.settings.cleaningTasks} addItem={addCleaningTask} removeItem={deleteCleaningTask} />
      </Card>

      <Card title="Data Management">
        <div className="flex flex-wrap gap-2">
          <Button onClick={backupJSON}>Download JSON Backup</Button>
          <label className="relative cursor-pointer">
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && restoreJSON(e.target.files[0])}
            />
            <Button>Restore from JSON</Button>
          </label>
        </div>
        <p className="text-sm text-gray-600 mt-2">
          Keep records for at least 4 years to align with Food Act 2014 expectations. Cloud backup recommended.
        </p>
      </Card>
    </div>
  )}
</main>

      <footer className="mx-auto max-w-6xl px-4 py-10 text-xs text-gray-500">
        Built for MVP review. Replace localStorage with Firebase/Supabase for multi-device use. © {new Date().getFullYear()} The Bakery Queenstown
      </footer>
    </div>
  );
}

function Nav({ tab, setTab, role }) {
  const items = [
    { id: "dashboard", label: "Dashboard" },
    { id: "temps", label: "Temperatures" },
    { id: "cleaning", label: "Cleaning" },
    { id: "delivery", label: "Deliveries" },
    { id: "reports", label: "Reports" },
    { id: "settings", label: "Settings", roles: ["manager"] },
  ];
  return (
    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
      {items
        .filter((i) => !i.roles || i.roles.includes(role))
        .map((i) => (
          <Button
            key={i.id}
            className={classNames(
              "flex-1 sm:flex-none",
              tab === i.id && "bg-black text-white border-black hover:bg-gray-900"
            )}
            onClick={() => setTab(i.id)}
          >
            {i.label}
          </Button>
        ))}
    </div>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className={classNames("p-4 rounded-2xl border border-gray-200", highlight && "bg-red-50 border-red-200")}>
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-sm text-gray-600">{label}</div>
    </div>
  );
}
const Empty = ({ text }) => (
  <div className="p-6 rounded-2xl border border-dashed border-gray-300 text-center text-sm text-gray-600">{text}</div>
);

function isTaskDue(freq, lastDate, today) {
  if (!lastDate) return true;
  const last = new Date(lastDate);
  const tdy = new Date(today);
  const ms = 24 * 60 * 60 * 1000;
  const diffDays = Math.floor((tdy - last) / ms);
  if (freq === "daily") return diffDays >= 1;
  if (freq === "weekly") return diffDays >= 7;
  if (freq === "monthly") return diffDays >= 30;
  return true;
}

function TempForm({ points, onSubmit, role }) {
  const [date, setDate] = useState(todayISO());
  const [pointId, setPointId] = useState(points[0]?.id || "");
  const [temp, setTemp] = useState(4);
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const point = points.find((p) => p.id === pointId);
  const pass = point ? temp >= point.min && temp <= point.max : false;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!pointId) return alert("Choose a point");
        onSubmit({ date, pointId, temp: Number(temp), pass, action, user });
        setAction("");
        setUser("");
      }}
      className="grid sm:grid-cols-5 gap-3"
    >
      <div>
        <label className="text-sm">Date</label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className="text-sm">Point</label>
        <Select value={pointId} onChange={(e) => setPointId(e.target.value)}>
          {points.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} ({p.min}–{p.max}°C)
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label className="text-sm">Temperature °C</label>
        <Input type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} />
      </div>
      <div>
        <label className="text-sm">Result</label>
        <div className="mt-2">
          <Pill>{pass ? "PASS" : "FAIL"}</Pill>
        </div>
      </div>
      <div className="sm:col-span-3">
        <label className="text-sm">Corrective Action (if needed)</label>
        <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="e.g., Moved items to Fridge 2; called maintenance" />
      </div>
      <div className="sm:col-span-2">
        <label className="text-sm">Logged by</label>
        <Input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Name/initials" />
      </div>
      <div className="sm:col-span-5">
        <PrimaryButton type="submit" disabled={role === "verifier"}>
          Save Log
        </PrimaryButton>
        {role === "verifier" && <span className="ml-3 text-xs text-gray-500">Verifiers are read-only</span>}
      </div>
    </form>
  );
}

function TempTable({ logs, map }) {
  if (logs.length === 0) return <Empty text="No temperature logs yet" />;
  const latestFirst = [...logs].reverse();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-600">
            <th className="py-2">Date</th>
            <th className="py-2">Point</th>
            <th className="py-2">Temp °C</th>
            <th className="py-2">Pass</th>
            <th className="py-2">Action</th>
            <th className="py-2">User</th>
          </tr>
        </thead>
        <tbody>
          {latestFirst.map((l) => (
            <tr key={l.id} className="border-t border-gray-100">
              <td className="py-2">{l.date}</td>
              <td className="py-2">{map[l.pointId]?.label || l.pointId}</td>
              <td className="py-2">{l.temp}</td>
              <td className="py-2">{l.pass ? "Yes" : "No"}</td>
              <td className="py-2">{l.action}</td>
              <td className="py-2">{l.user}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CleaningForm({ tasks, onSubmit, role }) {
  const [date, setDate] = useState(todayISO());
  const [taskId, setTaskId] = useState(tasks[0]?.id || "");
  const [done, setDone] = useState(true);
  const [notes, setNotes] = useState("");
  const [user, setUser] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!taskId) return alert("Choose a task");
        onSubmit({ date, taskId, done, notes, user });
        setNotes("");
        setUser("");
      }}
      className="grid sm:grid-cols-5 gap-3"
    >
      <div>
        <label className="text-sm">Date</label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className="text-sm">Task</label>
        <Select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} ({t.frequency})
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label className="text-sm">Status</label>
        <Select value={String(done)} onChange={(e) => setDone(e.target.value === "true")}>
          <option value="true">Done</option>
          <option value="false">Not done</option>
        </Select>
      </div>
      <div>
        <label className="text-sm">Logged by</label>
        <Input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Name/initials" />
      </div>
      <div className="sm:col-span-5">
        <label className="text-sm">Notes</label>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="E.g., Used sanitiser, left to air dry" />
      </div>
      <div className="sm:col-span-5">
        <PrimaryButton type="submit" disabled={role === "verifier"}>
          Save Log
        </PrimaryButton>
        {role === "verifier" && <span className="ml-3 text-xs text-gray-500">Verifiers are read-only</span>}
      </div>
    </form>
  );
}

function CleaningTable({ logs, map }) {
  if (logs.length === 0) return <Empty text="No cleaning logs yet" />;
  const latestFirst = [...logs].reverse();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-600">
            <th className="py-2">Date</th>
            <th className="py-2">Task</th>
            <th className="py-2">Done</th>
            <th className="py-2">Notes</th>
            <th className="py-2">User</th>
          </tr>
        </thead>
        <tbody>
          {latestFirst.map((l) => (
            <tr key={l.id} className="border-t border-gray-100">
              <td className="py-2">{l.date}</td>
              <td className="py-2">{map[l.taskId]?.name || l.taskId}</td>
              <td className="py-2">{l.done ? "Yes" : "No"}</td>
              <td className="py-2">{l.notes}</td>
              <td className="py-2">{l.user}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DeliveryForm({ checks, onSubmit, role }) {
  const [date, setDate] = useState(todayISO());
  const [supplier, setSupplier] = useState("");
  const [items, setItems] = useState("");
  const [flags, setFlags] = useState(() => Object.fromEntries(checks.map((c) => [c.name, true])));
  const [action, setAction] = useState("");
  const [user, setUser] = useState("");

  function toggleFlag(name, val) {
    setFlags((f) => ({ ...f, [name]: val }));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!supplier) return alert("Enter supplier");
        onSubmit({ date, supplier, items, checks: flags, action, user });
        setSupplier("");
        setItems("");
        setAction("");
        setUser("");
      }}
      className="grid gap-3"
    >
      <div className="grid sm:grid-cols-4 gap-3">
        <div>
          <label className="text-sm">Date</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="text-sm">Supplier</label>
          <Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g., Bidfood" />
        </div>
        <div className="sm:col-span-2">
          <label className="text-sm">Items</label>
          <Input value={items} onChange={(e) => setItems(e.target.value)} placeholder="e.g., Milk (20L), Flour (4x20kg)" />
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        {checks.map((c) => (
          <label key={c.id} className="flex items-center gap-2 border border-gray-200 rounded-xl p-3">
            <input type="checkbox" checked={!!flags[c.name]} onChange={(e) => toggleFlag(c.name, e.target.checked)} />
            <span className="text-sm">{c.name}</span>
          </label>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="text-sm">Corrective Action (if failed checks)</label>
          <Input value={action} onChange={(e) => setAction(e.target.value)} placeholder="e.g., Rejected damaged tray; recorded temp 3°C" />
        </div>
        <div>
          <label className="text-sm">Logged by</label>
          <Input value={user} onChange={(e) => setUser(e.target.value)} placeholder="Name/initials" />
        </div>
      </div>

      <div>
        <PrimaryButton type="submit" disabled={role === "verifier"}>
          Save Log
        </PrimaryButton>
        {role === "verifier" && <span className="ml-3 text-xs text-gray-500">Verifiers are read-only</span>}
      </div>
    </form>
  );
}

function DeliveryTable({ logs }) {
  if (logs.length === 0) return <Empty text="No delivery logs yet" />;
  const latestFirst = [...logs].reverse();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-gray-600">
            <th className="py-2">Date</th>
            <th className="py-2">Supplier</th>
            <th className="py-2">Items</th>
            <th className="py-2">Checks</th>
            <th className="py-2">Action</th>
            <th className="py-2">User</th>
          </tr>
        </thead>
        <tbody>
          {latestFirst.map((l) => (
            <tr key={l.id} className="border-t border-gray-100">
              <td className="py-2">{l.date}</td>
              <td className="py-2">{l.supplier}</td>
              <td className="py-2 whitespace-pre-wrap">{l.items}</td>
              <td className="py-2">
                <ul className="flex flex-wrap gap-1">
                  {Object.entries(l.checks || {}).map(([k, v]) => (
                    <li key={k} className={classNames("px-2 py-0.5 rounded-full border text-xs", v ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50")}>
                      {k}: {v ? "OK" : "Fail"}
                    </li>
                  ))}
                </ul>
              </td>
              <td className="py-2">{l.action}</td>
              <td className="py-2">{l.user}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportView({ db, tempMap, cleanMap }) {
  const periodStart = useMemo(() => {
    const logs = [...db.tempLogs, ...db.cleaningLogs, ...db.deliveryLogs];
    const dates = logs.map((l) => l.date).filter(Boolean).sort();
    return dates[0] || todayISO();
  }, [db]);
  const periodEnd = todayISO();
  const tempCount = db.tempLogs.length;
  const tempFails = db.tempLogs.filter((l) => !l.pass).length;
  const cleaningCount = db.cleaningLogs.length;
  const deliveriesCount = db.deliveryLogs.length;

  return (
    <div className="grid gap-4 print:text-xs">
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl border border-gray-200">
          <div className="text-sm text-gray-600">Organisation</div>
          <div className="font-medium">{db.org.name}</div>
          <div className="text-sm text-gray-600">{db.org.address}</div>
        </div>
        <div className="p-4 rounded-2xl border border-gray-200">
          <div className="text-sm text-gray-600">Report Period</div>
          <div className="font-medium">
            {periodStart} → {periodEnd}
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-gray-200">
          <div className="text-sm text-gray-600">Summary</div>
          <div className="font-medium">
            {tempCount} temps · {cleaningCount} cleaning · {deliveriesCount} deliveries
          </div>
        </div>
      </div>

      <section>
        <h4 className="font-semibold mb-2">Temperature Exceptions</h4>
        {tempFails === 0 ? (
          <Empty text="No exceptions recorded" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600">
                  <th className="py-2">Date</th>
                  <th className="py-2">Point</th>
                  <th className="py-2">Temp °C</th>
                  <th className="py-2">Action Taken</th>
                </tr>
              </thead>
              <tbody>
                {db.tempLogs
                  .filter((l) => !l.pass)
                  .map((l) => (
                    <tr key={l.id} className="border-t border-gray-100">
                      <td className="py-2">{l.date}</td>
                      <td className="py-2">{tempMap[l.pointId]?.label || l.pointId}</td>
                      <td className="py-2">{l.temp}</td>
                      <td className="py-2">{l.action}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h4 className="font-semibold mb-2">Cleaning Completion (Last 30 days)</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-600">
                <th className="py-2">Task</th>
                <th className="py-2">Frequency</th>
                <th className="py-2">Completed</th>
              </tr>
            </thead>
            <tbody>
              {db.settings.cleaningTasks.map((t) => {
                const completed = db.cleaningLogs.filter(
                  (l) => l.taskId === t.id && l.done && daysBetween(l.date, todayISO()) <= 30
                ).length;
                return (
                  <tr key={t.id} className="border-t border-gray-100">
                    <td className="py-2">{t.name}</td>
                    <td className="py-2">{t.frequency}</td>
                    <td className="py-2">{completed}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h4 className="font-semibold mb-2">Deliveries (Last 30 days)</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-600">
                <th className="py-2">Date</th>
                <th className="py-2">Supplier</th>
                <th className="py-2">Items</th>
                <th className="py-2">Checks</th>
              </tr>
            </thead>
            <tbody>
              {db.deliveryLogs
                .filter((l) => daysBetween(l.date, todayISO()) <= 30)
                .map((l) => (
                  <tr key={l.id} className="border-t border-gray-100">
                    <td className="py-2">{l.date}</td>
                    <td className="py-2">{l.supplier}</td>
                    <td className="py-2">{l.items}</td>
                    <td className="py-2">
                      {Object.entries(l.checks || {})
                        .map(([k, v]) => `${k}:${v ? "OK" : "Fail"}`)
                        .join("; ")}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="text-xs text-gray-500">
        This report is generated from digital logs and includes timestamps and user identifiers where provided. Retain records for at least 4 years.
      </div>
    </div>
  );
}

function daysBetween(a, b) {
  const A = new Date(a);
  const B = new Date(b);
  return Math.floor((B - A) / (24 * 60 * 60 * 1000));
}

function TempPointsManager({ list, addItem, removeItem }) {
  const [label, setLabel] = useState("");
  const [min, setMin] = useState(0);
  const [max, setMax] = useState(5);

  return (
    <div className="grid gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!label) return;
          addItem({ label, min: Number(min), max: Number(max) });
          setLabel("");
        }}
        className="grid sm:grid-cols-5 gap-3"
      >
        <div className="sm:col-span-2">
          <label className="text-sm">Label</label>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g., Fridge 2 (Back)" />
        </div>
        <div>
          <label className="text-sm">Min °C</label>
          <Input type="number" step="0.1" value={min} onChange={(e) => setMin(e.target.value)} />
        </div>
        <div>
          <label className="text-sm">Max °C</label>
          <Input type="number" step="0.1" value={max} onChange={(e) => setMax(e.target.value)} />
        </div>
        <div className="flex items-end">
          <PrimaryButton type="submit">Add Point</PrimaryButton>
        </div>
      </form>

      <ul className="grid gap-2">
        {list.map((p) => (
          <li key={p.id} className="p-3 rounded-xl border border-gray-200 flex items-center justify-between">
            <div>
              <div className="font-medium">{p.label}</div>
              <div className="text-sm text-gray-600">
                {p.min}–{p.max}°C
              </div>
            </div>
            <Button onClick={() => removeItem(p.id)}>Remove</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CleaningTasksManager({ list, addItem, removeItem }) {
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState("daily");

  return (
    <div className="grid gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name) return;
          addItem({ name, frequency });
          setName("");
        }}
        className="grid sm:grid-cols-5 gap-3"
      >
        <div className="sm:col-span-3">
          <label className="text-sm">Task</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Clean prover cabinet" />
        </div>
        <div>
          <label className="text-sm">Frequency</label>
          <Select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </Select>
        </div>
        <div className="flex items-end">
          <PrimaryButton type="submit">Add Task</PrimaryButton>
        </div>
      </form>

      <ul className="grid gap-2">
        {list.map((t) => (
          <li key={t.id} className="p-3 rounded-xl border border-gray-200 flex items-center justify-between">
            <div>
              <div className="font-medium">{t.name}</div>
              <div className="text-sm text-gray-600">{t.frequency}</div>
            </div>
            <Button onClick={() => removeItem(t.id)}>Remove</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
function AddFridgeModal({ open, onClose, onSave }) {
  const [label, setLabel] = useState("");
  const [min, setMin] = useState(0);
  const [max, setMax] = useState(5);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg">
        <h3 className="text-lg font-semibold mb-4">Add Fridge / Chiller</h3>
        <div className="grid gap-3">
          <div>
            <label className="text-sm">Name / Label</label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g., Fridge 2 (Back Room)"/>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm">Min °C</label>
              <Input type="number" step="0.1" value={min} onChange={(e) => setMin(e.target.value)} />
            </div>
            <div>
              <label className="text-sm">Max °C</label>
              <Input type="number" step="0.1" value={max} onChange={(e) => setMax(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <PrimaryButton
            onClick={() => {
              if (!label.trim()) return alert("Please enter a label");
              onSave({ label: label.trim(), min: Number(min), max: Number(max) });
              onClose();
            }}
          >
            Save
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
