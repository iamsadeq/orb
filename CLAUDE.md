# Orb

Windows için yerel, kişisel uygulama. Tek kullanıcı: ben. İçinde masaüstü widget'ı, günlük sinyaller (baştan 3), yapılacaklar, takvim, ekran süresi ve alışkanlık takibi var. Hepsi tek uygulamanın bölümleri. İleride yeni bölümler eklenecek.

Ne yapılacağı ve aşamalar: `SPEC.md`. Görünüm: `tasarim/`.

## Teknoloji

- Tauri 2, arka taraf Rust, arayüz React + TypeScript + Vite
- Windows API: `windows` crate'i
- Veritabanı: SQLite, `rusqlite` (bundled). Veritabanına sadece Rust yazar. Arayüz Tauri komutlarıyla konuşur.
- Yazı tipi: `@fontsource-variable/rethink-sans`, etiket ve sayılarda `@fontsource-variable/jetbrains-mono`. İkisi de uygulamanın içinde gelir.

## Değişmez kurallar

- İnternete istek yok. Hesap, bulut, telemetri, uzaktan yazı tipi yok. CSP bunu engelleyecek şekilde ayarlı kalır.
- Ekran süresi sadece uygulamanın adını, yolunu ve süresini kaydeder. Pencere başlığı, site adresi, ekran görüntüsü ve tuş kaydı asla tutulmaz.
- Bilgisayarı kapatırken programları zorla kapatma (`/f` kullanma). Kaydedilmemiş iş kaybolmasın.
- Veritabanı şeması sadece numaralı migration ile değişir. Var olan veriyi silen değişiklikten önce bana sor.
- Yeni program ya da büyük paket kurmadan önce ne olduğunu söyle ve onay al.

## Çalışma şekli

- Benimle Türkçe ve sade konuş, "siz" diye hitap et.
- Arayüz dört dilde: İngilizce, Türkçe, Arapça, Farsça. Metinler sadece `src/core/i18n/` içindedir, tepsi, kapatma ve bildirim metinleri `src-tauri/src/core/language.rs` içinde. Yeni metni dört dile birden ekle. Rust hataları cümle değil kod döner, cümlesi `problems` içindedir.
- Arapça ve Farsça sağdan sola yazılır: CSS'te `left`/`right` yerine `inline-start`/`inline-end` kullan.
- Kod, dosya ve değişken adları İngilizce.
- `SPEC.md` içindeki aşamaları sırayla yap. Bir aşamanın testleri geçmeden sonrakine başlama.
- Her aşamanın sonunda dur. Benim bilgisayarda deneyeceğim adımları kısa liste olarak ver ve cevabımı bekle.
- Her aşama bitince git commit at.
- Emin olmadığın Windows davranışını tahmin etme. Küçük bir denemeyle bu bilgisayarda doğrula.
- Yeni bölüm eklerken var olan bölümlere dokunma. Her bölümün kendi klasörü, kendi komutları ve kendi migration'ı olur.

## Komutlar

Hepsi bu klasörde çalışır.

- Geliştirme: `npm run dev`
- Rust testleri: `npm test`
- Arayüz tip kontrolü: `npm run typecheck`
- Rust denetimi (`src-tauri` içinde): `cargo clippy --all-targets -- -D warnings`
- Gerçek sürümü derleme: `npm run build:app`, çıktı `src-tauri/target/release/orb.exe`. Derlemeden önce tepsiden "Quit" de, çalışan dosyanın üstüne yazılamaz.
- Kurulum dosyasını derleme: `npm run build:installer`, çıktı `Orb-setup.exe`. Uygulamayı `%LOCALAPPDATA%\Orb` klasörüne kurar. NSIS aracı bir kez indirilir. Derlemeden önce `target/release` içindeki Orb kapalı olmalı.
- Deneme sürümünü derleme: `npm run build:test`, çıktı `src-tauri/target/orb-test.exe`. Adı "Orb Test", tepsi menüsündeki "Next day (test)" günü bir ileri alır.

Geliştirme ve deneme sürümü `%APPDATA%\local.sinyal.dev`, gerçek sürüm `%APPDATA%\local.sinyal` klasörünü kullanır. Klasör adları ilk geçici addan kalma, değiştirme: veri orada. Windows ile sadece gerçek sürüm başlar. Otomatik denemeler `ORB_PROFILE=check` ile kendi klasörünü (`local.sinyal.dev.check`) kullanır.

Uygulamayı Claude'un kendi kabuğundan değil, Terminal panelinden çalıştır. Claude uygulamasının kabuğu `%APPDATA%` ve kayıt defterinin ayrı bir kopyasını görebilir.
