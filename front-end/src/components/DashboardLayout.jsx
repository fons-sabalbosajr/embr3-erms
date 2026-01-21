import { Layout, Menu, Dropdown, Button } from "antd";
import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, Outlet } from "react-router-dom";
import { DashboardOutlined, SettingOutlined, DownOutlined, GlobalOutlined } from "@ant-design/icons";

const { Header, Sider, Content } = Layout;

export default function DashboardLayout({ user: propUser }) {
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState({ name: "User" });
  const navigate = useNavigate();
  const location = useLocation();

  // Determine selected menu key
  const selectedKey = location.pathname === "/dashboard"
    ? "dashboard"
    : location.pathname === "/universe"
    ? "universe"
    : location.pathname.startsWith("/settings")
    ? "settings:account"
    : null;

  const openKeys = location.pathname.startsWith("/settings") ? ["settings"] : [];

  // Load user from prop or localStorage
  useEffect(() => {
    if (propUser) {<div className="
      "></div>
      setUser(propUser);
    } else {
      const storedUser = localStorage.getItem("user");
      if (storedUser && storedUser !== "undefined") {
        try {
          setUser(JSON.parse(storedUser));
        } catch (e) {
          console.error("Failed to parse user:", e);
        }
      }
    }
  }, [propUser]);

  const formatDisplayName = (u) => {
    if (!u) return "User";
    if (u.name) return u.name;
    const email = u.email || u.username;
    if (email && typeof email === "string") {
      const local = email.split("@")[0];
      return local.replace(/[._\-]/g, " ").split(" ")
        .map((s) => s ? s[0].toUpperCase() + s.slice(1) : "")
        .join(" ");
    }
    return "User";
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const menuItems = [
    {
      key: "1",
      label: "Logout",
      onClick: handleLogout,
    },
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed}>
        <div style={{ color: "white", padding: 16, textAlign: "center" }}>ERMS</div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selectedKey ? [selectedKey] : []}
          defaultOpenKeys={openKeys}
          items={[
            {
              key: "dashboard",
              icon: <DashboardOutlined />,
              label: <Link to="/dashboard">Dashboard</Link>,
            },
            {
              key: "universe",
              icon: <GlobalOutlined />,
              label: <Link to="/universe">Universe</Link>,
            },
            {
              key: "settings",
              icon: <SettingOutlined />,
              label: "Settings",
              children: [
                {
                  key: "settings:account",
                  label: <Link to="/settings/account">Account Settings</Link>,
                },
                {
                  key: "settings:exports",
                  label: <Link to="/settings/exports">Export History</Link>,
                },
              ],
            },
          ]}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: "#fff",
            padding: "0 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h3>Welcome, {formatDisplayName(user)}</h3>
          <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
            <Button type="text" onClick={(e) => e.preventDefault()}>
              Options <DownOutlined />
            </Button>
          </Dropdown>
        </Header>
        <Content style={{ margin: 16, padding: 16, background: "#fff", minHeight: 360 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
