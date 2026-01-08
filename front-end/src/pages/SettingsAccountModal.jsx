import { Form, Input, Button, Upload, Tabs, Modal, message } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useState, useEffect } from "react";

const { TabPane } = Tabs;

export default function EmployeeModal({
  visible,
  editingEmployee,
  onCancel,
  onSubmit,
  submitting = false,
}) {
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState("profile");
  const [photoChanged, setPhotoChanged] = useState(false);

  useEffect(() => {
    if (editingEmployee) {
      form.setFieldsValue({
        ...editingEmployee,
        Photo: undefined, // prevent auto-resubmit of existing photo
      });
      setActiveTab("profile");
    } else {
      form.resetFields();
    }
    setPhotoChanged(false); // reset state whenever modal opens/closes
  }, [editingEmployee, form]);

  const handleFinish = (values) => {
    // Only pass Photo if it was changed
    onSubmit(values, activeTab, photoChanged);
  };

  return (
    <Modal
      title={editingEmployee ? "Edit Employee" : "Add Employee"}
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={650}
      destroyOnHidden
    >
      {editingEmployee ? (
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab="Profile" key="profile">
            <Form form={form} layout="vertical" onFinish={handleFinish}>
              {/* Show current photo if exists */}
              {editingEmployee.Photo && !photoChanged && (
                <div style={{ textAlign: "center", marginBottom: 16 }}>
                  <img
                    src={`data:image/png;base64,${editingEmployee.Photo}`}
                    alt="Current"
                    style={{
                      maxHeight: 160,
                      borderRadius: 6,
                      border: "1px solid #eaeaea",
                    }}
                  />
                </div>
              )}

              <Form.Item
                name="Name"
                label="Full Name"
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>

              <Form.Item name="Designation" label="Designation">
                <Input />
              </Form.Item>

              <Form.Item name="Position" label="Position">
                <Input />
              </Form.Item>

              <Form.Item name="ID_Number" label="ID Number">
                <Input />
              </Form.Item>

              <Form.Item name="Role" label="Role">
                <Input />
              </Form.Item>

              <Form.Item name="Sub_System" label="Sub-System">
                <Input />
              </Form.Item>

              <Form.Item
                name="Email_Address"
                label="Email"
                rules={[{ type: "email" }]}
              >
                <Input />
              </Form.Item>

              <Form.Item name="Photo" label="Photo" valuePropName="file">
                <Upload
                  maxCount={1}
                  listType="picture"
                  accept="image/*"
                  beforeUpload={(file) => {
                    const isValidSize = file.size <= 2 * 1024 * 1024; // 2MB
                    if (!isValidSize) {
                      message.error("Image must be smaller than 2MB");
                      return Upload.LIST_IGNORE;
                    }
                    setPhotoChanged(true); // mark as changed
                    return false; // prevent auto-upload
                  }}
                >
                  <Button icon={<UploadOutlined />}>Select New Image</Button>
                </Upload>
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  loading={submitting}
                >
                  Update Profile
                </Button>
              </Form.Item>
            </Form>
          </TabPane>

          <TabPane tab="Credentials" key="credentials">
            <Form form={form} layout="vertical" onFinish={handleFinish}>
              <Form.Item
                name="Username"
                label="Username"
                rules={[{ required: true }]}
              >
                <Input disabled />
              </Form.Item>

              <Form.Item name="Password" label="New Password">
                <Input.Password placeholder="Leave blank to keep current password" />
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  loading={submitting}
                >
                  Update Credentials
                </Button>
              </Form.Item>
            </Form>
          </TabPane>
        </Tabs>
      ) : (
        /* ================= ADD EMPLOYEE ================= */
        <Form form={form} layout="vertical" onFinish={handleFinish}>
          <Form.Item
            name="User_ID"
            label="User ID"
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>

          <Form.Item name="Name" label="Full Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          <Form.Item name="Designation" label="Designation">
            <Input />
          </Form.Item>

          <Form.Item name="Position" label="Position">
            <Input />
          </Form.Item>

          <Form.Item name="ID_Number" label="ID Number">
            <Input />
          </Form.Item>

          <Form.Item
            name="Username"
            label="Username"
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="Password"
            label="Password"
            rules={[{ required: true }]}
          >
            <Input.Password />
          </Form.Item>

          <Form.Item name="Role" label="Role">
            <Input />
          </Form.Item>

          <Form.Item name="Sub_System" label="Sub-System">
            <Input />
          </Form.Item>

          <Form.Item
            name="Email_Address"
            label="Email"
            rules={[{ type: "email" }]}
          >
            <Input />
          </Form.Item>

          <Form.Item name="Photo" label="Photo" valuePropName="file">
            <Upload
              maxCount={1}
              listType="picture"
              accept="image/*"
              beforeUpload={(file) => {
                const isValidSize = file.size <= 2 * 1024 * 1024;
                if (!isValidSize) {
                  message.error("Image must be smaller than 2MB");
                  return Upload.LIST_IGNORE;
                }
                setPhotoChanged(true);
                return false;
              }}
            >
              <Button icon={<UploadOutlined />}>Select Image</Button>
            </Upload>
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              Add Employee
            </Button>
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
}
