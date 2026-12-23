import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Dropdown, Avatar, Badge, Card, Space, Button, Select, ConfigProvider, Modal, Form, Input, Divider, Typography, Result, message, App as AntdApp } from 'antd';
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  BuildOutlined,
  UserOutlined,
  SettingOutlined,
  MedicineBoxOutlined,
  CalendarOutlined,
  FileTextOutlined,
  LogoutOutlined,
  DollarOutlined,
  ShoppingCartOutlined,
  ClockCircleOutlined,
  HistoryOutlined,
  TeamOutlined,
  DownOutlined,
  ApartmentOutlined,
  GlobalOutlined,
  InboxOutlined,
  AppstoreOutlined,
  FileSearchOutlined,
  LinkOutlined,
  SafetyOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  ApiOutlined,
  LineChartOutlined,
  SolutionOutlined,
  VideoCameraOutlined,
  PhoneOutlined,
  HomeOutlined,
  CloseOutlined,
  FundOutlined,
  BankOutlined,
} from '@ant-design/icons';
import LoginPage from './modules/auth/pages/LoginPage';
import BrandLogo from './components/Brand/BrandLogo';
import { appTheme, UI_LAYOUT } from './theme/theme';
import viVN from 'antd/locale/vi_VN';
import OrgManagementPage from './modules/org/pages/OrgManagementPage';
import MedicalCatalogPage from './modules/medical/pages/MedicalCatalogPage';
import ScheduleManagementPage from './modules/engine/pages/ScheduleManagementPage';
import DoctorAttendancePage from './modules/engine/pages/DoctorAttendancePage';
import FormManagementPage from './modules/forms/pages/FormManagementPage';
import PatientManagementPage from './modules/reception/pages/PatientManagementPage';
import AppointmentManagementPage from './modules/reception/pages/AppointmentManagementPage';
import QueueDashboardPage from './modules/reception/pages/QueueDashboardPage';
import OrderManagementPage from './modules/billing/pages/OrderManagementPage';
import CashierPage from './modules/billing/pages/CashierPage';
import AuditLogsPage from './modules/auth/pages/AuditLogsPage';
import WebsiteContentPage from './modules/websiteAdmin/pages/WebsiteContentPage';
import WebsiteRequestsPage from './modules/websiteAdmin/pages/WebsiteRequestsPage';
import DradsIntegrationPage from './modules/integration/pages/DradsIntegrationPage';
import { clearCurrentUserCache, isSuperUser, checkBranchPermission } from './hooks/usePermissions';
import { PATIENT_ROLE } from './constants/app';
import { staffService } from './services/staffService';
import { orgService, BRANCHES_UPDATED_EVENT } from './services/orgService';
import { authAdminService } from './services/authAdminService';
import { patientService } from './services/patientService';
import { realtimeService } from './services/expansionService';
import { connectStaffRealtimeSocket } from './services/realtimeSocket';
import { startIncomingRingtone, stopIncomingRingtone, unlockCallAudio } from './utils/callTone';
import NotificationBell from './components/NotificationBell/NotificationBell';
import {
  desktopNotify,
  flashTitle,
  pushStaffNotice,
  requestDesktopNotifyPermission,
  stopFlashTitle,
  updateStaffNotice,
} from './utils/staffNotices';
import './App.css';
import { websiteRoutes } from './modules/website/routes';
import CarePanelPage from './modules/care/pages/CarePanelPage';
import PatientChartPage from './modules/care/pages/PatientChartPage';
import ReferralsPage from './modules/care/pages/ReferralsPage';
import FollowUpCallsPage from './modules/care/pages/FollowUpCallsPage';
import HomeVisitsPage from './modules/care/pages/HomeVisitsPage';
import PreventionPage from './modules/care/pages/PreventionPage';
import CareReportsPage from './modules/care/pages/CareReportsPage';
import StaffProfilePage from './modules/care/pages/StaffProfilePage';
import ProfileChangesPage from './modules/care/pages/ProfileChangesPage';
import PartnerReferralPage from './modules/care/pages/PartnerReferralPage';
import TelehealthChatPage from './modules/care/pages/TelehealthChatPage';
import PharmacyPage from './modules/pharmacy/pages/PharmacyPage';
import ChainHubPage from './modules/hub/pages/ChainHubPage';
import CorporateKskPage from './modules/corporate/pages/CorporateKskPage';
import CorporateHrPortalPage from './modules/corporate/pages/CorporateHrPortalPage';
import { CARE_ROUTES } from './modules/care/careUtils';

