import { Form, Input, Button, message } from "antd";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import api from "../api/api";

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const res = await api.post("/auth/login", values);

      // Save token
      localStorage.setItem("token", res.data.token);

      // Save user info so dashboard can display the real name
      // Assuming your backend returns user object like { name, email, id, ... }
      localStorage.setItem("user", JSON.stringify(res.data.user));

      message.success("Login successful!");
      navigate("/dashboard");
    } catch (err) {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
      const fallbackMessage = !err.response
        ? `Cannot reach backend at ${backendUrl}`
        : err.response?.data?.message || "Login failed";
      message.error(fallbackMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: "100px auto" }}>
      <h2>ERMS Login</h2>
      <Form onFinish={onFinish}>
        <Form.Item
          name="username"
          rules={[{ required: true, message: "Please input your username!" }]}
        >
          <Input placeholder="Username" />
        </Form.Item>

        <Form.Item
          name="password"
          rules={[{ required: true, message: "Please input your password!" }]}
        >
          <Input.Password placeholder="Password" />
        </Form.Item>

        <Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>
            {loading ? "Logging in..." : "Login"}
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
}
