import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Form, Input, InputNumber, Modal, QRCode, Select, Skeleton, Space, Switch, Tag, Upload } from 'antd';
import { CameraOutlined, CheckCircleFilled, ClockCircleOutlined, DeleteOutlined, FileTextOutlined, PlusOutlined, SafetyCertificateOutlined, UploadOutlined } from '@ant-design/icons';
import { authAdminService } from '../../../services/authAdminService';
import { careService } from '../../../services/careService';
import { isWithinUploadLimit, MAX_UPLOAD_MB, toDisplayUrl } from '../../../utils/fileUrl';
import {
  apiError,
  ddmmyyyy,
  describeChange,
  initials,
  licenseExpiry,
  professionalPrefix,
  PROFILE_OPTIONS,
  PROFILE_SECTION_LABEL,
  PROFILE_STATUS_LABEL,
} from '../careUtils';
import '../care.css';

const ROLE_TAB = { DOCTOR: 'Bác sĩ', NURSE: 'Điều dưỡng', TECHNICIAN: 'Kỹ thuật viên' };
const TITLE_LABEL = {
  DOCTOR: 'Bác sĩ',
  NURSE: 'Điều dưỡng',
  TECHNICIAN: 'Kỹ thuật viên',
  RECEPTIONIST: 'Lễ tân',
  ACCOUNTANT: 'Kế toán',
  ADMINISTRATOR: 'Quản trị',
};
const LANGUAGES = ['Tiếng Việt', 'Tiếng Anh', 'Tiếng Pháp', 'Tiếng Trung', 'Tiếng Nhật', 'Tiếng Hàn'];
const PHONE_RULE = { pattern: /^0\d{9,10}$/, message: 'Số điện thoại không hợp lệ' };
/** Tên gốc (bỏ danh xưng cũ nếu đã ghi kèm trong họ tên). */
const bareName = (name = '') => name.replace(/^([\p{L}]+\.)+\s*/u, '');
const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const orNull = (v) => (v === '' || v === undefined ? null : v);

/** Chọn chuyên khoa sâu (tối đa 3) — điều khiển bởi Form.Item. */
function FocusPicker({ value = [], onChange }) {
  return (
    <div className="dcp-choice">
      {PROFILE_OPTIONS.focusAreas.map((f) => {
        const active = value.includes(f);
        return (
          <button
            key={f}
            type="button"
            aria-pressed={active}
            className={active ? 'is-active' : ''}
            disabled={!active && value.length >= PROFILE_OPTIONS.maxFocus}
            onClick={() => onChange?.(active ? value.filter((x) => x !== f) : [...value, f])}
          >
            {f}
          </button>
        );
      })}
    </div>
  );
}

/** Giá trị form từ hồ sơ. */
function toForm(p) {
  return {
    phone: p.phone,
    email: p.email,
    bio: p.public.bio,
    languages: p.public.languages,
    expertise: p.public.expertise,
    practiceSinceYear: p.public.practiceSinceYear,
    isAcceptingFamilies: p.public.isAcceptingFamilies,
    otherWorkplaces: p.public.otherWorkplaces,
    academicTitle: p.academicTitle || '',
    degree: p.degree || undefined,
    specialtyLevel: p.public.specialtyLevel || '',
    trainingInstitution: p.public.trainingInstitution,
    graduationYear: p.public.graduationYear,
    specialtyGroup: p.public.specialtyGroup || undefined,
    focusAreas: p.public.focusAreas,
    certificateNumber: p.certificate?.certificateNumber,
    issuedDate: p.certificate?.issuedDate,
    issuedBy: p.certificate?.issuedBy,
    scopeOfPractice: p.certificate?.scopeOfPractice,
  };
}

