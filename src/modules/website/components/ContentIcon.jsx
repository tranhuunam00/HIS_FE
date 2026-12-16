import {
  Activity,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  ClipboardCheck,
  CreditCard,
  Droplet,
  FileText,
  House,
  IdCard,
  Link2,
  MapPin,
  MessageSquare,
  Monitor,
  PersonStanding,
  Plus,
  Shield,
  Users,
  Video,
} from 'lucide-react';

/** Tên biểu tượng lưu trong meta.icon của nội dung (quản trị chọn) → icon lucide. */
const ICONS = {
  home: House,
  pin: MapPin,
  video: Video,
  drop: Droplet,
  monitor: Monitor,
  link: Link2,
  plus: Plus,
  walk: PersonStanding,
  calendar: CalendarDays,
  card: CreditCard,
  id: IdCard,
  shield: Shield,
  file: FileText,
  arrow: ArrowRight,
  check: Check,
};

/** Biểu tượng của một bước quy trình, đoán theo tên bước. */
const STEP_RULES = [
  [/đặt lịch|đăng ký|chỉ định/i, CalendarDays],
  [/tiếp đón|check-in|người chăm sóc|người nhà/i, Users],
  [/sinh hiệu|sàng lọc|đo |lượng giá/i, Activity],
  [/khám|tư vấn/i, MessageSquare],
  [/cận lâm sàng|hồ sơ|bệnh án|hóa đơn|giấy tờ/i, FileText],
  [/kê đơn|liên kết/i, Link2],
  [/thanh toán|chi phí/i, CreditCard],
  [/theo dõi|nhắc/i, Bell],
];

export function ContentIcon({ name, size = 18 }) {
  const Icon = ICONS[name] || ClipboardCheck;
  return <Icon size={size} strokeWidth={1.8} />;
}

export function StepIcon({ title, size = 17 }) {
  const Icon = STEP_RULES.find(([re]) => re.test(title))?.[1] || ClipboardCheck;
  return <Icon size={size} strokeWidth={1.8} />;
}
