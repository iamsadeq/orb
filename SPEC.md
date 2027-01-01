# Uygulama tarifi

## 1. Ne istiyorum

1. Bilgisayarı açınca masaüstünde bir widget göreyim. Günün 3 sinyali (o günün en önemli 3 işi) ve diğer işlerim orada dursun.
2. Günde bir kez, ilk açılışta, bana o günün sinyallerini sorsun.
3. Günü bitirirken hangi sinyali yaptığımı, hangisinin yarına kaldığını sorsun.
4. Telefondaki gibi ekran süremi göreyim: bilgisayar ne kadar açık, ne kadar aktif, ne kadar boşta, hangi uygulama ne kadar.
5. Alışkanlıklarımı takip edeyim.
6. Hepsi tek bir dashboard'da toplansın. Sonra yeni bölümler ekleyebileyim.

Tamamen yerel ve bana ait. Başka bir uygulama ya da servis kullanmıyor.

## 2. Ekranlar

`tasarim/` içindeki PNG'ler yerleşimi ve içeriği gösterir. Renk, yazı tipi ve yüzeyler iamsadeq.dev sitesinden gelir (aşağıda), metinler İngilizceye çevrilir. `.dc.html` dosyaları aynı ekranların kaynağıdır: ölçüleri ve metinlerin anlamını oradan al. Bu dosyalar tarayıcıda tek başına açılmaz, metin olarak oku. İçlerindeki işler, süreler ve alışkanlıklar örnektir, uygulamaya taşıma.

| Ekran | Görüntü | Kaynak |
|---|---|---|
| Widget, sabit | `widget-sabit.png` | `Main.dc.html` |
| Widget, üstte | `widget-ustte.png`, `widget-ustte-kucuk.png` | `EnUstte.dc.html` |
| Widget, şerit | `widget-serit-kapali.png`, `widget-serit-acik.png` | `Serit.dc.html` |
| Gün sonu | `gun-sonu.png` | `GunSonu.dc.html` |
| Sabah sorusu | `sabah.png` | `GunSonu.dc.html` |
| Dashboard | `dashboard.png` | `Dashboard.dc.html` |

Önizlemedeki üst çubuk (Sabit / Üstte / Şerit düğmeleri ve "Pencere aç"), manzara ve "Tarayıcı" penceresi sadece deneme içindi. Gerçek uygulamada yok. Gerçek widget sadece kartın ya da şeridin kendisidir.

Görünüm iamsadeq.dev sitesinin koyu teması gibidir. Kaynak: `../../iamsadeq-site-mihrab/src/index.css` içindeki `html.dark`. Zemin `#000000`, yazı `#F5F5F7`, ikincil yazı `rgba(245,245,247,0.68)`, çizgi `rgba(255,255,255,0.09)`, krom başlık `#FFFFFF → #D4D4D9 → #8A8A90`, koyu cam yüzey ve ince parlak kenar, ana düğme beyaz ve hap biçiminde, üstündeki yazı siyah. Tek vurgu rengi lavanta `#C4C0DC`: biten sinyal, seçili gün, grafikte bugün. Örnek: `tasarim/logo/logo-options.png` içindeki widget.

### Widget

- Üç hali de yap. Ayarlardan değiştirilebilsin. Hangisini kullanacağıma gerçek uygulamada deneyerek karar vereceğim. İlk açılışta Sabit gelsin.
- **Sabit:** masaüstünde durur, açılan pencereler önüne geçer.
- **Üstte:** her zaman önde. "Küçült" ile tek satıra iner.
- **Şerit:** ekranın sağ kenarında ince şerit, üç daire ve 1/3 sayacı. Tıklayınca liste açılır.
- Sürükleyince yeri değişir ve hatırlanır. Ekran sayısı ya da çözünürlük değişince görünür alanda kalır.
- Görev çubuğunda ve Alt+Tab listesinde görünmez.
- İçerik: 3 sinyal, bugünün diğer işleri, yeni iş yazma kutusu, bugünkü aktif süre, "Günü bitir".

