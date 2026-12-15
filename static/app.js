const $ = (id) => document.getElementById(id);
let editingId = null;
let lastBody = "";

const AVATAR_COLORS = ["#2f4bd8", "#0f8a5f", "#b7791f", "#a3205f", "#6b3fd4", "#0e7490"];

/* ---------- helpers ---------- */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/* Colour-code a JSON string so it is easy to read. */
function highlightJson(json) {
  // Browsers do not escape quotes via textContent, so do it explicitly.
  const safe = escapeHtml(json).replace(/"/g, "&quot;");
  return safe.replace(
    /(&quot;(?:\\.|[^&\\]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false)\b|\bnull\b|-?\b\d+(?:\.\d+)?\b/g,
    (match, str, colon, bool) => {
      if (str) return colon ? `<span class="j-key">${str}</span>${colon}` : `<span class="j-str">${str}</span>`;
      if (bool) return `<span class="j-bool">${match}</span>`;
      if (match === "null") return `<span class="j-null">null</span>`;
      return `<span class="j-num">${match}</span>`;
    }
  );
}

function toast(message) {
  const t = $("toast");
  t.textContent = message;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1600);
}

/* ---------- API calls + response viewer ---------- */
async function api(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const started = performance.now();
  const res = await fetch(path, options);
  const data = await res.json();
  const elapsed = Math.round(performance.now() - started);
  showConsole(method, path, body, res.status, data, elapsed);
  return { ok: res.ok, status: res.status, data, elapsed };
}

const STATUS_TEXT = { 200: "OK", 201: "Created", 400: "Bad Request", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict" };

function showConsole(method, path, body, status, data, elapsed) {
  const verb = $("verb");
  verb.textContent = method;
  verb.className = "verb " + method;
  $("url").textContent = path;

  const st = $("status");
  st.textContent = `${status} ${STATUS_TEXT[status] || ""}`.trim();
  st.className = "pill " + (status < 400 ? "ok" : "bad");

  lastBody = JSON.stringify(data, null, 2);
  $("time").textContent = `${elapsed} ms`;
  $("size").textContent = `${new Blob([lastBody]).size} bytes`;
  $("output").innerHTML = highlightJson(lastBody);

  let curl = `curl -X ${method} http://127.0.0.1:5000${path}`;
  if (body !== undefined) {
    curl += ` \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(body)}'`;
  }
  $("curl").textContent = curl;
}

/* ---------- tabs + copy ---------- */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => {
      const active = t === tab;
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", active);
    });
    const showCurl = tab.dataset.tab === "curl";
    $("bodyView").hidden = showCurl;
    $("curlView").hidden = !showCurl;
  });
});

$("copyBtn").addEventListener("click", async () => {
  const showingCurl = !$("curlView").hidden;
  const text = showingCurl ? $("curl").textContent : lastBody;
  try {
    await navigator.clipboard.writeText(text);
    toast(showingCurl ? "curl command copied" : "Response copied");
  } catch {
    toast("Copy not available in this browser");
  }
});

/* ---------- users table ---------- */
async function loadUsers() {
  const params = new URLSearchParams();
  if ($("search").value.trim()) params.set("search", $("search").value.trim());
  if ($("roleFilter").value) params.set("role", $("roleFilter").value);
  const query = params.toString();
  const { data } = await api("GET", "/api/users" + (query ? "?" + query : ""));

  $("count").textContent = data.count;
  $("empty").hidden = data.count > 0;
  $("rows").innerHTML = data.users.map((u) => `
    <tr>
      <td>#${u.id}</td>
      <td>
        <div class="who">
          <span class="avatar" style="background:${AVATAR_COLORS[u.id % AVATAR_COLORS.length]}">${escapeHtml(initials(u.name))}</span>
          <span><strong>${escapeHtml(u.name)}</strong><small>${escapeHtml(u.email)}</small></span>
        </div>
      </td>
      <td><span class="role ${escapeHtml(u.role)}">${escapeHtml(u.role)}</span></td>
      <td>${u.age ?? "–"}</td>
      <td class="joined">${formatDate(u.created_at)}</td>
      <td class="row-actions">
        <button class="btn small" data-edit="${u.id}">Edit</button>
        <button class="btn small danger" data-delete="${u.id}">Delete</button>
      </td>
    </tr>`).join("");
}

/* ---------- add / edit dialog ---------- */
function openDialog(user) {
  editingId = user ? user.id : null;
  $("dialogTitle").textContent = user ? "Edit user #" + user.id : "Add user";
  $("fName").value = user ? user.name : "";
  $("fEmail").value = user ? user.email : "";
  $("fRole").value = user ? user.role : "student";
  $("fAge").value = user && user.age != null ? user.age : "";
  $("formError").textContent = "";
  $("dialog").showModal();
  $("fName").focus();
}

$("newBtn").addEventListener("click", () => openDialog(null));
$("cancel").addEventListener("click", () => $("dialog").close());

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = {
    name: $("fName").value,
    email: $("fEmail").value,
    role: $("fRole").value,
    age: $("fAge").value === "" ? null : Number($("fAge").value),
  };
  const wasEditing = editingId;
  const result = wasEditing
    ? await api("PUT", "/api/users/" + wasEditing, payload)
    : await api("POST", "/api/users", payload);

  if (!result.ok) {
    const details = result.data.details ? Object.values(result.data.details).join(" ") : "";
    $("formError").textContent = (result.data.error + " " + details).trim();
    return;
  }
  $("dialog").close();
  await loadUsers();
  // Show the write request again after the list refresh
  showConsole(wasEditing ? "PUT" : "POST", wasEditing ? "/api/users/" + wasEditing : "/api/users",
              payload, result.status, result.data, result.elapsed);
  toast(wasEditing ? "User updated" : "User created");
});

$("rows").addEventListener("click", async (event) => {
  const editId = event.target.dataset.edit;
  const deleteId = event.target.dataset.delete;
  if (editId) {
    const { data } = await api("GET", "/api/users/" + editId);
    openDialog(data);
  }
  if (deleteId) {
    const result = await api("DELETE", "/api/users/" + deleteId);
    await loadUsers();
    showConsole("DELETE", "/api/users/" + deleteId, undefined, result.status, result.data, result.elapsed);
    toast("User deleted");
  }
});

let timer;
$("search").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(loadUsers, 250); });
$("roleFilter").addEventListener("change", loadUsers);

loadUsers();
