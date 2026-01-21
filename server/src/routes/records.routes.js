import { Router } from "express";
import { poolPromise } from "../config/db.js";
import fs from "fs/promises";
import path from "path";

const router = Router();
// SSE clients set and poller state
const sseClients = new Set();
let sseLastSnapshot = null;
let ssePoller = null;

function sendSseEvent(res, event, data) {
  try {
    res.write(`event: ${event}\n`);
    // data must not contain raw newlines without proper formatting — send as JSON string
    res.write(`data: ${data}\n\n`);
  } catch (e) {
    // ignore
  }
}

async function pollAndBroadcast(pool) {
  try {
    const req = pool.request();
    const result = await req.query("SELECT * FROM dbo.dbmain_records_tb_maindata");
    const rows = result.recordset || [];
    const payload = { data: rows, total: rows.length, ts: new Date().toISOString() };
    const snap = JSON.stringify(payload);
    if (snap !== sseLastSnapshot) {
      sseLastSnapshot = snap;
      for (const res of sseClients) {
        sendSseEvent(res, 'records', snap);
      }
    }
  } catch (err) {
    console.error('SSE poll error', err);
  }
}

// GET /api/records
// Supports: page (1-based), pageSize, search, sortBy, sortOrder
router.get("/", async (req, res) => {
  try {
    const pool = await poolPromise;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(1000, Math.max(1, Number(req.query.pageSize) || 25));
    const offset = (page - 1) * pageSize;
    const search = (req.query.search || "").toString().trim();
    const sortBy = req.query.sortBy || null;
    const sortOrder = (req.query.sortOrder || "asc").toLowerCase() === "desc" ? "DESC" : "ASC";
    // optional comma-separated list of columns to include
    const colsParam = (req.query.cols || "").toString().trim();

    // Read actual column names from the table so we only reference existing columns
    const colsResult = await pool
      .request()
      .query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' AND TABLE_NAME='dbmain_records_tb_maindata'");
    const actualCols = (colsResult.recordset || []).map((r) => r.COLUMN_NAME);

    // Validate sortBy: must be a safe token and an actual column
    const safeSortBy = sortBy && /^[A-Za-z0-9_]+$/.test(sortBy) && actualCols.includes(sortBy) ? sortBy : null;

    // Build WHERE clause: search across all textual columns (cast to NVARCHAR(MAX)).
    // Only include actual columns to avoid invalid column errors.
    const searchClauses = [];
    if (search) {
      actualCols.forEach((c) => {
        // skip obvious large binary columns by name
        const low = c.toLowerCase();
        if (/(image|binary|blob|varbinary|photo|filecontent)/.test(low)) return;
        // add clause using safe casting
        searchClauses.push(`LOWER(COALESCE(CAST([${c}] AS NVARCHAR(MAX)),'')) LIKE @search`);
      });
    }

    // Total count query
    let countSql = "SELECT COUNT(*) AS total FROM dbo.dbmain_records_tb_maindata";
    if (search && searchClauses.length) {
      countSql += ` WHERE (${searchClauses.join(" OR ")})`;
    }

    const countReq = pool.request();
    if (search) countReq.input("search", search ? `%${search.toLowerCase()}%` : "%");
    const countResult = await countReq.query(countSql);
    const total = countResult.recordset[0]?.total || 0;

    // Data query with OFFSET/FETCH for paging
    let dataSql = "SELECT * FROM dbo.dbmain_records_tb_maindata";

    if (search && searchClauses.length) {
      dataSql += ` WHERE (${searchClauses.join(" OR ")})`;
    }

    if (safeSortBy) {
      dataSql += ` ORDER BY [${safeSortBy}] ${sortOrder}`;
    } else {
      // ORDER BY required for OFFSET/FETCH — fall back to first actual column or a safe constant
      const fallback = actualCols[0] ? `[${actualCols[0]}]` : "(SELECT NULL)";
      dataSql += ` ORDER BY ${fallback}`;
    }

    dataSql += " OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY";

    const dataReq = pool.request();
    dataReq.input("offset", offset);
    dataReq.input("pageSize", pageSize);
    if (search) dataReq.input("search", `%${search.toLowerCase()}%`);

    const dataResult = await dataReq.query(dataSql);

    res.json({ data: dataResult.recordset, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database query failed" });
  }
});

// GET /api/records/duplicates?col=ColumnName
// Returns groups of duplicate values for the matched column and their rows
router.get("/duplicates", async (req, res) => {
  try {
    const pool = await poolPromise;
    const raw = (req.query.col || "").toString().trim();
    if (!raw) return res.status(400).json({ error: "Missing 'col' query parameter" });

    // Load column list for the table
    const colsResult = await pool
      .request()
      .query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' AND TABLE_NAME='dbmain_records_tb_maindata'");

    const cols = (colsResult.recordset || []).map((r) => r.COLUMN_NAME);
    if (!cols || cols.length === 0) {
      return res.status(500).json({ error: "Could not read table columns" });
    }

    const normalize = (s) => (s || "").toString().replace(/[^A-Za-z0-9]/g, "").toLowerCase();
    const targetNorm = normalize(raw);

    const matched = cols.find((c) => normalize(c) === targetNorm) || null;
    if (!matched) {
      return res.status(400).json({ error: `Column not found for '${raw}'. Available columns: ${cols.join(', ')}` });
    }

    // Build duplicate-value subquery using LOWER(COALESCE(CAST(col AS NVARCHAR(MAX)),'')).
    const colQuoted = `[${matched}]`;
    const dupSub = `SELECT LOWER(COALESCE(CAST(${colQuoted} AS NVARCHAR(MAX)),'') ) AS val, COUNT(*) AS cnt FROM dbo.dbmain_records_tb_maindata GROUP BY LOWER(COALESCE(CAST(${colQuoted} AS NVARCHAR(MAX)),'') ) HAVING COUNT(*)>1`;

    // Get duplicate values and counts
    const dupRes = await pool.request().query(dupSub);
    const dupVals = (dupRes.recordset || []).map((r) => ({ value: r.val, count: r.cnt }));

    if (!dupVals.length) return res.json({ column: matched, groups: [] });

    // For each duplicate value, fetch rows that match it
    const groups = [];
    for (const d of dupVals) {
      const q = `SELECT * FROM dbo.dbmain_records_tb_maindata WHERE LOWER(COALESCE(CAST(${colQuoted} AS NVARCHAR(MAX)),'') ) = @val`;
      const rows = await pool.request().input('val', d.value).query(q);
      groups.push({ value: d.value, count: d.count, rows: rows.recordset || [] });
    }

    res.json({ column: matched, groups });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to compute duplicates' });
  }
});

// POST /api/records/export/history
// Body: { filename, cols (csv), exported_by, row_count, search, notes }
router.post("/export/history", async (req, res) => {
  try {
    const { filename, cols, exported_by, row_count, search, notes } = req.body || {};
    const dataDir = path.join(process.cwd(), "server", "data");
    const filePath = path.join(dataDir, "export_history.json");
    await fs.mkdir(dataDir, { recursive: true });

    let arr = [];
    try {
      const content = await fs.readFile(filePath, "utf8");
      arr = JSON.parse(content || "[]");
      if (!Array.isArray(arr)) arr = [];
    } catch (e) {
      arr = [];
    }

    const nextId = arr.length ? (arr[arr.length - 1].id || arr.length) + 1 : 1;
    const entry = {
      id: nextId,
      filename: filename || null,
      cols: cols || null,
      exported_by: exported_by || null,
      exported_at: new Date().toISOString(),
      row_count: row_count || null,
      search: search || null,
      notes: notes || null,
    };
    arr.push(entry);
    await fs.writeFile(filePath, JSON.stringify(arr, null, 2), "utf8");
    res.json({ success: true, id: entry.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save export history" });
  }
});

// GET /api/records/export/history
// Returns recent export history (supports optional `limit` query)
router.get("/export/history", async (req, res) => {
  try {
    const limit = Math.min(1000, Math.max(10, Number(req.query.limit) || 200));
    const dataDir = path.join(process.cwd(), "server", "data");
    const filePath = path.join(dataDir, "export_history.json");
    let arr = [];
    try {
      const content = await fs.readFile(filePath, "utf8");
      arr = JSON.parse(content || "[]");
      if (!Array.isArray(arr)) arr = [];
    } catch (e) {
      arr = [];
    }
    // return most recent first
    const out = arr.slice().reverse().slice(0, limit);
    res.json({ data: out });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load export history" });
  }
});

// SSE endpoint for streaming full records in real-time
router.get('/stream', async (req, res) => {
  // Headers for SSE
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders && res.flushHeaders();

  // Add client
  sseClients.add(res);

  try {
    const pool = await poolPromise;
    // send initial snapshot immediately
    await pollAndBroadcast(pool);

    // start global poller if not started
    if (!ssePoller) {
      ssePoller = setInterval(() => { pollAndBroadcast(pool); }, 5000);
    }
  } catch (err) {
    console.error('SSE init error', err);
  }

  // on client close, remove
  req.on('close', () => {
    sseClients.delete(res);
    try { res.end(); } catch (e) {}
    if (sseClients.size === 0 && ssePoller) {
      clearInterval(ssePoller);
      ssePoller = null;
      sseLastSnapshot = null;
    }
  });
});


// GET /api/records/export
// Returns CSV attachment of all matching rows (no pagination). Supports: search, sortBy, sortOrder
router.get("/export", async (req, res) => {
  try {
    const pool = await poolPromise;
    const search = (req.query.search || "").toString().trim();
    const sortBy = req.query.sortBy || null;
    const sortOrder = (req.query.sortOrder || "asc").toLowerCase() === "desc" ? "DESC" : "ASC";

    // Read actual column names from the table so we only reference existing columns
    const colsResult = await pool
      .request()
      .query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA='dbo' AND TABLE_NAME='dbmain_records_tb_maindata'");
    const actualCols = (colsResult.recordset || []).map((r) => r.COLUMN_NAME);

    if (!actualCols.length) return res.status(500).json({ error: 'Could not read table columns' });

    // Validate sortBy
    const safeSortBy = sortBy && /^[A-Za-z0-9_]+$/.test(sortBy) && actualCols.includes(sortBy) ? sortBy : null;

    // Build WHERE clause: search across textual columns
    const searchClauses = [];
    if (search) {
      actualCols.forEach((c) => {
        const low = c.toLowerCase();
        if (/(image|binary|blob|varbinary|photo|filecontent)/.test(low)) return;
        searchClauses.push(`LOWER(COALESCE(CAST([${c}] AS NVARCHAR(MAX)),'')) LIKE @search`);
      });
    }

    // determine which columns to select
    let useCols = actualCols;
    if (colsParam) {
      const requested = colsParam.split(",").map((s) => s.trim()).filter(Boolean);
      // only keep valid actual columns (case-sensitive as returned from INFORMATION_SCHEMA)
      const valid = requested.filter((r) => actualCols.includes(r));
      if (valid.length) useCols = valid;
    }

    let sql = `SELECT ${useCols.map((c) => `[${c}]`).join(", ")} FROM dbo.dbmain_records_tb_maindata`;
    if (search && searchClauses.length) sql += ` WHERE (${searchClauses.join(" OR ")})`;
    if (safeSortBy) sql += ` ORDER BY [${safeSortBy}] ${sortOrder}`;

    // cap rows to avoid huge memory usage (safety)
    const MAX_ROWS = 200000;

    const reqDb = pool.request();
    if (search) reqDb.input("search", `%${search.toLowerCase()}%`);
    const result = await reqDb.query(sql);
    const rows = result.recordset || [];

    if (rows.length > MAX_ROWS) return res.status(413).json({ error: `Export too large (${rows.length} rows). Narrow your search.` });

    // Build CSV: header from selected useCols, rows accordingly
    const headers = useCols;
    const csvRows = rows.map((r) =>
      headers
        .map((h) => {
          const v = r[h] === null || r[h] === undefined ? "" : String(r[h]);
          return `"${v.replace(/"/g, '""')}"`;
        })
        .join(",")
    );
    const csv = [headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(","), ...csvRows].join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=records_export_${new Date().toISOString().slice(0,10)}.csv`
    );
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate export" });
  }
});

export default router;