### Sabah sorusu

- Günün ilk kullanımında açılır. Şu üç olayda bak: uygulama başladı, bilgisayar uykudan uyandı, kilit açıldı. O günün sinyalleri girilmediyse sor. Girildiyse aynı gün bir daha sorma.
- Dünden "Yarına" denen sinyaller dolu gelir ve "dünden kaldı" yazar.
- Dün gün sonu yapılmadıysa önce dünün sinyallerini sor (Yapıldı / Bugüne al / Sil), sonra bugününküleri.
- "Sonra" ile kapatılabilir. Bir saat sonra bir kez daha sorar, sonra o gün susar. Widget'tan her zaman girilebilir.
- 3'ten az sinyal girilebilir. En fazla kaç tane girileceği ayarlardan seçilir, ilk değer 3.

### Gün sonu

- "Günü bitir" ile açılır. Her sinyal için Yapıldı / Yarına / Sil. Altında bugünün alışkanlıkları.
- Üç çıkış: "Kaydet ve bilgisayarı kapat", "Kaydet ve uyku moduna al", "Sadece kaydet". Üçüncüsü önizlemede yok, ekle.
- Kaydetme başarısız olursa bilgisayarı kapatma, hatayı göster.

### Dashboard

- Bölümler: Bugün, Ekran süresi, Yapılacaklar, Alışkanlıklar. Ayrıca Ayarlar.
- Ekran süresi: bugünün aktif ve boşta süresi, uygulama listesi, son 7 gün. Bir güne tıklayınca o günün listesi.
- Yapılacaklar üç sütun: Bugün, Bu hafta, Daha sonra. Kartlar sürüklenerek ya da düğmeyle taşınır, düzenlenir, silinir. Silmenin geri alması olur.
- Alışkanlıklar: ekle, adını değiştir, arşivle. Liste boş başlar, ilk açılışta bana sor.
- Tepsi simgesinden ve widget'tan açılır. Kapatınca uygulama tepside çalışmaya devam eder.

## 3. Ekran süresi kuralları

- Saniyede bir öndeki pencereye bak. Uygulama değişince yeni kayıt başlat.
- **Boşta:** 5 dakika klavye ve fare kullanılmadıysa, son hareketten itibaren geçen sürenin tamamı boşta sayılır. İlk 5 dakika da buna dahil.
- **Video istisnası:** öndeki uygulama o sırada ses çıkarıyorsa süre aktif sayılır. Sesi arka plandaki başka bir uygulama çıkarıyorsa (müzik gibi) sayılmaz. Sessiz izlenen video boşta görünür, bu bilinen bir sınır.
- Kilit ekranı, uyku ve kapalı süre hiç sayılmaz, boşta da değildir.
- Gün sınırı ayarlanabilir, ilk değer 04:00. Gece 01:00'deki kullanım önceki güne yazılır. Gün sınırını geçen kayıt ikiye bölünür.
- 1 dakikadan kısa toplamlar listede "Diğer" altında toplanır.
- Site bazında takip yok.

## 4. Veriler

SQLite, `%APPDATA%` altında uygulamanın klasöründe. Uygulama kaldırılınca silinmez. Zamanlar UTC olarak yazılır, gün hesabı yerel saat ve gün sınırıyla yapılır.

- `days`: tarih, sinyallerin girildiği an, günün kapatıldığı an
- `signals`: tarih, sıra, metin, durum (açık, yapıldı, yarına, silindi), hangi sinyalden devrettiği
- `tasks`: metin, sütun, sıra, bitiş anı
- `habits` ve `habit_logs`: alışkanlık ile tarih, bir günde bir kayıt
- `apps`: exe yolu, görünen ad
- `usage_sessions`: uygulama, başlangıç, bitiş, tür (aktif, boşta)
- `plans`: gün, saat (dakika), metin, tekrar, hangi takvime göre tekrar ettiği
- `settings`: anahtar, değer

Her gün ilk açılışta yedek al, son 14 yedeği tut.

## 5. Windows'un tuzakları

