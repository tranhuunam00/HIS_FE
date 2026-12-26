import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { A, Icon } from '../design/kit';
import { initials } from '../design/tokens';
import { toDisplayUrl } from '../../../utils/fileUrl';
import { WEB_ROUTES } from '../data/site';
import { ageAt, loadAccountData, relationOf } from './accountData';
import { AppointmentModal, VisitModal } from './Modals';

const NAV = [
  { href: '/tai-khoan', label: 'Tổng quan', icon: 'home', exact: true },
  { href: '/tai-khoan/ho-so', label: 'Hồ sơ sức khỏe', icon: 'pulse' },
  { href: '/tai-khoan/kham-truc-tuyen', label: 'Khám trực tuyến', icon: 'video' },
  { href: '/tai-khoan/ket-noi', label: 'Kết nối chuyên sâu', icon: 'link' },
  { href: '/tai-khoan/du-phong', label: 'Dự phòng', icon: 'shield' },
  { href: '/dat-lich', label: 'Đặt lịch khám', icon: 'calendar' },
];
// Trang có khối "Đang xem hồ sơ của" (W2.3 Hồ sơ sức khỏe, W2.6 Dự phòng)
const WITH_PICKER = ['/tai-khoan/ho-so', '/tai-khoan/du-phong'];

const navStyle = (on) => ({
  height: '44px', padding: '0 12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none', fontSize: '14px',
  fontWeight: on ? '700' : '500', color: on ? 'var(--accent-ink)' : 'var(--text)', background: on ? 'var(--accent-soft)' : 'transparent',
});
const memberStyle = (on) => ({
  width: '100%', padding: '8px', borderRadius: '12px', font: 'inherit', color: 'var(--text)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', textAlign: 'left',
  ...(on ? { background: 'var(--accent-soft)', border: '1.5px solid var(--accent)' } : { background: 'transparent', border: '1px solid transparent' }),
});

/** Ảnh đại diện thành viên: ảnh hồ sơ, nếu không có thì chữ viết tắt. */
export function MemberAvatar({ patient, size = 36, radius = '50%' }) {
  const box = { width: `${size}px`, height: `${size}px`, borderRadius: radius, flex: '0 0 auto', display: 'block' };
  const url = toDisplayUrl(patient?.avatarUrl);
  const [failed, setFailed] = useState('');
  if (url && failed !== url) return <img src={url} alt="" width={size} height={size} referrerPolicy="no-referrer" onError={() => setFailed(url)} style={{ ...box, objectFit: 'cover' }} />;
  return (
    <span aria-hidden="true" style={{ ...box, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontWeight: '700', fontSize: `${Math.round(size * 0.36)}px` }}>
      {initials(patient?.fullName) || '?'}
    </span>
  );
}

/** Tiêu đề trang tài khoản (eyebrow "Tài khoản của tôi" + H1 + mô tả). */
export function AccountHead({ title, sub, action }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>Tài khoản của tôi</span>
        <h1 style={{ margin: '0', fontSize: '34px', letterSpacing: '-1px', fontWeight: '700' }}>{title}</h1>
        {sub && <span style={{ fontSize: '15px', color: 'var(--muted)' }}>{sub}</span>}
      </div>
      {action}
    </div>
  );
}

