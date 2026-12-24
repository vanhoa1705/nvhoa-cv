# Thiết kế: CV dạng làng Việt xưa 3D

Trạng thái: chờ duyệt. Hình tham chiếu và mã phác thảo: [2026-12-24-village-3d/](2026-12-24-village-3d/).

![Toàn cảnh](2026-12-24-village-3d/toan-canh.jpg)

## Mục đích

Người xem là **tech lead và HR**. HR phải tới được nội dung CV thật nhanh; tech lead thấy được độ trau chuốt và tay nghề ở chính cảnh 3D.

## Đã chốt với chủ dự án

- Bỏ ảnh nền. Mọi hình 3D và texture sinh bằng code, chi tiết ngang HighlandFarm: thấy rõ từng lá, từng viên ngói.
- Bối cảnh làng Việt xưa. Bố cục hợp lý với làng, không cần theo thứ tự thời gian. Bố cục trong phác thảo đã được duyệt.
- Công trình mang hình dáng đúng ý nghĩa; các công ty là tháp lớn, chiều cao gần bằng nhau.
- Camera: mở đầu thấy toàn cảnh, rồi hạ xuống đi theo nhân vật; zoom và xoay được.
- Nhân vật là chủ CV, dạng chibi, áo dài khăn đóng.
- Phải tối ưu hiệu năng.

| Mục CV | Công trình |
|---|---|
| Summary | Đình làng |
| Education | Trường thầy đồ |
| Skills | Xưởng rèn, mộc |
| Contact | Trạm đưa thư |
| Unibiz, Goldeneye | Tháp 4 tầng |
| Flynk, Relia | Tháp 5 tầng; Relia (đang làm) treo đèn lồng ở mọi tầng |

## Đề xuất của người viết, cần chủ dự án xác nhận

1. **Lối đi nhanh cho HR:** bấm tên mục trong menu thì CV mở ngay và nhân vật đứng sẵn trước cửa. Hiện tại phải chờ nhân vật đi tới rồi bấm xác nhận. Bấm vào công trình trong cảnh thì vẫn đi bộ rồi hỏi vào như cũ.
2. **Màu giao diện:** đổi popup và menu từ xanh đậm sang nền giấy kem, viền gỗ nâu cho hợp cảnh. Bố cục popup giữ nguyên.
3. **Ngôn ngữ:** giao diện vẫn tiếng Anh. Biển tên chỉ ghi tên mục, không kèm tên công trình.
4. **Máy không có WebGL2:** hiện menu và popup CV trên nền tĩnh, để CV luôn đọc được.

## Không làm

Âm thanh, ngày/đêm, thời tiết, bản mobile (giữ màn hình báo không hỗ trợ), nâng cấp Next.js, sửa nội dung kinh nghiệm trong CV.

## Coi như thất bại nếu

- HR phải học cách chơi mới đọc được CV.
- Cảnh giật, hoặc màn hình trắng lâu khi mở.
- Nhân vật đi xuyên nhà, đi trên nước, hoặc kẹt không ra được.

## Hiệu năng

Đo trên máy chủ dự án, 1440×900, tỷ lệ điểm ảnh 2, tính cả chờ GPU xong:

| | Phác thảo đầu | Đã tối ưu, mức Đẹp | Mức Nhẹ |
|---|---|---|---|
| Toàn cảnh | 29,6 ms / 5,03 triệu tam giác | 14,1 ms / 1,02 triệu | 9,8 ms |
| Theo nhân vật | 12,8 ms / 5,03 triệu | 7,0 ms / 0,59 triệu | 3,8 ms |

Bản hoàn chỉnh, đo bằng `?bench` cùng điều kiện:

| | High | Medium | Low |
|---|---|---|---|
| Toàn cảnh | 12,7 ms / 0,94 triệu / 530 lệnh vẽ | 11,3 ms | 10,9 ms |
| Theo nhân vật | 5,8 ms / 0,53 triệu / 75 | 4,4 ms | 3,0 ms |
| Phố tháp | 11,4 ms / 0,66 triệu / 253 | 8,1 ms | 6,0 ms |

Cách đạt được: cây hai mức chi tiết theo khoảng cách, chia ô để bỏ phần ngoài khung hình, khối mảnh dùng hộp 12 tam giác, bóng của cảnh tĩnh chỉ tính một lần, tự hạ mức đồ họa khi máy chậm. Dựng cảnh mất khoảng 1 giây trên máy này. **Chưa đo trên laptop yếu**: mở trang với `?bench` trên máy đó và đọc dòng `BENCH` trong console.

## Các cách đã cân nhắc

1. **Three.js thuần, React lo giao diện (chọn).** Dùng lại code HighlandFarm và các tối ưu đã đo; phải tự viết phần nối với React.
2. **React Three Fiber.** Quen với dân React, nhưng thêm thư viện, phải viết lại code, và phần nặng vẫn phải viết kiểu Three.js thuần.
3. **Model Blender.** Loại: trái yêu cầu tự dựng hình bằng code.

## Để người làm tự quyết

Cách chia nhỏ hàm bên trong mỗi tệp, tỷ lệ chi tiết trang trí, màu phụ, đường cong chuyển động camera.
