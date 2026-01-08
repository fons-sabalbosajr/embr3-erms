import {
  Table,
  Button,
  Form,
  Input,
  message,
  Spin,
  Avatar,
  Typography,
} from "antd";
import { useState, useEffect } from "react";
import EmployeeModal from "./SettingsAccountModal";
import api from "../api/api";

const { Text } = Typography;

export default function SettingsAccount() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [form] = Form.useForm();

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await api.get("/employees");
      setData(res.data);
    } catch (err) {
      message.error(err.response?.data?.message || "Failed to load employees");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const readFileAsBase64 = (file) =>
    new Promise((resolve, reject) => {
      if (!(file instanceof Blob)) return reject(new Error("Invalid file type"));
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    const handleSubmit = async (values, activeTab, photoChanged) => {
    setSubmitting(true);
    try {
      const payload = { ...values };

      if (!photoChanged) {
        delete payload.Photo;
      } else if (payload.Photo && payload.Photo.length > 0) {
        const fileObj = payload.Photo[0].originFileObj;
        payload.Photo = await readFileAsBase64(fileObj);
      }

      if (editingEmployee) {
        const url =
          activeTab === "profile"
            ? `/employees/profile/${editingEmployee.User_ID}`
            : `/employees/credentials/${editingEmployee.User_ID}`;
        await api.put(url, payload);
        message.success(
          activeTab === "profile"
            ? "Profile updated successfully"
            : "Credentials updated successfully"
        );
      } else {
        await api.post("/employees", payload);
        message.success("Employee added successfully");
      }

      setModalOpen(false);
      setEditingEmployee(null);
      form.resetFields();
      fetchEmployees();
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || "Operation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (record, tab = "profile") => {
    setEditingEmployee(record);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const columns = [
    {
      title: "Photo",
      dataIndex: "Photo",
      key: "Photo",
      render: (src, record) => (
        <Avatar
          src={src ? `data:image/png;base64,${src}` : undefined}
          size={48}
          style={{ cursor: "pointer" }}
          onClick={() => openEditModal(record, "profile")}
        />
      ),
      width: 80,
      align: "center",
    },
    {
      title: "Employee",
      key: "Employee",
      render: (_, record) => (
        <div>
          <Text strong>{record.Name || "N/A"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {`ID: ${record.ID_Number || "N/A"} | ${record.Position || "N/A"}`}
          </Text>
        </div>
      ),
      width: 220,
    },
    {
      title: "Designation",
      dataIndex: "Designation",
      key: "Designation",
      render: (text) => text || "N/A",
      width: 150,
    },
    {
      title: "Account",
      key: "Account",
      render: (_, record) => (
        <div>
          <Text strong>{record.Username || "N/A"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.Role || "N/A"}
          </Text>
        </div>
      ),
      width: 180,
    },
    {
      title: "Contact / System",
      key: "ContactSystem",
      render: (_, record) => (
        <div>
          <Text>{record.Sub_System || "N/A"}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {record.Email_Address || "N/A"}
          </Text>
        </div>
      ),
      width: 250,
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          onClick={() => openEditModal(record)}
        >
          Edit
        </Button>
      ),
      width: 80,
      align: "center",
    },
  ];

  return (
    <>
      <h2 style={{ marginBottom: 16 }}>Account Management</h2>
      <Button
        type="primary"
        onClick={() => setModalOpen(true)}
        style={{ marginBottom: 16 }}
      >
        Add Employee
      </Button>

      {loading ? (
        <Spin size="large" style={{ display: "block", margin: "40px auto" }} />
      ) : (
        <Table
          columns={columns}
          dataSource={data}
          rowKey="User_ID"
          bordered
          pagination={{ pageSize: 10 }}
          scroll={{ x: "max-content" }}
          style={{ background: "#fff" }}
        />
      )}

      <EmployeeModal
        visible={modalOpen}
        editingEmployee={editingEmployee}
        onCancel={() => {
          setModalOpen(false);
          setEditingEmployee(null);
        }}
        onSubmit={handleSubmit}
        submitting={submitting}
      />
    </>
  );
}