/** Khung W2.2–W2.6: thanh bên tài khoản + nạp dữ liệu một lần cho mọi trang con. */
export default function AccountShell() {
  const parent = useOutletContext();
  const { session, logout } = parent;
  const { pathname } = useLocation();
  const [state, setState] = useState({ loading: true, error: '', patients: [], household: null, byPatient: {}, branches: [] });
  const [memberId, setMemberId] = useState(null);
  const [openAppt, setOpenAppt] = useState(null);
  const [openVisit, setOpenVisit] = useState(null);

  const load = useCallback(() => {
    let alive = true;
    loadAccountData()
      .then((d) => alive && setState({ loading: false, error: '', ...d }))
      .catch((err) => alive && setState((s) => ({ ...s, loading: false, error: err.message || 'Không tải được hồ sơ. Vui lòng thử lại.' })));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => (session ? load() : undefined), [session, load]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    load();
  }, [load]);

  const user = session?.user || {};
  const email = String(user.email || '').toLowerCase();
  const { patients, household } = state;
  const owner = patients.find((p) => email && String(p.email || '').toLowerCase() === email) || patients[0] || null;
  // Thành viên trong hộ lên trước theo thứ tự hộ (chủ hộ → …), hồ sơ ngoài hộ ở sau
  const ordered = useMemo(() => {
    const order = (household?.members || []).map((m) => m.patientId);
    return [...patients].sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }, [patients, household]);
  const member = ordered.find((p) => p.id === memberId) || owner || ordered[0] || null;

  if (!session) return <Navigate to={`${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(pathname)}`} replace />;

  const isOn = (n) => (n.exact ? pathname === n.href || pathname === `${n.href}/` : pathname.startsWith(n.href));
  const showPicker = WITH_PICKER.some((p) => pathname.startsWith(p)) && ordered.length > 0;
  const ctx = {
    ...parent,
    ...state,
    patients: ordered,
    owner,
    member,
    setMemberId,
    reload,
    displayName: owner?.fullName || user.name || '',
    relation: (p) => relationOf(household, p, owner?.id),
    openAppointment: setOpenAppt,
    openVisit: (visit, patient) => setOpenVisit({ visit, dob: patient?.dob }),
  };

  return (
    <div className="w-account-shell" style={{ maxWidth: '1280px', margin: '0 auto', padding: '28px 24px 80px', display: 'grid', gridTemplateColumns: '260px minmax(0, 1fr)', gap: '24px', alignItems: 'start' }}>
      <aside aria-label="Tài khoản" className="w-account-shell__side" style={{ display: 'flex', flexDirection: 'column', gap: '14px', position: 'sticky', top: '140px' }}>
        <nav aria-label="Tài khoản của tôi" style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {NAV.map((n) => (
            <A key={n.href} href={n.href} aria-current={isOn(n) ? 'page' : undefined} style={navStyle(isOn(n))}>
              <Icon name={n.icon} size={18} />
              {n.label}
            </A>
          ))}
          <div role="separator" style={{ height: '1px', background: 'var(--line)', margin: '6px 4px' }} />
          <button type="button" onClick={logout} style={{ height: '40px', padding: '0 12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', border: '0', background: 'transparent', font: 'inherit', fontSize: '14px', color: 'var(--muted)', cursor: 'pointer', textAlign: 'left' }}>
            <Icon name="back" size={18} />
            Đăng xuất
          </button>
        </nav>
        {showPicker && (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--muted)', padding: '0 4px' }}>Đang xem hồ sơ của</span>
            {ordered.map((p) => {
              const on = p.id === member?.id;
              const age = ageAt(p.dob);
              return (
                <button key={p.id} type="button" onClick={() => setMemberId(p.id)} aria-pressed={on} style={memberStyle(on)}>
                  <MemberAvatar patient={p} />
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1px', minWidth: '0' }}>
                    <strong style={{ fontSize: '13px' }}>{p.fullName}</strong>
                    <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {ctx.relation(p)}
                      {age != null ? ` · ${age} tuổi` : ''}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: '0' }}>
        {state.error ? (
          <>
            <AccountHead title="Tài khoản của tôi" />
            <div role="alert" style={{ background: 'var(--danger-soft)', color: 'var(--danger)', borderRadius: '20px', padding: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
              <span>{state.error}</span>
              <button type="button" onClick={reload} style={{ height: '40px', padding: '0 16px', borderRadius: '10px', border: '1px solid currentColor', background: 'transparent', color: 'inherit', font: 'inherit', fontWeight: '600', cursor: 'pointer' }}>
                Thử lại
              </button>
            </div>
          </>
        ) : (
          <Outlet context={ctx} />
        )}
      </div>

      {openAppt && (
        <AppointmentModal
          appointment={openAppt}
          branch={state.branches.find((b) => b.id === openAppt.branchId)}
          onClose={() => setOpenAppt(null)}
          onCancelled={() => {
            setOpenAppt(null);
            reload();
          }}
        />
      )}
      {openVisit && <VisitModal visit={openVisit.visit} dob={openVisit.dob} onClose={() => setOpenVisit(null)} />}
    </div>
  );
}
