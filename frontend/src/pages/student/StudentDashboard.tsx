import React, { useEffect, useState, useCallback } from 'react';
import {
  Card,
  Row,
  Col,
  Typography,
  Tag,
  Button,
  Space,
  Progress,
  Spin,
  Modal,
  Select,
  Table,
  Alert,
  Popconfirm,
  message,
  Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  PlusOutlined,
  CheckCircleOutlined,
  LeftOutlined,
  RightOutlined,
  CreditCardOutlined,
  ClockCircleOutlined,
  BookOutlined,
  DeleteOutlined,
  CalendarOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { tuitionApi } from '../../services/tuitionApi';
import {
  AvailableSlot,
  PublicRegularOption,
  RegularScheduleSlot,
  SCHOOL_TIER_META,
  StudentBookingItem,
  StudentDashboardData,
  TIME_SLOTS,
  WORKING_DAYS,
  getErrorMessage,
} from '../../types';

const { Title, Text } = Typography;

function getMondayOfWeek(d: Dayjs): Dayjs {
  const dow = d.day(); // 0=Sun, 1=Mon..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  return d.add(diff, 'day').startOf('day');
}

const StudentDashboard: React.FC = () => {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState<Dayjs>(() => getMondayOfWeek(dayjs()));
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);

  // Add Class (Additional Class) modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addSubject, setAddSubject] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingSlotId, setBookingSlotId] = useState<number | null>(null);

  const [attendingId, setAttendingId] = useState<number | null>(null);
  const [paying, setPaying] = useState(false);

  // Set Regular Schedule (2 sessions/week) modal state
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regSlot1, setRegSlot1] = useState<Partial<RegularScheduleSlot>>({});
  const [regSlot2, setRegSlot2] = useState<Partial<RegularScheduleSlot>>({});
  const [regOptions1, setRegOptions1] = useState<PublicRegularOption[]>([]);
  const [regOptions2, setRegOptions2] = useState<PublicRegularOption[]>([]);
  const [savingReg, setSavingReg] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await tuitionApi.getStudentDashboard();
      setData(res);
      if (res.user.studentProfile?.subjects?.length && !addSubject) {
        setAddSubject(res.user.studentProfile.subjects[0]);
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to load student dashboard'));
    } finally {
      setLoading(false);
    }
  }, [addSubject]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const fetchAvailableForAdd = useCallback(async (subj: string) => {
    if (!subj) return;
    setLoadingSlots(true);
    try {
      const today = dayjs().format('YYYY-MM-DD');
      const endOfMonth = dayjs().endOf('month').format('YYYY-MM-DD');
      const slots = await tuitionApi.getAvailableSlots({
        subject: subj,
        start_date: today,
        end_date: endOfMonth,
      });
      setAvailableSlots(slots);
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to check teacher availability'));
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  const openAddClassModal = () => {
    const subj = addSubject || data?.user.studentProfile?.subjects?.[0] || 'Math';
    setAddSubject(subj);
    setAddModalOpen(true);
    fetchAvailableForAdd(subj);
  };

  const handleBookAdditional = async (slot: AvailableSlot) => {
    setBookingSlotId(slot.id);
    try {
      await tuitionApi.addAdditionalClass({
        teacher_schedule_id: slot.id,
        subject: addSubject,
      });
      message.success(
        `Additional Class (${addSubject}) booked on ${slot.schedule_date} ${slot.start_time}–${slot.end_time}!`
      );
      setAddModalOpen(false);
      fetchDashboard();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to book additional class'));
    } finally {
      setBookingSlotId(null);
    }
  };

  const handleAttend = async (bookingId?: number) => {
    const targetId = bookingId ?? selectedBookingId;
    if (!targetId) {
      // Auto-pick first BOOKED session if none clicked yet
      const firstBooked = data?.bookings.find((b) => b.attendance_status === 'BOOKED');
      if (!firstBooked) {
        message.info('No booked class available to attend.');
        return;
      }
      return handleAttend(firstBooked.id);
    }

    setAttendingId(targetId);
    try {
      const res = await tuitionApi.attendClass(targetId);
      message.success(
        `Attendance recorded! Remaining monthly quota: ${res.subscription.remaining_quota}/${res.subscription.total_quota}`
      );
      setSelectedBookingId(null);
      fetchDashboard();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to record attendance'));
    } finally {
      setAttendingId(null);
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    try {
      await tuitionApi.cancelBooking(bookingId);
      message.success('Booking cancelled');
      if (selectedBookingId === bookingId) setSelectedBookingId(null);
      fetchDashboard();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to cancel booking'));
    }
  };

  const handlePayMonth = async () => {
    setPaying(true);
    try {
      const res = await tuitionApi.paySubscription({});
      message.success(
        `Monthly tuition paid! 8 sessions unlocked (${res.generated_regular_bookings} regular classes generated).`
      );
      fetchDashboard();
    } catch (err) {
      message.error(getErrorMessage(err, 'Payment failed'));
    } finally {
      setPaying(false);
    }
  };

  // Load regular schedule slot options whenever subject changes inside Set Regular Schedule modal
  useEffect(() => {
    const sp = data?.user.studentProfile;
    if (!regModalOpen || !sp || !regSlot1.subject) {
      setRegOptions1([]);
      return;
    }
    tuitionApi
      .getPublicRegularOptions({
        grade: sp.grade,
        curriculum: sp.curriculum,
        subject: regSlot1.subject,
        start_date: sp.start_date || dayjs().format('YYYY-MM-DD'),
      })
      .then(setRegOptions1)
      .catch(() => setRegOptions1([]));
  }, [regModalOpen, regSlot1.subject, data]);

  useEffect(() => {
    const sp = data?.user.studentProfile;
    if (!regModalOpen || !sp || !regSlot2.subject) {
      setRegOptions2([]);
      return;
    }
    tuitionApi
      .getPublicRegularOptions({
        grade: sp.grade,
        curriculum: sp.curriculum,
        subject: regSlot2.subject,
        start_date: sp.start_date || dayjs().format('YYYY-MM-DD'),
      })
      .then(setRegOptions2)
      .catch(() => setRegOptions2([]));
  }, [regModalOpen, regSlot2.subject, data]);

  const openRegularScheduleModal = () => {
    const sp = data?.user.studentProfile;
    const existing = sp?.regular_schedules || [];
    const subjects = sp?.subjects || [];
    setRegSlot1(existing[0] ? { ...existing[0] } : { subject: subjects[0] });
    setRegSlot2(
      existing[1] ? { ...existing[1] } : { subject: subjects[1] || subjects[0] }
    );
    setRegModalOpen(true);
  };

  const handleSaveRegularSchedule = async () => {
    const slots: RegularScheduleSlot[] = [];
    if (regSlot1.subject && regSlot1.day_of_week && regSlot1.start_time) {
      slots.push({
        day_of_week: regSlot1.day_of_week,
        start_time: regSlot1.start_time,
        subject: regSlot1.subject,
        teacher_id: regSlot1.teacher_id,
      });
    }
    if (regSlot2.subject && regSlot2.day_of_week && regSlot2.start_time) {
      if (
        regSlot1.day_of_week === regSlot2.day_of_week &&
        regSlot1.start_time === regSlot2.start_time
      ) {
        message.error('Regular Schedule 1 and 2 cannot be on the exact same day and time');
        return;
      }
      slots.push({
        day_of_week: regSlot2.day_of_week,
        start_time: regSlot2.start_time,
        subject: regSlot2.subject,
        teacher_id: regSlot2.teacher_id,
      });
    }

    if (slots.length === 0) {
      message.warning('Please select at least 1 available teacher slot');
      return;
    }

    setSavingReg(true);
    try {
      const res = await tuitionApi.updateRegularSchedule({
        regular_schedules: slots,
      });
      message.success(
        `Regular schedule saved! ${res.generated_regular_bookings} regular class session(s) generated on your calendar.`
      );
      setRegModalOpen(false);
      fetchDashboard();
    } catch (err) {
      message.error(getErrorMessage(err, 'Failed to save regular schedule'));
    } finally {
      setSavingReg(false);
    }
  };

  if (loading || !data) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }

  const profile = data.user.studentProfile;
  const sub = data.current_subscription;
  const weekDates = WORKING_DAYS.map((wd, idx) => ({
    ...wd,
    dateStr: weekStart.add(idx, 'day').format('YYYY-MM-DD'),
    displayDate: weekStart.add(idx, 'day').format('DD MMM'),
  }));

  const bookingMap = new Map<string, StudentBookingItem>();
  for (const b of data.bookings) {
    bookingMap.set(`${b.schedule_date}-${b.start_time}`, b);
  }

  const selectedBooking = data.bookings.find((b) => b.id === selectedBookingId) || null;

  const slotColumns: ColumnsType<AvailableSlot> = [
    {
      title: 'Date & Day',
      key: 'date',
      render: (_, r) => (
        <div>
          <Text strong>{dayjs(r.schedule_date).format('ddd, DD MMM YYYY')}</Text>
        </div>
      ),
    },
    {
      title: 'Session (1.5h)',
      key: 'time',
      render: (_, r) => <Tag color="blue">{r.start_time} – {r.end_time}</Tag>,
    },
    {
      title: 'Teacher',
      dataIndex: 'teacher_name',
      key: 'teacher_name',
    },
    {
      title: 'Capacity (Max 5)',
      key: 'capacity',
      render: (_, r) => (
        <Space>
          <Tag color={r.available ? 'green' : 'red'}>
            {r.booked_count}/{r.max_capacity}
          </Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.available ? `${r.slots_left} slot(s) available` : r.reason || 'Full'}
          </Text>
        </Space>
      ),
    },
    {
      title: 'Status / Action',
      key: 'action',
      render: (_, r) =>
        r.available ? (
          <Button
            type="primary"
            size="small"
            loading={bookingSlotId === r.id}
            onClick={() => handleBookAdditional(r)}
          >
            Add Class
          </Button>
        ) : (
          <Tag color="red">
            {r.already_booked
              ? 'Already Booked'
              : r.booked_count >= r.max_capacity
                ? 'FULL'
                : 'MAX 3 GRADES / LOCKED'}
          </Tag>
        ),
    },
  ];

  const bookingColumns: ColumnsType<StudentBookingItem> = [
    {
      title: 'Date',
      dataIndex: 'schedule_date',
      key: 'schedule_date',
      render: (d: string) => dayjs(d).format('ddd, DD MMM YYYY'),
    },
    {
      title: 'Time (1.5h)',
      key: 'time',
      render: (_, r) => `${r.start_time} – ${r.end_time}`,
    },
    {
      title: 'Subject',
      dataIndex: 'subject',
      key: 'subject',
      render: (s: string) => <Tag color="cyan">{s}</Tag>,
    },
    {
      title: 'Teacher',
      dataIndex: 'teacher_name',
      key: 'teacher_name',
    },
    {
      title: 'Type',
      dataIndex: 'class_type',
      key: 'class_type',
      render: (t: string) => (
        <Tag color={t === 'REGULAR' ? 'blue' : 'purple'}>
          {t === 'REGULAR' ? 'Regular' : 'Additional Class'}
        </Tag>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'attendance_status',
      key: 'attendance_status',
      render: (st: string) => (
        <Tag
          color={
            st === 'ATTENDED'
              ? 'green'
              : st === 'EXPIRED'
                ? 'red'
                : 'orange'
          }
        >
          {st}
        </Tag>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_, r) =>
        r.attendance_status === 'BOOKED' ? (
          <Space>
            <Button
              type="primary"
              size="small"
              icon={<CheckCircleOutlined />}
              loading={attendingId === r.id}
              onClick={() => handleAttend(r.id)}
            >
              Attend
            </Button>
            <Popconfirm
              title="Cancel this booking?"
              onConfirm={() => handleCancelBooking(r.id)}
            >
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
  ];

  return (
    <div>
      {/* Student Profile & School Tier Header */}
      <Card style={{ marginBottom: 20 }}>
        <Row gutter={[16, 16]} align="middle" justify="space-between">
          <Col xs={24} md={16}>
            <Title level={4} style={{ margin: 0 }}>
              {data.user.name}
            </Title>
            <Space wrap style={{ marginTop: 8 }}>
              <Tag color="blue">
                {profile?.stage} — Grade {profile?.grade}
              </Tag>
              <Tag color="geekblue">{profile?.curriculum}</Tag>
              {profile?.school && (
                <Tag color={SCHOOL_TIER_META[profile.school.tier]?.color}>
                  {profile.school.name} • {profile.school.tier.replace('_', ' ')}
                </Tag>
              )}
              {profile?.subjects.map((subj) => (
                <Tag key={subj} icon={<BookOutlined />} color="cyan">
                  {subj}
                </Tag>
              ))}
            </Space>
          </Col>
          <Col xs={24} md={8} style={{ textAlign: 'right' }}>
            {!sub || sub.payment_status !== 'PAID' ? (
              <Button
                type="primary"
                size="large"
                icon={<CreditCardOutlined />}
                loading={paying}
                onClick={handlePayMonth}
              >
                Pay Monthly Tuition (Unlock 8 Sessions)
              </Button>
            ) : (
              <Tag color="green" style={{ fontSize: 13, padding: '4px 12px' }}>
                <CheckCircleOutlined /> Paid for {sub.month_year}
              </Tag>
            )}
          </Col>
        </Row>
      </Card>

      {/* Monthly Quota (8 Sessions / Month) & Expiry Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} md={8}>
          <Card>
            <Text type="secondary">Monthly Session Quota ({data.current_month})</Text>
            <Title level={3} style={{ margin: '6px 0' }}>
              {sub ? `${sub.remaining_quota} / ${sub.total_quota} Remaining` : '0 / 8 (Unpaid)'}
            </Title>
            <Progress
              percent={sub ? Math.round((sub.used_quota / sub.total_quota) * 100) : 0}
              status={sub?.is_expired ? 'exception' : 'active'}
              format={() => (sub ? `${sub.used_quota} attended` : 'Unpaid')}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Quota deducts when you click <strong>Attend</strong> (both Regular & Additional Class).
            </Text>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <Text type="secondary">Monthly Validity & Expiration</Text>
            <Title level={4} style={{ margin: '8px 0' }}>
              <ClockCircleOutlined style={{ color: '#2563eb', marginRight: 8 }} />
              {sub ? `Valid until ${dayjs(sub.expires_at).format('DD MMM YYYY')}` : 'Not Active Yet'}
            </Title>
            {sub?.is_expired ? (
              <Tag color="red">
                EXPIRED — {sub.forfeited_quota} unused session(s) forfeited at month-end
              </Tag>
            ) : (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Unused sessions expire automatically at the end of the month.
              </Text>
            )}
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text type="secondary">Regular Schedule (2 Sessions / Week)</Text>
              <Button
                size="small"
                type="primary"
                icon={<SettingOutlined />}
                onClick={openRegularScheduleModal}
              >
                {profile?.regular_schedules?.length ? 'Edit' : 'Set Schedule'}
              </Button>
            </div>
            <div style={{ marginTop: 10 }}>
              {profile?.regular_schedules?.length ? (
                <Space direction="vertical" size={4}>
                  {profile.regular_schedules.map((rs, idx) => (
                    <Tag key={idx} color="blue">
                      {WORKING_DAYS.find((d) => d.day === rs.day_of_week)?.name} {rs.start_time} —{' '}
                      {rs.subject}
                    </Tag>
                  ))}
                </Space>
              ) : (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Belum diatur — klik <strong>Set Schedule</strong> untuk memilih 2 jadwal reguler mingguan Anda.
                </Text>
              )}
            </div>
          </Card>
        </Col>
      </Row>

      {/* Weekly Schedule Grid (M T W Th Fr Sa x 12:00-18:00) matching whiteboard */}
      <Card
        title={
          <Space>
            <CalendarOutlined style={{ color: '#2563eb' }} />
            <span>
              Weekly Schedule ({weekStart.format('DD MMM')} –{' '}
              {weekStart.add(4, 'day').format('DD MMM YYYY')})
            </span>
          </Space>
        }
        extra={
          <Space>
            <Button
              size="small"
              icon={<LeftOutlined />}
              onClick={() => setWeekStart((w) => w.subtract(7, 'day'))}
            />
            <Button
              size="small"
              onClick={() => setWeekStart(getMondayOfWeek(dayjs()))}
            >
              This Week
            </Button>
            <Button
              size="small"
              icon={<RightOutlined />}
              onClick={() => setWeekStart((w) => w.add(7, 'day'))}
            />
          </Space>
        }
        style={{ marginBottom: 24 }}
      >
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
                    const b = bookingMap.get(`${d.dateStr}-${slot.start_time}`);
                    const isSelected = b && selectedBookingId === b.id;
                    return (
                      <td
                        key={`${d.dateStr}-${slot.start_time}`}
                        className={b ? 'clickable-cell' : undefined}
                        onClick={() => {
                          if (b) setSelectedBookingId(b.id);
                        }}
                        style={
                          isSelected
                            ? { border: '2px solid #60a5fa', background: '#1b2640' }
                            : undefined
                        }
                      >
                        {b ? (
                          <Tooltip title="Click to select, then click Attend">
                            <div
                              style={{
                                height: '100%',
                                padding: 6,
                                borderRadius: 6,
                                background:
                                  b.attendance_status === 'ATTENDED'
                                    ? 'rgba(34, 197, 94, 0.18)'
                                    : b.class_type === 'REGULAR'
                                      ? 'rgba(37, 99, 235, 0.25)'
                                      : 'rgba(147, 51, 234, 0.25)',
                                border:
                                  b.attendance_status === 'ATTENDED'
                                    ? '1px solid #22c55e'
                                    : b.class_type === 'REGULAR'
                                      ? '1px solid #3b82f6'
                                      : '1px solid #a855f7',
                              }}
                            >
                              <div style={{ fontWeight: 700, fontSize: 13 }}>{b.subject}</div>
                              <div style={{ fontSize: 11, color: '#d1d5db' }}>
                                {b.teacher_name}
                              </div>
                              <div style={{ marginTop: 4 }}>
                                <Tag
                                  color={
                                    b.attendance_status === 'ATTENDED'
                                      ? 'green'
                                      : b.class_type === 'REGULAR'
                                        ? 'blue'
                                        : 'purple'
                                  }
                                  style={{ fontSize: 10, marginRight: 0 }}
                                >
                                  {b.attendance_status === 'ATTENDED'
                                    ? 'ATTENDED'
                                    : b.class_type === 'REGULAR'
                                      ? 'Regular'
                                      : 'Additional'}
                                </Tag>
                              </div>
                            </div>
                          </Tooltip>
                        ) : (
                          <div style={{ color: '#374151', fontSize: 11, textAlign: 'center', marginTop: 28 }}>
                            —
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

        {/* Bottom-right Add & Attend action bar matching the whiteboard */}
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
          <div>
            {selectedBooking ? (
              <Text type="secondary">
                Selected: <Text strong>{selectedBooking.subject}</Text> on{' '}
                {selectedBooking.schedule_date} ({selectedBooking.start_time}–
                {selectedBooking.end_time}) —{' '}
                <Tag color={selectedBooking.class_type === 'REGULAR' ? 'blue' : 'purple'}>
                  {selectedBooking.class_type}
                </Tag>
              </Text>
            ) : (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Click any booked class cell above to select it, or use Add / Attend directly.
              </Text>
            )}
          </div>
          <Space>
            <Button
              size="large"
              icon={<PlusOutlined />}
              onClick={openAddClassModal}
              disabled={!sub || sub.payment_status !== 'PAID' || sub.is_expired || sub.remaining_quota <= 0}
            >
              Add (Additional Class)
            </Button>
            <Button
              type="primary"
              size="large"
              icon={<CheckCircleOutlined />}
              loading={attendingId !== null}
              onClick={() => handleAttend()}
              disabled={
                !sub ||
                sub.payment_status !== 'PAID' ||
                sub.is_expired ||
                sub.remaining_quota <= 0 ||
                (selectedBooking != null && selectedBooking.attendance_status !== 'BOOKED')
              }
            >
              Attend
            </Button>
          </Space>
        </div>
      </Card>

      {/* All Bookings Table */}
      <Card title="All Scheduled & Attended Sessions">
        <Table
          columns={bookingColumns}
          dataSource={data.bookings}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: 'No classes booked yet. Click "Add" to schedule a class!' }}
        />
      </Card>

      {/* Add Class Modal (Smart Teacher Availability Check) */}
      <Modal
        title="Add Class (Additional Class)"
        open={addModalOpen}
        onCancel={() => setAddModalOpen(false)}
        footer={null}
        width={760}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Additional Class uses your 8 monthly sessions quota when you click Attend."
          description="System automatically filters teachers matching your Stage/Grade & Curriculum and checks whether upcoming teacher slots are AVAILABLE (< 5 students) or FULL (5/5)."
        />

        <div style={{ marginBottom: 16 }}>
          <Text strong style={{ marginRight: 12 }}>
            Select Subject:
          </Text>
          <Select
            style={{ width: 220 }}
            value={addSubject}
            onChange={(subj) => {
              setAddSubject(subj);
              fetchAvailableForAdd(subj);
            }}
            options={(profile?.subjects || []).map((s) => ({ value: s, label: s }))}
          />
        </div>

        <Table
          columns={slotColumns}
          dataSource={availableSlots}
          rowKey="id"
          loading={loadingSlots}
          size="small"
          pagination={{ pageSize: 6 }}
          locale={{
            emptyText: `No upcoming teacher schedules found for ${addSubject} matching ${profile?.stage} Grade ${profile?.grade} (${profile?.curriculum}).`,
          }}
        />
      </Modal>

      {/* Set Regular Schedule Modal (2 Sessions / Week) */}
      <Modal
        title="Set Regular Schedule (2 Sessions / Week)"
        open={regModalOpen}
        onCancel={() => setRegModalOpen(false)}
        onOk={handleSaveRegularSchedule}
        okText="Save Regular Schedule"
        confirmLoading={savingReg}
        width={680}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Pilih 2 jadwal reguler per minggu (Senin–Jumat, 12:00–18:00)."
          description="Sistem otomatis mengecek slot guru yang tersedia sesuai tingkat (SD/SMP/SMA), kurikulum, dan mata pelajaran Anda."
        />
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {[
            { num: 1, slot: regSlot1, setSlot: setRegSlot1, options: regOptions1 },
            { num: 2, slot: regSlot2, setSlot: setRegSlot2, options: regOptions2 },
          ].map(({ num, slot, setSlot, options }) => {
            const selectedOpt = options.find(
              (o) =>
                o.day_of_week === slot.day_of_week &&
                o.start_time === slot.start_time &&
                o.teacher_id === slot.teacher_id
            );
            return (
              <Card
                key={num}
                size="small"
                style={{ background: '#12151c', border: '1px solid #242936' }}
                title={`Regular Schedule ${num}`}
              >
                <Row gutter={12}>
                  <Col xs={24} sm={8}>
                    <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                      Subject
                    </Text>
                    <Select
                      style={{ width: '100%' }}
                      value={slot.subject}
                      onChange={(subj) => setSlot({ subject: subj })}
                      options={(profile?.subjects || []).map((s) => ({ value: s, label: s }))}
                    />
                  </Col>
                  <Col xs={24} sm={16}>
                    <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                      Available Teacher Slot (Mon–Fri, 12:00–18:00, 1.5h)
                    </Text>
                    <Select
                      allowClear
                      style={{ width: '100%' }}
                      value={selectedOpt?.key}
                      onChange={(k) => {
                        const opt = options.find((o) => o.key === k);
                        setSlot((prev) => ({
                          subject: prev.subject,
                          day_of_week: opt?.day_of_week,
                          start_time: opt?.start_time,
                          teacher_id: opt?.teacher_id,
                        }));
                      }}
                      placeholder={
                        options.length === 0
                          ? `Belum ada jadwal guru tersedia untuk ${profile?.stage} (${profile?.curriculum}) - ${slot.subject || ''}`
                          : 'Pilih Hari & Jam Sesi'
                      }
                      options={options.map((o) => ({
                        value: o.key,
                        disabled: !o.is_available,
                        label: `${WORKING_DAYS.find((d) => d.day === o.day_of_week)?.name} ${o.start_time}–${o.end_time} • ${o.teacher_name} (${
                          o.is_available ? `${o.sample_slots_left}/5 left` : 'FULL'
                        })`,
                      }))}
                    />
                  </Col>
                </Row>
              </Card>
            );
          })}
        </Space>
      </Modal>
    </div>
  );
};

export default StudentDashboard;
