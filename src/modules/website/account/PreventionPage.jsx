import { useEffect, useState } from 'react';
import { A } from '../design/kit';
import { webApi } from '../services/webApi';
import { fullDate } from '../utils';
import { AccountHead } from './AccountShell';
import { DataTable, EmptyNote, PillTabs } from './AccountUi';
import { CARD, VAX_STATUS, dayMonth, doctorOf, pillStyle, screeningPlan, todayKey, useAccount, vaccinePlan, visitSort, viNum, vitalSeries } from './accountData';

const TABS = ['Tiêm chủng', 'Tầm soát', 'Mục tiêu theo dõi', 'Cộng đồng'];
const monthYear = (d) => (d ? `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : '—');
const FIELD = { height: '44px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', fontSize: '14px', padding: '0 12px', minWidth: '0' };

/** Mục tiêu theo dõi tính từ số đo thật (huyết áp, đường huyết, cân nặng theo BMI 22). */
function goalsOf(d, visits) {
  const goals = [];
  const bp = vitalSeries('BLOOD_PRESSURE', d?.vitals, visits);
  if (bp.length) {
    const last = bp[bp.length - 1];
    goals.push({ t: 'Huyết áp', now: last.label, target: '< 130/80', pct: Math.min(100, Math.round((130 / last.value) * 100)), note: 'Đo sáng – tối mỗi ngày bằng máy kết nối hoặc nhập trên app' });
  }
  const glu = vitalSeries('GLUCOSE', d?.vitals, visits);
  if (glu.length) {
    const last = glu[glu.length - 1];
    goals.push({ t: 'Đường huyết đói', now: `${last.label} mmol/L`, target: '< 7 mmol/L', pct: Math.min(100, Math.round((7 / last.value) * 100)), note: 'Đo buổi sáng trước ăn' });
  }
  const wt = vitalSeries('WEIGHT', d?.vitals, visits);
  const height = Number((visits || []).find((v) => v.height)?.height);
  if (wt.length && height > 50) {
    const w = wt[wt.length - 1].value;
    const target = 22 * (height / 100) ** 2;
    goals.push({ t: 'Cân nặng', now: `${viNum(w, 1)} kg`, target: `≈ ${viNum(target, 1)} kg (BMI 22)`, pct: Math.round((Math.min(w, target) / Math.max(w, target)) * 100), note: `Chiều cao ${viNum(height)} cm · thay đổi 0,5 kg/tháng là an toàn` });
  }
  return goals;
}

/** W2.6 Dự phòng chủ động của từng thành viên. */
export default function PreventionPage() {
  const { loading, member, household, byPatient, toast, reload } = useAccount();
  const [tab, setTab] = useState(0);
  const [declaring, setDeclaring] = useState(false);
  const [form, setForm] = useState({ id: '', date: todayKey(), place: '' });
  const [saving, setSaving] = useState(false);
  const [articles, setArticles] = useState(null);

  useEffect(() => {
    if (tab !== 3 || articles) return undefined;
    let alive = true;
    Promise.all([webApi.getContents({ kind: 'SEASON' }).catch(() => []), webApi.getContents({ kind: 'ARTICLE' }).catch(() => [])]).then(([a, b]) => alive && setArticles([...a, ...b].slice(0, 6)));
    return () => {
      alive = false;
    };
  }, [tab, articles]);

  const head = <AccountHead title="Dự phòng chủ động" sub="Tiêm chủng, tầm soát định kỳ, mục tiêu theo dõi và hoạt động cộng đồng của từng thành viên" />;
  if (!member) {
    return (
      <>
        {head}
        <EmptyNote>{loading ? 'Đang tải hồ sơ…' : 'Chưa có hồ sơ nào trong tài khoản.'}</EmptyNote>
      </>
    );
  }

  const d = byPatient[member.id];
  const visits = [...(d?.visits || [])].sort(visitSort);
  const plan = vaccinePlan(member, d?.vaccinations);
  const done = plan.filter((v) => v.status === 'done').length;
  const over = plan.filter((v) => v.status === 'missing').length;
  const scr = screeningPlan(member, d?.screenings);
  const scrDue = scr.filter((s) => s.status.tone !== 'ok').length;
  const doc = doctorOf(household, visits);
  const goals = goalsOf(d, visits);
  const kpis = [
    { l: 'Mũi đã tiêm', v: member.dob ? `${done}/${plan.length}` : '—', s: member.dob ? 'Theo phác đồ Bộ Y tế, WHO' : 'Cần ngày sinh để lập lịch', style: { fontSize: '28px' } },
    { l: 'Mũi quá hạn', v: String(over), s: over ? 'Cần đặt lịch sớm' : 'Không có', style: { fontSize: '28px', color: over ? 'var(--danger)' : 'var(--ok)' } },
    { l: 'Tầm soát cần làm', v: String(scrDue), s: 'Theo tuổi và giới tính', style: { fontSize: '28px' } },
    { l: 'Bác sĩ phụ trách', v: doc?.fullName || 'Chưa phân công', s: 'Xác nhận kế hoạch dự phòng', style: { fontSize: '16px', lineHeight: '1.3' } },
  ];

  const declare = async (e) => {
    e.preventDefault();
    const vaccine = plan.find((v) => v.id === form.id);
    if (!vaccine || !form.date) {
      toast('Vui lòng chọn mũi tiêm và ngày tiêm.');
      return;
    }
    setSaving(true);
    try {
      await webApi.addVaccination(member.id, {
        vaccineCode: vaccine.id,
        vaccineName: `${vaccine.name} · ${vaccine.dose}`,
        doseNo: Number(/(\d+)\s*$/.exec(vaccine.id)?.[1]) || 1,
        administeredAt: form.date,
        place: form.place.trim() || undefined,
      });
      toast('Đã lưu mũi tiêm vào sổ của thành viên.');
      setDeclaring(false);
      setForm({ id: '', date: todayKey(), place: '' });
      reload();
    } catch (err) {
      toast(err.message || 'Không lưu được mũi tiêm.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {head}
      <div className="w-acc-grid4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
        {kpis.map((k) => (
          <div key={k.l} style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{k.l}</span>
            <strong className="num" style={k.style}>
              {k.v}
            </strong>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{k.s}</span>
          </div>
        ))}
      </div>

      <section style={{ ...CARD, gap: '14px' }}>
        <PillTabs tabs={TABS} value={tab} onChange={setTab} label="Dự phòng" />
        {tab === 0 && (
          <>
            <DataTable
              cols={[{ label: 'Vắc xin / mũi', width: '34%' }, { label: 'Lịch theo phác đồ', width: '18%', num: true }, { label: 'Ngày tiêm', width: '16%', num: true }, { label: 'Nơi tiêm', width: '18%' }, { label: 'Trạng thái', width: '14%' }]}
              empty={member.dob ? 'Không có mũi tiêm nào áp dụng cho độ tuổi này.' : 'Hồ sơ chưa có ngày sinh nên chưa lập được lịch tiêm.'}
              rows={plan.map((v) => {
                const st = VAX_STATUS[v.status];
                return {
                  key: v.id,
                  cells: [
                    <strong>
                      {v.name} · {v.dose}
                    </strong>,
                    v.child || (v.repeatYears && v.last) ? fullDate(v.due) : v.minAge ? `Người ≥ ${v.minAge} tuổi` : v.repeatYears ? `${v.repeatYears === 1 ? 'Hằng năm' : `${v.repeatYears} năm/lần`}` : '—',
                    v.last ? fullDate(new Date(v.last)) : '—',
                    v.place || (v.last ? 'Tự khai báo' : '—'),
                    <span style={pillStyle(st.tone)}>{st.label}</span>,
                  ],
                };
              })}
            />
            {declaring ? (
              <form onSubmit={declare} className="w-acc-declare" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1.4fr) auto auto', gap: '10px', alignItems: 'center' }}>
                <select value={form.id} onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))} aria-label="Mũi tiêm" style={FIELD}>
                  <option value="">Chọn mũi đã tiêm…</option>
                  {plan
                    .filter((v) => v.status !== 'done')
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} · {v.dose}
                      </option>
                    ))}
                </select>
                <input type="date" value={form.date} max={todayKey()} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} aria-label="Ngày tiêm" style={FIELD} />
                <input value={form.place} onChange={(e) => setForm((f) => ({ ...f, place: e.target.value }))} placeholder="Nơi tiêm (không bắt buộc)" aria-label="Nơi tiêm" style={FIELD} />
                <button type="submit" disabled={saving} style={{ height: '44px', padding: '0 18px', borderRadius: '12px', border: '0', background: 'var(--accent)', color: 'var(--on-accent)', font: 'inherit', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                  {saving ? 'Đang lưu…' : 'Lưu'}
                </button>
                <button type="button" onClick={() => setDeclaring(false)} style={{ height: '44px', padding: '0 14px', borderRadius: '12px', border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', font: 'inherit', fontSize: '14px', cursor: 'pointer' }}>
                  Hủy
                </button>
              </form>
            ) : (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <A href={`/dat-lich?need=${encodeURIComponent('Tiêm chủng')}`} style={{ height: '44px', padding: '0 18px', borderRadius: '12px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center' }}>
                  Đặt lịch tiêm mũi tiếp theo
                </A>
                <button type="button" onClick={() => setDeclaring(true)} disabled={!member.dob} style={{ height: '44px', padding: '0 16px', borderRadius: '12px', border: '1px dashed var(--line)', background: 'transparent', color: 'var(--accent-ink)', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
                  + Khai báo mũi đã tiêm nơi khác
                </button>
              </div>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            <div style={{ background: 'var(--accent-soft)', borderRadius: '14px', padding: '12px 14px', fontSize: '13px', lineHeight: '1.55' }}>
              Gợi ý theo tuổi và giới của <strong>{member.fullName}</strong>. Bác sĩ gia đình xác nhận trước khi đặt lịch. <A href="/thu-vien#sang-loc" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>Tự sàng lọc ngay →</A>
            </div>
            <DataTable
              cols={[{ label: 'Tầm soát', width: '30%' }, { label: 'Căn cứ', width: '26%' }, { label: 'Lần gần nhất', width: '14%', num: true }, { label: 'Lần tới', width: '14%', num: true }, { label: 'Trạng thái', width: '16%' }]}
              empty="Chưa có khuyến nghị tầm soát cho độ tuổi này."
              rows={scr.map((s) => ({
                key: s.id,
                cells: [
                  <>
                    <strong>{s.name}</strong>
                    {s.result && (
                      <>
                        <br />
                        <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{s.result}</span>
                      </>
                    )}
                  </>,
                  <span style={{ color: 'var(--muted)' }}>{s.note}</span>,
                  s.last ? fullDate(new Date(s.last)) : '—',
                  s.next ? monthYear(s.next) : 'Nên làm',
                  <span style={pillStyle(s.status.tone)}>{s.status.label}</span>,
                ],
              }))}
            />
          </>
        )}
        {tab === 2 &&
          (goals.length ? (
            <div className="w-acc-grid3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
              {goals.map((g) => (
                <div key={g.t} style={{ border: '1px solid var(--line)', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{g.t}</span>
                  <strong className="num" style={{ fontSize: '22px' }}>
                    {g.now} <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--muted)' }}>mục tiêu {g.target}</span>
                  </strong>
                  <div style={{ height: '8px', borderRadius: '4px', background: 'var(--surface-2)' }}>
                    <div style={{ height: '8px', borderRadius: '4px', background: g.pct >= 70 ? 'var(--ok)' : 'var(--warn)', width: `${g.pct}%` }} />
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{g.note}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyNote>Chưa có số đo để đặt mục tiêu. Đo huyết áp, đường huyết hoặc cân nặng trên app D-CARE, bác sĩ gia đình sẽ cùng bạn đặt mục tiêu.</EmptyNote>
          ))}
        {tab === 3 &&
          (articles === null ? (
            <EmptyNote>Đang tải hoạt động cộng đồng…</EmptyNote>
          ) : articles.length ? (
            <div className="w-acc-grid3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
              {articles.map((a) => (
                <div key={a.slug || a.id} style={{ border: '1px solid var(--line)', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span className="num" style={{ fontSize: '13px', fontWeight: '700', color: 'var(--accent-ink)' }}>
                    {dayMonth(a.publishedAt || a.createdAt) || (a.kind === 'SEASON' ? 'Theo mùa' : 'Bài viết')}
                  </span>
                  <strong style={{ fontSize: '15px' }}>{a.title}</strong>
                  <span style={{ fontSize: '13px', color: 'var(--muted)', flex: '1' }}>{a.summary || a.excerpt || ''}</span>
                  <A href="/thu-vien" style={{ height: '38px', borderRadius: '10px', fontSize: '13px', fontWeight: '600', background: 'var(--surface)', color: 'var(--accent-ink)', border: '1px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                    Đọc trong Thư viện
                  </A>
                </div>
              ))}
            </div>
          ) : (
            <EmptyNote>Chưa có hoạt động cộng đồng nào.</EmptyNote>
          ))}
      </section>
    </>
  );
}