/** Vai trò làm việc trên D-CARE Pro (bác sĩ gia đình, điều dưỡng). */
const CARE_ROLES = ['DOCTOR', 'NURSE', 'ADMIN'];

const { Header, Sider, Content } = Layout;

// Modal.confirm / message dạng static render ngoài cây React → cấp lại theme xanh + locale cho chúng
ConfigProvider.config({
  holderRender: (children) => (
    <ConfigProvider theme={appTheme} componentSize="small" locale={viVN}>
      {children}
    </ConfigProvider>
  ),
});

/** Xoá token, chi nhánh đang chọn và thông tin người dùng đã nhớ của phiên hiện tại. */
function clearSession() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('activeBranchId');
  clearCurrentUserCache();
}

function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [branches, setBranches] = useState([]);
  const [activeBranchId, setActiveBranchId] = useState(localStorage.getItem('activeBranchId') || '');
  const [currentUser, setCurrentUser] = useState(null);
  const [profileModalVisible, setProfileModalVisible] = useState(false);
  const [profileForm] = Form.useForm();
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [patientOptions, setPatientOptions] = useState([]);
  const [patientSearching, setPatientSearching] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [waitingCalls, setWaitingCalls] = useState(0);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const fetchBranchesAndUser = async () => {
      try {
        let [list, user] = await Promise.all([
          orgService.getBranches(),
          authAdminService.getCurrentUser()
        ]);
        // Tài khoản bệnh nhân không dùng cổng nhân viên
        if (user?.roleName === PATIENT_ROLE) {
          message.error('Tài khoản bệnh nhân vui lòng dùng ứng dụng D-CARE dành cho bệnh nhân.');
          clearSession();
          navigate('/login', { replace: true });
          return;
        }

        // Chỉ cho chọn chi nhánh đang hoạt động
        let activeList = list.filter((b) => b.isActive !== false);

        if (!isSuperUser(user)) {
          // Chỉ các chi nhánh trong phạm vi tài khoản (backend chặn 403 với chi nhánh ngoài phạm vi)
          const allowedIds = new Set((user?.allowedBranches || []).map((b) => b.id));
          activeList = activeList.filter((b) => allowedIds.has(b.id));

          // Trong phạm vi đó, ưu tiên chi nhánh đã được cấp quyền nghiệp vụ
          const permittedIds = new Set(
            (user?.scopedPermissions || [])
              .filter((p) => Object.keys(p).some((k) => k.startsWith('can') && p[k] === true))
              .map((p) => p.branchId)
          );
          const permittedList = activeList.filter((b) => permittedIds.has(b.id));
          if (permittedList.length > 0) activeList = permittedList;
        }

        setBranches(activeList);
        setCurrentUser(user);
        list = activeList;

        if (list.length > 0) {
          const currentStored = localStorage.getItem('activeBranchId');
          const exists = list.some(b => b.id === currentStored);
          if (!currentStored || !exists) {
            // Ưu tiên: chi nhánh mặc định của tài khoản → nơi làm việc chính của nhân sự → chi nhánh đầu tiên
            let preferredId = user?.defaultBranchId;
            if (!preferredId && user?.staffId) {
              try {
                const staff = await staffService.getStaff(user.staffId);
                const assigns = staff?.assignments || [];
                preferredId = (assigns.find((a) => a.isPrimary) || assigns[0])?.branchId;
              } catch {
                /* không có quyền đọc hồ sơ nhân sự: dùng chi nhánh đầu tiên */
              }
            }
            const nextId = list.some((b) => b.id === preferredId) ? preferredId : list[0].id;
            localStorage.setItem('activeBranchId', nextId);
            setActiveBranchId(nextId);
            window.dispatchEvent(new Event('branchChanged'));
          }
        }
      } catch (err) {
        console.error('Lỗi tải dữ liệu Header:', err);
      }
    };
    fetchBranchesAndUser();
    const reloadUserOnly = () => authAdminService.getCurrentUser().then((u) => setCurrentUser(u)).catch(() => {});
    window.addEventListener(BRANCHES_UPDATED_EVENT, fetchBranchesAndUser);
    window.addEventListener('twoFactorUpdated', reloadUserOnly);
    return () => {
      window.removeEventListener(BRANCHES_UPDATED_EVENT, fetchBranchesAndUser);
      window.removeEventListener('twoFactorUpdated', reloadUserOnly);
    };
  }, [navigate]);

  // Lắng nghe cuộc gọi WebRTC & tin nhắn đến trên MỌI trang Portal (kể cả khi đang ở /admin/org)
  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const unlock = () => {
      unlockCallAudio();
      requestDesktopNotifyPermission();
    };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });

    realtimeService
      .listSessions()
      .then((list) => {
        const active = (list || []).filter((s) => s.status === 'WAITING' || s.status === 'ACTIVE');
        setWaitingCalls(active.length);
      })
      .catch(() => {});

    const sock = connectStaffRealtimeSocket();
    if (!sock) return () => window.removeEventListener('pointerdown', unlock);

    const onNotif = (n) => {
      if (n?.type === 'TELEHEALTH_WAITING') {
        setWaitingCalls((c) => Math.max(1, c + 1));
        const name = n.patientName || n.title || 'Người bệnh';
        setIncomingCall({
          roomCode: n.roomCode,
          patientName: name,
          patientPhone: n.patientPhone,
          body: n.body,
        });
        startIncomingRingtone();
        flashTitle(`📞 ${name} đang gọi…`);
        pushStaffNotice({
          id: `call-${n.roomCode}`,
          kind: 'CALL_WAITING',
          title: `${name} gọi khám từ xa`,
          body: `${n.patientPhone ? `${n.patientPhone} · ` : ''}Phòng ${n.roomCode}`,
          roomCode: n.roomCode,
        });
        desktopNotify(`${name} đang gọi khám từ xa`, `Phòng ${n.roomCode} — bấm để nghe máy`, {
          tag: `call-${n.roomCode}`,
          onClick: () => navigate(`${CARE_ROUTES.TELEHEALTH}?room=${encodeURIComponent(n.roomCode)}`),
        });
      } else if (n?.type === 'CARE_CHAT') {
        message.info(`Tin nhắn mới: ${n.title || 'Người bệnh'} — ${n.body || ''}`);
        pushStaffNotice({
          kind: 'CHAT',
          title: n.title || 'Tin nhắn người bệnh',
          body: n.body,
          conversationId: n.conversationId,
        });
        desktopNotify(n.title || 'Tin nhắn người bệnh', n.body || '', {
          onClick: () => navigate(`${CARE_ROUTES.TELEHEALTH}?conv=${encodeURIComponent(n.conversationId)}`),
        });
      }
    };
    const onAnswered = (payload) => {
      if (payload?.roomCode) {
        updateStaffNotice(`call-${payload.roomCode}`, {
          kind: 'CALL_ENDED',
          body: `${payload.answeredBy || 'Bác sĩ'} đã nghe máy · Phòng ${payload.roomCode}`,
        });
      }
      onAnsweredOrEnded(payload);
    };
    const onEnded = (payload) => {
      // Người bệnh gác máy khi chưa ai nghe → cuộc gọi nhỡ
      setIncomingCall((cur) => {
        if (cur && payload?.roomCode && cur.roomCode === payload.roomCode) {
          updateStaffNotice(`call-${payload.roomCode}`, {
            kind: 'CALL_MISSED',
            title: `Cuộc gọi nhỡ: ${cur.patientName}`,
            read: false,
          });
        }
        return cur;
      });
      onAnsweredOrEnded(payload);
    };
    const onAnsweredOrEnded = (payload) => {
      setIncomingCall((cur) => {
        if (!cur || !payload?.roomCode || cur.roomCode === payload.roomCode) {
          stopIncomingRingtone();
          stopFlashTitle();
          return null;
        }
        return cur;
      });
      realtimeService
        .listSessions()
        .then((list) => setWaitingCalls((list || []).filter((s) => s.status === 'WAITING' || s.status === 'ACTIVE').length))
        .catch(() => {});
    };

    sock.on('notification:new', onNotif);
    sock.on('telehealth:answered', onAnswered);
    sock.on('telehealth:ended', onEnded);

    return () => {
      window.removeEventListener('pointerdown', unlock);
      sock.off('notification:new', onNotif);
      sock.off('telehealth:answered', onAnswered);
      sock.off('telehealth:ended', onEnded);
      stopIncomingRingtone();
      stopFlashTitle();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  const handleBranchChange = (value) => {
    localStorage.setItem('activeBranchId', value);
    setActiveBranchId(value);
    window.dispatchEvent(new Event('branchChanged'));
  };

  const handleLogout = () => {
    clearSession();
    navigate('/login');
  };

  const handleMenuClick = ({ key }) => {
    if (key === 'logout') {
      handleLogout();
    } else if (key === 'profile') {
      navigate(CARE_ROUTES.PROFILE);
    } else if (key === 'password') {
      setProfileModalVisible(true);
    }
  };

  const userMenuItems = [
    {
      key: 'profile',
      label: 'Hồ sơ cá nhân',
      icon: <UserOutlined />,
    },
    {
      key: 'password',
      label: 'Đổi mật khẩu',
      icon: <SettingOutlined />,
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      label: 'Đăng xuất',
      icon: <LogoutOutlined />,
      danger: true,
    },
  ];

  const hasRole = (roles) => {
    return currentUser && roles.includes(currentUser.roleName);
  };

  const hasBranchPermission = (permissionField) =>
    checkBranchPermission(currentUser, permissionField, activeBranchId || localStorage.getItem('activeBranchId'));

  const menuLink = (key, label) => <Link to={key}>{label}</Link>;

  const menuGroups = [
    {
      key: 'grp-care',
      label: 'D-CARE Pro',
      children: [
        { key: CARE_ROUTES.PANEL, icon: <AppstoreOutlined />, label: menuLink(CARE_ROUTES.PANEL, 'Bảng điều khiển hộ'), roles: CARE_ROLES },
        { key: CARE_ROUTES.CHART, icon: <FileSearchOutlined />, label: menuLink(CARE_ROUTES.CHART, 'Bệnh án điện tử'), roles: CARE_ROLES },
        { key: CARE_ROUTES.REFERRALS, icon: <LinkOutlined />, label: menuLink(CARE_ROUTES.REFERRALS, 'Chuyển tuyến'), roles: CARE_ROLES },
        { key: CARE_ROUTES.HOME_VISITS, icon: <HomeOutlined />, label: menuLink(CARE_ROUTES.HOME_VISITS, 'Khám & dịch vụ tại nhà'), roles: [...CARE_ROLES, 'RECEPTION', 'TECHNICIAN'] },
        { key: CARE_ROUTES.FOLLOW_UP_CALLS, icon: <PhoneOutlined />, label: menuLink(CARE_ROUTES.FOLLOW_UP_CALLS, 'Gọi hỏi thăm sau khám'), roles: CARE_ROLES },
        // Bác sĩ/điều dưỡng xem lịch hẹn (chỉ đọc); lễ tân có canManageAppointment để đặt/sửa
        { key: '/admin/appointments', icon: <CalendarOutlined />, label: menuLink('/admin/appointments', 'Lịch hẹn'), permissionField: 'canManageAppointment', roles: CARE_ROLES },
        { key: CARE_ROUTES.PREVENTION, icon: <SafetyOutlined />, label: menuLink(CARE_ROUTES.PREVENTION, 'Tiêm chủng & tầm soát'), roles: CARE_ROLES },
        { key: CARE_ROUTES.TELEHEALTH, icon: <VideoCameraOutlined />, label: <Link to={CARE_ROUTES.TELEHEALTH}>Khám từ xa & Chat {waitingCalls > 0 && <Badge count={waitingCalls} size="small" style={{ marginLeft: 4 }} />}</Link>, roles: CARE_ROLES },
        { key: CARE_ROUTES.REPORTS, icon: <LineChartOutlined />, label: menuLink(CARE_ROUTES.REPORTS, 'Báo cáo hệ thống'), roles: CARE_ROLES },
        { key: CARE_ROUTES.PROFILE, icon: <UserOutlined />, label: menuLink(CARE_ROUTES.PROFILE, 'Hồ sơ cá nhân') },
      ],
    },
    {
      key: 'grp-reception',
      label: 'Tiếp đón',
      children: [
        { key: '/admin/patients', icon: <TeamOutlined />, label: menuLink('/admin/patients', 'Hồ sơ bệnh nhân'), permissionField: 'canRegisterPatient' },
        { key: '/admin/queue', icon: <ApartmentOutlined />, label: menuLink('/admin/queue', 'Điều phối & hàng đợi'), permissionField: 'canCheckIn' },
        // Đơn đăng ký/hỗ trợ từ website do lễ tân xử lý (API cần membership/support, bác sĩ không có)
        { key: '/admin/website-requests', icon: <InboxOutlined />, label: menuLink('/admin/website-requests', 'Yêu cầu từ website'), permissionField: 'canManageAppointment' },
      ],
    },
    {
      key: 'grp-clinical',
      label: 'Khám & thu ngân',
      children: [
        { key: '/admin/billing/orders', icon: <ShoppingCartOutlined />, label: menuLink('/admin/billing/orders', 'Worklist & chỉ định'), permissionField: 'canPerformExam' },
        { key: '/admin/billing/cashier', icon: <DollarOutlined />, label: menuLink('/admin/billing/cashier', 'Thu ngân & thanh toán'), permissionField: 'canCollectPayment' },
        { key: '/admin/pharmacy', icon: <MedicineBoxOutlined />, label: menuLink('/admin/pharmacy', 'Nhà thuốc GPP & Kho dược'), roles: ['DOCTOR', 'NURSE', 'TECHNICIAN', 'RECEPTION', 'ACCOUNTANT', 'ADMIN'] },
      ],
    },
    {
      key: 'grp-enterprise',
      label: 'Chuỗi & Doanh nghiệp',
      children: [
        { key: '/admin/hub', icon: <FundOutlined />, label: menuLink('/admin/hub', 'Hub chuỗi · 3P · Hòa vốn'), roles: ['ADMIN', 'ACCOUNTANT'] },
        { key: '/admin/corporate', icon: <BankOutlined />, label: menuLink('/admin/corporate', 'Cổng DN KSK'), roles: ['ADMIN', 'RECEPTION', 'DOCTOR', 'ACCOUNTANT'] },
      ],
    },
    {
      key: 'grp-staff',
      label: 'Nhân sự',
      children: [
        { key: '/admin/schedules', icon: <BuildOutlined />, label: menuLink('/admin/schedules', 'Lịch làm việc & ca trực'), permissionField: 'canManageSchedules' },
        { key: CARE_ROUTES.PROFILE_CHANGES, icon: <SolutionOutlined />, label: menuLink(CARE_ROUTES.PROFILE_CHANGES, 'Duyệt hồ sơ nhân viên'), permissionField: 'canConfigureSystem' },
        { key: '/admin/schedules/attendance', icon: <ClockCircleOutlined />, label: menuLink('/admin/schedules/attendance', 'Điểm danh ca trực'), roles: ['DOCTOR', 'NURSE', 'TECHNICIAN', 'RECEPTION', 'ACCOUNTANT', 'ADMIN'] },
      ],
    },
    {
      key: 'grp-config',
      label: 'Cấu hình',
      children: [
        { key: '/admin/org', icon: <SettingOutlined />, label: menuLink('/admin/org', 'Tổ chức & cơ sở'), permissionField: 'canConfigureSystem' },
        { key: '/admin/medical', icon: <MedicineBoxOutlined />, label: menuLink('/admin/medical', 'Danh mục y tế'), permissionField: 'canConfigureCatalog' },
        { key: '/admin/website', icon: <GlobalOutlined />, label: menuLink('/admin/website', 'Nội dung website'), permissionField: 'canConfigureSystem' },
        { key: '/admin/integrations/drads', icon: <ApiOutlined />, label: menuLink('/admin/integrations/drads', 'Kết nối D-RADS'), permissionField: 'canConfigureSystem' },
        { key: '/admin/forms', icon: <FileTextOutlined />, label: menuLink('/admin/forms', 'Biểu mẫu'), permissionField: 'canConfigureSystem' },
        { key: '/admin/audit-logs', icon: <HistoryOutlined />, label: menuLink('/admin/audit-logs', 'Nhật ký hệ thống'), permissionField: 'canConfigureSystem' },
      ],
    },
  ];

  // Menu và route dùng cùng một quy tắc (hasBranchPermission đã tính tài khoản toàn quyền)
  const canSeeMenuItem = (item) => {
    if (item.permissionField) {
      return hasBranchPermission(item.permissionField) || (!!item.roles && hasRole(item.roles));
    }
    return !item.roles || (currentUser && item.roles.includes(currentUser.roleName));
  };

  const filteredMenuItems = menuGroups
    .map(({ key, label, children }) => ({
      key,
      label,
      type: 'group',
      children: children
        .filter(canSeeMenuItem)
        .map(({ key: itemKey, icon, label: itemLabel }) => ({ key: itemKey, icon, label: itemLabel })),
    }))
    .filter((group) => group.children.length > 0);

  // Trang đầu tiên được phép, theo thứ tự ưu tiên công việc hằng ngày
  const homePath = [
    { key: CARE_ROUTES.PANEL, roles: ['DOCTOR', 'NURSE'] },
    { key: '/admin/queue', permissionField: 'canCheckIn' },
    { key: '/admin/billing/orders', permissionField: 'canPerformExam' },
    { key: '/admin/billing/cashier', permissionField: 'canCollectPayment' },
    ...menuGroups.flatMap((g) => g.children),
  ].find((item) => item.key !== '/admin/org' && canSeeMenuItem(item))?.key;

  const displayName = currentUser?.staffName || currentUser?.username || currentUser?.email;
  const activeBranch = branches.find((b) => b.id === activeBranchId);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={UI_LAYOUT.SIDER_WIDTH}
        collapsedWidth={UI_LAYOUT.SIDER_COLLAPSED_WIDTH}
        className="app-sider"
      >
        <div className={`app-sider__brand${collapsed ? ' is-collapsed' : ''}`}>
          <BrandLogo size={28} showText={!collapsed} variant="light" subtitle="D-CARE Pro · An tâm từng nhịp sống" />
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname.startsWith(`${CARE_ROUTES.CHART}/`) ? CARE_ROUTES.CHART : location.pathname]}
          items={filteredMenuItems}
          className="app-sider__menu"
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Space size={8}>
            <Button
              type="text"
              aria-label={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
            />
            {branches.length > 0 && (
              <Select
                variant="filled"
                style={{ width: 220 }}
                placeholder="Chọn chi nhánh làm việc"
                value={activeBranchId || undefined}
                onChange={handleBranchChange}
                options={branches.map((b) => ({ value: b.id, label: b.name }))}
                prefix={<ApartmentOutlined style={{ color: '#52c41a' }} />}
              />
            )}
            {hasRole(CARE_ROLES) && (
              <Select
                showSearch
                allowClear
                filterOption={false}
                variant="filled"
                style={{ width: 260 }}
                placeholder="Tìm người bệnh theo tên, mã MPI, SĐT..."
                suffixIcon={<SearchOutlined />}
                loading={patientSearching}
                options={patientOptions}
                onSearch={async (q) => {
                  const term = (q || '').trim();
                  if (term.length < 2) return setPatientOptions([]);
                  setPatientSearching(true);
                  try {
                    const list = await patientService.getPatients(term);
                    setPatientOptions(
                      (list || []).slice(0, 12).map((p) => ({
                        value: p.id,
                        label: `${p.fullName} · ${p.patientCode || p.phone || ''}`,
                      })),
                    );
                  } catch {
                    setPatientOptions([]);
                  } finally {
                    setPatientSearching(false);
                  }
                }}
                onSelect={(pid) => {
                  if (pid) navigate(`${CARE_ROUTES.CHART}/${pid}`);
                }}
              />
            )}
          </Space>
          <Space size={10}>
            {hasRole(CARE_ROLES) && <NotificationBell staffId={currentUser?.staffId} />}
            <Button
              size="small"
              type="text"
              onClick={() => navigate(CARE_ROUTES.PROFILE)}
              style={{
                borderRadius: 999,
                padding: '2px 10px',
                fontWeight: 600,
                background: currentUser?.twoFactorEnabled ? '#d8f5ea' : '#fff1dc',
                color: currentUser?.twoFactorEnabled ? '#08715f' : '#925004',
              }}
              icon={<SafetyCertificateOutlined />}
            >
              {currentUser?.twoFactorEnabled ? '2FA đã xác thực' : 'Chưa bật 2FA'}
            </Button>
            <Dropdown menu={{ items: userMenuItems, onClick: handleMenuClick }} placement="bottomRight" trigger={['click']}>
            <button type="button" className="app-header__user">
              <Avatar size={26} style={{ backgroundColor: '#f0f9eb', color: '#237804', fontWeight: 600 }}>
                {(displayName || '?').charAt(0).toUpperCase()}
              </Avatar>
              <span className="app-header__user-text">
                <span className="app-header__user-name">{displayName || 'Đang tải…'}</span>
                <span className="app-header__user-role">
                  {[currentUser?.roleName, activeBranch?.name].filter(Boolean).join(' · ')}
                </span>
              </span>
              <DownOutlined style={{ fontSize: 10, color: '#8c8c8c' }} />
            </button>
          </Dropdown>
          </Space>
        </Header>
        <Content className="app-content">
          {currentUser && (
            <Routes>
              <Route
                path="org"
                element={
                  hasBranchPermission('canConfigureSystem') ? (
                    <OrgManagementPage />
                  ) : !activeBranchId && branches.length > 0 ? (
                    // Chi nhánh đang được chọn sau đăng nhập: chờ, kẻo điều hướng nhầm về trang điểm danh
                    null
                  ) : homePath ? (
                    <Navigate to={homePath} replace />
                  ) : (
                    // Không có màn nào được phép: báo rõ thay vì để trang trắng
                    <Result
                      status="403"
                      title="Chưa được cấp quyền"
                      subTitle={
                        branches.length === 0
                          ? 'Tài khoản chưa được gán chi nhánh nào đang hoạt động. Vui lòng liên hệ quản trị viên.'
                          : 'Tài khoản chưa có quyền ở chi nhánh này. Hãy chọn chi nhánh khác hoặc liên hệ quản trị viên.'
                      }
                      extra={<Button onClick={handleLogout}>Đăng xuất</Button>}
                    />
                  )
                }
              />
              <Route path="users" element={<Navigate to="/admin/org?tab=accounts" replace />} />
              <Route path="medical" element={hasBranchPermission('canConfigureCatalog') ? <MedicalCatalogPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="schedules" element={hasBranchPermission('canManageSchedules') ? <ScheduleManagementPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="schedules/attendance" element={hasRole(['DOCTOR', 'NURSE', 'TECHNICIAN', 'RECEPTION', 'ACCOUNTANT', 'ADMIN']) ? <DoctorAttendancePage /> : <Navigate to="/admin/org" replace />} />
              <Route path="forms" element={hasBranchPermission('canConfigureSystem') ? <FormManagementPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="patients" element={hasBranchPermission('canRegisterPatient') ? <PatientManagementPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="appointments" element={hasBranchPermission('canManageAppointment') || hasRole(CARE_ROLES) ? <AppointmentManagementPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="queue" element={hasBranchPermission('canCheckIn') ? <QueueDashboardPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="billing/orders" element={hasBranchPermission('canPerformExam') ? <OrderManagementPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="billing/cashier" element={hasBranchPermission('canCollectPayment') ? <CashierPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="audit-logs" element={hasBranchPermission('canConfigureSystem') ? <AuditLogsPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="integrations/drads" element={hasBranchPermission('canConfigureSystem') ? <DradsIntegrationPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="website" element={hasBranchPermission('canConfigureSystem') ? <WebsiteContentPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="website-requests" element={hasBranchPermission('canManageAppointment') ? <WebsiteRequestsPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care" element={hasRole(CARE_ROLES) ? <CarePanelPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/chart" element={hasRole(CARE_ROLES) ? <PatientChartPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/chart/:patientId" element={hasRole(CARE_ROLES) ? <PatientChartPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/referrals" element={hasRole(CARE_ROLES) ? <ReferralsPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/home-visits" element={hasRole([...CARE_ROLES, 'RECEPTION', 'TECHNICIAN']) ? <HomeVisitsPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/follow-up-calls" element={hasRole(CARE_ROLES) ? <FollowUpCallsPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/prevention" element={hasRole(CARE_ROLES) ? <PreventionPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/telehealth" element={hasRole(CARE_ROLES) ? <TelehealthChatPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="pharmacy" element={hasRole(['DOCTOR', 'NURSE', 'TECHNICIAN', 'RECEPTION', 'ACCOUNTANT', 'ADMIN']) ? <PharmacyPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="hub" element={hasRole(['ADMIN', 'ACCOUNTANT']) ? <ChainHubPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="corporate" element={hasRole(['ADMIN', 'RECEPTION', 'DOCTOR', 'ACCOUNTANT']) ? <CorporateKskPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/reports" element={hasRole(CARE_ROLES) ? <CareReportsPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="care/profile" element={<StaffProfilePage />} />
              <Route path="care/profile-changes" element={hasBranchPermission('canConfigureSystem') ? <ProfileChangesPage /> : <Navigate to="/admin/org" replace />} />
              <Route path="*" element={<Navigate to="/admin/org" replace />} />
            </Routes>
          )}
        </Content>
      </Layout>

      <Modal
        title="Đổi mật khẩu"
        open={profileModalVisible}
        onCancel={() => {
          setProfileModalVisible(false);
          profileForm.resetFields();
        }}
        footer={null}
        width={400}
        size="small"
        forceRender
      >
        <Form
            form={profileForm}
            layout="vertical"
            size="small"
            onFinish={async (values) => {
              if (!currentUser) return;
              if (values.newPassword !== values.confirmPassword) {
                message.error('Mật khẩu xác nhận không khớp');
                return;
              }
              try {
                setProfileSubmitting(true);
                await authAdminService.changeOwnPassword(values.currentPassword, values.newPassword);
                message.success('Đổi mật khẩu thành công!');
                setProfileModalVisible(false);
                profileForm.resetFields();
              } catch (err) {
                console.error(err);
                message.error(err.response?.data?.message || 'Đổi mật khẩu thất bại');
              } finally {
                setProfileSubmitting(false);
              }
            }}
          >
            <Form.Item label="Tên nhân sự">
              <Input value={currentUser?.staffName || 'N/A'} disabled />
            </Form.Item>
            <Form.Item label="Tài khoản (Username)">
              <Input value={currentUser?.username || ''} disabled />
            </Form.Item>
            <Form.Item label="Email">
              <Input value={currentUser?.email || ''} disabled />
            </Form.Item>
            <Form.Item label="Vai trò">
              <Input value={currentUser?.roleName || 'N/A'} disabled />
            </Form.Item>

            <Divider style={{ margin: '12px 0' }} />
            <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 12 }}>
              Nhập mật khẩu mới bên dưới nếu muốn thay đổi mật khẩu:
            </Typography.Text>

            <Form.Item name="currentPassword" label="Mật khẩu hiện tại" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại' }]}>
              <Input.Password placeholder="Nhập mật khẩu hiện tại" autoComplete="current-password" />
            </Form.Item>

            <Form.Item
              name="newPassword"
              label="Mật khẩu mới"
              rules={[
                { required: true, message: 'Vui lòng nhập mật khẩu mới' },
                { min: 6, message: 'Mật khẩu phải từ 6 ký tự trở lên' }
              ]}
            >
              <Input.Password placeholder="Nhập mật khẩu mới" />
            </Form.Item>

            <Form.Item
              name="confirmPassword"
              label="Xác nhận mật khẩu mới"
              rules={[
                { required: true, message: 'Vui lòng xác nhận mật khẩu mới' }
              ]}
            >
              <Input.Password placeholder="Xác nhận mật khẩu mới" />
            </Form.Item>

            <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
              <Space>
                <Button onClick={() => {
                  setProfileModalVisible(false);
                  profileForm.resetFields();
                }}>
                  Hủy
                </Button>
                <Button type="primary" htmlType="submit" loading={profileSubmitting}>
                  Lưu thay đổi
                </Button>
              </Space>
            </Form.Item>
          </Form>
      </Modal>

      {incomingCall && (
        <Card
          size="small"
          style={{
            position: 'fixed',
            right: 20,
            top: 72,
            width: 340,
            zIndex: 1200,
            borderRadius: 14,
            border: '2px solid #057f71',
            boxShadow: '0 14px 36px rgba(12, 48, 96, 0.28)',
            background: '#0c3060',
            color: '#fff',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#43d5a1', letterSpacing: 0.4 }}>
                ● CUỘC GỌI KHÁM TỪ XA ĐẾN
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{incomingCall.patientName}</div>
              <div style={{ fontSize: 12, color: '#c4d3e6' }}>
                {incomingCall.patientPhone ? `${incomingCall.patientPhone} · ` : ''}Phòng {incomingCall.roomCode}
              </div>
            </div>
            <Button
              type="text"
              size="small"
              icon={<CloseOutlined style={{ color: '#c4d3e6' }} />}
              onClick={() => {
                stopIncomingRingtone();
                stopFlashTitle();
                setIncomingCall(null);
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <Button
              type="primary"
              icon={<PhoneOutlined />}
              style={{ flex: 1, background: '#057f71', borderColor: '#057f71', fontWeight: 700 }}
              onClick={() => {
                const room = incomingCall.roomCode;
                stopIncomingRingtone();
                stopFlashTitle();
                stopFlashTitle();
                setIncomingCall(null);
                navigate(`${CARE_ROUTES.TELEHEALTH}?room=${encodeURIComponent(room)}`);
              }}
            >
              Nghe máy ngay
            </Button>
            <Button
              onClick={() => {
                stopIncomingRingtone();
                stopFlashTitle();
                setIncomingCall(null);
              }}
            >
              Tắt chuông
            </Button>
          </div>
        </Card>
      )}
    </Layout>
  );
}

// Protected Route Guard
function ProtectedRoute({ children }) {
  const token = localStorage.getItem('accessToken');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ConfigProvider theme={appTheme} componentSize="small" locale={viVN}>
      <AntdApp>
        <Router>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            {/* Cổng chuyển tuyến đối tác: công khai, mở bằng QR + OTP */}
            <Route path={`${CARE_ROUTES.PARTNER_PORTAL}/:token`} element={<PartnerReferralPage />} />
            {/* Cổng HR Doanh nghiệp KSK: công khai, mở bằng token công ty */}
            <Route path="/corporate/ksk/:token" element={<CorporateHrPortalPage />} />
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute>
                  <AdminLayout />
                </ProtectedRoute>
              }
            />
            {/* Website công khai cho người dùng: /, /dat-lich, /thu-vien... */}
            {websiteRoutes}
          </Routes>
        </Router>
      </AntdApp>
    </ConfigProvider>
  );
}
