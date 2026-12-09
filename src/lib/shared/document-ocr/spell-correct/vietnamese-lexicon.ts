import { stripAllDiacritics, stripToneOnly } from "./vietnamese-phonotactics";

/**
 * Từ điển âm tiết tiếng Việt học thuật & phổ thông (~600 âm tiết cốt lõi trong chương trình ĐH/CNTT)
 * + Tập Bigram học thuật có trọng số thống kê để sửa cả lỗi sai dấu tiếng Việt (real-word errors).
 */
const RAW_SYLLABLES = `
an án ăn ân anh ảnh ánh ảo áo áp ắt âu ấu ba bá bà bả bãi ban bàn bản bán bảng bao báo bảo
bảo bắc băm bắn bằng bất bật bay bảy bày bể bền bên bến biến biên biện biểu bình binh bỏ bộ bố
bổ bồi bội bốn bông bóng bước bưởi buổi ca cá cả các cách cải cảm cẩm cam căn căn căng cắt cầu
cấu cây cầm cần cẩn cấp cập chất chế chi chí chỉ chia chiều chiến chiếu chín chính chủ chu chuẩn
chú chung chúng chuỗi chuyên chuyển chuyện chương chưa chức chứng cơ cổ cố công cộng cục cung
cùng cứng cứu cư cực đại đài đảm đạm đan đàn đáng đảng đạo đào đạt đầu đấu đẩy dây dãy dày để
đề đế đệm đến đều điểm điện điều điệu định đỉnh đo đồ độ đổ đổi đội đồng động đới đối đơn đờn
đời đức được dưới dương dưỡng dự dữ dựng duy duyệt em êm ga gá gác giải giảng giao giáo gần gắn
gặp ghép ghi gia giá giải giảm giãn giao giàu giờ giới góc gọi gọn góp gốc gỗ gộp gồm gửi gương
hạ hai hải hàm hàn hạn hàng hạng hành hạnh hào hạo hay hãy hệ hết hiện hiểu hiệu hình hòa hóa
hoạt học hỏi hộp hơi hợp hướng hưởng hữu huy huyền ít ích kết kế kê kể kỹ kỷ khả khai khám khảo
khác khách khái khát khắc khẩn khẩu khi khí khiển khiếu kho khoa khóa khoái khoảng khoe khỏe
khoi khởi không khu khung khuya khuyết kiến kiểm kiện kiêm kiểu kim kinh kính kỹ ký la là lá lại
làm lan lân làng lãnh lao lập lật lâu lấy lễ lệnh lịch liên liệt liệu linh lĩnh loại logic lợi
lớn lớp lâu luận luật luyện lưu lượng lực lưới lý mã má mạch mại mang mạng mạnh máu máy mặc mặt
mẫu mây mềm mến mình minh mô mổ mới môn một mở mục mức mười mỹ nam năm năng nâng nặng ngắn ngày
ngành ngắt nghe nghĩ nghĩa nghiêm nghiên ngôn nguồn nguyên nguyễn ngữ ngựa nhà nhả nhạc nhận
nhân nhật nhi nhịp nhiều nhiệm nhiên nhúng nhược nhóm nhỏ nhớ nối nội nông nữ nửa nước nuôi ơn
phá pha phản phát pháp phân phần phẩm phẩn phải phạm phẩm phép phi phía phim phím phong phòng
phó phổ phối phục phúc phương phượng qua quả quá quan quản quang quát quân quận quốc quy quyển
quyết ra rả rạc rải ranh rào ráp rắt rời rõ rỗi rộng rút sang sáng sản sạch sách sai sau sâu sắc
sắp sẵn số sơ sở sinh sĩ siêu sử sự sức sửa suy ta tá tài tải tam tám tăng tập tắt tâm tầm tân
tần tầng tây tế tên tiếng tiếp tiến tiết tiêu tiểu tìm tin tín tình tính tổ tố tối tốt tổng tới
trả tra trái trạng tranh trách trầm trận trình trí triết triển triệu trò trỏ trọng trộn trung
truyền trưởng trước trực trường tương tường tượng từ tự tư tức tích tiền tiêu toán toàn tốt tối
trí trình trợ trở thử thực thức thông thống thu thủ thụ thuật thuần thuyết thuộc thuyền thiết
tính tình tiêu tiễn tìm tin tĩnh tụ tu tuần tuân tục tùy tuyên tuyển tuyến tư từ tử tự tứ tựu
tạo tác tạm tài tải tăng tâm tập tất tế tên thể thế thiết thiện thiểu thiếu thực thức thưởng
thương thường thuận thú thư thứ thử thức ứng ưu và vá vai vài văn vắn vấn vật vất về vệ vẽ vi
ví vị việc viên viễn viện viết vinh vĩnh vô vốn vòng với vụ vũ vùng vững vừa vương vượt xa xá
xã xác xám xanh xây xem xét xử xướng yếu ý yên
`;