Bunları baştan hesaba kat. Her birini bu bilgisayarda küçük bir denemeyle doğrula.

1. **Win+D sabit widget'ı gizler.** Tauri'nin `alwaysOnBottom` ayarı tek başına yetmez: "Masaüstünü göster" masaüstünü bütün pencerelerin önüne getirir ve Windows'ta bundan muaf olmanın resmi bir yolu yoktur. Pencereden küçültme düğmesi stilini kaldır (`WS_MINIMIZEBOX`). Sonra sırayla dene: pencerenin sahibini masaüstü penceresi yapmak (`SHELLDLL_DefView`'ın üstü; bazen `Progman`, bazen `WorkerW`), olmazsa durumu algılayıp widget'ı yeniden göstermek. Explorer yeniden başlayınca da çalışmalı.
2. **Uykuya geçerken soru sorulamaz.** Windows uygulamalara yaklaşık iki saniye verir. `PBT_APMSUSPEND` gelince sadece açık kaydı kapat. Soruyu "Günü bitir" sorar.
3. **Normal kapatma yakalanabilir ama garanti değildir.** Gün bitirilmediyse `WM_QUERYENDSESSION` içinde `ShutdownBlockReasonCreate` ile kısa bir sebep göster ve FALSE dön. Bunu görünür bir pencere yapmalı, görünür penceresi olmayan uygulamayı Windows kapatır. Fonksiyonu pencereyi oluşturan thread çağırmalı. Kullanıcı vazgeçerse gün sonu ekranını aç. Kapatmayı uygulamanın kendisi başlattıysa ya da `ENDSESSION_CRITICAL` geldiyse engelleme. Ayarlardan kapatılabilsin.
4. **Uyku yerine hazırda bekletme.** `SetSuspendState` için `bHibernate` FALSE olmalı ve `SE_SHUTDOWN_NAME` yetkisi açılmalı. `rundll32` kısayolunu kullanma. Bu bilgisayar Modern Standby kullanıyorsa çalıştığını ayrıca doğrula.
5. **Mağaza uygulamaları** öndeki pencerede `ApplicationFrameHost.exe` olarak görünür. Gerçek uygulamayı alt pencereden bul.
6. **Yönetici olarak çalışan programlar:** süreç bilgisini `PROCESS_QUERY_LIMITED_INFORMATION` ile al. Okunamazsa "Bilinmeyen" yaz, çökme.
7. **Chrome'un sesi** ayrı bir alt süreçten gelir. Ses ile öndeki uygulamayı süreç numarasıyla değil, exe yoluyla eşleştir.
8. **Ani kapanma:** açık kaydı 30 saniyede bir diske yaz. Açılışta yarım kalan kaydı son yazılan ana göre kapat.

## 6. Geliştirme aşamaları

### Aşama 1: İskelet
Araçları kontrol et (Rust MSVC, Microsoft C++ Build Tools "Desktop development with C++", WebView2, Node). Eksikleri bana söyle, onay alınca kur. Boş uygulama, veritabanı, migration, tepsi simgesi, tek kopya çalışma, Windows ile başlama.

Bitti sayılması için:
- Bilgisayarı yeniden başlatınca uygulama tepside kendiliğinden çalışıyor.
- İkinci kez açınca yeni kopya açılmıyor.

### Aşama 2: Widget, sinyaller ve yapılacaklar
Widget'ın üç hali, sabah sorusu, iş ekleme ve bitirme. Dashboard henüz olmadığı için widget türü şimdilik tepsi menüsünden seçilsin. Aktif süre ve "Günü bitir" kendi aşamaları gelene kadar widget'ta görünmesin. Test için "bugün"ü ileri alan bir geliştirme ayarı yap, sistem saatiyle oynama.

Bitti sayılması için:
- Sabit widget pencerelerin arkasında kalıyor ve Win+D sonrası görünüyor.
- Üç hal arasında tepsi menüsünden geçiliyor, widget'ın yeri hatırlanıyor.
- Sinyaller girildikten sonra yeniden başlatınca aynı gün tekrar sorulmuyor. Test ayarıyla ertesi güne geçince soruluyor.

