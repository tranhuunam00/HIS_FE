/**
 * Nội dung Thư viện sức khỏe trên website (tĩnh, cùng nguồn với app bệnh nhân).
 * Bài viết lấy theo app-dao-care/src/data/library.js, bổ sung phần web có trong thiết kế.
 */

const AUTHOR = 'Đội ngũ y khoa D-CARE';

/** 4 lối vào ở đầu trang thư viện. */
export const LIBRARY_ENTRIES = [
  { key: 'articles', icon: 'book', title: 'Bài viết tham khảo', sub: 'Kiến thức y khoa đã được bác sĩ thẩm định' },
  { key: 'seasons', icon: 'calendar', title: 'Cẩm nang theo mùa', sub: 'Phòng bệnh theo thời tiết, dịch tễ' },
  { key: 'infographics', icon: 'file', title: 'Infographic', sub: 'Hướng dẫn chăm sóc tại nhà' },
  { key: 'screening', icon: 'activity', title: 'Tự sàng lọc trong 1 phút', sub: '10 công cụ đánh giá nguy cơ' },
];

export const ARTICLE_TOPICS = ['Tất cả', 'Bệnh mạn tính', 'Nhi khoa', 'Người cao tuổi', 'Dinh dưỡng', 'Sức khỏe tâm thần', 'Phụ nữ'];

/** Biểu tượng của từng chủ đề (tên icon lucide, xem components/TopicIcon). */
export const TOPIC_ICON = {
  'Bệnh mạn tính': 'activity',
  'Dinh dưỡng': 'home',
  'Nhi khoa': 'syringe',
  'Người cao tuổi': 'users',
  'Chuyển hóa': 'link',
  'Sức khỏe tâm thần': 'brain',
  'Phụ nữ': 'heart',
  'Cẩm nang theo mùa': 'calendar',
  Infographic: 'file',
};