/** Hồ sơ cá nhân nhân viên (thiết kế trang 60–61). */
export default function StaffProfilePage() {
  const { message, modal } = App.useApp();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(null);
  const [docs, setDocs] = useState({ academic: [], license: null });
  const [pwOpen, setPwOpen] = useState(false);
  const [twoFaOpen, setTwoFaOpen] = useState(false);
  const [twoFaStatus, setTwoFaStatus] = useState({ enabled: false, verifiedAt: null });
  const [twoFaSetup, setTwoFaSetup] = useState(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [form] = Form.useForm();
  const [pwForm] = Form.useForm();
  const values = Form.useWatch([], form) || {};

  const apply = useCallback(
    (p) => {
      setProfile(p);
      form.setFieldsValue(toForm(p));
      setDocs({ academic: [], license: null });
    },
    [form],
  );

  const load = useCallback(async () => {
    try {
      const [p, tfa] = await Promise.all([
        careService.getMyProfile(),
        authAdminService.getTwoFactorStatus().catch(() => ({ enabled: false, verifiedAt: null })),
      ]);
      apply(p);
      setTwoFaStatus(tfa);
      setError(null);
    } catch (err) {
      setError(apiError(err, 'Không tải được hồ sơ'));
    }
  }, [apply]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const pendingOf = (section) => profile?.pendingRequests?.find((r) => r.section === section);

  const completeness = useMemo(() => {
    if (!profile) return 0;
    const p = profile;
    const fields = [p.fullName, p.phone, p.email, p.dateOfBirth, p.avatarUrl, p.degree, p.public.bio, p.public.specialtyGroup, p.certificate?.certificateNumber, p.certificate?.scopeOfPractice];
    return Math.round((fields.filter(Boolean).length / fields.length) * 100);
  }, [profile]);

  const uploadTo = async (file, kind) => {
    if (!isWithinUploadLimit(file)) {
      message.error(`Tệp tối đa ${MAX_UPLOAD_MB} MB`);
      return null;
    }
    setUploading(kind);
    try {
      return await careService.uploadFile(file);
    } catch (err) {
      message.error(apiError(err, 'Tải tệp thất bại'));
      return null;
    } finally {
      setUploading(null);
    }
  };

  const changeAvatar = async (file) => {
    if (!file.type.startsWith('image/')) {
      message.error('Chọn tệp ảnh (JPG, PNG)');
      return false;
    }
    const url = await uploadTo(file, 'avatar');
    if (url) {
      try {
        apply(await careService.updateMyProfile({ avatarUrl: url }));
        message.success('Đã đổi ảnh đại diện');
      } catch (err) {
        message.error(apiError(err, 'Không lưu được ảnh'));
      }
    }
    return false;
  };

  /** Lưu: mục cập nhật ngay → PATCH; mục 02/04/05 có thay đổi → gửi duyệt. */
  const save = async () => {
    let v;
    try {
      v = await form.validateFields();
    } catch {
      return;
    }
    const p = profile;
    const self = {
      phone: v.phone,
      email: orNull(v.email),
      bio: orNull(v.bio?.trim()),
      languages: v.languages || [],
      expertise: v.expertise || [],
      practiceSinceYear: v.practiceSinceYear ?? null,
      isAcceptingFamilies: v.isAcceptingFamilies,
      otherWorkplaces: (v.otherWorkplaces || []).filter((w) => w?.name?.trim()),
    };
    const current = { phone: p.phone, email: p.email, ...p.public };
    const selfPatch = Object.fromEntries(Object.entries(self).filter(([k, val]) => !sameJson(val, current[k])));

    const academic = {
      academicTitle: orNull(v.academicTitle),
      degree: orNull(v.degree),
      specialtyLevel: orNull(v.specialtyLevel),
      trainingInstitution: orNull(v.trainingInstitution?.trim()),
      graduationYear: v.graduationYear ?? null,
    };
    const academicChanged =
      !sameJson(academic.academicTitle, p.academicTitle) ||
      !sameJson(academic.degree, p.degree) ||
      !sameJson(academic.specialtyLevel, p.public.specialtyLevel) ||
      !sameJson(academic.trainingInstitution, p.public.trainingInstitution) ||
      !sameJson(academic.graduationYear, p.public.graduationYear);
    const specialty = { specialtyGroup: v.specialtyGroup, focusAreas: v.focusAreas || [] };
    const specialtyChanged = v.specialtyGroup && (!sameJson(specialty.specialtyGroup, p.public.specialtyGroup) || !sameJson(specialty.focusAreas, p.public.focusAreas));
    const license = {
      certificateNumber: v.certificateNumber?.trim(),
      issuedDate: v.issuedDate,
      issuedBy: v.issuedBy?.trim(),
      scopeOfPractice: v.scopeOfPractice?.trim(),
    };
    const c = p.certificate || {};
    const licenseChanged = license.certificateNumber && ['certificateNumber', 'issuedDate', 'issuedBy', 'scopeOfPractice'].some((k) => !sameJson(license[k], c[k]));

    if (!Object.keys(selfPatch).length && !academicChanged && !specialtyChanged && !licenseChanged) {
      message.info('Chưa có thay đổi nào');
      return;
    }
    setSaving(true);
    const done = [];
    try {
      if (Object.keys(selfPatch).length) {
        await careService.updateMyProfile(selfPatch);
        done.push('đã cập nhật thông tin cá nhân');
      }
      if (academicChanged) {
        await careService.submitProfileChange('ACADEMIC', { ...academic, documentUrls: docs.academic });
        done.push('gửi duyệt học hàm, học vị');
      }
      if (specialtyChanged) {
        await careService.submitProfileChange('SPECIALTY', specialty);
        done.push('gửi duyệt chuyên khoa');
      }
      if (licenseChanged) {
        if (!license.issuedDate || !license.issuedBy || !license.scopeOfPractice) throw new Error('Nhập đủ ngày cấp, nơi cấp và phạm vi hành nghề');
        await careService.submitProfileChange('LICENSE', { ...license, documentUrl: docs.license });
        done.push('gửi duyệt giấy phép');
      }
      message.success(`Đã ${done.join(', ')}`.replace('Đã đã', 'Đã'));
    } catch (err) {
      message.error(err?.response ? apiError(err, 'Không lưu được hồ sơ') : err.message);
    } finally {
      setSaving(false);
      load();
    }
  };

  const cancelRequest = (r) =>
    modal.confirm({
      title: `Huỷ yêu cầu "${PROFILE_SECTION_LABEL[r.section]}"?`,
      okText: 'Huỷ yêu cầu',
      cancelText: 'Đóng',
      onOk: async () => {
        await careService.cancelProfileChange(r.id);
        message.success('Đã huỷ yêu cầu');
        load();
      },
    });

  const changePassword = async () => {
    const v = await pwForm.validateFields();
    try {
      await authAdminService.changeOwnPassword(v.currentPassword, v.newPassword);
      message.success('Đổi mật khẩu thành công');
      setPwOpen(false);
      pwForm.resetFields();
    } catch (err) {
      message.error(apiError(err, 'Đổi mật khẩu thất bại'));
    }
  };

  const openTwoFactorModal = async () => {
    setTwoFaCode('');
    setTwoFaOpen(true);
    if (!twoFaStatus.enabled) {
      setTwoFaBusy(true);
      try {
        setTwoFaSetup(await authAdminService.setupTwoFactor());
      } catch (err) {
        message.error(apiError(err, 'Không khởi tạo được khóa 2FA'));
      } finally {
        setTwoFaBusy(false);
      }
    }
  };

  const toggleTwoFactor = async () => {
    if (!/^\d{6}$/.test(twoFaCode.trim())) {
      return message.warning('Vui lòng nhập đủ 6 chữ số từ ứng dụng Authenticator');
    }
    setTwoFaBusy(true);
    try {
      if (twoFaStatus.enabled) {
        await authAdminService.disableTwoFactor(twoFaCode.trim());
        message.success('Đã tắt xác thực 2 lớp (2FA)');
        setTwoFaSetup(null);
      } else {
        await authAdminService.enableTwoFactor(twoFaCode.trim());
        message.success('Đã kích hoạt xác thực 2 lớp (2FA) thành công');
      }
      setTwoFaOpen(false);
      setTwoFaCode('');
      await load();
      window.dispatchEvent(new Event('twoFactorUpdated'));
    } catch (err) {
      message.error(apiError(err, 'Mã xác thực 2FA không đúng'));
    } finally {
      setTwoFaBusy(false);
    }
  };

  if (error) {
    return (
      <div className="dcp">
        <div className="dcp-card">
          <div className="dcp-strong">{error}</div>
          <div className="dcp-muted">Hồ sơ cá nhân dành cho tài khoản đã gắn với nhân viên. Liên hệ phòng Nhân sự để liên kết tài khoản.</div>
        </div>
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="dcp">
        <Skeleton active paragraph={{ rows: 12 }} />
      </div>
    );
  }

  const p = profile;
  const isDoctor = p.title === 'DOCTOR';
  const prefix = professionalPrefix({ academicTitle: p.academicTitle, degree: p.degree, specialtyLevel: p.public.specialtyLevel, isDoctor });
  const previewPrefix = professionalPrefix({ academicTitle: orNull(values.academicTitle), degree: orNull(values.degree), specialtyLevel: orNull(values.specialtyLevel), isDoctor });
  const name = bareName(p.fullName);
  const displayName = `${prefix ? `${prefix} ` : ''}${name}`;
  const primary = p.assignments.find((a) => a.isPrimary) || p.assignments[0];
  const cert = p.certificate;
  const expiry = cert ? (cert.expiryDate ? new Date(cert.expiryDate) : licenseExpiry(cert.issuedDate)) : null;
  const formExpiry = licenseExpiry(values.issuedDate);
  const focus = values.focusAreas || [];
  const checks = [
    ['Giấy phép hành nghề', cert ? 'Đã đối chiếu, khớp' : 'Chưa cập nhật', !!cert],
    ['Văn bằng, học vị', p.degree ? 'Đã nộp bản scan' : 'Chưa cập nhật', !!p.degree],
    ['Chữ ký số trên đơn thuốc', cert?.signatureScanUrl ? 'Đã đăng ký' : 'Chưa đăng ký', !!cert?.signatureScanUrl],
    ['Đăng ký nơi hành nghề', `${p.assignments.length} nơi · ${p.public.otherWorkplaces.length} nơi làm việc khác`, p.assignments.length > 0],
  ];

  const pendingBanner = (section) => {
    const r = pendingOf(section);
    if (!r) return null;
    return (
      <div className="dcp-pending">
        <span>
          <ClockCircleOutlined /> Đang chờ duyệt: <b>{describeChange(r)}</b> · gửi {ddmmyyyy(r.requestedAt)}. Thông tin cũ vẫn được dùng.
        </span>
        <Button size="small" onClick={() => cancelRequest(r)}>
          Huỷ yêu cầu
        </Button>
      </div>
    );
  };

  const section = (no, title, desc, badge, children, pendingSection) => (
    <div className="dcp-card">
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 12 }}>
        <span className="dcp-section-no">{no}</span>
        <div style={{ flex: 1 }}>
          <div className="dcp-card__title">{title}</div>
          <div className="dcp-muted" style={{ fontSize: 11.5 }}>
            {desc}
          </div>
        </div>
        <span className={`dcp-pill dcp-pill--${badge === 'now' ? 'mint' : 'amber'}`}>{badge === 'now' ? 'Cập nhật ngay' : 'Thay đổi cần duyệt'}</span>
      </div>
      {pendingSection && pendingBanner(pendingSection)}
      {children}
    </div>
  );

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Tài khoản › Hồ sơ cá nhân</div>
          <h1 className="dcp-head__title">Hồ sơ cá nhân</h1>
          <div className="dcp-muted">Thông tin hành nghề dùng cho hồ sơ công khai, đơn thuốc, bệnh án điện tử và xếp lịch khám.</div>
        </div>
        <div className="dcp-segment">
          {Object.entries(ROLE_TAB).map(([k, label]) => (
            <button key={k} type="button" className={p.title === k ? 'is-active' : ''} disabled>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="dcp-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#e7eef7', borderColor: '#d3dfee', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="dcp-strong">{p.pendingRequests.length ? `${p.pendingRequests.length} thay đổi đang chờ duyệt` : completeness === 100 ? 'Hồ sơ đã xác minh' : 'Hồ sơ cần bổ sung'}</div>
          <div className="dcp-muted" style={{ fontSize: 11.5 }}>
            Cập nhật lần cuối {ddmmyyyy(p.updatedAt)}
            {cert ? ' · đã đối chiếu văn bản hành nghề' : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button icon={<SafetyCertificateOutlined />} onClick={openTwoFactorModal}>
            {twoFaStatus.enabled ? 'Quản lý 2FA (Đã bật)' : 'Bật xác thực 2FA'}
          </Button>
          <Button onClick={() => setPwOpen(true)}>Đổi mật khẩu</Button>
          <Button onClick={() => apply(p)}>Hoàn tác</Button>
          <Button type="primary" loading={saving} onClick={save}>
            Lưu & gửi duyệt
          </Button>
        </div>
      </div>

      <div className="dcp-grid" style={{ gridTemplateColumns: 'minmax(240px, 0.7fr) minmax(0, 2fr)' }}>
        <div className="dcp-stack">
          <div className="dcp-card" style={{ textAlign: 'center' }}>
            <div className="dcp-avatar" style={{ width: 84, height: 84, margin: '0 auto 10px', background: '#0c3060', color: '#fff', fontSize: 26 }}>
              {p.avatarUrl ? <img src={toDisplayUrl(p.avatarUrl)} alt={name} /> : initials(name)}
            </div>
            <div className="dcp-strong" style={{ fontSize: 15, textTransform: 'uppercase' }}>
              {displayName}
            </div>
            <div className="dcp-muted" style={{ fontSize: 11.5 }}>
              {[p.public.specialtyGroup, p.public.focusAreas[0]].filter(Boolean).join(' · ') || TITLE_LABEL[p.title]}
            </div>
            <div className="dcp-muted" style={{ fontSize: 11.5 }}>
              {p.staffCode} · {primary?.branchName || '—'}
            </div>
            <Upload accept="image/*" showUploadList={false} beforeUpload={changeAvatar}>
              <Button size="small" icon={<CameraOutlined />} loading={uploading === 'avatar'} style={{ marginTop: 10 }}>
                Đổi ảnh đại diện
              </Button>
            </Upload>
            <div style={{ textAlign: 'left', marginTop: 14 }}>
              <div className="dcp-metric__row">
                <span>Mức hoàn thiện hồ sơ</span>
                <b>{completeness}%</b>
              </div>
              <div className="dcp-bar">
                <span style={{ width: `${completeness}%` }} />
              </div>
              <div className="dcp-muted" style={{ fontSize: 11, marginTop: 4 }}>
                {completeness === 100 ? 'Đã đủ thông tin bắt buộc.' : 'Bổ sung ảnh, giới thiệu, chuyên khoa và giấy phép để hoàn thiện.'}
              </div>
            </div>
          </div>

          <div className="dcp-card">
            <div className="dcp-card__title" style={{ marginBottom: 10 }}>
              Trạng thái xác minh
            </div>
            {checks.map(([t, d, ok]) => (
              <div className="dcp-check" key={t}>
                {ok ? <CheckCircleFilled style={{ color: '#0c7a4b' }} /> : <ClockCircleOutlined style={{ color: '#925004' }} />}
                <div>
                  <b>{t}</b>
                  <span className="dcp-muted">{d}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="dcp-card">
            <div className="dcp-card__title" style={{ marginBottom: 10 }}>
              Hiển thị trên website
            </div>
            <div style={{ border: '1px solid #e1e7eb', borderRadius: 10, padding: 10 }}>
              <div className="dcp-muted" style={{ fontSize: 10.5 }}>
                {isDoctor ? 'Bác sĩ gia đình' : TITLE_LABEL[p.title] || 'Nhân viên'} · D-CARE
              </div>
              <div className="dcp-strong" style={{ textTransform: 'uppercase' }}>
                {displayName}
              </div>
              <div className="dcp-muted" style={{ fontSize: 11 }}>
                {[p.public.specialtyGroup, primary?.branchName].filter(Boolean).join(' · ') || cert?.scopeOfPractice || '—'}
              </div>
              {p.public.focusAreas.length > 0 && (
                <div className="dcp-tags">
                  {p.public.focusAreas.map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </div>
              )}
              {p.public.bio && (
                <div className="dcp-muted" style={{ fontSize: 11, marginTop: 6, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {p.public.bio}
                </div>
              )}
              {cert && (
                <div className="tier-GREEN" style={{ fontSize: 11, marginTop: 4 }}>
                  ✓ Hành nghề đã xác minh
                </div>
              )}
            </div>
            <div className="dcp-muted" style={{ fontSize: 11, marginTop: 6 }}>
              Số chứng chỉ / giấy phép không hiển thị công khai.
            </div>
          </div>

          <div className="dcp-card">
            <div className="dcp-card__title" style={{ marginBottom: 10 }}>
              Lịch sử thay đổi
            </div>
            {p.history.length === 0 && <div className="dcp-muted">Chưa có thay đổi.</div>}
            {p.history.slice(0, 8).map((r) => {
              const [tone, label] = PROFILE_STATUS_LABEL[r.status] || [];
              return (
                <div className="dcp-history__item" key={r.id}>
                  <b>
                    {PROFILE_SECTION_LABEL[r.section]}: {describeChange(r)}
                  </b>
                  <span>
                    {ddmmyyyy(r.reviewedAt || r.requestedAt)} · {r.section === 'SELF' ? 'Tự cập nhật' : `${label}${r.reviewedByName ? ` · ${r.reviewedByName}` : ''}`}
                    {r.reviewNote ? ` · “${r.reviewNote}”` : ''}
                  </span>
                  {r.section !== 'SELF' && <span className={`dcp-pill dcp-pill--${tone}`} style={{ marginLeft: 6 }}>{label}</span>}
                </div>
              );
            })}
          </div>
        </div>

        <Form form={form} layout="vertical" className="dcp-stack" requiredMark={false}>
          {section(
            '01',
            'Thông tin cá nhân',
            'Họ tên, ngày sinh và mã nhân viên lấy từ hồ sơ nhân sự; liên hệ công việc và phần giới thiệu tự cập nhật.',
            'now',
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0 12px' }}>
                <Form.Item label="Họ và tên · Nhân sự quản lý">
                  <Input value={name} disabled />
                </Form.Item>
                <Form.Item label="Mã nhân viên · Nhân sự quản lý">
                  <Input value={p.staffCode} disabled />
                </Form.Item>
                <Form.Item label="Ngày sinh · Nhân sự quản lý">
                  <Input value={ddmmyyyy(p.dateOfBirth)} disabled />
                </Form.Item>
                <Form.Item label="Số điện thoại công việc" name="phone" rules={[{ required: true, message: 'Nhập số điện thoại' }, PHONE_RULE]}>
                  <Input />
                </Form.Item>
                <Form.Item label="Email công việc" name="email" rules={[{ type: 'email', message: 'Email không hợp lệ' }]}>
                  <Input />
                </Form.Item>
                <Form.Item label="Chức danh nghề nghiệp">
                  <Input value={TITLE_LABEL[p.title]} disabled />
                </Form.Item>
              </div>
              <Form.Item label="Giới thiệu / tiểu sử · hiển thị trên website" name="bio">
                <Input.TextArea rows={4} maxLength={2000} showCount placeholder="Quá trình đào tạo, kinh nghiệm, quan điểm chăm sóc người bệnh..." />
              </Form.Item>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1fr 1fr', gap: '0 12px' }}>
                <Form.Item label="Thế mạnh chuyên môn" name="expertise">
                  <Select mode="tags" maxCount={10} placeholder="VD: Tăng huyết áp" tokenSeparators={[',']} />
                </Form.Item>
                <Form.Item label="Ngôn ngữ khám" name="languages">
                  <Select mode="tags" maxCount={10} options={LANGUAGES.map((l) => ({ value: l, label: l }))} />
                </Form.Item>
                <Form.Item label="Năm bắt đầu hành nghề" name="practiceSinceYear">
                  <InputNumber min={1950} max={new Date().getFullYear()} style={{ width: '100%' }} />
                </Form.Item>
                {isDoctor && (
                  <Form.Item label="Nhận hộ gia đình mới" name="isAcceptingFamilies" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                )}
              </div>
            </>,
          )}

          {section(
            '02',
            'Học hàm, học vị',
            'Dùng để tạo danh xưng trên website, đơn thuốc và bệnh án điện tử. Cần nộp bản scan văn bằng.',
            'review',
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0 12px' }}>
                <Form.Item label="Học hàm" name="academicTitle">
                  <Select options={PROFILE_OPTIONS.academicTitles} />
                </Form.Item>
                <Form.Item label="Học vị" name="degree">
                  <Select options={PROFILE_OPTIONS.degrees} allowClear placeholder="Chọn" />
                </Form.Item>
                <Form.Item label="Trình độ chuyên khoa" name="specialtyLevel">
                  <Select options={PROFILE_OPTIONS.specialtyLevels} />
                </Form.Item>
                <Form.Item label="Cơ sở đào tạo" name="trainingInstitution" style={{ gridColumn: 'span 2' }}>
                  <Input maxLength={200} placeholder="VD: Đại học Y Hà Nội" />
                </Form.Item>
                <Form.Item label="Năm tốt nghiệp" name="graduationYear">
                  <InputNumber min={1950} max={new Date().getFullYear()} style={{ width: '100%' }} />
                </Form.Item>
              </div>
              <div className="dcp-note dcp-note--soft" style={{ marginTop: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span>
                  Danh xưng hiển thị <b style={{ textTransform: 'uppercase' }}>{`${previewPrefix ? `${previewPrefix} ` : ''}${name}`}</b>
                </span>
                <Upload
                  accept="application/pdf,image/*"
                  showUploadList={false}
                  beforeUpload={async (file) => {
                    const url = await uploadTo(file, 'academic');
                    if (url) setDocs((d) => ({ ...d, academic: [...d.academic, url] }));
                    return false;
                  }}
                >
                  <Button size="small" icon={<UploadOutlined />} loading={uploading === 'academic'}>
                    Văn bằng: {docs.academic.length} tệp mới
                  </Button>
                </Upload>
              </div>
            </>,
            'ACADEMIC',
          )}

          {section(
            '03',
            'Nơi làm việc',
            'Chi nhánh chính quyết định lịch trực, danh sách hộ được giao và quyền truy cập bệnh án.',
            'now',
            <>
              {p.assignments.map((a) => (
                <div className="dcp-list-row" key={a.id}>
                  <span>{a.branchName || a.branchId}</span>
                  <span className={`dcp-pill dcp-pill--${a.isPrimary ? 'mint' : 'outline'}`}>{a.isPrimary ? 'Chi nhánh chính' : 'Kiêm nhiệm'}</span>
                </div>
              ))}
              {!p.assignments.length && <div className="dcp-muted">Chưa được phân công chi nhánh — liên hệ phòng Nhân sự.</div>}
              <div className="dcp-field-label">Nơi làm việc khác (kiêm nhiệm, ngoài giờ)</div>
              <Form.List name="otherWorkplaces">
                {(fields, { add, remove }) => (
                  <>
                    {fields.map((f) => (
                      <div key={f.key} style={{ display: 'grid', gridTemplateColumns: '2fr 1.3fr 1.3fr auto', gap: 8 }}>
                        <Form.Item name={[f.name, 'name']} rules={[{ required: true, message: 'Nhập tên cơ sở' }]}>
                          <Input placeholder="Tên cơ sở" maxLength={200} />
                        </Form.Item>
                        <Form.Item name={[f.name, 'role']}>
                          <Input placeholder="Vị trí" maxLength={120} />
                        </Form.Item>
                        <Form.Item name={[f.name, 'schedule']}>
                          <Input placeholder="Thời gian (VD: T7 8–12h)" maxLength={120} />
                        </Form.Item>
                        <Button icon={<DeleteOutlined />} onClick={() => remove(f.name)} aria-label="Xóa" />
                      </div>
                    ))}
                    <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ name: '', role: '', schedule: '' })}>
                      Thêm nơi làm việc
                    </Button>
                  </>
                )}
              </Form.List>
              <div className="dcp-muted" style={{ fontSize: 11, marginTop: 8 }}>
                Nơi làm việc khác phải được đăng ký hành nghề theo quy định; D-CARE dùng thông tin này để tránh xếp lịch trùng giờ.
              </div>
            </>,
          )}

          {section(
            '04',
            'Chuyên khoa',
            'Chuyên khoa sâu hiện trên hồ sơ công khai và dùng để gợi ý điều phối ca khám, chuyển tuyến.',
            'review',
            <>
              <Form.Item label="Nhóm chuyên khoa" name="specialtyGroup" extra={`${PROFILE_OPTIONS.specialtyGroups.length} nhóm chuyên khoa dùng chung toàn hệ thống D-CARE.`}>
                <Select placeholder="Chọn nhóm chuyên khoa" options={PROFILE_OPTIONS.specialtyGroups.map((g) => ({ value: g, label: g }))} style={{ maxWidth: 360 }} />
              </Form.Item>
              <div className="dcp-field-label">Chuyên khoa sâu · chọn tối đa {PROFILE_OPTIONS.maxFocus}</div>
              <Form.Item name="focusAreas" noStyle>
                <FocusPicker />
              </Form.Item>
              <div className="dcp-muted" style={{ fontSize: 11.5, marginTop: 6 }}>
                Đã chọn {focus.length}/{PROFILE_OPTIONS.maxFocus}.
              </div>
            </>,
            'SPECIALTY',
          )}

          {section(
            '05',
            'Chứng chỉ / giấy phép hành nghề',
            'Đối chiếu với văn bản gốc và hệ thống quản lý hành nghề khám bệnh, chữa bệnh trước khi được xếp lịch khám.',
            'review',
            <>
              <div className="dcp-choice" style={{ marginBottom: 12 }}>
                <button type="button" className={values.issuedDate && values.issuedDate < '2024-01-01' ? 'is-active' : ''} disabled>
                  Chứng chỉ hành nghề · cấp trước 01/01/2024, không ghi thời hạn
                </button>
                <button type="button" className={!values.issuedDate || values.issuedDate >= '2024-01-01' ? 'is-active' : ''} disabled>
                  Giấy phép hành nghề · cấp từ 01/01/2024, thời hạn 5 năm
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0 12px' }}>
                <Form.Item label="Số giấy phép hành nghề" name="certificateNumber" rules={[{ max: 50 }]}>
                  <Input placeholder="VD: 012345/HNO-GPHN" />
                </Form.Item>
                <Form.Item label="Ngày cấp" name="issuedDate">
                  <Input type="date" max={new Date().toISOString().slice(0, 10)} />
                </Form.Item>
                <Form.Item label="Thời hạn" extra={formExpiry ? 'Giấy phép có thời hạn 5 năm; nhắc gia hạn trước 6 tháng.' : undefined}>
                  <Input value={values.issuedDate ? (formExpiry ? `Đến ${ddmmyyyy(formExpiry)}` : 'Không thời hạn') : expiry ? `Đến ${ddmmyyyy(expiry)}` : '—'} disabled />
                </Form.Item>
                <Form.Item label="Nơi cấp" name="issuedBy" style={{ gridColumn: 'span 3' }}>
                  <Input maxLength={200} placeholder="VD: Sở Y tế Hà Nội" />
                </Form.Item>
                <Form.Item label="Phạm vi hoạt động chuyên môn" name="scopeOfPractice" extra="Ghi đúng như trên chứng chỉ / giấy phép." style={{ gridColumn: 'span 3' }}>
                  <Input maxLength={500} />
                </Form.Item>
              </div>
              <div className="dcp-portal__file" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <span>
                  <FileTextOutlined /> {docs.license ? 'Đã tải bản mới' : `GPHN_${p.staffCode}.pdf`}
                  <span className="dcp-muted" style={{ fontSize: 11, marginLeft: 8 }}>
                    Ảnh chụp hoặc bản scan 2 mặt · PDF, JPG ≤ {MAX_UPLOAD_MB} MB
                  </span>
                </span>
                <Upload
                  accept="application/pdf,image/*"
                  showUploadList={false}
                  beforeUpload={async (file) => {
                    const url = await uploadTo(file, 'license');
                    if (url) setDocs((d) => ({ ...d, license: url }));
                    return false;
                  }}
                >
                  <Button size="small" icon={<UploadOutlined />} loading={uploading === 'license'}>
                    Tải bản mới
                  </Button>
                </Upload>
              </div>
              {cert && (
                <div className="tier-GREEN" style={{ fontSize: 12, marginTop: 10 }}>
                  ● Đã đối chiếu với hệ thống quản lý hành nghề khám bệnh, chữa bệnh · khớp thông tin.
                </div>
              )}
            </>,
            'LICENSE',
          )}
          <div className="dcp-muted" style={{ fontSize: 11 }}>
            Thay đổi ở mục 02, 04, 05 được phòng Nhân sự và bộ phận Kiểm soát chất lượng duyệt trong 2 ngày làm việc; trong thời gian chờ, thông tin cũ vẫn được dùng. Mọi
            thay đổi được ghi nhật ký (audit log).
          </div>
        </Form>
      </div>

      <Modal title="Đổi mật khẩu" open={pwOpen} forceRender onCancel={() => setPwOpen(false)} onOk={changePassword} okText="Lưu" cancelText="Huỷ">
        <Form form={pwForm} layout="vertical">
          <Form.Item name="currentPassword" label="Mật khẩu hiện tại" rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item name="newPassword" label="Mật khẩu mới" rules={[{ required: true, min: 6, message: 'Tối thiểu 6 ký tự' }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="Xác nhận mật khẩu"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận' },
              ({ getFieldValue }) => ({
                validator: (_, v) => (v === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error('Không khớp'))),
              }),
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Xác thực 2 lớp (TOTP Authenticator)"
        open={twoFaOpen}
        onCancel={() => setTwoFaOpen(false)}
        onOk={toggleTwoFactor}
        confirmLoading={twoFaBusy}
        okText={twoFaStatus.enabled ? 'Xác nhận tắt 2FA' : 'Kích hoạt 2FA'}
        cancelText="Đóng"
        width={440}
      >
        {twoFaStatus.enabled ? (
          <Space orientation="vertical" size={12} style={{ width: '100%' }}>
            <Tag color="green" icon={<SafetyCertificateOutlined />}>2FA đang hoạt động cho tài khoản của bạn</Tag>
            <div className="dcp-muted">
              Để tắt xác thực 2 lớp, hãy mở Google Authenticator / Authy và nhập mã 6 số hiện tại:
            </div>
            <Input
              placeholder="Nhập mã 6 số..."
              maxLength={6}
              value={twoFaCode}
              onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
          </Space>
        ) : (
          <Space orientation="vertical" size={12} style={{ width: '100%', alignItems: 'center' }}>
            <div className="dcp-muted" style={{ textAlign: 'center' }}>
              Quét mã QR bên dưới bằng <b>Google Authenticator</b>, <b>Microsoft Authenticator</b> hoặc <b>Authy</b>:
            </div>
            {twoFaSetup?.otpauthUrl && <QRCode value={twoFaSetup.otpauthUrl} size={180} />}
            {twoFaSetup?.secret && (
              <div style={{ fontSize: 12, textAlign: 'center' }}>
                Hoặc nhập khóa thủ công: <code>{twoFaSetup.secret}</code>
              </div>
            )}
            <Input
              placeholder="Nhập mã 6 số xác nhận kích hoạt..."
              maxLength={6}
              value={twoFaCode}
              onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ''))}
              style={{ textAlign: 'center', letterSpacing: 4, fontWeight: 700 }}
            />
          </Space>
        )}
      </Modal>
    </div>
  );
}