### Aşama 3: Gün sonu ve alışkanlıklar
Gün sonu ekranı, yarına devretme, alışkanlıklar, kapatma ve uyku, normal kapatmayı yakalama. Ekran süresi bu ekrana Aşama 4'te eklenir.

Bitti sayılması için:
- "Yarına" denen sinyal ertesi sabah dolu geliyor.
- Kaydedilmemiş bir Not Defteri açıkken "Kaydet ve bilgisayarı kapat" deyince yazı kaybolmuyor.
- "Uyku" gerçekten uyku moduna alıyor, hazırda bekletmeye değil.
- Gün bitirilmeden Başlat menüsünden kapatınca Windows ekranında sebep görünüyor.

### Aşama 4: Ekran süresi
Bölüm 3'teki kurallar. Süre hesabı ve gün bölme için otomatik test yaz.

Bitti sayılması için:
- 10 dakikalık elle tutulan kayıtla uygulamanın kaydı arasında uygulama başına en fazla 5 saniye fark var.
- 6 dakika dokunmayınca 6 dakikanın tamamı boşta görünüyor. Sesli video izlerken aktif görünüyor.
- 5 dakikalık uyku hiçbir toplama eklenmiyor.
- Gece 04:00'ü geçen kayıt iki güne doğru bölünüyor.

### Aşama 5: Dashboard
Bütün bölümler ve ayarlar tek pencerede. Bölümler ayrı modüller olarak bağlansın.

Bitti sayılması için:
- Widget'ta yapılan değişiklik açık dashboard'da hemen görünüyor, tersi de.
- Uygulama sürelerinin toplamı aktif süreye eşit.
- Yerleşim `tasarim/dashboard.png` ile yan yana konunca Ayarlar dışında aynı, renk ve yazı tipi iamsadeq.dev ile aynı.

### Aşama 6: Kurulum ve deneme
Kurulum dosyası, yedekleme, hata günlüğü. Sonra bir hafta kullanıp çıkan sorunları düzelteceğiz.

Bitti sayılması için:
- Kurulum dosyasıyla kurulan uygulama, geliştirme araçları olmadan çalışıyor.
- Yedekten geri dönme denendi.
- Boşta dururken işlemci kullanımı yüzde 1'in altında. Bellek kullanımı ölçülüp bana yazıldı.

### Onaylanan kararlar

Bunlar yukarıdaki bölümlerle çelişirse bunlar geçerlidir.

