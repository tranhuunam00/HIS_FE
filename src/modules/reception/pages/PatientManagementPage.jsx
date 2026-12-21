import { useEffect, useState } from 'react';
import { Table, Button, Input, Space, Modal, Form, Select, DatePicker, message, Row, Col, Divider, Tabs, Dropdown, Alert, Typography } from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  ScanOutlined,
  EditOutlined,
  KeyOutlined,
  LoginOutlined,
  MoreOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { patientService } from '../../../services/patientService';
import { parseVietnamCccdQr } from '../../../utils/cccdQr';
import CheckInModal from '../components/CheckInModal';
import { PageContainer, PageHeader, SectionCard, EmptyState } from '../../../components/Page/Page';
import usePermissions, { getActiveBranchId } from '../../../hooks/usePermissions';
import { formatDate, getAge, GENDER_LABEL, EMPTY_TEXT, API_DATE_FORMAT, DATE_FORMAT } from '../../../utils/format';
import { DEFAULT_PAGE_SIZE } from '../../../constants/app';

const { Text } = Typography;

const GOOGLE_PHONE_PREFIX = 'GOOGLE-';
const PLACEHOLDER_DOB = '1900-01-01';
const PHONE_PATTERN = /^[0-9]{10}$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const isIncompleteProfile = (p) => p?.phone?.startsWith(GOOGLE_PHONE_PREFIX) || p?.dob === PLACEHOLDER_DOB;

