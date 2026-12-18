import React, { useEffect, useState, useCallback } from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  Tabs,
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Popconfirm,
  Spin,
  Typography,
  message,
  Alert,
  Switch,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  BankOutlined,
  TeamOutlined,
  UserOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CreditCardOutlined,
} from '@ant-design/icons';
import { tuitionApi } from '../../services/tuitionApi';
import {
  CURRICULUMS,
  SCHOOL_TIER_META,
  SUBJECTS,
  School,
  SchoolTier,
  Stage,
  User,
  getErrorMessage,
} from '../../types';

const { Text } = Typography;

const AdminDashboard: React.FC = () => {
  const [overview, setOverview] = useState<any>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // School modal
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [schoolForm] = Form.useForm();

  // Teacher modal
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<User | null>(null);
  const [teacherForm] = Form.useForm();

  const fetchAll = useCallback(async () => {
    try {
      const [ov, sc, te, st] = await Promise.all([
        tuitionApi.getAdminOverview(),
        tuitionApi.getSchools(),
        tuitionApi.getTeachers(),
        tuitionApi.getAdminStudents(),
      ]);
      setOverview(ov);
      setSchools(sc);
      setTeachers(te);
      setStudents(st);
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to load admin data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // --- Schools Handlers ---
  const openSchoolModal = (school?: School) => {
    setEditingSchool(school || null);
    schoolForm.setFieldsValue(
      school
        ? { name: school.name, tier: school.tier, description: school.description || '' }
        : { name: '', tier: 'TIER_1', description: '' }
    );
    setSchoolModalOpen(true);
  };

  const handleSaveSchool = async (values: any) => {
    try {
      if (editingSchool) {
        await tuitionApi.updateSchool(editingSchool.id, values);
        message.success('School updated');
      } else {
        await tuitionApi.createSchool(values);
        message.success('School added');
      }
      setSchoolModalOpen(false);
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to save school'));
    }
  };

  const handleDeleteSchool = async (id: number) => {
    try {
      await tuitionApi.deleteSchool(id);
      message.success('School deleted');
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to delete school'));
    }
  };

  // --- Teachers Handlers ---
  const openTeacherModal = (teacher?: User) => {
    setEditingTeacher(teacher || null);
    const st: Stage = teacher?.teacherProfile?.stage || 'SMA';
    teacherForm.setFieldsValue(
      teacher
        ? {
            name: teacher.name,
            email: teacher.email,
            stage: st,
            curriculums: teacher.teacherProfile?.curriculums || [],
            subjects: teacher.teacherProfile?.subjects || [],
          }
        : {
            name: '',
            email: '',
            password: '',
            stage: 'SMA',
            curriculums: ['Nasional'],
            subjects: ['Math'],
          }
    );
    setTeacherModalOpen(true);
  };

  const handleSaveTeacher = async (values: any) => {
    try {
      if (editingTeacher) {
        await tuitionApi.updateTeacherByAdmin(editingTeacher.id, {
          name: values.name,
          stage: values.stage,
          curriculums: values.curriculums,
          subjects: values.subjects,
        });
        message.success('Teacher updated');
      } else {
        await tuitionApi.createTeacher(values);
        message.success('Teacher created');
      }
      setTeacherModalOpen(false);
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to save teacher'));
    }
  };

  // --- Student Payment / Status / Delete Handlers ---
  const handleMarkPaid = async (studentId: number) => {
    try {
      await tuitionApi.paySubscription({ student_id: studentId });
      message.success('Monthly tuition marked PAID (8 sessions unlocked)');
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to mark paid'));
    }
  };

  const handleToggleTeacherStatus = async (teacher: User) => {
    try {
      await tuitionApi.updateTeacherStatus(teacher.id, !teacher.is_active);
      message.success(
        `Status guru ${teacher.name} diubah menjadi ${!teacher.is_active ? 'Active' : 'Inactive'}`
      );
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gagal mengubah status guru'));
    }
  };

  const handleDeleteTeacher = async (teacher: User) => {
    try {
      await tuitionApi.deleteTeacher(teacher.id);
      message.success(`Akun guru ${teacher.name} berhasil dihapus`);
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gagal menghapus akun guru'));
    }
  };

  const handleToggleStudentStatus = async (student: any) => {
    try {
      await tuitionApi.updateStudentStatus(student.id, !student.is_active);
      message.success(
        `Status murid ${student.name} diubah menjadi ${!student.is_active ? 'Active' : 'Inactive'}`
      );
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gagal mengubah status murid'));
    }
  };

  const handleDeleteStudent = async (student: any) => {
    try {
      await tuitionApi.deleteStudent(student.id);
      message.success(`Akun murid ${student.name} berhasil dihapus`);
      fetchAll();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gagal menghapus akun murid'));
    }
  };

  const schoolColumns: ColumnsType<School> = [
    { title: 'School Name', dataIndex: 'name', key: 'name' },
    {
      title: 'Difficulty Tier (Info)',
      dataIndex: 'tier',
      key: 'tier',
      render: (tier: SchoolTier) => (
        <Tag color={SCHOOL_TIER_META[tier]?.color}>
          {SCHOOL_TIER_META[tier]?.label || tier}
        </Tag>
      ),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      render: (d: string | null) => d || '-',
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 170,
      render: (_, r) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => openSchoolModal(r)}>
            Edit
          </Button>
          <Popconfirm title="Delete school?" onConfirm={() => handleDeleteSchool(r.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const teacherColumns: ColumnsType<User> = [
    {
      title: 'Teacher',
      key: 'name',
      render: (_, r) => (
        <div>
          <Text strong>{r.name}</Text>
          <div style={{ fontSize: 12, color: '#9ca3af' }}>{r.email}</div>
        </div>
      ),
    },
    {
      title: 'Kategori (Stage)',
      key: 'stage',
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <Tag color="purple">{r.teacherProfile?.stage}</Tag>
          {r.teacherProfile?.stage === 'SD' && (
            <Text type="secondary" style={{ fontSize: 11 }}>
              Auto max 3 kelas/slot
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Curriculums (Max 2)',
      key: 'curr',
      render: (_, r) => (
        <Space wrap>
          {r.teacherProfile?.curriculums?.map((c) => (
            <Tag key={c} color="geekblue">
              {c}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Subjects (Max 2)',
      key: 'subj',
      render: (_, r) => (
        <Space wrap>
          {r.teacherProfile?.subjects?.map((s) => (
            <Tag key={s} color="cyan">
              {s}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 170,
      render: (_, r) => (
        <Space size="small">
          <Tag color={r.is_active ? 'green' : 'red'}>
            {r.is_active ? 'Active' : 'Inactive'}
          </Tag>
          <Popconfirm
            title={
              r.is_active
                ? `Non-aktifkan guru ${r.name}?`
                : `Aktifkan kembali guru ${r.name}?`
            }
            onConfirm={() => handleToggleTeacherStatus(r)}
            okText="Ya"
            cancelText="Batal"
          >
            <Switch
              size="small"
              checked={r.is_active}
              checkedChildren="On"
              unCheckedChildren="Off"
            />
          </Popconfirm>
        </Space>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 170,
      render: (_, r) => (
        <Space size="small">
          <Button size="small" icon={<EditOutlined />} onClick={() => openTeacherModal(r)}>
            Edit
          </Button>
          <Popconfirm
            title={`Hapus permanen akun guru ${r.name}?`}
            description="Semua jadwal guru ini juga akan ikut terhapus."
            onConfirm={() => handleDeleteTeacher(r)}
            okText="Hapus"
            okButtonProps={{ danger: true }}
            cancelText="Batal"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const studentColumns: ColumnsType<any> = [
    {
      title: 'Student',
      key: 'name',
      render: (_, r) => (
        <div>
          <Text strong>{r.name}</Text>
          <div style={{ fontSize: 12, color: '#9ca3af' }}>{r.email}</div>
        </div>
      ),
    },
    {
      title: 'School & Tier',
      key: 'school',
      render: (_, r) => {
        const sc = r.studentProfile?.school;
        return sc ? (
          <Space direction="vertical" size={2}>
            <span>{sc.name}</span>
            <Tag color={SCHOOL_TIER_META[sc.tier as SchoolTier]?.color}>
              {sc.tier.replace('_', ' ')}
            </Tag>
          </Space>
        ) : (
          '-'
        );
      },
    },
    {
      title: 'Grade & Curriculum',
      key: 'grade',
      render: (_, r) => (
        <Space>
          <Tag color="blue">
            {r.studentProfile?.stage} {r.studentProfile?.grade}
          </Tag>
          <Tag>{r.studentProfile?.curriculum}</Tag>
        </Space>
      ),
    },
    {
      title: 'Subjects',
      key: 'subjects',
      render: (_, r) => (
        <Space wrap>
          {(r.studentProfile?.subjects || []).map((s: string) => (
            <Tag key={s} color="cyan">
              {s}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Monthly Quota (8/mo)',
      key: 'quota',
      render: (_, r) => {
        const sub = r.current_subscription;
        if (!sub) return <Tag color="orange">UNPAID</Tag>;
        return (
          <Space direction="vertical" size={2}>
            <Tag color={sub.is_expired ? 'red' : 'green'}>
              {sub.payment_status} • {sub.used_quota}/{sub.total_quota} used
            </Tag>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Exp: {sub.expires_at}
            </Text>
          </Space>
        );
      },
    },
    {
      title: 'Status',
      key: 'status',
      width: 165,
      render: (_, r) => (
        <Space size="small">
          <Tag color={r.is_active ? 'green' : 'red'}>
            {r.is_active ? 'Active' : 'Inactive'}
          </Tag>
          <Popconfirm
            title={
              r.is_active
                ? `Non-aktifkan murid ${r.name}?`
                : `Aktifkan kembali murid ${r.name}?`
            }
            onConfirm={() => handleToggleStudentStatus(r)}
            okText="Ya"
            cancelText="Batal"
          >
            <Switch
              size="small"
              checked={r.is_active}
              checkedChildren="On"
              unCheckedChildren="Off"
            />
          </Popconfirm>
        </Space>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      width: 200,
      render: (_, r) => (
        <Space size="small">
          {!r.current_subscription || r.current_subscription.payment_status !== 'PAID' ? (
            <Button
              type="primary"
              size="small"
              icon={<CreditCardOutlined />}
              onClick={() => handleMarkPaid(r.id)}
            >
              Mark Paid
            </Button>
          ) : (
            <Tag color="green">Paid</Tag>
          )}
          <Popconfirm
            title={`Hapus permanen akun murid ${r.name}?`}
            description="Semua riwayat booking & langganan murid ini akan terhapus."
            onConfirm={() => handleDeleteStudent(r)}
            okText="Hapus"
            okButtonProps={{ danger: true }}
            cancelText="Batal"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} md={4}>
          <Card>
            <Statistic
              title="Schools"
              value={overview?.total_schools || 0}
              prefix={<BankOutlined style={{ color: '#2563eb' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={4}>
          <Card>
            <Statistic
              title="Teachers"
              value={overview?.total_teachers || 0}
              prefix={<TeamOutlined style={{ color: '#06b6d4' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={4}>
          <Card>
            <Statistic
              title="Students"
              value={overview?.total_students || 0}
              prefix={<UserOutlined style={{ color: '#a855f7' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={4}>
          <Card>
            <Statistic
              title="Paid This Month"
              value={overview?.active_paid_subscriptions || 0}
              prefix={<CreditCardOutlined style={{ color: '#22c55e' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={4}>
          <Card>
            <Statistic
              title="Attended Sessions"
              value={overview?.total_attended_sessions || 0}
              prefix={<CheckCircleOutlined style={{ color: '#22c55e' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={4}>
          <Card>
            <Statistic
              title="Upcoming Slots"
              value={overview?.upcoming_teacher_slots || 0}
              prefix={<CalendarOutlined style={{ color: '#f59e0b' }} />}
            />
          </Card>
        </Col>
      </Row>

      <Card>
        <Tabs
          defaultActiveKey="students"
          items={[
            {
              key: 'students',
              label: `Registered Students (${students.length})`,
              children: (
                <Table
                  columns={studentColumns}
                  dataSource={students}
                  rowKey="id"
                  pagination={{ pageSize: 10 }}
                  locale={{
                    emptyText:
                      'No students registered yet. Students can self-register at /register!',
                  }}
                />
              ),
            },
            {
              key: 'teachers',
              label: `Teachers (${teachers.length})`,
              children: (
                <div>
                  <div style={{ textAlign: 'right', marginBottom: 12 }}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => openTeacherModal()}
                    >
                      Add Teacher
                    </Button>
                  </div>
                  <Table
                    columns={teacherColumns}
                    dataSource={teachers}
                    rowKey="id"
                    pagination={{ pageSize: 10 }}
                  />
                </div>
              ),
            },
            {
              key: 'schools',
              label: `Schools & Tiers (${schools.length})`,
              children: (
                <div>
                  <div style={{ textAlign: 'right', marginBottom: 12 }}>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => openSchoolModal()}
                    >
                      Add School
                    </Button>
                  </div>
                  <Table
                    columns={schoolColumns}
                    dataSource={schools}
                    rowKey="id"
                    pagination={{ pageSize: 10 }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* School Modal */}
      <Modal
        title={editingSchool ? 'Edit School & Tier' : 'Add School & Tier'}
        open={schoolModalOpen}
        onCancel={() => setSchoolModalOpen(false)}
        onOk={() => schoolForm.submit()}
        okText="Save"
      >
        <Form form={schoolForm} layout="vertical" onFinish={handleSaveSchool}>
          <Form.Item name="name" label="School Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Penabur 1" />
          </Form.Item>
          <Form.Item name="tier" label="Academic Difficulty Tier" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'TIER_1', label: 'Tier 1 (High Difficulty)' },
                { value: 'TIER_2', label: 'Tier 2 (Standard)' },
                { value: 'TIER_3', label: 'Tier 3 (Light)' },
              ]}
            />
          </Form.Item>
          <Form.Item name="description" label="Description (Optional)">
            <Input placeholder="Notes about curriculum difficulty..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Teacher Modal */}
      <Modal
        title={editingTeacher ? 'Edit Teacher Qualifications' : 'Add New Teacher'}
        open={teacherModalOpen}
        onCancel={() => setTeacherModalOpen(false)}
        onOk={() => teacherForm.submit()}
        okText="Save Teacher"
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Kategori: SD, SMP, atau SMA (1 tingkat saja). Untuk SD, sistem otomatis membatasi maksimal 3 kelas berbeda pada setiap slot jadwal guru."
        />
        <Form form={teacherForm} layout="vertical" onFinish={handleSaveTeacher}>
          <Form.Item name="name" label="Teacher Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Mr. Budi" />
          </Form.Item>
          {!editingTeacher && (
            <>
              <Form.Item
                name="email"
                label="Email"
                rules={[{ required: true }, { type: 'email' }]}
              >
                <Input placeholder="teacher@tuition.com" />
              </Form.Item>
              <Form.Item
                name="password"
                label="Password"
                rules={[{ required: true }, { min: 6 }]}
              >
                <Input.Password placeholder="Minimum 6 characters" />
              </Form.Item>
            </>
          )}
          <Form.Item name="stage" label="Kategori / Tingkat" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'SD', label: 'SD (Auto max 3 kelas berbeda per slot)' },
                { value: 'SMP', label: 'SMP (Kelas 7–9)' },
                { value: 'SMA', label: 'SMA (Kelas 10–12)' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="curriculums"
            label="Curriculums (Max 2)"
            rules={[
              { required: true },
              {
                validator: (_, val) =>
                  !val || val.length <= 2
                    ? Promise.resolve()
                    : Promise.reject('Max 2 curriculums allowed'),
              },
            ]}
          >
            <Select
              mode="multiple"
              maxCount={2}
              options={CURRICULUMS.map((c) => ({ value: c, label: c }))}
            />
          </Form.Item>
          <Form.Item
            name="subjects"
            label="Subjects (Max 2)"
            rules={[
              { required: true },
              {
                validator: (_, val) =>
                  !val || val.length <= 2
                    ? Promise.resolve()
                    : Promise.reject('Max 2 subjects allowed'),
              },
            ]}
          >
            <Select
              mode="multiple"
              maxCount={2}
              options={SUBJECTS.map((s) => ({ value: s, label: s }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default AdminDashboard;
