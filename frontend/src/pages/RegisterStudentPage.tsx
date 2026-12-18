import React, { useEffect, useState } from 'react';
import {
  Card,
  Form,
  Input,
  Select,
  Checkbox,
  DatePicker,
  Button,
  Typography,
  Row,
  Col,
  Tag,
  Space,
  Switch,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  UserAddOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { tuitionApi } from '../services/tuitionApi';
import { useAuth } from '../context/AuthContext';
import {
  CURRICULUMS,
  SCHOOL_TIER_META,
  STAGE_GRADES,
  SUBJECTS,
  School,
  getErrorMessage,
  getStageFromGrade,
} from '../types';

const { Title, Text } = Typography;

const RegisterStudentPage: React.FC = () => {
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const { setAuthSession } = useAuth();

  const [schools, setSchools] = useState<School[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [selectedGrade, setSelectedGrade] = useState<number>(10);
  const [selectedCurriculum, setSelectedCurriculum] = useState<string>('Nasional');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Math', 'Physics']);
  const [startDate, setStartDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [payNow, setPayNow] = useState<boolean>(true);

  useEffect(() => {
    tuitionApi
      .getSchools()
      .then((list) => {
        setSchools(list);
        if (list.length > 0) {
          form.setFieldValue('school_id', list[0].id);
        }
      })
      .catch(() => message.error('Failed to load schools list'));
  }, [form]);

  const onFinish = async (values: any) => {
    if (selectedSubjects.length === 0) {
      message.warning('Please select at least 1 subject');
      return;
    }

    setSubmitting(true);
    try {
      const res = await tuitionApi.registerStudent({
        name: values.name,
        email: values.email,
        password: values.password,
        school_id: values.school_id,
        grade: selectedGrade,
        curriculum: selectedCurriculum,
        subjects: selectedSubjects,
        start_date: startDate,
        pay_now: payNow,
      });
      setAuthSession(res.access_token, res.user);
      message.success(
        `Registration successful! ${
          payNow
            ? '8 monthly sessions unlocked — you can now set your Regular Schedule on the dashboard.'
            : 'Please pay your monthly tuition on the dashboard to unlock 8 sessions.'
        }`
      );
      navigate('/student');
    } catch (err) {
      message.error(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: '28px 16px 60px',
        background: 'radial-gradient(circle at top, #182238 0%, #0b0d11 70%)',
      }}
    >
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <Button
          type="text"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/login')}
          style={{ color: '#9ca3af', marginBottom: 12 }}
        >
          Back to Sign In
        </Button>

        <Card
          style={{
            background: '#161920',
            border: '1px solid #242936',
            borderRadius: 14,
          }}
        >
          <div style={{ marginBottom: 20 }}>
            <Title level={3} style={{ margin: 0 }}>
              Tuition Students — Registration
            </Title>
            <Text type="secondary">
              Register your student profile below. After logging in, you can set your Regular Schedule (2 sessions/week) and add classes from your dashboard.
            </Text>
          </div>

          <Form
            form={form}
            layout="vertical"
            onFinish={onFinish}
            initialValues={{
              grade: 10,
              curriculum: 'Nasional',
              start_date: dayjs(),
            }}
          >
            <Row gutter={16}>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="name"
                  label="Student Name"
                  rules={[{ required: true, message: 'Enter student name' }]}
                >
                  <Input placeholder="e.g. Kevin Wijaya" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="email"
                  label="Email"
                  rules={[
                    { required: true, message: 'Enter email' },
                    { type: 'email', message: 'Enter a valid email' },
                  ]}
                >
                  <Input placeholder="student@email.com" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="password"
                  label="Password"
                  rules={[
                    { required: true, message: 'Enter password' },
                    { min: 6, message: 'Minimum 6 characters' },
                  ]}
                >
                  <Input.Password placeholder="Minimum 6 characters" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item
                  name="school_id"
                  label="School (with Difficulty Tier Info)"
                  rules={[{ required: true, message: 'Select school' }]}
                >
                  <Select
                    placeholder="Select school (e.g. Penabur 1, St. Laurensia)"
                    options={schools.map((s) => ({
                      value: s.id,
                      label: (
                        <Space>
                          <span>{s.name}</span>
                          <Tag color={SCHOOL_TIER_META[s.tier]?.color} style={{ marginRight: 0 }}>
                            {s.tier.replace('_', ' ')}
                          </Tag>
                        </Space>
                      ),
                    }))}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <Form.Item
                  name="grade"
                  label={`Grade (${getStageFromGrade(selectedGrade)})`}
                  rules={[{ required: true }]}
                >
                  <Select
                    value={selectedGrade}
                    onChange={(g) => setSelectedGrade(g)}
                    options={[
                      {
                        label: 'SD (Elementary)',
                        options: STAGE_GRADES.SD.map((g) => ({ value: g, label: `SD - Grade ${g}` })),
                      },
                      {
                        label: 'SMP (Junior High)',
                        options: STAGE_GRADES.SMP.map((g) => ({ value: g, label: `SMP - Grade ${g}` })),
                      },
                      {
                        label: 'SMA (Senior High)',
                        options: STAGE_GRADES.SMA.map((g) => ({ value: g, label: `SMA - Grade ${g}` })),
                      },
                    ]}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} sm={8}>
                <Form.Item name="curriculum" label="Curriculum" rules={[{ required: true }]}>
                  <Select
                    value={selectedCurriculum}
                    onChange={(c) => setSelectedCurriculum(c)}
                    options={CURRICULUMS.map((c) => ({ value: c, label: c }))}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} sm={8}>
                <Form.Item name="start_date" label="Start Date" rules={[{ required: true }]}>
                  <DatePicker
                    style={{ width: '100%' }}
                    format="YYYY-MM-DD"
                    onChange={(d) => {
                      if (d) setStartDate(d.format('YYYY-MM-DD'));
                    }}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item label="Subjects (Can select more than 2)">
              <Checkbox.Group
                value={selectedSubjects}
                onChange={(vals) => setSelectedSubjects(vals as string[])}
              >
                <Space wrap size="large">
                  {SUBJECTS.map((subj) => (
                    <Checkbox key={subj} value={subj}>
                      <Text strong>{subj}</Text>
                    </Checkbox>
                  ))}
                </Space>
              </Checkbox.Group>
            </Form.Item>

            <Card
              size="small"
              style={{
                background: '#12151c',
                border: '1px solid #242936',
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <Text strong>
                    <CheckCircleOutlined style={{ color: '#22c55e', marginRight: 6 }} />
                    Pay Monthly Tuition Now (8 Sessions / Month)
                  </Text>
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Activates your 8 monthly sessions valid until end of the start month (unused sessions expire at month-end).
                    </Text>
                  </div>
                </div>
                <Switch
                  checked={payNow}
                  onChange={setPayNow}
                  checkedChildren="Pay Now"
                  unCheckedChildren="Pay Later"
                />
              </div>
            </Card>

            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              icon={<UserAddOutlined />}
              loading={submitting}
            >
              Complete Student Registration
            </Button>
          </Form>
        </Card>
      </div>
    </div>
  );
};

export default RegisterStudentPage;
