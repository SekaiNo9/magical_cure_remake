# Magical_Cure_Remake

Bản web độc lập dựng lại từ tài nguyên của dự án. Toàn bộ phông chữ, sprite, bản đồ, nhạc nền và phim mở đầu đã được đóng gói gọn nhẹ trong `assets/` để chạy và đưa lên Git độc lập mà không phụ thuộc thư mục bên ngoài.

## Cấu trúc độc lập & cơ chế nén tài nguyên

- `assets/fonts/`: Bộ phông **Commissioner** (`latin`, `vietnamese`, `font.css`, giấy phép OFL).
- `assets/packs/sprites.pak.gz` (**~480 KB**): 34 sprite pixel-art nén **WebP lossless** + **MCPK + gzip cấp 9** (20+ frame Miku đầy đủ hướng `down`/`up`/`3/4 side`/chớp mắt/`dash`/`beam`/`defeated`/avatar, 12 pose 3 Boss **Pycachu**, **Diona** đại thực vật ăn thịt, **Sun** mặt trời & nhật thực đen, và thỏ tuyết **Yukino**).
- `assets/packs/scenes.pak.gz` (**~199 KB**): 4 bản đồ `PyCave0`, `PyCave1`, `Grass`, `Space` (`2500×2500` WebP lossless) và 3 ảnh nền cốt truyện `Stage`, `Miku_Stage`, `Bedroom` (WebP lossy 82%).
- `assets/packs/audio/*.mp3.gz` (**~16.8 MB**): 7 nhạc nền và 2 hiệu ứng âm thanh (MP3 96 kbps + gzip cấp 9, mỗi tệp **< 2.9 MB**). Trình duyệt giải nén lười theo từng bài bằng `DecompressionStream('gzip')` và tạo `Blob` URL tạm.
- `assets/packs/intro.json` + `intro.00.gz`..`intro.03.gz` (**~10.7 MB**, giảm từ **82.9 MB** gốc): Phim mở đầu H.264 480p cắt thành các mảnh **< 2.9 MB** + gzip cấp 9, tải ngầm khi đọc 4 cảnh `liveshow`, ghép và thu hồi `Blob` URL ngay sau khi xem xong hoặc rời màn.

Mọi tệp trong dự án đều **< 2.9 MB** nên sẵn sàng đưa thẳng lên Git / GitHub Pages mà không cần Git LFS.

## Chạy local & Build

Yêu cầu Node 24. Chạy trong thư mục `game/magical-cure/`:

```powershell
# Cài công cụ nếu tách sang kho riêng
npm.cmd ci

# Build bản thử có nhạc & phim và mở máy chủ local http://127.0.0.1:3939/
npm.cmd run preview

# Build bản web nhẹ (< 1 MB, dùng âm thanh tổng hợp) -> dist/web/
npm.cmd run build

# Build bản đầy đủ có nhạc & phim nén -> dist/full/
npm.cmd run build:full
```

Có thể đổi cổng bằng biến môi trường `CURE_PORT`. Build hoàn toàn đọc từ `assets/` nội bộ. Khi nhúng game qua `iframe sandbox="allow-scripts"` (`origin: "null"`), máy chủ tĩnh cần trả header `Access-Control-Allow-Origin: *` cho thư mục `packs/` (mặc định đã bật trong `preview.mjs`).

### Tái đóng gói tài nguyên gốc (khi cần)

Script `tools/pack-assets.mjs` hỗ trợ `--only=sprites`, `--only=scenes`, `--only=audio`, `--only=intro`. Cần truyền biến môi trường `SPRITE_WORK` (thư mục chứa `miku/`, `bosses/`, `mobs/` PNG cho `--only=sprites`) hoặc `CURE_ASSETS` (thư mục `_internal` gốc cho `scenes`, `audio`, `intro`), cùng `FFMPEG_PATH` tùy chọn nếu chưa có FFmpeg trong `PATH`.

## Đưa lên Git & GitHub Pages

Toàn bộ mã nguồn, phông chữ và gói tài nguyên nén đã nằm gọn trong thư mục này (**< 30 MB**, mọi tệp **≤ 3 MB**, không cần Git LFS). Để tách đẩy lên một kho Git riêng:

