import { useState, useEffect, useMemo } from "react";
import {
  Table,
  Input,
  Space,
  Button,
  message,
  Typography,
  Select,
  Modal,
  Collapse,
  Progress,
  Tag,
  Descriptions,
  Tabs,
  Checkbox,
  Radio,
} from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import api from "../api/api";

const { Search } = Input;
const { Text } = Typography;

export default function Universe() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 25,
    total: 0,
  });
  const [dupCol, setDupCol] = useState("");
  const [dupModalVisible, setDupModalVisible] = useState(false);
  const [dupLoading, setDupLoading] = useState(false);
  const [dupGroups, setDupGroups] = useState([]);
  const [dupFiltered, setDupFiltered] = useState(false);
  const [originalTotal, setOriginalTotal] = useState(0);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportSelectedCols, setExportSelectedCols] = useState([]);
  const [exportMode, setExportMode] = useState("current"); // 'current' | 'all'
  const [columnFilter, setColumnFilter] = useState("");
  const [filename, setFilename] = useState(`records_export_${new Date().toISOString().slice(0,10)}`);

  const fetchData = async ({
    page = 1,
    pageSize = 25,
    searchTerm = search,
  } = {}) => {
    setLoading(true);
    try {
      const params = { page, pageSize };
      if (searchTerm) params.search = searchTerm;
      const res = await api.get("/records", { params });
      setData(res.data.data || []);
      setPagination((p) => ({
        ...p,
        current: page,
        pageSize,
        total: res.data.total || 0,
      }));
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || "Failed to load records");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData({ page: pagination.current, pageSize: pagination.pageSize });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Client-side filtering removed — server-side search is used
  const columns = useMemo(() => {
    if (!data || data.length === 0) {
      return [];
    }

    const sample = data[0];

    const normalize = (s) =>
      (s || "")
        .toString()
        .replace(/[_\s.]/g, "")
        .toLowerCase();
    const findKey = (candidates) => {
      if (!Array.isArray(candidates)) candidates = [candidates];
      for (const cand of candidates) {
        const n = normalize(cand);
        const found = Object.keys(sample).find((k) => normalize(k) === n);
        if (found) return found;
      }
      return null;
    };

    const key = (names) => findKey(names) || names[0];

    const cols = [];

    // 1. Serial No
    cols.push({
      title: "Serial No",
      key: "serial",
      dataIndex: key(["Serial No", "SerialNo", "Serial_No", "LogID"]),
      width: 100,
    });

    // 2. Proponent Name
    cols.push({
      title: "Proponent Name",
      key: "proponent",
      dataIndex: key(["Proponent Name", "ProponentName", "Name"]),
      width: 180,
    });

    // 3. Project Title
    cols.push({
      title: "Project Title",
      key: "title",
      dataIndex: key(["Project Title", "ProjectTitle", "Title"]),
      width: 200,
    });

    // 4. Project Type (merge with Other Project Type)
    const projKey = key(["Project Type", "ProjectType"]);
    const otherProjKey = key(["Other Project Type", "OtherProjectType"]);
    cols.push({
      title: "Project Type",
      key: "project_type",
      width: 160,
      render: (_, r) => (
        <div>
          <Tag color="cyan" style={{ marginRight: 8 }}>
            {r[projKey] || "-"}
          </Tag>
          {r[otherProjKey] ? (
            <div className="secondary">{r[otherProjKey]}</div>
          ) : null}
        </div>
      ),
    });

    // 5. Permit (Type, No, Process Source)
    const permitTypeKey = key(["Permit Type", "PermitType"]);
    const permitNoKey = key(["Permit Type No", "PermitTypeNo", "PermitNo"]);
    const permitSourceKey = key([
      "Permit Process Source",
      "PermitProcessSource",
      "PermitSource",
    ]);
    cols.push({
      title: "Permit",
      key: "permit",
      width: 200,
      render: (_, r) => (
        <div>
          <Tag color="blue" style={{ marginRight: 8 }}>
            {r[permitTypeKey] || "-"}
          </Tag>
          {r[permitNoKey] ? (
            <Tag color="geekblue" style={{ marginRight: 8 }}>
              {r[permitNoKey]}
            </Tag>
          ) : null}
          {r[permitSourceKey] ? (
            <div className="secondary">{r[permitSourceKey]}</div>
          ) : null}
        </div>
      ),
    });

    // 6. Permit Approved Date (Date Approved / Date Amended fallback)
    const dateApprovedKey = key(["Date Approved", "DateApproved"]);
    const dateAmendedKey = key(["Date Amended", "DateAmended"]);
    cols.push({
      title: "Permit Approved Date",
      key: "permit_date",
      width: 160,
      render: (_, r) => (
        <div>
          <div>{r[dateApprovedKey] || r[dateAmendedKey] || "-"}</div>
          {r[dateAmendedKey] &&
          r[dateApprovedKey] &&
          r[dateAmendedKey] !== r[dateApprovedKey] ? (
            <div style={{ color: "#999", fontSize: 12 }}>
              Amended: {r[dateAmendedKey]}
            </div>
          ) : null}
        </div>
      ),
    });

    // 7. Coordinates (Latitude + Longitude)
    const latKey = key(["Latitude", "Lat"]);
    const lngKey = key(["Longitude", "Lng", "Long"]);
    cols.push({
      title: "Coordinates",
      key: "coords",
      width: 160,
      render: (_, r) => (
        <Tag color="magenta" style={{ marginRight: 8 }}>
          {(r[latKey] || "") +
            (r[latKey] && r[lngKey] ? ", " : "") +
            (r[lngKey] || "")}
        </Tag>
      ),
    });

    // 8. Address (Province, City, Barangay, Street)
    const provKey = key(["Province"]);
    const cityKey = key(["City"]);
    const brgyKey = key(["Barangay", "Baranga", "Brgy"]);
    const streetKey = key(["Street"]);
    cols.push({
      title: "Address",
      key: "address",
      width: 260,
      render: (_, r) => (
        <div style={{ fontSize: 12 }}>
          <div style={{ lineHeight: 1.4 }}>
            {[r[streetKey], r[brgyKey], r[cityKey], r[provKey]]
              .filter(Boolean)
              .join(", ")}
          </div>
        </div>
      ),
    });

    // Mailing Address (separate)
    const mailKey = key(["Mailing Address", "MailingAddress"]);
    cols.push({
      title: "Mailing Address",
      key: "mail",
      dataIndex: mailKey,
      width: 150,
    });

    // Remarks
    const remarksKey = key(["Remarks"]);
    cols.push({
      title: "Remarks",
      key: "remarks",
      dataIndex: remarksKey,
      width: 100,
    });

    // Attach Files + File Path
    const attachKey = key(["Attach Files", "AttachFiles", "Attachments"]);
    const filePathKey = key(["File Path", "FilePath", "File_Path"]);
    cols.push({
      title: "Files",
      key: "files",
      width: 400,
      render: (_, r) => (
        <div>
          {r[attachKey] ? (
            <Tag color="green" style={{ marginRight: 8 }}>
              {r[attachKey]}
            </Tag>
          ) : null}
          {r[filePathKey] ? (
            <div className="secondary">
              <a href={r[filePathKey]} target="_blank" rel="noreferrer">
                {r[filePathKey]}
              </a>
            </div>
          ) : null}
        </div>
      ),
    });

    // Date Uploaded + Uploaded by -> Uploader Details (merged with File Class)
    const dateUploadedKey = key(["Date Uploaded", "DateUploaded"]);
    const uploadedByKey = key(["Uploaded by", "UploadedBy", "Uploaded_by"]);
    const fileClassKey = key(["File Class", "FileClass"]);
    cols.push({
      title: "Uploader Details",
      key: "uploader",
      width: 200,
      render: (_, r) => (
        <div>
          <div className="uploader-name">{r[uploadedByKey] || "-"}</div>
          <div className="secondary">
            {r[dateUploadedKey] || ""}
            {r[fileClassKey] ? (
              <span style={{ marginLeft: 8 }}>
                <Tag color="gold">{r[fileClassKey]}</Tag>
              </span>
            ) : null}
          </div>
        </div>
      ),
    });

    // add Action column at end
    cols.push({
      title: "Action",
      key: "actions",
      width: 100,
      fixed: "right",
      render: (_, r) => (
        <Button
          size="small"
          type="primary"
          onClick={() => {
            setSelectedRow(r);
            setDetailModalVisible(true);
          }}
        >
          View
        </Button>
      ),
    });

    return cols;
  }, [data]);

  // list of column keys/titles for duplicate selection
  const columnOptions = useMemo(() => {
    return columns.map((c) => ({ label: c.title || c.key, value: c.key }));
  }, [columns]);

  useEffect(() => {
    if (!dupCol && columnOptions.length) {
      // try to default to a Permit-like column if present
      const found = columnOptions.find(
        (o) => /permit/i.test(o.label) || /permit/i.test(o.value)
      );
      setDupCol(found ? found.value : columnOptions[0].value);
    }
    // initialize export selected columns to all available
    setExportSelectedCols(columnOptions.map((c) => c.value));
  }, [columnOptions, dupCol]);

  // Helper to find a matching key in an object using normalized comparison
  const normalize = (s) =>
    (s || "")
      .toString()
      .replace(/[_\s.]/g, "")
      .toLowerCase();
  const findKeyInRow = (row, candidates) => {
    if (!row || !candidates) return null;
    if (!Array.isArray(candidates)) candidates = [candidates];
    const keys = Object.keys(row || {});
    for (const cand of candidates) {
      const n = normalize(cand);
      const found = keys.find((k) => normalize(k) === n);
      if (found) return found;
    }
    // fallback: try to find any key that contains candidate tokens
    for (const cand of candidates) {
      const token = normalize(cand);
      const found = keys.find((k) => normalize(k).includes(token));
      if (found) return found;
    }
    return null;
  };

  // Helper to produce a simple export-friendly string for a column key
  const getExportValue = (colKey, row) => {
    if (!row) return "";
    // if column directly maps to a row property
    if (row[colKey] !== undefined) return row[colKey];

    // handle known composite keys
    const get = (cands) => {
      const k = findKeyInRow(row, cands);
      return k ? row[k] : "";
    };

    switch (colKey) {
      case "serial":
        return get(["Serial No", "SerialNo", "Serial_No", "LogID"]);
      case "proponent":
        return get(["Proponent Name", "ProponentName", "Name"]);
      case "title":
        return get(["Project Title", "ProjectTitle", "Title"]);
      case "project_type": {
        const a = get(["Project Type", "ProjectType"]);
        const b = get(["Other Project Type", "OtherProjectType"]);
        return a + (b ? ` (${b})` : "");
      }
      case "permit": {
        const a = get(["Permit Type", "PermitType"]);
        const b = get(["Permit Type No", "PermitTypeNo", "PermitNo"]);
        const c = get([
          "Permit Process Source",
          "PermitProcessSource",
          "PermitSource",
        ]);
        return [a, b, c].filter(Boolean).join(" | ");
      }
      case "permit_date":
        return (
          get(["Date Approved", "DateApproved"]) ||
          get(["Date Amended", "DateAmended"])
        );
      case "coords":
        return [get(["Latitude", "Lat"]), get(["Longitude", "Lng", "Long"])]
          .filter(Boolean)
          .join(", ");
      case "address":
        return [
          get(["Street"]),
          get(["Barangay", "Baranga", "Brgy"]),
          get(["City"]),
          get(["Province"]),
        ]
          .filter(Boolean)
          .join(", ");
      case "mail":
        return get(["Mailing Address", "MailingAddress"]);
      case "remarks":
        return get(["Remarks"]);
      case "files":
        return [
          get(["Attach Files", "AttachFiles", "Attachments"]),
          get(["File Path", "FilePath", "File_Path"]),
        ]
          .filter(Boolean)
          .join("; ");
      case "uploader":
        return [
          get(["Uploaded by", "UploadedBy", "Uploaded_by"]),
          get(["Date Uploaded", "DateUploaded"]),
          get(["File Class", "FileClass"]),
        ]
          .filter(Boolean)
          .join(" | ");
      case "logid":
        return get(["LogID", "ID"]);
      default:
        // try to match a row key by normalized comparison
        const found = Object.keys(row).find(
          (k) => normalize(k) === normalize(colKey)
        );
        return found ? row[found] : "";
    }
  };

  // Map a front-end column key to one or more actual row property names (DB column names)
  const colsForExportKey = (colKey, sampleRow) => {
    if (!sampleRow) return [];
    const get = (cands) => {
      const k = findKeyInRow(sampleRow, cands);
      return k ? [k] : [];
    };

    switch (colKey) {
      case "serial":
        return get(["Serial No", "SerialNo", "Serial_No", "LogID"]);
      case "proponent":
        return get(["Proponent Name", "ProponentName", "Name"]);
      case "title":
        return get(["Project Title", "ProjectTitle", "Title"]);
      case "project_type": {
        return [
          ...get(["Project Type", "ProjectType"]),
          ...get(["Other Project Type", "OtherProjectType"]),
        ];
      }
      case "permit":
        return [
          ...get(["Permit Type", "PermitType"]),
          ...get(["Permit Type No", "PermitTypeNo", "PermitNo"]),
          ...get(["Permit Process Source", "PermitProcessSource", "PermitSource"]),
        ];
      case "permit_date":
        return [...get(["Date Approved", "DateApproved"]), ...get(["Date Amended", "DateAmended"])];
      case "coords":
        return [...get(["Latitude", "Lat"]), ...get(["Longitude", "Lng", "Long"])];
      case "address":
        return [...get(["Street"]), ...get(["Barangay", "Baranga", "Brgy"]), ...get(["City"]), ...get(["Province"])];
      case "mail":
        return get(["Mailing Address", "MailingAddress"]);
      case "remarks":
        return get(["Remarks"]);
      case "files":
        return [...get(["Attach Files", "AttachFiles", "Attachments"]), ...get(["File Path", "FilePath", "File_Path"])];
      case "uploader":
        return [...get(["Uploaded by", "UploadedBy", "Uploaded_by"]), ...get(["Date Uploaded", "DateUploaded"]), ...get(["File Class", "FileClass"])];
      default:
        // try direct match by normalized name
        const found = Object.keys(sampleRow).find((k) => normalize(k) === normalize(colKey));
        return found ? [found] : [];
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <style>{`
    .universe-table .ant-table-cell{font-size:12px; white-space: normal; padding: 8px 12px;}
    .universe-table .ant-table-thead>tr>th{font-size:12px; white-space: normal;}
    .universe-table .ant-table-thead>tr>th .ant-table-cell{white-space: normal;}
    .universe-table .ant-tag{ margin-right: 8px; margin-bottom: 6px; display: inline-block; white-space: normal; max-width: 100%; word-break: break-word; padding: 0 6px; }
    .universe-table .uploader-name{ font-weight:600; margin-bottom:4px; }
    .universe-table .secondary{ color:#666; font-size:12px; margin-top:2px; }
    `}</style>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 12,
        }}
      >
        <Search
          placeholder="Search records"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onSearch={(val) => {
            setSearch(val);
            // reset to first page when searching
            fetchData({
              page: 1,
              pageSize: pagination.pageSize,
              searchTerm: val,
            });
          }}
          enterButton
          allowClear
          style={{ width: 420 }}
        />
        <Button icon={<ReloadOutlined />} onClick={fetchData}>
          Reload
        </Button>
        <Select
          style={{ width: 260 }}
          options={columnOptions}
          value={dupCol}
          onChange={(v) => setDupCol(v)}
          placeholder="Select column for duplicates"
          showSearch
          optionFilterProp="label"
        />
        {!dupFiltered ? (
          <Button
            onClick={async () => {
              if (!dupCol) return message.warn("Choose a column first");
              setDupLoading(true);
              try {
                const res = await api.get("/records/duplicates", {
                  params: { col: dupCol },
                });
                const groups = res.data.groups || [];
                setDupGroups(groups);
                // store original total before filtering
                setOriginalTotal((ot) => ot || pagination.total || 0);
                // Flatten rows from all groups into the main table
                const flat = groups.reduce(
                  (acc, g) => acc.concat(g.rows || []),
                  []
                );
                setData(flat);
                setPagination((p) => ({
                  ...p,
                  current: 1,
                  total: flat.length,
                }));
                setDupFiltered(true);
                setDupModalVisible(false);
              } catch (err) {
                console.error(err);
                message.error(
                  err.response?.data?.error || "Failed to fetch duplicates"
                );
              } finally {
                setDupLoading(false);
              }
            }}
            loading={dupLoading}
          >
            Find Duplicates
          </Button>
        ) : (
          <Button
            onClick={async () => {
              // clear duplicate filter and reload paginated data
              setDupFiltered(false);
              setDupGroups([]);
              // restore total to original if available
              setPagination((p) => ({ ...p, total: originalTotal || p.total }));
              await fetchData({ page: 1, pageSize: pagination.pageSize });
            }}
          >
            Clear Duplicates
          </Button>
        )}
        {/* Duplicate progress indicator */}
        {(dupFiltered || dupGroups.length > 0) && (
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Progress
              percent={
                originalTotal > 0
                  ? Math.round(
                      (dupGroups.reduce((acc, g) => acc + (g.count || 0), 0) /
                        originalTotal) *
                        100
                    )
                  : 100
              }
              size="small"
              strokeWidth={8}
              style={{ width: 200 }}
            />
            <Text type="secondary">
              Duplicates:{" "}
              {dupGroups.reduce((acc, g) => acc + (g.count || 0), 0)}
            </Text>
          </div>
        )}
        <div style={{ marginLeft: 12 }}>
          <Button onClick={() => setExportModalVisible(true)}>
            Export to Excel
          </Button>
        </div>
        {/* place total on the right */}
        <div style={{ marginLeft: "auto" }}>
          <Text type="secondary">{pagination.total} records</Text>
        </div>
      </div>

      {/* Export modal */}
      <Modal
        title="Export to Excel"
        open={exportModalVisible}
        okText={exportMode === "current" ? "Export Page" : "Export All"}
        onCancel={() => setExportModalVisible(false)}
        onOk={async () => {
          const selected = exportSelectedCols.length
            ? exportSelectedCols
            : columnOptions.map((c) => c.value);
          // client-side export (current page)
          if (exportMode === "current") {
            const headers = selected.map(
              (k) => columnOptions.find((c) => c.value === k)?.label || k
            );
            const rows = data.map((row) =>
              selected
                .map((k) => {
                  const v = getExportValue(k, row);
                  const s = v === null || v === undefined ? "" : String(v);
                  return `"${s.replace(/"/g, '""')}"`;
                })
                .join(",")
            );
            const csv = [
              headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(","),
              ...rows,
            ].join("\n");
            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${filename || `records_export_${new Date().toISOString().slice(0,10)}`}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setExportModalVisible(false);
            // save export history (non-blocking)
            (async () => {
              try {
                const user = (() => { try { return JSON.parse(localStorage.getItem('user')||'null'); } catch(e){return null;} })();
                const sample = data[0];
                const serverCols = selected.map((k)=> colsForExportKey(k, sample)).flat().filter(Boolean);
                await api.post('/records/export/history', {
                  filename: `${filename || `records_export_${new Date().toISOString().slice(0,10)}`}.csv`,
                  cols: serverCols.join(','),
                  exported_by: user?.email || user?.name || null,
                  row_count: data.length,
                  search: search || null,
                });
              } catch (e) {
                // ignore history errors
                console.warn('Failed to save export history', e);
              }
            })();
            return;
          }

          // server-side export (all matching rows) — send selected columns
          try {
            const params = {};
            if (search) params.search = search;
            if (selected && selected.length && data && data.length) {
              // map front-end keys to DB column names using sample row
              const sample = data[0];
              const serverCols = selected
                .map((k) => colsForExportKey(k, sample))
                .flat()
                .filter(Boolean);
              if (serverCols.length) params.cols = Array.from(new Set(serverCols)).join(",");
            }
            const resp = await api.get("/records/export", {
              params,
              responseType: "blob",
            });
            const blob = new Blob([resp.data], { type: resp.headers["content-type"] || "text/csv" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${filename || `records_export_${new Date().toISOString().slice(0,10)}`}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setExportModalVisible(false);
            // save export history (server-side export)
            (async () => {
              try {
                const user = (() => { try { return JSON.parse(localStorage.getItem('user')||'null'); } catch(e){return null;} })();
                await api.post('/records/export/history', {
                  filename: `${filename || `records_export_${new Date().toISOString().slice(0,10)}`}.csv`,
                  cols: params.cols || null,
                  exported_by: user?.email || user?.name || null,
                  row_count: null,
                  search: search || null,
                });
              } catch (e) {
                console.warn('Failed to save export history', e);
              }
            })();
          } catch (err) {
            console.error(err);
            message.error(err.response?.data?.error || "Server export failed");
          }
        }}
        width={760}
      >
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ marginBottom: 8, fontWeight: 600 }}>Export options</div>
            <Radio.Group value={exportMode} onChange={(e) => setExportMode(e.target.value)} style={{ marginBottom: 8 }}>
              <Radio value="current">Current page (client-side)</Radio>
              <Radio value="all">All matching rows (server-side)</Radio>
            </Radio.Group>

            <div style={{ marginTop: 8, marginBottom: 8 }}>
              <Input
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="Filename (without extension)"
                suffix={".csv"}
              />
            </div>

            <div style={{ marginTop: 6, marginBottom: 6, fontWeight: 600 }}>Columns</div>
            <Input
              placeholder="Filter columns"
              value={columnFilter}
              onChange={(e) => setColumnFilter(e.target.value)}
              size="small"
              style={{ marginBottom: 8 }}
            />
            <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <a onClick={() => setExportSelectedCols(columnOptions.map((c) => c.value))}>Select all</a>
              <a onClick={() => setExportSelectedCols([])}>Clear</a>
              <div style={{ marginLeft: "auto", color: "#888", fontSize: 12 }}>
                {columnOptions.length} columns
              </div>
            </div>

            <div style={{ maxHeight: 320, overflow: "auto", paddingRight: 8 }}>
              <Checkbox.Group
                options={columnOptions
                  .filter((c) => c.label.toLowerCase().includes(columnFilter.toLowerCase()))
                  .map((c) => ({ label: c.label, value: c.value }))}
                value={exportSelectedCols}
                onChange={(v) => setExportSelectedCols(v)}
              />
            </div>
          </div>

          <div style={{ width: 420, borderLeft: "1px solid #f0f0f0", paddingLeft: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Preview</div>
            <div style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>
              {exportMode === "all"
                ? "Server will generate CSV of all matching rows. Preview shows first few rows of current page."
                : "Preview shows CSV output for current page with selected columns."}
            </div>
            <div style={{ maxHeight: 360, overflow: "auto", background: "#fff", border: "1px solid #f5f5f5", padding: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr>
                    {(exportSelectedCols.length ? columnOptions.filter((c) => exportSelectedCols.includes(c.value)) : columnOptions)
                      .slice(0, 12)
                      .map((c) => (
                        <th key={c.value} style={{ textAlign: "left", padding: 6, borderBottom: "1px solid #eee" }}>{c.label}</th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {data.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      {(exportSelectedCols.length ? columnOptions.filter((c) => exportSelectedCols.includes(c.value)) : columnOptions)
                        .slice(0, 12)
                        .map((c) => (
                          <td key={c.value} style={{ padding: 6, borderBottom: "1px solid #f7f7f7" }}>{String(getExportValue(c.value, r) ?? "")}</td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Modal>

      <div style={{ flex: 1 }}>
        <Table
          rowKey={(r) => r.RecordID || r.RecordId || r.ID || JSON.stringify(r)}
          className="universe-table"
          columns={columns}
          dataSource={data}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: [10, 25, 50, 100].map(String),
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total}`,
            onChange: (page, pageSize) => {
              fetchData({ page, pageSize, searchTerm: search });
            },
          }}
          scroll={{ y: 1000, x: "100%" }}
          bordered
          size="small"
        />
      </div>
      {/* Detail modal with Tabs */}
      <Modal
        title="Record Details"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={null}
        width={900}
      >
        {selectedRow ? (
          <Tabs defaultActiveKey="details">
            <Tabs.TabPane tab="Details" key="details">
              <Descriptions column={1} bordered size="small">
                {Object.keys(selectedRow).map((k) => (
                  <Descriptions.Item key={k} label={k}>
                    {String(selectedRow[k] ?? "")}
                  </Descriptions.Item>
                ))}
              </Descriptions>
            </Tabs.TabPane>
            <Tabs.TabPane tab="Files" key="files">
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {(() => {
                  const attachKey = findKeyInRow(selectedRow, [
                    "Attach Files",
                    "AttachFiles",
                    "Attachments",
                  ]);
                  const pathKey = findKeyInRow(selectedRow, [
                    "File Path",
                    "FilePath",
                    "File_Path",
                    "Path",
                  ]);
                  return (
                    <>
                      {attachKey && selectedRow[attachKey] ? (
                        <Tag color="green">{selectedRow[attachKey]}</Tag>
                      ) : null}
                      {pathKey && selectedRow[pathKey] ? (
                        <a
                          href={selectedRow[pathKey]}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {selectedRow[pathKey]}
                        </a>
                      ) : null}
                    </>
                  );
                })()}
              </div>
            </Tabs.TabPane>
            <Tabs.TabPane tab="Raw JSON" key="raw">
              <pre style={{ maxHeight: 420, overflow: "auto" }}>
                {JSON.stringify(selectedRow, null, 2)}
              </pre>
            </Tabs.TabPane>
          </Tabs>
        ) : null}
      </Modal>
    </div>
  );
}
