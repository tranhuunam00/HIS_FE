import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useOutletContext } from 'react-router-dom';
import { CalendarDays, LogOut, RefreshCw, UserRound } from 'lucide-react';
import { webApi } from '../services/webApi';
import { WEB_ROUTES } from '../data/site';
import { Eyebrow, Pill } from '../components/ui';
import { fullDate } from '../utils';

const GENDER_LABEL = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };

const STATUS = {
  BOOKED: { label: 'Đã đặt', tone: 'amber' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'green' },
  CHECKED_IN: { label: 'Đã đến khám', tone: 'mint' },
  CANCELLED: { label: 'Đã hủy', tone: 'grey' },
};

const hhmm = (t) => String(t || '').slice(0, 5);

async function loadAccountData() {
  const list = await webApi.getMyPatients();
  const entries = await Promise.all(list.map(async (p) => [p.id, await webApi.getAppointments(p.id).catch(() => [])]));
  return { list, byPatient: Object.fromEntries(entries) };
}

/** Tài khoản của tôi: hồ sơ các thành viên gia đình và lịch hẹn của từng người. */
export default function AccountPage() {
  const { session } = useOutletContext();
  const [patients, setPatients] = useState([]);
  const [appointments, setAppointments] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Tải hồ sơ + lịch hẹn từ backend: cùng nguồn dữ liệu với app D-CARE (một tài khoản, một nguồn)
  const load = useCallback(() => {
    let alive = true;
    loadAccountData()
      .then(({ list, byPatient }) => {
        if (!alive) return;
        setPatients(list);
        setAppointments(byPatient);
        setError('');
      })
      .catch((err) => alive && setError(err.message || 'Không tải được hồ sơ. Vui lòng thử lại.'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => (session ? load() : undefined), [session, load]);

  const reload = () => {
    setLoading(true);
    setError('');
    load();
  };

  if (!session) return <Navigate to={`${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(WEB_ROUTES.ACCOUNT)}`} replace />;

  const user = session.user || {};

  return (
    <div className="w-container w-account">
      <section className="w-account__head">
        <div>
          <Eyebrow>Tài khoản của tôi</Eyebrow>
          <h1>{user.name || 'Xin chào'}</h1>
          <p>{[user.email, user.username].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="w-account__actions">
          <Link to={WEB_ROUTES.BOOKING} className="w-btn w-btn--primary">
            <CalendarDays size={17} /> Đặt lịch khám
          </Link>
          <button type="button" className="w-btn w-btn--outline" onClick={webApi.logout}>
            <LogOut size={17} /> Đăng xuất
          </button>
        </div>
      </section>

      <section className="w-account__section">
        <div className="w-account__title">
          <h2>Hồ sơ gia đình</h2>
          <button type="button" className="w-btn w-btn--ghost w-btn--sm" onClick={reload} disabled={loading}>
            <RefreshCw size={15} /> Tải lại
          </button>
        </div>

        {loading && <p className="w-empty">Đang tải hồ sơ…</p>}
        {!loading && error && (
          <div className="w-account__error" role="alert">
            <span>{error}</span>
            <button type="button" className="w-btn w-btn--outline w-btn--sm" onClick={reload}>Thử lại</button>
          </div>
        )}
        {!loading && !error && patients.length === 0 && (
          <p className="w-empty">
            Chưa có hồ sơ nào. Hồ sơ được tạo khi bạn <Link to={WEB_ROUTES.BOOKING}>đặt lịch khám</Link> hoặc thêm thành viên trên app D-CARE.
          </p>
        )}

        {!loading && !error && patients.map((p) => {
          const list = [...(appointments[p.id] || [])].sort((a, b) =>
            `${b.appointmentDate} ${b.startTime}`.localeCompare(`${a.appointmentDate} ${a.startTime}`),
          );
          return (
            <article key={p.id} className="w-card w-account__member">
              <header>
                <span className="w-account__avatar"><UserRound size={20} /></span>
                <div>
                  <b>{p.fullName}</b>
                  <small>
                    {[p.patientCode, GENDER_LABEL[p.gender], p.dob && `Sinh ${fullDate(p.dob)}`, p.phone].filter(Boolean).join(' · ')}
                  </small>
                </div>
              </header>
              {list.length === 0 ? (
                <p className="w-account__none">Chưa có lịch hẹn.</p>
              ) : (
                <ul className="w-account__appts">
                  {list.map((a) => {
                    const st = STATUS[a.status] || { label: a.status, tone: 'grey' };
                    return (
                      <li key={a.id}>
                        <div>
                          <b>{fullDate(a.appointmentDate)} · {hhmm(a.startTime)}</b>
                          <small>
                            {[a.service?.name || a.specialty?.name, a.doctor?.fullName && `BS ${a.doctor.fullName}`, a.branch?.name].filter(Boolean).join(' · ') || 'Khám bệnh'}
                          </small>
                        </div>
                        <Pill tone={st.tone}>{st.label}</Pill>
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
