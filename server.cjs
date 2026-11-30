const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {createHash, timingSafeEqual, randomUUID} = require("node:crypto");

const root = __dirname;
const dataFile = path.resolve(process.env.QTRACE_DATA_FILE || path.join(root, "data", "builds.json"));
const token = process.env.QTRACE_WRITE_TOKEN;
const mime = {".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8", ".png":"image/png", ".woff2":"font/woff2", ".txt":"text/plain; charset=utf-8"};
const pages = new Set(["index.html", "chain/index.html", "docs/index.html", "prompts/index.html", "README.txt"]);
const statuses = new Set(["reasoning", "writing", "done", "error"]);
const kinds = new Set(["spec", "anchor", "rust", "test", "tradeoff"]);
const digest = text => createHash("sha256").update(text).digest();

function send(res, status, value) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store"});
  res.end(JSON.stringify(value));
}
function readFeed() {
  try {
    const feed = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    if (!Array.isArray(feed.builds)) throw new Error("Invalid feed file");
    return feed;
  } catch (error) {
    if (error.code === "ENOENT") return {builds:[]};
    throw error;
  }
}
function normalizeBuild(value, previous) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a build object.");
  const input = {...previous, ...value};
  for (const field of ["subsystem", "task_slug", "task_name"]) {
    if (typeof input[field] !== "string" || !input[field].trim() || input[field].length > 160) {
      throw new Error(field + " must be a nonempty string of up to 160 characters.");
    }
  }
  if (!statuses.has(input.status)) throw new Error("Invalid build status.");
  const now = new Date().toISOString();
  const build = {
    id: input.id,
    created_at: previous?.created_at || now,
    updated_at: now,
    subsystem: input.subsystem,
    task_slug: input.task_slug,
    task_name: input.task_name,
    status: input.status
  };
  for (const key of ["reasoning", "artifact", "language", "model", "stop_reason", "error"]) {
    if (input[key] != null && typeof input[key] !== "string") throw new Error(key + " must be a string.");
    build[key] = input[key] ?? null;
  }
  if (input.artifact_kind != null && !kinds.has(input.artifact_kind)) throw new Error("Invalid artifact_kind.");
  build.artifact_kind = input.artifact_kind ?? null;
  for (const key of ["pass", "tokens", "cost_usd", "duration_ms"]) {
    const number = input[key] ?? (key === "pass" ? 1 : 0);
    if (!Number.isFinite(number) || number < (key === "pass" ? 1 : 0) ||
        (key !== "cost_usd" && !Number.isSafeInteger(number))) throw new Error("Invalid " + key);
    build[key] = number;
  }
  return build;
}
async function publish(req, res, id) {
  if (!token) return send(res, 503, {error:"Build publishing is disabled."});
  const authorization = req.headers.authorization || "";
  if (!timingSafeEqual(digest(authorization), digest("Bearer " + token))) {
    return send(res, 401, {error:"Invalid write token."});
  }
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] || "")) {
    return send(res, 415, {error:"Send application/json."});
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1024 * 1024) {
      send(res, 413, {error:"Build payload exceeds 1 MiB."});
      return;
    }
    chunks.push(chunk);
  }

  const feed = readFeed();
  const previous = feed.builds.find(build => build.id === id);
  let build;
  try {
    const fields = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) throw new Error("Expected a build object.");
    build = normalizeBuild({...fields, id}, previous);
  } catch (error) {
    return send(res, 400, {error:error.message});
  }
  const next = {builds:[build, ...feed.builds.filter(existing => existing.id !== id)]};
  const temporary = dataFile + "." + randomUUID() + ".tmp";
  fs.mkdirSync(path.dirname(dataFile), {recursive:true});
  try {
    fs.writeFileSync(temporary, JSON.stringify(next, null, 2) + "\n");
    fs.renameSync(temporary, dataFile);
  } finally {
    fs.rmSync(temporary, {force:true});
  }
  send(res, previous ? 200 : 201, build);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const id = url.pathname.match(/^\/api\/builds\/([a-zA-Z0-9_-]{1,100})$/)?.[1];
    if (req.method === "PUT" && id) return await publish(req, res, id);
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, {error:"Method not allowed."});
    if (url.pathname === "/data/builds.json") return send(res, 200, readFeed());

    let relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    if (!relative || relative.endsWith("/")) relative += "index.html";
    const extension = path.extname(relative);
    const filename = path.resolve(root, relative);
    if (!filename.startsWith(root + path.sep) || !mime[extension] ||
        !(pages.has(relative) || relative.startsWith("assets/") || /^[\w-]+\.png$/.test(relative))) {
      return send(res, 404, {error:"Not found."});
    }
    let content;
    try {
      content = await fs.promises.readFile(filename);
    } catch (error) {
      if (["ENOENT", "EISDIR"].includes(error.code)) return send(res, 404, {error:"Not found."});
      throw error;
    }
    res.writeHead(200, {"Content-Type":mime[extension]});
    res.end(req.method === "HEAD" ? undefined : content);
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) send(res, 500, {error:"Unable to serve this request."});
  }
});

server.listen(Number(process.env.PORT || 8000), process.env.HOST || "127.0.0.1", () => {
  const {address, port} = server.address();
  console.log("Q-Trace listening at http://" + address + ":" + port);
});