export const ARTICLES = [
  {
    id: 'bp-home',
    topic: 'Bệnh mạn tính',
    minutes: 6,
    featured: true,
    title: 'Tăng huyết áp: vì sao cần đo tại nhà và theo dõi cùng bác sĩ gia đình?',
    summary:
      'Huyết áp đo tại phòng khám chỉ là một thời điểm. Đo tại nhà đều đặn, ghi lại và chia sẻ với bác sĩ gia đình giúp phát hiện sớm tăng huyết áp ẩn giấu và điều chỉnh thuốc kịp thời.',
    reviewer: 'BS. LÊ THỊ MAI',
    body: [
      'Huyết áp thay đổi theo giờ trong ngày, theo cảm xúc và cả lúc ngồi trước bác sĩ. Một lần đo ở phòng khám có thể cao hơn hoặc thấp hơn huyết áp thật của bạn.',
      'Đo tại nhà đều đặn giúp bác sĩ thấy được xu hướng: thuốc có đủ liều không, chế độ ăn giảm muối có hiệu quả không, có cần điều chỉnh sớm không.',
      { list: ['Đo vào cùng giờ mỗi sáng và tối trong 7 ngày trước buổi tái khám.', 'Mỗi lần đo 2 lần, cách nhau 1 phút, ghi cả hai kết quả.', 'Huyết áp đo tại nhà từ 135/85 mmHg trở lên được xem là cao, nên báo bác sĩ.'] },
      'Nếu huyết áp từ 180/110 mmHg trở lên kèm đau ngực, khó thở, yếu liệt hay nói khó, hãy gọi cấp cứu 115 ngay.',
    ],
  },
  {
    id: 'low-salt',
    topic: 'Dinh dưỡng',
    minutes: 5,
    title: 'Bữa ăn giảm muối cho cả nhà mà vẫn ngon miệng',
    body: [
      'Tổ chức Y tế Thế giới khuyến nghị người lớn ăn dưới 5 g muối mỗi ngày (khoảng một thìa cà phê), tính cả muối trong nước mắm, bột canh và thực phẩm chế biến sẵn.',
      { list: ['Nêm sau cùng và nếm trước khi thêm.', 'Dùng chanh, tỏi, gừng, rau thơm để tăng vị thay cho muối.', 'Pha loãng nước chấm, hạn chế chấm thêm khi đã nêm.', 'Hạn chế dưa muối, xúc xích, mì gói, đồ hộp.'] },
      'Vị giác quen dần với ít muối sau khoảng 2–3 tuần. Giảm từ từ để cả nhà dễ thích nghi.',
    ],
  },
  {
    id: 'child-vaccine',
    topic: 'Nhi khoa',
    minutes: 4,
    title: 'Lịch tiêm chủng cho trẻ dưới 6 tuổi cần nhớ',
    body: [
      'Chương trình Tiêm chủng mở rộng của Bộ Y tế cung cấp miễn phí các vắc xin cơ bản cho trẻ. Tiêm đúng lịch giúp trẻ có miễn dịch trước độ tuổi dễ mắc bệnh.',
      { list: ['Sơ sinh: Lao (BCG), Viêm gan B mũi sơ sinh trong 24 giờ đầu.', '2, 3, 4 tháng: vắc xin 5 trong 1 và bại liệt uống.', '9 tháng: Sởi mũi 1.', '12 tháng trở đi: Viêm não Nhật Bản 2 mũi cách 1–2 tuần, mũi 3 sau 1 năm.', '18 tháng: Sởi – Rubella và nhắc Bạch hầu – Ho gà – Uốn ván.'] },
      'Lịch có thể khác nếu trẻ tiêm dịch vụ. Mang sổ tiêm chủng khi đi khám để bác sĩ tư vấn mũi tiếp theo.',
    ],
  },
  {
    id: 'fall-prevention',
    topic: 'Người cao tuổi',
    minutes: 5,
    title: 'Phòng ngã cho người cao tuổi trong nhà',
    body: [
      'Ngã là nguyên nhân hàng đầu gây gãy xương hông ở người cao tuổi. Phần lớn các cú ngã xảy ra ngay trong nhà và có thể phòng tránh.',
      { list: ['Đủ ánh sáng ở hành lang, cầu thang, nhà vệ sinh; có đèn ngủ ban đêm.', 'Lắp tay vịn trong nhà tắm, dùng thảm chống trơn.', 'Dọn dây điện, thảm mép quăn trên lối đi.', 'Đi dép vừa chân, đế chống trơn.', 'Rà soát thuốc gây chóng mặt cùng bác sĩ gia đình.'] },
      'Tập thăng bằng và sức cơ chân đều đặn giảm rõ nguy cơ ngã. Hỏi bác sĩ về bài tập phù hợp.',
    ],
  },
  {
    id: 'prediabetes',
    topic: 'Chuyển hóa',
    filterTopic: 'Bệnh mạn tính',
    minutes: 7,
    title: 'Tiền đái tháo đường: dấu hiệu và cách đảo ngược',
    body: [
      'Tiền đái tháo đường là khi đường huyết cao hơn bình thường nhưng chưa tới ngưỡng đái tháo đường: đường huyết lúc đói 5,6–6,9 mmol/L hoặc HbA1c 5,7–6,4%.',
      'Phần lớn người mắc không có triệu chứng. Nên xét nghiệm nếu bạn thừa cân, ít vận động, có người thân mắc đái tháo đường hoặc từng bị đái tháo đường thai kỳ.',
      { list: ['Giảm 5–7% cân nặng nếu đang thừa cân.', 'Vận động ít nhất 150 phút mỗi tuần, ví dụ đi bộ nhanh 30 phút, 5 ngày/tuần.', 'Giảm cơm trắng, đồ ngọt, nước ngọt; tăng rau và đạm nạc.', 'Kiểm tra đường huyết hoặc HbA1c mỗi năm.'] },
      'Thay đổi lối sống sớm có thể đưa đường huyết về bình thường và giảm khoảng một nửa nguy cơ tiến triển thành đái tháo đường.',
    ],
  },
];

