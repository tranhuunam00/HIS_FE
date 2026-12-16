/**
 * Khung trang Thư viện sức khỏe (lối vào, chủ đề, biểu tượng).
 * Bài viết, cẩm nang mùa, infographic lấy từ API /website/contents (xem libraryContent.js).
 */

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