- **Sabah sorusu:** üç olaya ek olarak, açık kalan bilgisayarda yeni gündeki ilk klavye ya da fare hareketi de sayılır. Tam ekran bir uygulama öndeyken soru bekler.
- **"Dün":** bilgisayarın kullanıldığı, açık sinyali kalan son gündür. Arada boş günler olabilir.
- **Sinyaller:** en az 1 girilir, en fazlası Ayarlar'dan seçilir (3 ile 7 arası, ilk değer 3). Girilen sinyal widget'tan düzenlenebilir. Sinyal yoksa widget'ta giriş satırı görünür.
- **Şerit:** sağ kenarda yukarı aşağı kayar, diğer ekranın sağ kenarına da geçer.
- **Üstte ve Şerit:** altındaki pencere tam ekransa gizlenir.
- **Biten iş:** gün sonuna kadar üstü çizili kalır, ertesi gün listeden çıkar. Bitmeyen iş "Bugün"de kalır.
- **Dashboard:** Aşama 5'te widget başlığına tıklayınca açılır.
- **Yedek:** Aşama 2'de gelir. Her günün ilk kullanımında alınır, migration'dan önce yazılır, son 14'ü tutulur.
- **Alışkanlık ekleme (Aşama 3):** gün sonu ekranında da yapılır.
- **Gün sonu (Aşama 3):** açık sinyaller "Yarına", bitenler "Yapıldı" seçili gelir.
- **Kapatmayı yakalama (Aşama 3):** sadece o gün sinyal girildiyse ve saat 17:00'den sonraysa. Saat ayarlanabilir.
- **Kaydedilmemiş iş testi (Aşama 3):** Not Defteri yazıyı kendisi geri getirdiği için Paint ile yapılır.
- **Win+D:** bu bilgisayarda denendi. Sahibi masaüstü penceresi (`Progman`) olan widget Win+D sonrası görünür, sahipsiz olan görünmez.
- **Uyku:** bu bilgisayarda sadece Modern Standby var. `SetSuspendState`, `bHibernate` FALSE iken bile hazırda bekletmeye geçti (kayıt: "Resume from Hibernate"). Bu yüzden uyku ekranı kapatarak (`SC_MONITORPOWER`) başlatılır, denemede gerçek uyku görüldü. Bölüm 5 madde 4'ün yerine bu geçerli.
- **İnternet:** WebView2 159 açılışta Windows hesabının adını ve resmini `substrate.office.com` adresinden çekiyordu. `msOneAuthWAM` ve `msForceOneAuthWAM` birlikte kapatılınca durdu. WebView2 kendini güncellediği için ölçüm Aşama 6'da tekrarlanır.
- **Ayarlar (Aşama 5):** widget türü ve kapatma hatırlatması tepsi menüsünden Ayarlar'a taşındı. Tepside Open Orb, Today's signals, End day, Quit kaldı.
- **Ekran süresi (Aşama 4):** ses sadece öndeki uygulamadan gelirse aktif sayılır. Kilit, uyku ve kapalı ekran hiçbir yere yazılmaz. 1 dakikanın altındaki uygulamalar "Other" satırında toplanır.
- **Alışkanlıklar:** seri (streak) sayacı var. Üst üste yapılan günleri sayar; bugün henüz yapılmadıysa seri bozulmaz. Kırmızı uyarı yok. Kaçan gün sonradan işaretlenebilir.
- **Yedekten dönme:** dönmeden önce o anki veri de yedeklenir, yani geri alınabilir.
- **Kurulum:** sadece bu kullanıcı için, yönetici izni istemez. Kaldırırken "Delete the application data" kutusu işaretlenirse bütün veriler ve yedekler silinir.
- **Boş kalan pencereler:** kapatma iptal edilince WebView2 süreci kapanmış olabilir, pencereler boş kalır. `core/recovery.rs` bunu fark eder ve pencereleri yeniden açar.
- **Hata günlüğü:** veri klasöründe `orb.log`, en fazla 1 MB, eskisi `orb.old.log`.

### Sürüm 0.2.0: yeni görünüm

Onaylanan tasarım `tasarim/v2/` içindedir. Yukarıdaki bölümlerle çelişirse bunlar geçerlidir.

- **Pencere:** Windows'un gri çubuğu yerine Orb'un kendi çubuğu var. Solda menü: Today, Tasks, Habits, History, Insights, altta How to ve Settings.
- **Today:** solda 3 sinyal ve yandıkça dolan Orb, yanında bugünün işleri, altında alışkanlıklar ve ekran süresi.
- **Hızlı ekleme:** `Ctrl K` ile iş yazılır ya da sayfaya gidilir. Sondaki süre anlaşılır: "Edit photos 30m".
- **Uygulama grupları:** Create, Code, Browse, Chat, Other. Orb tahmin eder, kullanıcı değiştirir.
- **Insights:** son 7 gün ve bir önceki 7 gün. "Save as image" ile kaydedilen kartta uygulama adı ve kullanıcının ismi olmaz.
- **Odak:** bir sinyal ve bir sayaç. Başlayınca ekranın sağ altında, her pencerenin önünde küçük bir sayaç da durur. Sürüklenir, yeri hatırlanır, klavyeyi öndeki programdan almaz. Oturum sadece bellekte durur, uygulama kapanınca biter.
- **Tema:** Dark, Light, Like Windows. İlk değer Dark. Renkler `iamsadeq-site-mihrab/src/index.css` dosyasının iki temasından gelir. Grafik renkleri iki temada renk körlüğüne göre ayrı ayrı denetlendi.
- **İsim:** ilk açılışta bir kez sorulur, atlanabilir, Ayarlar'dan değişir. Sadece `settings` tablosunda durur.
- **Sesler:** dosya yok, WebAudio ile üretilir. İş ekleme, iş, alışkanlık ve sinyal bitirme, odak başlangıcı ve bitişi. Ayarlar'dan kapanır.
- **İkonlar:** Phosphor Icons 2.1.1 (MIT), uygulamanın içinde durur. Lisansı: `src/core/phosphor-license.txt`.

