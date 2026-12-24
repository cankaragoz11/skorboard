# Değişiklikler / Changelog

## Yayınlanmadı / Unreleased

- **Seyirci ekranı başka cihazda:** maçı telefondan yönet, skoru bilgisayarda ya da tablette göster. Ekran olacak cihazda Ayarlar > **Bu cihazı seyirci ekranı yap**, telefonda Ayarlar > **Başka cihazdaki ekrana bağlan**. İki cihaz birbirinin karekodunu okur, sonra skor ve saat anında gider. Sunucu yok, hesap yok; kamera görüntüsü hiçbir yere gönderilmez. İki cihazın da kamerası olmalı ve ikisi aynı Wi-Fi'de olmalı.

## 1.5.0 - 2026-12-24

- **Yüksek kontrast teması:** Ayarlar > Görünüm. Güneşli açık sahada okunsun diye skor ve saat beyaz üstüne koyu yazılır, kenarlıklar kalınlaşır.
- **Dokunma kilidi** (isteğe bağlı, Ayarlar): saat işlerken periyot değiştirme, saat düzeltme ve hücum süresi anahtarı ikinci bir dokunuş ister. Yanlış dokunuş artık saati ve faulleri sıfırlamaz.
- Telefonda faul, mola, periyot ve düzenleme düğmeleri büyüdü (en az 48 piksel yüksek).
- **Düzeltme:** çok dar telefonlarda (320 piksel) üst çubuk ekrandan taşıyordu.

## 1.4.0 - 2026-12-23

- **Seyirci ekranı:** bilgisayarda üstteki **Seyirci ekranı** düğmesi büyük bir skor penceresi açar. Televizyona ya da projeksiyona sürükle, tam ekran için tıkla; skor, saat, hücum süresi, faul, mola ve top hakkı anında görünür. İki pencere aynı bilgisayarda ve aynı tarayıcıda olmalı.
- **İnternetsiz çalışır ve uygulama gibi kurulur:** bir kez açtıktan sonra internet olmayan salonda da açılır, yazı tipleri ve 3D animasyonlar dahil. Bağlantı çok yavaşsa 3 saniye sonra kayıtlı sürümü açar. Telefonda "Ana ekrana ekle" ile kurulur.
- **Ses ve titreşim ayarları:** ses düzeyi (kısık, normal, yüksek), korna, efekt sesleri ve titreşim ayrı ayrı açılıp kapanır. İstersen oyun saatinin ve hücum süresinin son 5 saniyesinde bip çalar.
- **Düzeltme:** saat işlerken sayfa yenilenir ya da kapanırsa süre artık son başlatma anına dönmüyor.
- **Düzeltme:** skorbord sekmesi arkada kalınca süre bitse de korna çalmıyordu.

## 1.3.0 - 2026-12-23

- **English interface:** Ayarlar > Dil / Settings > Language. İlk açılışta tarayıcının dili seçilir; daha önce kullananlarda Türkçe kalır.
- **Şut yüzdesi:** oyuncunun +1/+2/+3 düğmesine **basılı tutunca** (bilgisayarda sağ tık) kaçan atış yazılır. Kartta, geçmişte, maç özetinde ve Excel tablosunda "2S 3/7 · 3S 1/4 · SA 2/2 · saha içi %36" gibi görünür.
- Oyuncu düzenlemede "Sayı −1" yerine 1, 2 ve 3 sayı ayrı ayrı geri alınır.
- **Düzeltme:** NBA kurallarında oyun dışı uyarısı "5 faul" yazıyordu; artık kuralın sınırını (6) yazar.

## 1.2.0 - 2026-12-23

- **Geçmiş maçlar:** maç bitince "Maçı sıfırla" > "Kaydet, sıfırla" ile skor, periyot skorları ve oyuncu istatistikleri saklanır. Üstteki **Geçmiş** düğmesinden maça bak, özetini kopyala ya da sil.
- **Kadroyu yükle:** eski bir maçın takım adlarını ve oyuncularını sıfır istatistikle yeni maça getirir.
- **Skor görseli:** skor, periyotlar ve en skorer oyuncularla paylaşmaya hazır bir resim (telefonda paylaşım menüsü açılır, bilgisayarda iner).
- **Excel tablosu:** geçmişteki bir maçın oyuncu istatistiklerini CSV olarak indir; Türkçe Excel'de doğrudan açılır.
- Maç özetinde artık periyot skorları da var.
- **Düzeltme:** dar telefonlarda (390 piksel ve altı) saat kartı ekranın sağından taşıyordu.
- **Düzeltme:** fareyle üstüne gelince yeşil ve kırmızı düğmelerin yazısı okunmuyordu.
- **Düzeltme:** kapalı Ayarlar panelinin düğmeleri klavyeyle (Tab) seçilebiliyordu.

## 1.1.0 - 2026-12-23

- **Kural seçimi** (Ayarlar > Kurallar): FIBA 4×10, NBA 4×12, 4×8 ve 3x3. Periyot ve uzatma süresi, hücum süresi, mola sayısı, bonus faulü ve oyuncunun oyundan çıktığı faul sayısı kurala göre değişir. 3x3'te tek periyot, 12 sn hücum, 1 ve 2 sayılık atışlar, 7. faulde bonus ve 21 sayıda maç sonu.
- **Düzeltme:** FIBA'da uzatmaya geçince takım faulleri artık sıfırlanmıyor; 4. periyodun faulleri sürüyor (kurala uygun).
- **Maç özetini kopyala:** skor ve oyuncu istatistikleri, mesaja yapıştırmaya hazır metin olarak.
- three.js artık bütünlük kontrolüyle (SRI) yükleniyor.
- Kaynak `src/skorboard.html` olarak repoda; `app/index.html` `tools/build.mjs` ile üretiliyor ve CI bunun güncel olduğunu kontrol ediyor. CONTRIBUTING.md eklendi.

## 1.0.0 - 2026-09-30

İlk sürüm: oyun saati, hücum süresi (24/14), takım faulü ve bonus, mola, top hakkı, oyuncu istatistikleri, geri al, 3D açılış ve üçlük animasyonları, aydınlık/karanlık tema, düzenlenebilir yerleşim.