```powershell
cd magical-cure
git init -b main
git add .
git commit -m "Initial commit: Magical_Cure_Remake"
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

Sau khi clone về máy khác:

```powershell
npm ci
npm run preview      # chạy local tại http://127.0.0.1:3939/
npm run build:full   # xuất bản đầy đủ ra dist/full/
```

Kho đã có sẵn workflow [.github/workflows/pages.yml](.github/workflows/pages.yml). Trên GitHub, vào **Settings → Pages → Source: GitHub Actions** để tự động chạy `npm test`, build `dist/full` và triển khai mỗi khi push nhánh `main`.

## Cách chơi & Điểm mới

- **Chơi / Chơi tiếp** theo tiến độ `PyCave → Grass → Space` (lưu cookie `magical_cure_v1` 30 ngày hoặc `STATE_GET`/`STATE_SET` qua `MessageChannel` trong iframe).
- **Điều khiển:** `WASD` / phím mũi tên / cần ảo để di chuyển & ngắm 8 hướng (Miku tự bơm thuốc). `J` Khiên (35 LP), `K` Beam (80 LP), `Space` Dash (1 nốt nhạc), `P` tạm dừng, `O` tiếp tục. Tim tiếp tế tự động giãn nhịp (`2,6 s` / `4,4 s` / `6,4 s` theo mức LP, `+6 LP`/tim); hạ mỗi **5 ác linh** hồi trực tiếp **+15 LP**.
- **Nhịp độ 3 Giấc mơ:** **Dream 1 (PyCave / Pycachu)** thiên về *Hit & Run* tầm trung quanh tinh thể; **Dream 2 (Grass / Diona `560 HP`)** thiên về *ngắt chiêu* (rễ hút máu `36 HP` và hấp thụ mặt trời `5 s` dưới `30% HP`) và *đổi góc bắn liên tục*; **Dream 3 (Space / Sun `600 HP`)** giữ nguyên sức mạnh boss cuối — khi chuyển pha Sun nổ tiêu diệt toàn bộ quái xung quanh (để lại vùng nổ), xóa sạch item rồi cần `2 s` hồi phục lõi sao trước khi bước vào pha 2.
- **Dị biến Quá tải & Pet:** Tinh anh xuất hiện sớm và dày hơn (`22 s` đầu, `24 s` lặp lại); khi `< 40% HP` sẽ Quá tải tăng tốc & nhịp chiêu, hạ gục thưởng **`+15 LP`** và giảm **`2 s`** hồi chiêu `J`/`K`. **Yukino** cấp khiên mỗi `25 s` và làm chậm `20%`; **Note** tăng `+20% ATK`.
- **Đồ họa đồng bộ:** Khôi phục đầy đủ anim chi tiết của Miku (`down`/`up`/`3/4 side`/chớp mắt khóa pixel không giật chân/3-frame Dash/Beam/Defeated/Avatar); nâng cấp 3 Boss (**Diona** đúng dáng đại thực vật ăn thịt vừa hitbox `r = 62`, **Pycachu** hồn ma + Pikachu + rắn điện, **Sun** plasma & nhật thực đen); nâng cấp đồng bộ toàn bộ quái thường (`32×32`), quái tinh anh (`40×40`), cây dây leo (`40×40`) và bạn đồng hành (**Negi**, **Note**, **Yukino**).

## Kiến trúc mã nguồn

| Tệp | Trách nhiệm |
| --- | --- |
| `src/main.js` | Điều phối màn hình, preload/release video, tạm dừng, vòng lặp 60 Hz |
| `src/asset-pack.js` | Giải nén `MCPK + gzip`, audio `.mp3.gz`, video `intro.XX.gz` trong trình duyệt |
| `src/miku.js` | Hoạt ảnh Miku chi tiết đầy đủ từ `sprites.pak.gz`, tọa độ đầu kim `muzzle()` |
| `src/boss-art.js` | 12 sprite 3 Boss chi tiết từ `sprites.pak.gz` + hiệu ứng sét, dây leo, nhật thực |
| `src/pixel-art.js`, `src/vine-art.js` | Quái thường, tinh anh, cây dây leo, pet & vật phẩm `PixelGrid` đa tầng sắc độ |
| `src/view.js`, `src/arena.js`, `src/creatures.js` | HUD co giãn theo chiều rộng, chân dung 64×64, đấu trường & hiệu ứng |
| `src/rules.js`, `src/world.js`, `src/player.js`, `src/bosses.js` | Luật chơi, va chạm, kỹ năng, AI quái/boss |
| `src/sound.js`, `src/input.js`, `src/embed.js`, `src/progress.js` | Âm thanh `.mp3.gz` lười, phím/cần ảo, giao tiếp iframe, lưu tiến độ |
| `src/chapters.js`, `src/handbook.js`, `src/credits.js`, `src/title.js` | Cốt truyện, sổ tay 9 trang, ghi công, màn tiêu đề |
| `build.mjs`, `preview.mjs`, `tools/pack-assets.mjs` | Build độc lập, máy chủ thử local & công cụ đóng gói |

## Kiểm thử

```powershell
npm.cmd test
# Khi máy chủ preview.mjs đang chạy ở http://127.0.0.1:3939/
npm.cmd run test:browser
```

- `test/game.test.mjs`: 37 bài kiểm tra logic & cân bằng.
- `test/browser.mjs`: Responsive `320px..1280px`, WCAG 2.1 AA (`@axe-core/playwright`), sổ tay, trận đấu, ca lỗi tải `packs/scenes.pak.gz`, iframe sandbox (`sandbox="allow-scripts"`), cảm ứng mobile.
- `test/journey.mjs`: Chơi xuyên trọn 3 màn PyCave → Grass → Space, kiểm nhạc nền & thời lượng thực, phim mở đầu, credits và bảng tổng kết.
