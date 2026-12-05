# Sổ tay ôn tập HCM202

Website tiếng Việt để ôn từng bộ mini game, làm đề ngẫu nhiên có tính giờ, xem đáp án và luyện lại câu sai. Tiến độ và 30 lượt gần nhất được lưu trong trình duyệt.

## Chạy tại máy

Từ thư mục dự án, chạy `python -m http.server 8000 --bind 127.0.0.1 --directory public` rồi mở `http://127.0.0.1:8000`. Mã giao diện là JavaScript ES modules, không cần cài gói hoặc chạy build. Vercel phục vụ thư mục `public` theo `vercel.json`.

## Nguồn học liệu

- 296 câu trong `public/games.json` lấy từ `de-cua-thay-HCM202/de-cua-thay/du-lieu-goc.json`, giữ thứ tự, đáp án và lời giải theo sáu bộ. Bộ 2 và câu thử thách cuối bộ 3 có phương án nhiễu được bổ sung khi chuyển trò chơi sang trắc nghiệm.
- Mục lục sáu chương và ảnh minh họa lấy từ `Slide/HCM202_updated SP24`. Ảnh ở trang chủ lấy từ Session 2.
- Khu Quizlet đọc riêng `public/official.json`. Khi file trống, website hiển thị trạng thái chờ dữ liệu và liên kết đến [bộ thẻ Nhung Hoàng](https://quizlet.com/vn/1017889214/hcm202-chuan-nhung-hoang-flash-cards/).

## Nhập bộ Quizlet

Trong chức năng Export của bộ thẻ, dùng tab giữa câu và đáp án, đặt ký tự phân cách giữa hai thẻ là `|||` để giữ nguyên nội dung nhiều dòng. Lưu UTF-8, chạy `python scripts/import_quizlet.py duong-dan-den-ban-export.txt`. Công cụ kiểm tra đủ 685 thẻ trước khi thay dữ liệu. Các phương án A/B/C/D nhận diện được hiển thị dưới dạng trắc nghiệm. Các dạng khác giữ nguyên hai mặt và chấm câu trả lời ngắn theo đáp án nguồn, bỏ qua hoa thường và khoảng trắng thừa. Đẩy lại dữ liệu và triển khai để cập nhật website.
