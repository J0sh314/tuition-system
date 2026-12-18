import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  Select,
  Table,
  Spin,
  Popconfirm,
  message,
  Alert,
  Progress,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  EditOutlined,
  LeftOutlined,
  RightOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CalendarOutlined,
  TeamOutlined,
  CopyOutlined,
  SaveOutlined,
  ClearOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useAuth } from '../../context/AuthContext';
import { tuitionApi } from '../../services/tuitionApi';
import {
  CURRICULUMS,
  MIN_WEEKLY_TEACHER_SLOTS,
  SCHOOL_TIER_META,
  SUBJECTS,
  Stage,
  TIME_SLOTS,
  TeacherScheduleItem,
  TeacherScheduleStudent,
  WORKING_DAYS,
  getErrorMessage,
} from '../../types';

const { Title, Text } = Typography;

function getMondayOfWeek(d: Dayjs): Dayjs {
  const dow = d.day();
  const diff = dow === 0 ? -6 : 1 - dow;
  return d.add(diff, 'day').startOf('day');
}

const TeacherDashboard: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const [schedules, setSchedules] = useState<TeacherScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState<Dayjs>(() => getMondayOfWeek(dayjs()));

  // Local draft selection for the current Mon-Fri week ("YYYY-MM-DD|HH:mm")
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [savingWeek, setSavingWeek] = useState(false);
  const [clearingWeek, setClearingWeek] = useState(false);
  const [applyingMonth, setApplyingMonth] = useState(false);

  // Inspect slot students modal
  const [activeSlot, setActiveSlot] = useState<TeacherScheduleItem | null>(null);

  // Edit teacher qualifications modal
  const [qualModalOpen, setQualModalOpen] = useState(false);
  const [qualForm] = Form.useForm();
  const [savingQual, setSavingQual] = useState(false);

  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const start = weekStart.format('YYYY-MM-DD');
      const end = weekStart.add(4, 'day').format('YYYY-MM-DD');
      const list = await tuitionApi.getMyTeacherSchedules(start, end);
      setSchedules(list);
      setSelectedKeys(new Set(list.map((s) => `${s.schedule_date}|${s.start_time}`)));
      setActiveSlot((prev) => (prev ? list.find((x) => x.id === prev.id) || null : null));
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to load teaching schedules'));
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const scheduleMap = useMemo(() => {
    const m = new Map<string, TeacherScheduleItem>();
    for (const s of schedules) {
      m.set(`${s.schedule_date}|${s.start_time}`, s);
    }
    return m;
  }, [schedules]);

  const savedKeys = useMemo(
    () => new Set(schedules.map((s) => `${s.schedule_date}|${s.start_time}`)),
    [schedules]
  );

  const hasUnsavedChanges = useMemo(() => {
    if (selectedKeys.size !== savedKeys.size) return true;
    for (const k of selectedKeys) {
      if (!savedKeys.has(k)) return true;
    }
    return false;
  }, [selectedKeys, savedKeys]);

  const handleToggleCell = (dateStr: string, startTime: string) => {
    const key = `${dateStr}|${startTime}`;
    const existing = scheduleMap.get(key);

    // If this slot is already saved in DB, open Session Detail modal (with manual Delete Slot button!)
    if (existing) {
      setActiveSlot(existing);
      return;
    }

    // Otherwise toggle draft selection on empty cells
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSaveWeekSlots = async () => {
    if (selectedKeys.size < MIN_WEEKLY_TEACHER_SLOTS) {
      message.warning(
        `Minimal ${MIN_WEEKLY_TEACHER_SLOTS} slot wajib dipilih untuk minggu ini! (Saat ini: ${selectedKeys.size}/${MIN_WEEKLY_TEACHER_SLOTS})`
      );
      return;
    }

    const slotsPayload = Array.from(selectedKeys).map((k) => {
      const [schedule_date, start_time] = k.split('|');
      return { schedule_date, start_time };
    });

    setSavingWeek(true);
    try {
      const res = await tuitionApi.saveWeekSlots(
        weekStart.format('YYYY-MM-DD'),
        slotsPayload
      );
      message.success(res.message);
      await fetchSchedules();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gagal menyimpan slot minggu ini'));
    } finally {
      setSavingWeek(false);
    }
  };

  const handleClearWeekSlots = async () => {
    setClearingWeek(true);
    try {
      if (schedules.length > 0) {
        const res = await tuitionApi.clearWeekSlots(weekStart.format('YYYY-MM-DD'));
        message.success(res.message);
        await fetchSchedules();
      } else {
        setSelectedKeys(new Set());
        message.info('Pilihan slot minggu ini dibersihkan.');
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Gagal menghapus slot minggu ini'));
    } finally {
      setClearingWeek(false);
    }
  };

  const handleApplyWeekToMonth = async () => {
    if (hasUnsavedChanges) {
      message.warning('Silakan klik "Save Slots" terlebih dahulu sebelum menerapkan ke 1 bulan.');
      return;
    }
    if (schedules.length < MIN_WEEKLY_TEACHER_SLOTS) {
      message.warning(
        `Minimal ${MIN_WEEKLY_TEACHER_SLOTS} slot wajib disimpan untuk minggu ini sebelum menerapkan ke 1 bulan.`
      );
      return;
    }
    setApplyingMonth(true);
    try {
      const res = await tuitionApi.applyWeekToMonth(weekStart.format('YYYY-MM-DD'));
      message.success(res.message);
      fetchSchedules();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to apply weekly schedule to month'));
    } finally {
      setApplyingMonth(false);
    }
  };

  const handleMarkAttend = async (bookingId: number) => {
    try {
      await tuitionApi.attendClass(bookingId);
      message.success('Student attendance marked!');
      fetchSchedules();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to mark attendance'));
    }
  };

  const handleDeleteSingleSlot = async (id: number) => {
    try {
      await tuitionApi.deleteTeacherSchedule(id);
      message.success('Schedule slot removed');
      setActiveSlot(null);
      fetchSchedules();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to delete schedule slot'));
    }
  };

  const openQualModal = () => {
    const tp = user?.teacherProfile;
    const stage = tp?.stage || 'SMA';
    qualForm.setFieldsValue({
      stage,
      curriculums: tp?.curriculums || [],
      subjects: tp?.subjects || [],
    });
    setQualModalOpen(true);
  };

  const handleSaveQual = async (values: any) => {
    setSavingQual(true);
    try {
      await tuitionApi.updateMyTeacherProfile({
        stage: values.stage,
        curriculums: values.curriculums,
        subjects: values.subjects,
      });
      await refreshProfile();
      message.success('Teacher qualifications updated!');
      setQualModalOpen(false);
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to update qualifications'));
    } finally {
      setSavingQual(false);
    }
  };

  const tp = user?.teacherProfile;
  const weekDates = WORKING_DAYS.map((wd, idx) => ({
    ...wd,
    dateStr: weekStart.add(idx, 'day').format('YYYY-MM-DD'),
    displayDate: weekStart.add(idx, 'day').format('DD MMM'),
  }));

  const selectedCount = selectedKeys.size;
  const slotsShort = Math.max(0, MIN_WEEKLY_TEACHER_SLOTS - selectedCount);
  const meetsMinWeekly = selectedCount >= MIN_WEEKLY_TEACHER_SLOTS;

  const studentColumns: ColumnsType<TeacherScheduleStudent> = [
    {
      title: 'Student',
      key: 'student',
      render: (_, r) => (
        <div>
          <Text strong>{r.student_name}</Text>
          <div style={{ fontSize: 12, color: '#9ca3af' }}>{r.student_email}</div>
        </div>
      ),
    },
    {
      title: 'School & Tier (Info)',
      key: 'school',
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <span>{r.school_name}</span>
          {r.school_tier && (
            <Tag color={SCHOOL_TIER_META[r.school_tier]?.color}>
              {r.school_tier.replace('_', ' ')}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Grade & Curriculum',
      key: 'grade',
      render: (_, r) => (
        <Space>
          <Tag color="blue">
            {r.stage} {r.grade}
          </Tag>
          <Tag>{r.curriculum}</Tag>
        </Space>
      ),
    },
    {
      title: 'Subject / Type',
      key: 'subj',
      render: (_, r) => (
        <Space>
          <Tag color="cyan">{r.subject}</Tag>
          <Tag color={r.class_type === 'REGULAR' ? 'geekblue' : 'purple'}>
            {r.class_type}
          </Tag>
        </Space>
      ),
    },
    {
      title: 'Attendance',
      key: 'att',
      render: (_, r) =>
        r.attendance_status === 'ATTENDED' ? (
          <Tag color="green">ATTENDED</Tag>
        ) : (
          <Button
            size="small"
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={() => handleMarkAttend(r.booking_id)}
          >
            Mark Attend
          </Button>
        ),
    },
  ];

  return (
    <div>
      {/* Teacher Qualification Variables Card */}
      <Card
        title="Teacher Qualification & Rules"
        extra={
          <Button icon={<EditOutlined />} onClick={openQualModal}>
            Edit Qualifications
          </Button>
        }
        style={{ marginBottom: 20 }}
      >
        <Row gutter={[16, 12]}>
          <Col xs={24} sm={12} md={6}>
            <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Kategori / Tingkat (1 Tingkat Saja)
            </Text>
            <Space direction="vertical" size={2} style={{ marginTop: 6 }}>
              <Tag color="purple" style={{ fontSize: 13 }}>
                {tp?.stage}
              </Tag>
              <Text type="secondary" style={{ fontSize: 11 }}>
                {tp?.stage === 'SD'
                  ? 'Auto max 3 kelas SD berbeda per slot jadwal'
                  : tp?.stage === 'SMP'
                    ? 'Kelas 7 – 9'
                    : 'Kelas 10 – 12'}
              </Text>
            </Space>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Curriculums (Max 2)
            </Text>
            <Space wrap style={{ marginTop: 6 }}>
              {tp?.curriculums?.map((c) => (
                <Tag key={c} color="geekblue">
                  {c}
                </Tag>
              ))}
            </Space>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Subjects (Max 2)
            </Text>
            <Space wrap style={{ marginTop: 6 }}>
              {tp?.subjects?.map((s) => (
                <Tag key={s} color="cyan">
                  {s}
                </Tag>
              ))}
            </Space>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Max Capacity / Slot
            </Text>
            <Tag color="green" style={{ marginTop: 6 }} icon={<TeamOutlined />}>
              Max {tp?.max_students_per_slot || 5} Students
            </Tag>
          </Col>
        </Row>
      </Card>

      {/* Weekly Minimum 15 Slots Requirement Banner */}
      <Card style={{ marginBottom: 20 }}>
        <Row gutter={[16, 12]} align="middle" justify="space-between">
          <Col xs={24} md={15}>
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              <Space wrap>
                <Title level={5} style={{ margin: 0 }}>
                  Slot Terpilih Minggu Ini (Senin – Jumat): {selectedCount} / {MIN_WEEKLY_TEACHER_SLOTS} Minimal
                </Title>
                <Tag color={meetsMinWeekly ? 'green' : 'orange'}>
                  {meetsMinWeekly ? 'Memenuhi Minimal 15 Slot' : `Kurang ${slotsShort} Slot`}
                </Tag>
                {hasUnsavedChanges && <Tag color="gold">Belum Disimpan</Tag>}
              </Space>
              <Progress
                percent={Math.min(100, Math.round((selectedCount / MIN_WEEKLY_TEACHER_SLOTS) * 100))}
                status={meetsMinWeekly ? 'success' : 'active'}
                format={() => `${selectedCount} / 20 slot (min ${MIN_WEEKLY_TEACHER_SLOTS})`}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                Klik kotak-kotak di tabel jadwal bawah untuk memilih/batalkan slot minggu ini (minimal {MIN_WEEKLY_TEACHER_SLOTS} slot), lalu klik <strong>Save Slots</strong>.
              </Text>
            </Space>
          </Col>
          <Col xs={24} md={9} style={{ textAlign: 'right' }}>
            <Button
              icon={<CopyOutlined />}
              disabled={hasUnsavedChanges || schedules.length < MIN_WEEKLY_TEACHER_SLOTS}
              loading={applyingMonth}
              onClick={handleApplyWeekToMonth}
            >
              Terapkan ke 1 Bulan
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Personal Teaching Weekly Grid (Mon-Fri) */}
      <Card
        title={
          <Space>
            <CalendarOutlined style={{ color: '#2563eb' }} />
            <span>
              My Personal Teaching Schedule ({weekStart.format('DD MMM')} –{' '}
              {weekStart.add(4, 'day').format('DD MMM YYYY')})
            </span>
          </Space>
        }
        extra={
          <Space wrap>
            <Button
              size="small"
              icon={<LeftOutlined />}
              onClick={() => setWeekStart((w) => w.subtract(7, 'day'))}
            />
            <Button size="small" onClick={() => setWeekStart(getMondayOfWeek(dayjs()))}>
              This Week
            </Button>
            <Button
              size="small"
              icon={<RightOutlined />}
              onClick={() => setWeekStart((w) => w.add(7, 'day'))}
            />
          </Space>
        }
      >
        {loading ? (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <Spin size="large" />
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table className="schedule-grid-table">
                <thead>
                  <tr>
                    <th>Time (1.5h)</th>
                    {weekDates.map((d) => (
                      <th key={d.dateStr}>
                        <div>{d.short}</div>
                        <div style={{ fontSize: 11, fontWeight: 400, color: '#9ca3af' }}>
                          {d.displayDate}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TIME_SLOTS.map((slot) => (
                    <tr key={slot.start_time}>
                      <td className="time-col">{slot.label}</td>
                      {weekDates.map((d) => {
                        const cellKey = `${d.dateStr}|${slot.start_time}`;
                        const savedItem = scheduleMap.get(cellKey);
                        const isSelected = selectedKeys.has(cellKey);
                        const isDraftNew = isSelected && !savedItem;
                        const isMarkedRemoved = !isSelected && !!savedItem;

                        return (
                          <td
                            key={cellKey}
                            className="clickable-cell"
                            onClick={() => handleToggleCell(d.dateStr, slot.start_time)}
                          >
                            {savedItem && isSelected ? (
                              <div
                                style={{
                                  height: '100%',
                                  padding: 8,
                                  borderRadius: 6,
                                  background:
                                    savedItem.status === 'FULL'
                                      ? 'rgba(239, 68, 68, 0.18)'
                                      : savedItem.booked_count > 0
                                        ? 'rgba(37, 99, 235, 0.25)'
                                        : 'rgba(34, 197, 94, 0.14)',
                                  border:
                                    savedItem.status === 'FULL'
                                      ? '1px solid #ef4444'
                                      : savedItem.booked_count > 0
                                        ? '1px solid #3b82f6'
                                        : '1px solid #22c55e',
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <Tag
                                    color={savedItem.status === 'FULL' ? 'red' : 'green'}
                                    style={{ marginBottom: 4, marginRight: 0 }}
                                  >
                                    {savedItem.booked_count}/{savedItem.max_capacity}{' '}
                                    {savedItem.status === 'FULL' ? 'FULL' : 'Saved'}
                                  </Tag>
                                  {savedItem.booked_count === 0 ? (
                                    <Popconfirm
                                      title="Hapus slot ini?"
                                      onConfirm={(e) => {
                                        e?.stopPropagation();
                                        handleDeleteSingleSlot(savedItem.id);
                                      }}
                                      onCancel={(e) => e?.stopPropagation()}
                                      okText="Hapus"
                                      okButtonProps={{ danger: true }}
                                      cancelText="Batal"
                                    >
                                      <Button
                                        type="text"
                                        size="small"
                                        danger
                                        icon={<DeleteOutlined />}
                                        onClick={(e) => e.stopPropagation()}
                                      />
                                    </Popconfirm>
                                  ) : (
                                    <Button
                                      type="text"
                                      size="small"
                                      icon={<EyeOutlined style={{ color: '#9ca3af' }} />}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveSlot(savedItem);
                                      }}
                                    />
                                  )}
                                </div>
                                <div style={{ fontSize: 11, color: '#d1d5db' }}>
                                  {savedItem.booked_count > 0
                                    ? `${savedItem.booked_count} student(s)`
                                    : 'Klik detail / hapus'}
                                </div>
                              </div>
                            ) : isDraftNew ? (
                              <div
                                style={{
                                  height: '100%',
                                  padding: 8,
                                  borderRadius: 6,
                                  background: 'rgba(37, 99, 235, 0.22)',
                                  border: '1px dashed #60a5fa',
                                }}
                              >
                                <Tag color="blue" style={{ marginBottom: 4 }}>
                                  Selected
                                </Tag>
                                <div style={{ fontSize: 11, color: '#bfdbfe' }}>
                                  Klik Save Slots
                                </div>
                              </div>
                            ) : isMarkedRemoved ? (
                              <div
                                style={{
                                  height: '100%',
                                  padding: 8,
                                  borderRadius: 6,
                                  background: 'rgba(239, 68, 68, 0.1)',
                                  border: '1px dashed #ef4444',
                                }}
                              >
                                <Tag color="red" style={{ marginBottom: 4 }}>
                                  Will Remove
                                </Tag>
                                <div style={{ fontSize: 11, color: '#fca5a5' }}>
                                  Klik Save Slots
                                </div>
                              </div>
                            ) : (
                              <div
                                style={{
                                  color: '#4b5563',
                                  fontSize: 11,
                                  textAlign: 'center',
                                  marginTop: 28,
                                }}
                              >
                                + Pilih Slot
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Action Bar */}
            <div
              style={{
                marginTop: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <Text type="secondary" style={{ fontSize: 12 }}>
                Status minggu ini:{' '}
                <Text strong style={{ color: meetsMinWeekly ? '#22c55e' : '#f59e0b' }}>
                  {selectedCount} / {MIN_WEEKLY_TEACHER_SLOTS} slot minimal
                </Text>
                {hasUnsavedChanges ? ' • Ada perubahan belum disimpan' : ' • Tersimpan'}
              </Text>
              <Space>
                <Popconfirm
                  title="Clear semua slot kosong minggu ini?"
                  description="Semua pilihan slot & slot kosong di minggu ini akan dihapus."
                  onConfirm={handleClearWeekSlots}
                  okText="Clear Slots"
                  okButtonProps={{ danger: true }}
                  cancelText="Batal"
                >
                  <Button
                    danger
                    size="large"
                    icon={<ClearOutlined />}
                    loading={clearingWeek}
                    disabled={selectedCount === 0 && schedules.length === 0}
                  >
                    Clear Slots
                  </Button>
                </Popconfirm>
                <Button
                  type="primary"
                  size="large"
                  icon={<SaveOutlined />}
                  loading={savingWeek}
                  disabled={!meetsMinWeekly}
                  onClick={handleSaveWeekSlots}
                >
                  Save Slots ({selectedCount})
                </Button>
              </Space>
            </div>
          </>
        )}
      </Card>

      {/* Inspect Enrolled Students in Slot Modal */}
      <Modal
        title={
          activeSlot
            ? `Session ${dayjs(activeSlot.schedule_date).format('ddd, DD MMM YYYY')} (${activeSlot.start_time}–${activeSlot.end_time})`
            : 'Session Detail'
        }
        open={!!activeSlot}
        onCancel={() => setActiveSlot(null)}
        width={820}
        footer={
          activeSlot ? (
            <Space>
              {activeSlot.booked_count === 0 && (
                <Popconfirm
                  title="Delete this empty schedule slot?"
                  onConfirm={() => handleDeleteSingleSlot(activeSlot.id)}
                >
                  <Button danger icon={<DeleteOutlined />}>
                    Delete Slot
                  </Button>
                </Popconfirm>
              )}
              <Button onClick={() => setActiveSlot(null)}>Close</Button>
            </Space>
          ) : null
        }
      >
        {activeSlot && (
          <Table
            columns={studentColumns}
            dataSource={activeSlot.students}
            rowKey="booking_id"
            size="small"
            pagination={false}
            locale={{ emptyText: 'No students booked in this slot yet.' }}
          />
        )}
      </Modal>

      {/* Edit Teacher Qualifications Modal */}
      <Modal
        title="Edit Teacher Qualifications"
        open={qualModalOpen}
        onCancel={() => setQualModalOpen(false)}
        onOk={() => qualForm.submit()}
        okText="Save Qualifications"
        confirmLoading={savingQual}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Kategori: SD, SMP, atau SMA (1 tingkat saja). Untuk SD, sistem otomatis membatasi maksimal 3 kelas berbeda pada setiap slot jadwal guru."
        />
        <Form form={qualForm} layout="vertical" onFinish={handleSaveQual}>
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
              { required: true, message: 'Select 1 to 2 curriculums' },
              {
                validator: (_, val) =>
                  !val || val.length <= 2
                    ? Promise.resolve()
                    : Promise.reject('Maximum 2 curriculums allowed'),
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
              { required: true, message: 'Select 1 to 2 subjects' },
              {
                validator: (_, val) =>
                  !val || val.length <= 2
                    ? Promise.resolve()
                    : Promise.reject('Maximum 2 subjects allowed'),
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

export default TeacherDashboard;
