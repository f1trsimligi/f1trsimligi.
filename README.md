# F1TR Simülasyon Ligi — v2.0 Modüler Web Sitesi

Bu paket, eski tek parça ve şişmiş `index.html` yapısını sıfırdan temiz, hatasız ve modüler bir mimariye taşır.

## Dosya Yapısı
- `index.html`: Temiz arayüz iskeleti (tekrarlayan CSS şişkinliği tamamen temizlendi).
- `styles.css`: Rafine Obsidian & Titanium teması + korunan Takımlar (WCC) araç kartları + tamamen yenilenen Kariyer Tablosu.
- `data.js` & `data.json`: 4 Sezon (44 Yarış) + 2 Mini Lig resmi arşivi, lakaplar ve başlangıç haberleri.
- `teams.js`: 10 F1 takımı, rafine renk paletleri, 2025 yan profil araç görselleri ve kırılmaz SVG yedeği.
- `engine.js`: WDC, WCC, Tüm Zamanlar, H2H ve Pilot Kariyer hesaplama motoru.
- `live.js`: YouTube Canlı Yayın + Tur Bazlı Konum Grafiği (Lap Chart) + Spoiler Gecikme Kilidi + Moderatör Pit Duvarı.
- `news.js`: Son Dakika bandı, kategorili haber/röportaj merkezi ve pilot etiket bağlantıları.
- `app.js`: Sezon Ekle (5. Sezon All-Star şablonu dahil), Yarış Ekle, Haber Yayınla, HD PNG Export (`html-to-image`) ve Yedekleme.

## Kurulum (GitHub Pages veya Bilgisayar)
1. ZIP'i bir klasöre çıkar.
2. Bilgisayarda test etmek için doğrudan `index.html` dosyasına çift tıkla (yerel sunucu gerektirmez).
3. GitHub Pages'te yayınlamak için klasördeki tüm dosyaları (`index.html`, `styles.css`, `data.js`, `data.json`, `teams.js`, `engine.js`, `live.js`, `news.js`, `app.js`) `f1trsimligi/f1trsimligi.` reposunun ana dizinine yükle.

## Yeni Sezon / Yarış / Haber Ekleme
- Sitedeki sağ üst **+ Sezon / Yönetim** butonuna bas.
- Değişiklikler anında sitede aktif olur. Kalıcı olarak GitHub'a kaydetmek için **Yedek & Firebase** sekmesinden `data.js` ve `data.json` dosyalarını indirip repodakilerin üzerine yaz.
- Tüm izleyicilere anlık canlı yarış ve haber akışı için ücretsiz bir **Firebase Realtime Database** açıp URL'ini aynı sekmeden bağlaman yeterli.
