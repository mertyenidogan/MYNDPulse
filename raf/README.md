# MYND Raf

Sunucudaki proje klasörlerini masaüstünden açan, masadaki dosyaları yerine koyan küçük Windows programı. Pulse girişi ya da anahtar istemez.

- **Liste:** son çalışılan projeler, her birine gelen yeni dosya sayısı, dosya arama, masadaki dosyalar ve programlar.
- **Proje:** şablon klasörleri temiz adlarıyla. Sunucudaki adlar değişmez. Aynı işin sürümleri tek satırda, yedek dosyalar arkada durur. Dosya sürüklenince nereye gideceği bırakmadan önce yazar; Alınan Dosyalar gün klasörü (`yyyyMMdd`) açar.
- **Toparla:** masadaki dosyalara proje ve klasör önerir, nedenini yazar, emin değilse sorar. Tıklanmadan hiçbir şey taşınmaz.
- **Masa düzeni:** Windows simgelerinin yerine, gruplar doğrudan duvar kâğıdının üstünde durur (`src/masa`, `windows/MasaPencere.cs`). Aşağıda.
- **Simgeler:** masa düzeni kapalıyken menüden Windows'un masaüstü simgeleri gizlenir; Raf kapanınca ya da kaldırılınca geri gelir.

## Masa düzeni

- Gruplar türe, projeye ya da zamana göre kurulur; dosya gruptan gruba sürüklenir, boş yere bırakılınca yeni grup açılır, "Önceki düzene dön" vardır. Gelen dosya bir gün "yeni" görünür.
- Gizleme: boş masaüstüne çift tık hepsini gizler ve geri getirir. Başlığa tık grubu toplar. "Yalnız başlıklar" açıkken içerik üstüne gelince açılır. Tek dosya ya da grup da gizlenebilir.
- Görünüm: simge, liste, yalnız yazı; "Sakin simgeler" (gri, üstüne gelince renkli), "Cam zemin". Yazı rengi her grubun arkasındaki duvar kâğıdına göre seçilir.
- Yalnız görünümdür. **Gruplama hiçbir dosyayı yerinden oynatmaz**; kapanınca Windows'un simgeleri geri gelir. Dosyaya dokunan işler (sil, kes, gönder…) Windows'un kendi sağ tık menüsünden geçer.
- Düzen `%LOCALAPPDATA%\MYND Raf\masa.json` içinde, takılı ekrana göre ayrı ayrı saklanır.
- Boş yerler tıklamayı Windows masaüstüne geçirir (`ortak/Saydam.cs`, widget ile ortak).

## Dosya güvenliği

Bütün taşımalar `windows/Tasima.cs` ve `windows/Kopya.cs` içinden geçer:

1. Hedefe geçici adla (`~raf-….tmp`) kopyalanır, diske yazılır, baştan okunup boyu ve SHA-256'sı karşılaştırılır.
2. Asıl adını ancak o zaman alır. Var olan adın üstüne yazılmaz: `Plan (1).pdf`, tarihle bitiyorsa `…_20270110-1.dwg`. Birebir aynısı varsa ikinci kez konmaz.
3. Günlüğe yazılır, ancak ondan sonra masadaki aslı Geri Dönüşüm Kutusu'na gider. Masanın dışından bırakılan dosyanın aslı yerinde kalır.
4. Açık dosya atlanır. Yarıda kesilen iş aslı etkilemez, geçici dosya sonraki açılışta temizlenir.
5. Masadaki bağlantı (junction, symlink) taşınmaz; OneDrive içindeki klasörler bağlantı sayılmaz.
6. Hedef yalnız seçili sunucu ya da arşiv klasörünün içi olabilir. D diski, bağlantıyla da olsa, geri çevrilir.
7. Taşımalar 30 gün geri alınır. Sunucudaki dosya sonradan değiştiyse dokunulmaz. Ağ diskinde Geri Dönüşüm Kutusu olmadığı için, geri alırken sunucudaki kopya ancak aynısı masada doğrulandıktan sonra silinir.

Varsayılanlar: sunucu `F:\01_MYND`, masa arşivi `F:\_Masaüstü EX\yyyyMMdd`. İkisi de menüden değişir. Ayarlar ve taşıma günlüğü `%LOCALAPPDATA%\MYND Raf` içindedir; program kaldırılınca günlük kalır.

## Geliştirme

```
npm ci && npm test            # ad, sürüm, şablon ve öneri kuralları
npm run build && npm run e2e  # arayüz, uydurma veriyle (Playwright gerekir)
node yap.mjs                  # dist-raf/MYND-Raf-Kur.exe (dotnet-sdk-8.0, nsis, python3-pil)
```

`tests/windows/raf.mjs` ve `masa.mjs` kurulu programı gerçek Windows'ta, geçici klasörlerde dener (`.github/workflows/raf.yml`). Depo herkese açıktır: gerçek proje, müşteri ve kişi adı yazılmaz.
