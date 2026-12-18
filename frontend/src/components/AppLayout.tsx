import React from 'react';
import { Layout, Button, Typography, Tag, Space } from 'antd';
import {
  LogoutOutlined,
  UserOutlined,
  ReadOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const { Header, Content } = Layout;
const { Text } = Typography;

const roleColor: Record<string, string> = {
  ADMIN: 'purple',
  TEACHER: 'cyan',
  STUDENT: 'blue',
};

const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <Layout style={{ minHeight: '100vh', background: '#0b0d11' }}>
      <Header
        style={{
          padding: '0 24px',
          background: '#161920',
          borderBottom: '1px solid #222634',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 20,
        }}
      >
        <Space size="middle">
          <ReadOutlined style={{ fontSize: 22, color: '#2563eb' }} />
          <Text strong style={{ fontSize: 17, color: '#f3f4f6' }}>
            Tuition Students & Scheduling
          </Text>
          <Tag color={roleColor[user?.role || 'STUDENT']}>{user?.role}</Tag>
        </Space>

        <Space size="middle">
          <Space size="small">
            <UserOutlined style={{ color: '#2563eb' }} />
            <Text strong style={{ color: '#f3f4f6' }}>
              {user?.name}
            </Text>
          </Space>
          <Button
            type="text"
            icon={<LogoutOutlined />}
            onClick={handleLogout}
            style={{ color: '#9ca3af' }}
          >
            Logout
          </Button>
        </Space>
      </Header>

      <Content
        style={{
          maxWidth: 1320,
          width: '100%',
          margin: '0 auto',
          padding: '24px 20px 48px',
        }}
      >
        <Outlet />
      </Content>
    </Layout>
  );
};

export default AppLayout;
