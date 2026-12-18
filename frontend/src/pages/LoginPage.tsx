import React, { useState } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Typography,
  Space,
  Divider,
  Tag,
  message,
} from 'antd';
import {
  MailOutlined,
  LockOutlined,
  UserAddOutlined,
  ReadOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../types';

const { Title, Text } = Typography;

const DEMO_ACCOUNTS = [
  { role: 'ADMIN', label: 'Admin', email: 'admin@tuition.com', pass: 'admin123', color: 'purple' },
  { role: 'TEACHER', label: 'Math Teacher', email: 'math.teacher@tuition.com', pass: 'teacher123', color: 'blue' },
  { role: 'TEACHER', label: 'Physics Teacher', email: 'physics.teacher@tuition.com', pass: 'teacher123', color: 'cyan' },
  { role: 'TEACHER', label: 'Bio Teacher', email: 'bio.teacher@tuition.com', pass: 'teacher123', color: 'green' },
  { role: 'TEACHER', label: 'Chem Teacher', email: 'chem.teacher@tuition.com', pass: 'teacher123', color: 'gold' },
];

const LoginPage: React.FC = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    try {
      const user = await login(values.email, values.password);
      message.success(`Welcome, ${user.name}!`);
      if (user.role === 'ADMIN') navigate('/admin');
      else if (user.role === 'TEACHER') navigate('/teacher');
      else navigate('/student');
    } catch (err) {
      message.error(getErrorMessage(err, 'Invalid email or password'));
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (email: string, pass: string) => {
    form.setFieldsValue({ email, password: pass });
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        background: 'radial-gradient(circle at top, #182238 0%, #0b0d11 70%)',
      }}
    >
      <Card
        style={{
          width: 460,
          maxWidth: '100%',
          background: '#161920',
          border: '1px solid #242936',
          boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
          borderRadius: 14,
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <ReadOutlined style={{ fontSize: 34, color: '#2563eb', marginBottom: 8 }} />
          <Title level={3} style={{ margin: 0 }}>
            Tuition Students System
          </Title>
          <Text type="secondary">
            Mon–Fri • 12:00 – 18:00 (1.5h / session)
          </Text>
        </div>

        <Form form={form} layout="vertical" size="large" onFinish={onFinish}>
          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Enter your email' },
              { type: 'email', message: 'Enter a valid email' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="email@tuition.com" />
          </Form.Item>

          <Form.Item
            name="password"
            label="Password"
            rules={[{ required: true, message: 'Enter your password' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Password" />
          </Form.Item>

          <Button type="primary" htmlType="submit" block loading={loading}>
            Sign In
          </Button>
        </Form>

        <Divider style={{ margin: '18px 0' }}>New Tuition Student?</Divider>

        <Button
          block
          size="large"
          icon={<UserAddOutlined />}
          onClick={() => navigate('/register')}
          style={{
            borderColor: '#2563eb',
            color: '#60a5fa',
          }}
        >
          Register as Student (Self-Registration)
        </Button>

        <Divider style={{ margin: '18px 0 12px' }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Seeded Admin & 4 Subject Teachers (Click to Fill)
          </Text>
        </Divider>

        <Space wrap size={[6, 6]} style={{ justifyContent: 'center', width: '100%' }}>
          {DEMO_ACCOUNTS.map((acc) => (
            <Tag
              key={acc.email}
              color={acc.color}
              style={{ cursor: 'pointer', padding: '2px 8px' }}
              onClick={() => quickFill(acc.email, acc.pass)}
            >
              {acc.label}
            </Tag>
          ))}
        </Space>
      </Card>
    </div>
  );
};

export default LoginPage;