/** Cẩm nang theo mùa (thứ tự trong năm bắt đầu từ mùa đông như thiết kế). */
export const SEASONS = [
  {
    key: 'winter',
    name: 'Mùa đông',
    months: 'Tháng 12 – 2',
    monthNumbers: [12, 1, 2],
    bullets: ['Viêm phổi, cúm ở trẻ nhỏ và người cao tuổi', 'Đột quỵ, tăng huyết áp khi trời lạnh', 'Giữ ấm, tiêm phòng cúm hằng năm'],
    articleId: 'season-respiratory',
  },
  {
    key: 'spring',
    name: 'Mùa xuân',
    months: 'Tháng 2 – 4',
    monthNumbers: [3, 4],
    bullets: ['Cúm, sởi, thủy đậu', 'Dị ứng phấn hoa, hen', 'Vệ sinh tay, tiêm chủng đúng lịch'],
  },
  {
    key: 'summer',
    name: 'Mùa hè',
    months: 'Tháng 5 – 8',
    monthNumbers: [5, 6, 7, 8],
    bullets: ['Sốt xuất huyết, tay chân miệng', 'Say nắng, mất nước', 'Diệt lăng quăng, bù nước điện giải'],
  },
  {
    key: 'autumn',
    name: 'Mùa thu',
    months: 'Tháng 9 – 11',
    monthNumbers: [9, 10, 11],
    bullets: ['Viêm đường hô hấp giao mùa', 'Viêm mũi dị ứng', 'Tăng sức đề kháng, ngủ đủ giấc'],
  },
];

/** Bài cẩm nang mùa có nội dung đầy đủ. */
export const SEASON_ARTICLES = {
  'season-respiratory': {
    id: 'season-respiratory',
    topic: 'Cẩm nang theo mùa',
    minutes: 4,
    title: 'Phòng bệnh hô hấp cho trẻ khi giao mùa',
    meta: 'Cẩm nang mùa đông · 4 phút đọc',
    body: [
      'Thời tiết giao mùa làm tăng các bệnh viêm đường hô hấp, cúm và viêm phổi ở trẻ.',
      { list: ['Rửa tay bằng xà phòng trước khi ăn và sau khi ra ngoài.', 'Giữ ấm cổ, ngực, bàn chân khi trời lạnh.', 'Tiêm cúm hằng năm cho trẻ từ 6 tháng tuổi.', 'Cho trẻ nghỉ học khi sốt, ho nhiều để tránh lây.'] },
      'Đưa trẻ đi khám ngay khi thở nhanh, rút lõm lồng ngực, bỏ bú, li bì hoặc sốt cao không hạ.',
    ],
  },
};

