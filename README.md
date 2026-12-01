# 498 Anime Chibi — Spine 3.5 Archive & Interactive Viewer

Kho lưu trữ và trình xem tương tác WebGL cho toàn bộ **498 tài nguyên Spine 2D (Spine 3.5.35)** từ bộ **Anime Chibi**:

- **Live Viewer (GitHub Pages):** https://qwertrang2008-del.github.io/anime-chibi-spine-viewer/

## Nội dung bộ tài nguyên

| Danh mục | Mã thư mục | Số lượng | Mô tả |
| --- | --- | ---: | --- |
| Nhân vật Chiến đấu | `sanim` | 98 | Bộ animation chiến đấu đầy đủ (`holdon`, `att`, `move`, `skill`, `ultimateskill`, `win`, `death`, ...) |
| Nhân vật Tạo hình | `sbody` | 87 | Tạo hình đứng / sảnh tương ứng với các nhân vật `sanim` |
| Hiệu ứng Kỹ năng | `seffect` | 138 | Hiệu ứng kỹ năng & tuyệt chiêu (tự động liên kết 127 hiệu ứng về đúng nhân vật) |
| Hiệu ứng Buff | `sbuff` | 17 | Hiệu ứng trạng thái / buff |
| Hiệu ứng UI | `uieffect` | 158 | Hiệu ứng giao diện & sự kiện |
| **Tổng cộng** | | **498** | **Spine 3.5.35 (.json + .atlas + .png)** |

## Tính năng trình xem

- **Xem trực tiếp WebGL** mọi animation của 498 Spine không cần cài phần mềm.
- **Lưới & Bảng** kèm ảnh xem trước kết xuất trực tiếp từ WebGL (`thumbs/`).
- **Tìm kiếm & Lọc nhanh** theo mã Spine, danh mục, số lượng animation, hoặc tên animation (ví dụ: `ultimateskill`, `superskill`, `win`).
- **Liên kết nhân vật**: nhảy nhanh giữa `sanim`, `sbody` và các `seffect` của cùng một nhân vật ngay trong cửa sổ xem chi tiết.
- **Điều khiển sân khấu**: đổi nền (`Sáng` / `Caro` / `Tối`), kéo di chuyển, cuộn phóng to/nhỏ, `Căn giữa`, `Lật ngang`, điều chỉnh tốc độ `0.25x–2.00x`, bật/tắt lặp, xem `Khung xương`, bật/tắt `PMA`, và `Chụp PNG` khung hình hiện tại.
- **Xuất dữ liệu**: tải toàn bộ danh mục dưới dạng `CSV` / `JSON`, hoặc tải từng file `.json`, `.atlas`, `.png` trực tiếp.
