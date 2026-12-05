# Sổ tay ôn tập HCM202

Website tiếng Việt để ôn theo chương hoặc mini game, làm đề ngẫu nhiên có tính giờ và luyện lại câu sai. Mỗi phần Quizlet và mỗi mini game có lượt ôn riêng. Trình duyệt lưu vị trí, các câu đã ôn và 30 kết quả gần nhất. Khi ôn, web hiện đáp án ngay sau khi chọn đủ phương án. Khi luyện đề, kết quả hiện sau khi nộp.

## Chạy tại máy

Từ thư mục dự án, chạy `python -m http.server 8000 --bind 127.0.0.1 --directory public` rồi mở `http://127.0.0.1:8000`. Mã giao diện là JavaScript ES modules, không cần cài gói hoặc chạy build. Vercel phục vụ thư mục `public` theo `vercel.json`.

## Nguồn học liệu

- 296 câu trong `public/games.json` lấy từ `de-cua-thay-HCM202/de-cua-thay/du-lieu-goc.json`, giữ thứ tự, đáp án và lời giải theo sáu bộ. Bộ 2 và câu thử thách cuối bộ 3 có phương án nhiễu được bổ sung khi chuyển trò chơi sang trắc nghiệm.
- Mục lục sáu chương và ảnh minh họa lấy từ `Slide/HCM202_updated SP24`. Ảnh ở trang chủ lấy từ Session 2.
- Khu Quizlet đọc 685 thẻ từ `public/official.json`, trích từ bản HTML người dùng cung cấp của [bộ thẻ HCM202](https://quizlet.com/1017889214/). Trường `chapter` ghi chương được gán theo nội dung chính của câu hỏi và mục lục sáu chương trong slide. Mỗi chương được chia thành các phần tối đa 20 câu theo thứ tự nguồn. Đề ngẫu nhiên toàn bộ Quizlet lấy mẫu trực tiếp từ danh sách gốc.

## Nhập bộ Quizlet

Với mã nguồn trang Quizlet đã lưu, chạy `python scripts/import_quizlet.py source.txt`. Công cụ đọc khối JSON nhúng, kiểm tra mã bộ thẻ, 685 ID riêng biệt và thứ tự, rồi xuất dữ liệu ôn tập. Giữ bản HTML gốc bên ngoài thư mục xuất bản.

Trong chức năng Export của bộ thẻ, dùng tab giữa câu và đáp án, đặt ký tự phân cách giữa hai thẻ là `|||` để giữ nguyên nội dung nhiều dòng. Lưu UTF-8, chạy `python scripts/import_quizlet.py duong-dan-den-ban-export.txt`. Công cụ kiểm tra đủ 685 thẻ trước khi thay dữ liệu. Các phương án A/B/C/D nhận diện được hiển thị dưới dạng trắc nghiệm. Các dạng khác giữ nguyên hai mặt và chấm câu trả lời ngắn theo đáp án nguồn, bỏ qua hoa thường và khoảng trắng thừa. Đẩy lại dữ liệu và triển khai để cập nhật website.