/** Infographic chăm sóc tại nhà (3 bước tóm tắt + nội dung đầy đủ). */
export const INFOGRAPHICS = [
  {
    id: 'bp-steps',
    tag: 'Tim mạch',
    title: 'Đo huyết áp tại nhà đúng cách',
    steps: ['Ngồi nghỉ 5 phút, không cà phê, thuốc lá 30 phút trước', 'Băng quấn ngang tim, tay đặt trên bàn', 'Đo 2 lần cách 1 phút, ghi lại vào app'],
    full: ['Không uống cà phê, hút thuốc, vận động mạnh 30 phút trước khi đo.', 'Ngồi tựa lưng, nghỉ 5 phút, hai chân chạm sàn, không bắt chéo.', 'Quấn băng đo ngang mức tim, sát da, trên khuỷu tay 2–3 cm.', 'Không nói chuyện khi đo; đo 2 lần cách nhau 1 phút.', 'Ghi lại kết quả và giờ đo, mang theo khi tái khám.'],
  },
  {
    id: 'glucose-steps',
    tag: 'Chuyển hóa',
    title: 'Đo đường huyết mao mạch',
    steps: ['Rửa tay, lau khô đầu ngón', 'Chích cạnh đầu ngón, bỏ giọt đầu', 'Ghi chỉ số kèm thời điểm (đói / sau ăn)'],
    full: ['Rửa tay bằng xà phòng, nước ấm; lau thật khô đầu ngón.', 'Lắp que thử vào máy, kiểm tra hạn dùng của que.', 'Chích cạnh đầu ngón tay, lau bỏ giọt máu đầu tiên.', 'Nhỏ giọt thứ hai vào que, đọc kết quả.', 'Ghi chỉ số kèm thời điểm: lúc đói, trước ăn hoặc 2 giờ sau ăn.'],
  },
  {
    id: 'fever-child',
    tag: 'Nhi khoa',
    title: 'Hạ sốt an toàn cho trẻ',
    steps: ['Đo nhiệt độ, theo dõi dấu hiệu nguy hiểm', 'Lau mát, mặc thoáng, bù đủ nước', 'Dùng thuốc hạ sốt theo cân nặng và hướng dẫn bác sĩ'],
    full: ['Đo nhiệt độ ở nách hoặc tai; sốt khi từ 38 °C trở lên.', 'Cho trẻ mặc thoáng, lau mát bằng nước ấm, không dùng nước đá hay cồn.', 'Cho trẻ uống nhiều nước, bú mẹ thường xuyên hơn.', 'Paracetamol 10–15 mg/kg mỗi lần, cách nhau ít nhất 4–6 giờ.', 'Đi khám ngay nếu trẻ dưới 3 tháng, co giật, li bì, khó thở, phát ban hoặc sốt quá 2 ngày.'],
  },
  {
    id: 'stroke-befast',
    tag: 'Cấp cứu',
    title: 'Nhận biết đột quỵ: B.E F.A.S.T',
    steps: ['Mất thăng bằng, mờ mắt đột ngột', 'Méo mặt, yếu tay, nói khó', 'Gọi cấp cứu 115 ngay – ghi nhớ giờ khởi phát'],
    full: ['B (Balance): mất thăng bằng, chóng mặt đột ngột.', 'E (Eyes): mờ mắt, mất thị lực một hoặc hai bên.', 'F (Face): méo miệng, lệch mặt khi cười.', 'A (Arm): yếu, tê một bên tay hoặc chân.', 'S (Speech): nói khó, nói ngọng, không hiểu lời nói.', 'T (Time): gọi 115 ngay, ghi nhớ giờ bắt đầu có triệu chứng.'],
  },
  {
    id: 'wound-care',
    tag: 'Sơ cứu',
    title: 'Chăm sóc vết thương nhỏ tại nhà',
    steps: ['Rửa sạch bằng nước muối sinh lý', 'Sát khuẩn, băng gạc sạch', 'Đi khám nếu sưng, nóng, chảy mủ'],
    full: ['Rửa tay sạch trước khi chạm vào vết thương.', 'Rửa vết thương bằng nước muối sinh lý hoặc nước sạch.', 'Sát khuẩn quanh vết thương, đắp gạc vô khuẩn.', 'Thay băng mỗi ngày hoặc khi băng ướt, bẩn.', 'Đi khám nếu vết thương sâu, sưng nóng đỏ, chảy mủ hoặc chưa tiêm phòng uốn ván.'],
  },
  {
    id: 'fall-steps',
    tag: 'Lão khoa',
    title: 'Phòng ngã cho người cao tuổi',
    steps: ['Đủ ánh sáng, bỏ vật cản lối đi', 'Lắp tay vịn nhà tắm, thảm chống trơn', 'Rà soát thuốc gây chóng mặt với BSGĐ'],
    full: ['Đủ ánh sáng ở hành lang, cầu thang, nhà vệ sinh; có đèn ngủ ban đêm.', 'Dọn dây điện, thảm mép quăn trên lối đi.', 'Lắp tay vịn trong nhà tắm, dùng thảm chống trơn.', 'Đi dép vừa chân, đế chống trơn.', 'Rà soát thuốc gây chóng mặt, buồn ngủ cùng bác sĩ gia đình.'],
  },
];

/** 3 bài nổi bật ở Trang chủ (mục “Hiểu để phòng bệnh sớm”). */
export const HOME_LIBRARY = [
  { kind: 'season', id: 'season-respiratory', tag: 'Cẩm nang theo mùa', icon: 'calendar', title: 'Phòng bệnh hô hấp cho trẻ khi giao mùa', meta: 'Cẩm nang mùa đông · 4 phút đọc' },
  { kind: 'infographic', id: 'bp-steps', tag: 'Infographic', icon: 'file', title: 'Đo huyết áp tại nhà đúng cách trong 5 bước', meta: 'Hướng dẫn tại nhà · 5 bước' },
  { kind: 'article', id: 'bp-home', tag: 'Bệnh mạn tính', icon: 'activity', title: 'Tăng huyết áp: vì sao cần đo tại nhà và theo dõi cùng bác sĩ gia đình?', meta: 'BS. LÊ THỊ MAI thẩm định · 6 phút đọc' },
];

export const DEFAULT_AUTHOR = AUTHOR;