/** Tập cụm từ 2 âm tiết (Bigrams) xuất hiện phổ biến trong tên học phần & văn bản học thuật DUT */
export const ACADEMIC_BIGRAMS = new Set<string>([
  "khai phá", "phá dữ", "dữ liệu", "liệu web", "xử lý", "lý ảnh", "khoa học", "học dữ",
  "nâng cao", "ngôn ngữ", "ngữ tự", "tự nhiên", "dự án", "án chuyên", "chuyên ngành",
  "công nghệ", "nghệ phần", "phần mềm", "an toàn", "toàn thông", "thông tin", "tin mạng",
  "mạng máy", "máy tính", "hệ thống", "thống nhúng", "lập trình", "trình hệ", "trình mạng",
  "trình hướng", "hướng đối", "đối tượng", "cơ sở", "sở dữ", "giải thuật", "trí tuệ",
  "tuệ nhân", "nhân tạo", "điện toán", "toán đám", "đám mây", "quản trị", "trị mạng",
  "trị học", "quản lý", "lý dự", "kiểm thử", "thử phần", "thị giác", "giác máy", "học máy",
  "máy và", "và ứng", "ứng dụng", "vi điều", "điều khiển", "tín hiệu", "hiệu số", "đồ án",
  "phân tích", "tích thiết", "thiết kế", "toán rời", "rời rạc", "toán ứng", "giải tích",
  "đại số", "số tuyến", "tuyến tính", "xác suất", "suất thống", "thống kê", "vật lý",
  "đại cương", "pháp luật", "luật đại", "kinh tế", "tế chính", "chính trị", "triết học",
  "lịch sử", "tư tưởng", "chủ nghĩa", "nghĩa xã", "xã hội", "hội khoa", "tiếng nhật",
  "tiếng anh", "giáo dục", "dục thể", "thể chất", "quốc phòng", "nhập môn", "môn ngành",
  "phương pháp", "pháp tính", "kỹ thuật", "thuật lập", "thực tập", "tốt nghiệp", "doanh nghiệp",
  "nguyên lý", "lý hệ", "lý thuyết", "thuyết thông", "cấu trúc", "trúc dữ", "trúc máy",
  "chuyên đề", "đề công", "bóng bàn", "cầu lông", "thành công", "dự bị", "đăng ký",
  "trình ứng", "sở lập", "tính toán", "vi xử",
]);

/** Tập Họ phổ biến ở Việt Nam (chỉ áp dụng sửa nhẹ cho từ đầu tiên của cột Giảng viên) */
export const VIETNAMESE_SURNAMES = new Set<string>([
  "nguyễn", "trần", "lê", "phạm", "hoàng", "huỳnh", "phan", "vũ", "võ", "đặng",
  "bùi", "đỗ", "hồ", "ngô", "dương", "lý", "trương", "đinh", "đoàn", "lâm",
  "mai", "tô", "cao", "thái", "tạ", "châu", "lưu", "tăng", "hà", "quách",
  "vương", "từ", "kiều", "ninh", "phùng", "trịnh", "lương", "đào", "tống",
  "nghiêm", "đồng", "khổng", "la", "lữ", "mạc", "ngụy", "nông", "sầm", "thạch",
]);

export const VIETNAMESE_SYLLABLES: Set<string> = (() => {
  const set = new Set<string>();
  for (const token of RAW_SYLLABLES.split(/\s+/)) {
    const t = token.trim().toLowerCase();
    if (t) set.add(t);
  }
  for (const bg of ACADEMIC_BIGRAMS) {
    for (const part of bg.split(" ")) {
      if (part) set.add(part);
    }
  }
  for (const s of VIETNAMESE_SURNAMES) {
    set.add(s);
  }
  return set;
})();

/** Nhóm ký tự dễ nhầm lẫn về mặt thị giác khi OCR (chi phí chỉnh sửa thấp) */
const VISUAL_CONFUSION_PAIRS = new Set([
  "a:o", "o:a", "a:s", "s:a", "a:e", "e:a", "o:e", "e:o", "c:e", "e:c",
  "c:o", "o:c", "i:l", "l:i", "i:j", "j:i", "n:m", "m:n", "n:h", "h:n",
  "u:v", "v:u", "u:n", "n:u", "t:f", "f:t", "r:n", "n:r", "d:b", "b:d",
  "g:q", "q:g", "s:5", "5:s", "o:0", "0:o", "l:1", "1:l",
]);

function charSubCost(a: string, b: string): number {
  if (a === b) return 0;
  // Khác mỗi dấu thanh (VD: á ↔ ả ↔ a, ê ↔ ệ): chi phí rất nhỏ
  if (stripToneOnly(a) === stripToneOnly(b)) return 0.25;
  // Khác mỗi dấu mũ/móc (VD: ă ↔ â ↔ a, ơ ↔ ô ↔ o, đ ↔ d): chi phí nhỏ
  if (stripAllDiacritics(a) === stripAllDiacritics(b)) return 0.35;
  // Khác chữ cái nhưng cùng nhóm dễ nhầm thị giác OCR (VD: s ↔ a trong Khos ↔ Khoa)
  const baseA = stripAllDiacritics(a);
  const baseB = stripAllDiacritics(b);
  if (VISUAL_CONFUSION_PAIRS.has(`${baseA}:${baseB}`)) return 0.45;
  return 1.0;
}

/**
 * Khoảng cách chỉnh sửa Damerau-Levenshtein có trọng số nhầm lẫn thị giác OCR.
 */
export function weightedOcrDistance(a: string, b: string): number {
  const s1 = Array.from(a.toLowerCase());
  const s2 = Array.from(b.toLowerCase());
  const m = s1.length;
  const n = s2.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const subCost = charSubCost(s1[i - 1], s2[j - 1]);
      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + subCost,
      );
      if (
        i > 1 &&
        j > 1 &&
        s1[i - 1] === s2[j - 2] &&
        s1[i - 2] === s2[j - 1]
      ) {
        best = Math.min(best, dp[i - 2][j - 2] + 0.5);
      }
      dp[i][j] = best;
    }
  }

  return dp[m][n];
}
