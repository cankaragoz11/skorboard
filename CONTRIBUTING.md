# Katkı / Contributing

## Kaynak nerede?

- **`src/skorboard.html`** asıl kaynaktır. Aynı dosya claude.ai'de bir artifact olarak da çalışır; orada oyuncular site veritabanıyla (db) cihazlar arasında eşitlenir.
- **`app/index.html`** bu kaynaktan üretilir. Elle düzenleme; şunu çalıştır:

```bash
node tools/build.mjs          # app/index.html'i yeniden üretir
node tools/build.mjs --check  # güncel mi? (CI bunu çalıştırır)
```

- `app/ekran.html` (seyirci ekranı), `app/pair.js` (başka cihazla karekodlu eşleşme) ve `app/sw.js` (internetsiz açılma) elle yazılır, üretilmez. `app/vendor/` içindekiler başkalarının kodudur, değiştirme.
- `index.html` tanıtım sayfasıdır, `assets/` ekran görüntüleri ve görsellerdir.

## Kurallar

- Arayüz Türkçe ve İngilizce. Metinleri koda Türkçe olarak `say("...")` ile yaz, İngilizcesini `EN` sözlüğüne ekle; test eksik kalanları bulur. Maç kuralları `RULES` nesnesinde; yeni bir kural eklerken açıklamasını (`desc`) da yaz ve README'deki tabloyu güncelle.
- Veriler kullanıcının tarayıcısında kalır. Sunucu, hesap veya takip kodu ekleme.
- Ekran görüntülerinde gerçek kişi adı kullanma; örnek adlar kullan.

## English

`src/skorboard.html` is the source (it also runs as a claude.ai artifact, where players sync through the artifact database). `app/index.html` is generated from it with `node tools/build.mjs`; CI fails if it is out of date. UI text is written in Turkish through `say("...")` with its English version in the `EN` dictionary. Keep data in the browser: no servers, accounts or trackers.
