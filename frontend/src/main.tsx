import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, theme } from 'antd';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#2563eb',
          colorInfo: '#2563eb',
          colorBgBase: '#0b0d11',
          colorBgLayout: '#0b0d11',
          colorBgContainer: '#161920',
          colorBgElevated: '#1d212b',
          colorBorder: '#242936',
          colorBorderSecondary: '#1e222d',
          colorText: '#f3f4f6',
          colorTextSecondary: '#9ca3af',
          borderRadius: 10,
        },
        components: {
          Layout: {
            siderBg: '#12151c',
            headerBg: '#161920',
            bodyBg: '#0b0d11',
          },
          Card: {
            colorBgContainer: '#161920',
            colorBorderSecondary: '#222734',
          },
          Table: {
            colorBgContainer: '#161920',
            headerBg: '#1c2029',
            rowHoverBg: '#1d222d',
          },
        },
      }}
    >
      <App />
    </ConfigProvider>
  </React.StrictMode>
);
