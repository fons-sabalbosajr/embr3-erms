import { useEffect, useMemo, useState } from "react";
import { Row, Col, Card, Statistic, Table, Tag, Space, Spin, Button } from "antd";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import api from "../api/api";

function normalizeKey(s){ return (s||"").toString().replace(/[_\s.]/g,'').toLowerCase(); }

export default function Dashboard(){
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchRecords = async () => {
    setLoading(true);
    try{
      // fetch a large sample to compute stats
      const res = await api.get('/records', { params: { page:1, pageSize:500 } });
      const data = res.data.data || [];
      setRows(data);
      setTotal(res.data.total || data.length);
      setLastUpdated(new Date().toISOString());
    }catch(e){
      console.error(e);
    }finally{ setLoading(false); }
  };

  useEffect(()=>{
    setLoading(true);
    const baseApi = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000/api';
    const base = baseApi.replace(/\/api\/?$/,'');
    const sseUrl = `${base}/api/records/stream`;
    const es = new EventSource(sseUrl);
    es.addEventListener('records', (e) => {
      try{
        const payload = JSON.parse(e.data);
        setRows(payload.data || []);
        setTotal(payload.total || (payload.data||[]).length);
        setLastUpdated(payload.ts || new Date().toISOString());
      }catch(err){ console.error('Failed to parse SSE payload', err); }
      setLoading(false);
    });
    es.onerror = (err) => { console.error('SSE error', err); setLoading(false); };
    // cleanup
    return () => { try { es.close(); } catch(e){} };
  }, []);

  const stats = useMemo(()=>{
    const out = { byPermit: {}, uploadsByDay: {} };
    rows.forEach(r=>{
      // find permit type key
      const permitKey = Object.keys(r).find(k=>/permit/i.test(k));
      const p = permitKey ? (r[permitKey]||'') : '';
      const pp = (p||'').toString()||'Unknown';
      out.byPermit[pp] = (out.byPermit[pp]||0)+1;

      // date uploaded
      const dateKey = Object.keys(r).find(k=>/dateuploaded|dateuploadedon|uploadeddate|dateapproved/i.test(k));
      const dval = dateKey ? r[dateKey] : null;
      const day = dval ? new Date(dval).toISOString().slice(0,10) : 'unknown';
      out.uploadsByDay[day] = (out.uploadsByDay[day]||0)+1;
    });
    return out;
  }, [rows]);

  const permitData = useMemo(()=>{
    const colors = ["#1890ff","#52c41a","#fa8c16","#f5222d","#722ed1","#13c2c2"];
    const arr = Object.keys(stats.byPermit).map((k,i)=>({ name: k, value: stats.byPermit[k], color: colors[i%colors.length] }));
    return arr.sort((a,b)=>b.value-a.value);
  }, [stats]);

  const linePoints = useMemo(()=>{
    // last 14 days timeline with zeros for missing days
    const days = 14;
    const arr = [];
    for(let i=days-1;i>=0;i--){
      const d = new Date();
      d.setDate(d.getDate()-i);
      const key = d.toISOString().slice(0,10);
      arr.push({ label: key, value: stats.uploadsByDay[key] || 0 });
    }
    return arr;
  }, [stats]);

  const recentFiles = useMemo(()=>{
    // find attach/path keys and return full objects
    const out = rows
      .map((r)=>{
        const attachKey = Object.keys(r).find(k=>/attach|attachments|files/i.test(k));
        const pathKey = Object.keys(r).find(k=>/filepath|path|file_path/i.test(k));
        const uploaderKey = Object.keys(r).find(k=>/uploadedby|uploaded_by|uploadedbyname/i.test(k));
        const dateKey = Object.keys(r).find(k=>/dateuploaded|dateapproved|datecreated/i.test(k));
        return {
          _row: r,
          fileLabel: attachKey ? r[attachKey] : null,
          filePath: pathKey ? r[pathKey] : null,
          uploadedBy: uploaderKey ? r[uploaderKey] : null,
          date: dateKey ? r[dateKey] : null,
        };
      })
      .filter(x=>x.fileLabel||x.filePath)
      .slice(0,20);
    return out;
  }, [rows]);

  const tableCols = [
    { title: 'File', dataIndex: 'fileLabel', key: 'file', render: (_, r)=> (
        <div>
          {r.fileLabel ? <Tag color="green">{r.fileLabel}</Tag> : null}
          {r.filePath ? <div style={{fontSize:12, marginTop:4}}><a href={r.filePath} target="_blank" rel="noreferrer">{r.filePath}</a></div> : null}
        </div>
      ),
      responsive: ['xs','sm','md','lg']
    },
    { title: 'Uploaded By', dataIndex: 'uploadedBy', key: 'uploader', render: v => v ? <Tag color="blue">{v}</Tag> : '-', responsive:['sm','md','lg'] },
    { title: 'Date', dataIndex: 'date', key: 'date', render: v => v ? new Date(v).toLocaleString() : '-', responsive:['xs','sm','md','lg'] },
  ];

  return (
    <div>
      <Row gutter={[16,16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="Total Records" value={total} /></Card></Col>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="Sample Rows" value={rows.length} /></Card></Col>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="Last Update" value={lastUpdated? new Date(lastUpdated).toLocaleTimeString() : '—'} /></Card></Col>
        <Col xs={24} sm={12} md={6}><Card><Statistic title="Recent Files" value={recentFiles.length} /></Card></Col>
      </Row>

      <Row gutter={[16,16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={10}>
          <Card title="Permit Type Distribution" style={{ minHeight: 220 }}>
            <div style={{ display:'flex', gap:12, alignItems:'center', flexWrap:'wrap' }}>
              <div style={{ width:140, height:140 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={permitData} dataKey="value" nameKey="name" innerRadius={30} outerRadius={60} paddingAngle={2}>
                      {permitData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ minWidth: 120 }}>
                {permitData.map((p,i)=> (
                  <div key={p.name} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
                    <div style={{ width:12, height:12, background:p.color }} />
                    <div style={{ fontSize:13 }}>{p.name}</div>
                    <div style={{ marginLeft:'auto', color:'#666' }}>{p.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="Uploads (recent 14 days)" style={{ minHeight: 220 }}>
            <div style={{ display:'flex', flexDirection:'column', alignItems:'stretch', height: 200 }}>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={linePoints} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickFormatter={(t)=>t.slice(5)} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#1890ff" strokeWidth={2} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
              <div style={{ color:'#666', fontSize:12, marginTop:8 }}>Showing uploads per day (last 14 days)</div>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16,16]}
      >
        <Col xs={24} lg={16}>
          <Card title="Recent Uploaded Files (real-time)" extra={<Space><Button onClick={fetchRecords}>Refresh</Button><Spin spinning={loading} /></Space>}>
            <Table dataSource={recentFiles} columns={tableCols} rowKey={(r,i)=>r._row?.RecordID||r._row?.RecordId||i} pagination={{ pageSize: 10 }} scroll={{ x: 600 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Quick Stats">
            <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
              {Object.keys(stats.byPermit).slice(0,12).map((k,i)=> (
                <Tag key={k} color={permitData[i]?.color || 'default'}>{k}: {stats.byPermit[k]}</Tag>
              ))}
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