export default function PatientManagementPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState([]);
  const [searchText, setSearchText] = useState('');

  const [formVisible, setFormVisible] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const [checkInVisible, setCheckInVisible] = useState(false);
  const [checkInPatient, setCheckInPatient] = useState(null);

  const [resetPwdVisible, setResetPwdVisible] = useState(false);
  const [resetPatient, setResetPatient] = useState(null);
  const [resetForm] = Form.useForm();
  const [resettingPwd, setResettingPwd] = useState(false);
  const [qrScanVisible, setQrScanVisible] = useState(false);
  const [qrRawInput, setQrRawInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);

  const { can } = usePermissions();
  const [activeBranchId, setActiveBranchId] = useState(getActiveBranchId());

  useEffect(() => {
    const onBranchChange = () => setActiveBranchId(getActiveBranchId());
    window.addEventListener('branchChanged', onBranchChange);
    return () => window.removeEventListener('branchChanged', onBranchChange);
  }, []);

  const fetchPatients = async (query = '') => {
    try {
      setLoading(true);
      const list = await patientService.getPatients(query);
      setData(list);
    } catch (err) {
      console.error(err);
      message.error('Không tải được danh sách bệnh nhân');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    patientService
      .getPatients('')
      .then(setData)
      .catch(() => message.error('Không tải được danh sách bệnh nhân'))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = () => {
    setSelectedPatient(null);
    form.resetFields();
    form.setFieldsValue({ gender: 'MALE' });
    setFormVisible(true);
  };

  const handleEdit = (record) => {
    setSelectedPatient(record);
    form.resetFields();
    form.setFieldsValue({ ...record, dob: record.dob ? dayjs(record.dob) : null });
    setFormVisible(true);
  };

  const handleCheckIn = (patient) => {
    setCheckInPatient(patient);
    setCheckInVisible(true);
  };

  const handleOpenResetPwd = (patient) => {
    setResetPatient(patient);
    resetForm.resetFields();
    setResetPwdVisible(true);
  };

  const handleResetPasswordSubmit = async () => {
    try {
      setResettingPwd(true);
      const values = await resetForm.validateFields();
      await patientService.resetPassword(resetPatient.id, values.password);
      message.success(`Đã đặt mật khẩu cho ${resetPatient.fullName}`);
      setResetPwdVisible(false);
    } catch (err) {
      if (err?.errorFields) return;
      console.error(err);
      message.error(err.response?.data?.message || 'Đặt mật khẩu thất bại');
    } finally {
      setResettingPwd(false);
    }
  };

  /** Áp dụng chuỗi QR chuẩn thẻ CCCD gắn chip vào biểu mẫu bệnh nhân. */
  const applyCccdQrString = (rawText) => {
    try {
      const parsed = parseVietnamCccdQr(rawText);
      form.setFieldsValue({
        cccd: parsed.cccd,
        fullName: parsed.fullName,
        dob: parsed.dobIso ? dayjs(parsed.dobIso) : null,
        gender: parsed.gender,
        address: parsed.address,
      });
      setQrScanVisible(false);
      setQrRawInput('');
      setCameraActive(false);
      message.success(`Đã đọc thông tin CCCD của ${parsed.fullName}`);
    } catch (err) {
      message.error(err?.message || 'Mã QR CCCD không đúng định dạng chuẩn');
    }
  };

  /** Đọc mã QR CCCD từ camera trình duyệt bằng BarcodeDetector API (nếu thiết bị hỗ trợ). */
  useEffect(() => {
    if (!qrScanVisible || !cameraActive) return undefined;
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      message.warning('Trình duyệt chưa hỗ trợ quét trực tiếp từ camera; hãy dùng máy quét cầm tay hoặc dán chuỗi QR.');
      setCameraActive(false);
      return undefined;
    }

    let cancelled = false;
    let stream = null;
    let timer = null;
    const videoEl = document.getElementById('dcare-cccd-qr-video');

    const startScan = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        timer = setInterval(async () => {
          if (!videoEl || videoEl.readyState < 2) return;
          try {
            const codes = await detector.detect(videoEl);
            if (codes?.[0]?.rawValue) {
              clearInterval(timer);
              stream?.getTracks().forEach((t) => t.stop());
              applyCccdQrString(codes[0].rawValue);
            }
          } catch {
            /* bỏ qua khung hình chưa bắt được QR */
          }
        }, 350);
      } catch {
        message.error('Không mở được camera quét QR CCCD');
        setCameraActive(false);
      }
    };

    startScan();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [qrScanVisible, cameraActive]);

  const handleSave = async () => {
    try {
      setSaving(true);
      const values = await form.validateFields();
      const payload = {};
      Object.keys(values).forEach((key) => {
        payload[key] = values[key] === '' ? null : values[key];
      });
      if (values.dob) payload.dob = values.dob.format(API_DATE_FORMAT);

      if (selectedPatient) {
        await patientService.updatePatient(selectedPatient.id, payload);
        message.success('Đã cập nhật hồ sơ bệnh nhân');
      } else {
        await patientService.createPatient(payload);
        message.success('Đã tạo hồ sơ bệnh nhân');
      }
      setFormVisible(false);
      fetchPatients(searchText);
    } catch (err) {
      if (err?.errorFields) return;
      console.error(err);
      message.error(err.response?.data?.message || 'Lưu hồ sơ thất bại');
    } finally {
      setSaving(false);
    }
  };

  const canEdit = can('canUpdatePatient');
  const canCheckIn = can('canCheckIn');
  const canRegister = can('canRegisterPatient');

  const columns = [
    {
      title: 'Bệnh nhân',
      key: 'patient',
      width: 240,
      fixed: 'left',
      render: (_, r) => (
        <div style={{ lineHeight: 1.35 }}>
          <div style={{ fontWeight: 600 }}>{r.fullName}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {r.patientCode}
            {isIncompleteProfile(r) && <Text type="warning" style={{ fontSize: 12 }}> · Thiếu thông tin</Text>}
          </Text>
        </div>
      ),
    },
    {
      title: 'Ngày sinh',
      dataIndex: 'dob',
      key: 'dob',
      width: 110,
      render: (dob) => {
        const age = getAge(dob);
        if (age === null) return <Text type="secondary">{EMPTY_TEXT}</Text>;
        return (
          <div style={{ lineHeight: 1.35 }}>
            <div>{formatDate(dob)}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>{age} tuổi</Text>
          </div>
        );
      },
    },
    {
      title: 'Giới tính',
      dataIndex: 'gender',
      key: 'gender',
      width: 80,
      render: (g) => GENDER_LABEL[g] || EMPTY_TEXT,
    },
    {
      title: 'Số điện thoại',
      dataIndex: 'phone',
      key: 'phone',
      width: 120,
      render: (phone) => (phone?.startsWith(GOOGLE_PHONE_PREFIX) ? <Text type="secondary">{EMPTY_TEXT}</Text> : phone),
    },
    {
      title: 'CCCD',
      dataIndex: 'cccd',
      key: 'cccd',
      width: 130,
      render: (v) => v || <Text type="secondary">{EMPTY_TEXT}</Text>,
    },
    {
      title: 'Địa chỉ',
      dataIndex: 'address',
      key: 'address',
      ellipsis: { showTitle: true },
      render: (v) => v || <Text type="secondary">{EMPTY_TEXT}</Text>,
    },
    {
      title: '',
      key: 'actions',
      width: 140,
      align: 'right',
      fixed: 'right',
      render: (_, record) => {
        const moreItems = [
          canEdit && { key: 'edit', icon: <EditOutlined />, label: 'Sửa hồ sơ', onClick: () => handleEdit(record) },
          canEdit && { key: 'pwd', icon: <KeyOutlined />, label: 'Đặt mật khẩu app', onClick: () => handleOpenResetPwd(record) },
        ].filter(Boolean);
        return (
          <Space size={4} onClick={(e) => e.stopPropagation()}>
            {canCheckIn && (
              <Button type="primary" icon={<LoginOutlined />} onClick={() => handleCheckIn(record)}>
                Tiếp nhận
              </Button>
            )}
            {moreItems.length > 0 && (
              <Dropdown menu={{ items: moreItems }} trigger={['click']} placement="bottomRight">
                <Button type="text" icon={<MoreOutlined />} aria-label="Thao tác khác" />
              </Dropdown>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={<TeamOutlined />}
        title="Hồ sơ bệnh nhân"
        description="Tìm bệnh nhân cũ để tiếp nhận nhanh, hoặc tạo hồ sơ mới."
        extra={
          canRegister && (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              Thêm bệnh nhân
            </Button>
          )
        }
      />

      <SectionCard
        title={`Danh sách bệnh nhân (${data.length})`}
        extra={
          <Input.Search
            allowClear
            placeholder="Tên, SĐT, CCCD hoặc mã BN"
            style={{ width: 300 }}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onSearch={(v) => fetchPatients(v)}
            enterButton={<SearchOutlined />}
          />
        }
        bodyPadding={false}
      >
        <Table
          dataSource={data}
          columns={columns}
          rowKey="id"
          loading={loading}
          scroll={{ x: 960 }}
          onRow={(record) => ({
            onDoubleClick: () => canEdit && handleEdit(record),
            style: { cursor: canEdit ? 'pointer' : 'default' },
          })}
          locale={{
            emptyText: (
              <EmptyState
                description={searchText ? 'Không tìm thấy bệnh nhân phù hợp' : 'Chưa có hồ sơ bệnh nhân'}
                action={
                  canRegister && (
                    <Button icon={<PlusOutlined />} onClick={handleAdd}>
                      Tạo hồ sơ mới
                    </Button>
                  )
                }
              />
            ),
          }}
          pagination={{
            pageSize: DEFAULT_PAGE_SIZE,
            showSizeChanger: false,
            showTotal: (total, [from, to]) => `${from}–${to} / ${total} bệnh nhân`,
            style: { padding: '0 12px' },
          }}
        />
      </SectionCard>

      <Modal
        title={selectedPatient ? `Sửa hồ sơ · ${selectedPatient.fullName}` : 'Tạo hồ sơ bệnh nhân'}
        open={formVisible}
        onCancel={() => setFormVisible(false)}
        onOk={handleSave}
        confirmLoading={saving}
        width={680}
        okText={selectedPatient ? 'Lưu thay đổi' : 'Tạo hồ sơ'}
        cancelText="Đóng"
        forceRender
      >
        {isIncompleteProfile(selectedPatient) && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 8 }}
            title="Bệnh nhân đăng nhập bằng Google, hồ sơ chưa đầy đủ"
            description={
              <>
                {selectedPatient?.phone?.startsWith(GOOGLE_PHONE_PREFIX) && <div>Cần lấy số điện thoại thật của bệnh nhân.</div>}
                {selectedPatient?.dob === PLACEHOLDER_DOB && <div>Ngày sinh đang là mặc định 01/01/1900, cần cập nhật lại.</div>}
              </>
            }
          />
        )}

        <Form form={form} layout="vertical">
          <Tabs
            defaultActiveKey="personal"
            tabBarExtraContent={
              canRegister && (
                <Button icon={<ScanOutlined />} onClick={() => setQrScanVisible(true)}>
                  Quét QR CCCD
                </Button>
              )
            }
            items={[
              {
                key: 'personal',
                label: 'Thông tin cá nhân',
                children: (
                  <>
                    <Row gutter={8}>
                      <Col xs={24} sm={8}>
                        <Form.Item
                          name="cccd"
                          label="Số CCCD"
                          // Không bắt buộc (trẻ em, người chưa mang giấy tờ): để trống được, Worklist sẽ cảnh báo "chưa có CCCD"
                          rules={[{ pattern: /^\d{12}$/, message: 'CCCD gồm 12 chữ số' }]}
                          extra="Không bắt buộc. Nên bổ sung khi bệnh nhân có giấy tờ."
                        >
                          <Input placeholder="12 chữ số" maxLength={12} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={16}>
                        <Form.Item name="fullName" label="Họ và tên" rules={[{ required: true, message: 'Nhập họ tên bệnh nhân' }]}>
                          <Input placeholder="Viết hoa có dấu" style={{ textTransform: 'uppercase' }} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={8}>
                      <Col xs={24} sm={8}>
                        <Form.Item name="dob" label="Ngày sinh" rules={[{ required: true, message: 'Chọn ngày sinh' }]}>
                          <DatePicker style={{ width: '100%' }} format={DATE_FORMAT} placeholder="dd/mm/yyyy" />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8}>
                        <Form.Item name="gender" label="Giới tính" rules={[{ required: true, message: 'Chọn giới tính' }]}>
                          <Select options={Object.entries(GENDER_LABEL).map(([value, label]) => ({ value, label }))} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={8}>
                        <Form.Item
                          name="phone"
                          label="Số điện thoại"
                          rules={[
                            { required: true, message: 'Nhập số điện thoại' },
                            { pattern: PHONE_PATTERN, message: 'Gồm 10 chữ số' },
                          ]}
                        >
                          <Input placeholder="09xxxxxxxx" maxLength={10} />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={8}>
                      <Col xs={24} sm={8}>
                        <Form.Item name="email" label="Email" rules={[{ type: 'email', message: 'Email không hợp lệ' }]}>
                          <Input placeholder="ten@email.com" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={16}>
                        <Form.Item name="address" label="Địa chỉ">
                          <Input placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Divider plain orientation="left" style={{ margin: '4px 0 8px', fontSize: 12, color: '#8c8c8c' }}>
                      Người giám hộ (nếu có)
                    </Divider>
                    <Row gutter={8}>
                      <Col xs={24} sm={10}>
                        <Form.Item name="guardianName" label="Họ tên">
                          <Input placeholder="Bố, mẹ hoặc người bảo hộ" />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={7}>
                        <Form.Item name="guardianPhone" label="Số điện thoại">
                          <Input placeholder="09xxxxxxxx" />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={7}>
                        <Form.Item name="guardianRelation" label="Quan hệ">
                          <Input placeholder="Bố, mẹ, anh…" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </>
                ),
              },
              {
                key: 'login',
                label: 'Tài khoản app bệnh nhân',
                children: (
                  <Row gutter={8}>
                    <Col xs={24} sm={8}>
                      <Form.Item
                        name="username"
                        label="Tên đăng nhập"
                        rules={[{ pattern: USERNAME_PATTERN, message: 'Chỉ gồm chữ, số, dấu . _ -' }]}
                      >
                        <Input placeholder="Mặc định: số điện thoại" autoComplete="off" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item name="email" label="Email đăng nhập" rules={[{ type: 'email', message: 'Email không hợp lệ' }]}>
                        <Input placeholder="ten@email.com" autoComplete="off" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Form.Item
                        name="password"
                        label={selectedPatient ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu'}
                        rules={[{ min: 6, message: 'Tối thiểu 6 ký tự' }]}
                      >
                        <Input.Password placeholder="Tối thiểu 6 ký tự" autoComplete="new-password" />
                      </Form.Item>
                    </Col>
                  </Row>
                ),
              },
            ]}
          />
        </Form>
      </Modal>

      <CheckInModal
        visible={checkInVisible}
        onCancel={() => setCheckInVisible(false)}
        onSuccess={() => fetchPatients(searchText)}
        patient={checkInPatient}
        branchId={activeBranchId}
      />

      <Modal
        title="Đặt mật khẩu app bệnh nhân"
        open={resetPwdVisible}
        onCancel={() => setResetPwdVisible(false)}
        onOk={handleResetPasswordSubmit}
        confirmLoading={resettingPwd}
        forceRender
        width={380}
        okText="Đặt mật khẩu"
        cancelText="Hủy"
      >
        <p style={{ margin: '0 0 8px', color: '#595959', fontSize: 12 }}>
          <strong>{resetPatient?.fullName}</strong> đăng nhập app bằng số điện thoại{' '}
          <strong>{resetPatient?.phone}</strong>
          {resetPatient?.email ? <> hoặc email <strong>{resetPatient.email}</strong></> : null}.
        </p>
        <Form form={resetForm} layout="vertical">
          <Form.Item
            label="Mật khẩu mới"
            name="password"
            rules={[
              { required: true, message: 'Nhập mật khẩu mới' },
              { min: 6, message: 'Tối thiểu 6 ký tự' },
            ]}
          >
            <Input.Password placeholder="Tối thiểu 6 ký tự" autoFocus />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Quét / Đọc mã QR trên thẻ CCCD gắn chip"
        open={qrScanVisible}
        onCancel={() => {
          setCameraActive(false);
          setQrScanVisible(false);
        }}
        onOk={() => applyCccdQrString(qrRawInput)}
        okText="Áp dụng vào hồ sơ"
        cancelText="Đóng"
        width={520}
      >
        <Space orientation="vertical" size={10} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            title="Hỗ trợ máy quét mã vạch cầm tay (USB/Bluetooth) hoặc camera thiết bị"
            description="Quét mã QR góc phải mặt trước thẻ CCCD. Khi dùng đầu đọc cầm tay, chỉ cần đặt con trỏ vào ô bên dưới và bóp cò quét."
          />
          <div>
            <Button
              icon={<ScanOutlined />}
              type={cameraActive ? 'default' : 'primary'}
              onClick={() => setCameraActive((v) => !v)}
            >
              {cameraActive ? 'Tắt camera quét QR' : 'Mở camera trình duyệt để quét'}
            </Button>
          </div>
          {cameraActive && (
            <video
              id="dcare-cccd-qr-video"
              playsInline
              muted
              style={{ width: '100%', maxHeight: 220, borderRadius: 8, background: '#07111d', objectFit: 'cover' }}
            />
          )}
          <Input.TextArea
            rows={3}
            value={qrRawInput}
            onChange={(e) => setQrRawInput(e.target.value)}
            placeholder="VD: 001092012345|012345678|NGUYEN VAN A|15081992|Nam|254 Minh Khai, Hai Ba Trung, Ha Noi|10052021"
            autoFocus
          />
        </Space>
      </Modal>
    </PageContainer>
  );
}