### Sürüm 0.3.0: diller, takvim, daha esnek sinyaller

- **Diller:** English, Türkçe, العربية, فارسی. İlk açılışta bir kez sorulur, Ayarlar'dan değişir. Arapça ve Farsçada bütün pencereler sağdan sola döner. Farsçada rakamlar da Farsçadır. Pencere çubuğu her dilde aynı yerde kalır.
- **Sinyal sınırı:** Ayarlar'dan 3 ile 7 arası. Orb'un yay sayısı o günün sinyal sayısı kadardır.
- **İşten sinyale:** her işin yanında "sinyal yap" düğmesi var, sinyalin yanında da tersi. Gün doluysa Orb "4'e izin ver" diye sorar. İkisi de geri alınır.
- **Açık/koyu düğmesi:** sol menüde "Only on this computer" yazısının hemen üstünde. Dar menüde tek simge.
- **Takvim:** miladi, hicri (Ümmü'l-Kura) ve İran takvimi. Biri ana takvimdir, diğerleri yanında küçük yazar. Haftanın ilk günü ve hicri tarihin bir gün kayması ayarlanır.
- **Özel günler:** dört küme: dünya, dini günler, Türkiye, Fars kültürü. Hepsi uygulamanın içinde hesaplanır, internetten alınmaz. Kandiller başladıkları akşam gösterilir. Siyasi günler, Regaib ve mezhebe özel günler listede yok.
- **Planlar:** gün, istenirse saat, istenirse tekrar (her hafta, ay, yıl). Planlar Today, widget ve sabah penceresinde görünür.
- **Ayarlar:** beş kart: siz, gününüz, takvim, bu bilgisayar, verileriniz.

### Sürüm 0.3.1: plan hatırlatması

- **Bildirim:** saati olan planın saati gelince Windows bildirimi çıkar: plan metni ve saati. Siz kapatana kadar ekranda kalır. Üstüne tıklayınca Orb'un takvimi o günde açılır. Saatsiz planlar bildirim vermez.
- **Geç kalan:** bilgisayar kapalıysa ya da uykudaysa bildirim Orb yeniden çalışınca gelir, ama sadece o günün planları için. Her plan bir kez hatırlatılır.
- **Gün:** planın saati gerçek takvim gününe göredir. Gün sınırı (04:00) planın saatini kaydırmaz.
- **Ayar:** Ayarlar > Takvim > "Plan hatırlatması", başta açık. Orb'un sesleri kapalıysa bildirim de sessizdir. Windows'ta Orb'un bildirimleri kapatılmışsa Ayarlar bunu söyler.
- **Nasıl çalışır:** tekrar eden planın hangi güne düştüğünü sadece arayüz bilir, çünkü hicri ve İran takvimini o hesaplar. Widget önündeki sekiz günün planlarını Rust'a verir, Rust dakikada bir bakar. Windows'un kendi hicri takvimi 2029'dan sonra tarayıcınınkinden bir gün sapıyor, bu yüzden kullanılmadı.
- **Windows kaydı:** paketsiz bir program bildirim gösterebilsin diye adı ve simgesi `HKCU\Software\Classes\AppUserModelId\<kimlik>` altına yazılır. Kaldırma programı bu kaydı siler (`src-tauri/installer.nsh`).

## 7. Şimdilik yok

Site bazında süre, telefonla eşitleme, bulut, yapay zeka, uygulama engelleme. Ben istemeden ekleme.
