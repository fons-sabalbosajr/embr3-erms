import { useEffect, useState } from "react";
import { Table, Button, message, Typography } from "antd";
import api from "../api/api";

const { Text } = Typography;

export default function SettingsExportHistory() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetch = async () => {
    setLoading(true);
    try {
      const res = await api.get("/records/export/history", { params: { limit: 500 } });
      setData(res.data.data || []);
    } catch (err) {
      console.error(err);
      message.error("Failed to load export history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetch(); }, []);

  const cols = [
    { title: "ID", dataIndex: "id", key: "id", width: 80 },
    { title: "Filename", dataIndex: "filename", key: "filename" },
    { title: "Columns", dataIndex: "cols", key: "cols", render: (c) => <Text code>{String(c || "")}</Text> },
    { title: "Exported By", dataIndex: "exported_by", key: "exported_by", width: 160 },
    { title: "Rows", dataIndex: "row_count", key: "row_count", width: 100 },
    { title: "When", dataIndex: "exported_at", key: "exported_at", width: 180 },
    { title: "Search", dataIndex: "search", key: "search", render: (s) => String(s || "") },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <h3>Export History</h3>
        <div>
          <Button onClick={fetch} style={{ marginRight: 8 }}>Reload</Button>
        </div>
      </div>
      <Table
        columns={cols}
        dataSource={data}
        rowKey={(r) => r.id}
        loading={loading}
        pagination={{ pageSize: 25 }}
      />
    </div>
  );
}
