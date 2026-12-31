# MYND Raf

Sunucudaki proje klasörlerini masaüstünden açan, masadaki dosyaları yerine koyan küçük Windows programı. Pulse girişi ya da anahtar istemez.

- **Liste:** son çalışılan projeler, her birine gelen yeni dosya sayısı, dosya arama, masadaki dosyalar ve programlar.
- **Proje:** şablon klasörleri temiz adlarıyla. Sunucudaki adlar değişmez. Aynı işin sürümleri tek satırda, yedek dosyalar arkada durur. Dosya sürüklenince nereye gideceği bırakmadan önce yazar; Alınan Dosyalar gün klasörü (`yyyyMMdd`) açar.
- **Toparla:** masadaki dosyalara proje ve klasör önerir, nedenini yazar, emin değilse sorar. Tıklanmadan hiçbir şey taşınmaz.
- **Simgeler:** menüden Windows'un masaüstü simgeleri gizlenir; Raf kapanınca ya da kaldırılınca geri gelir.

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

`tests/windows/raf.mjs` kurulu programı gerçek Windows'ta, geçici klasörlerde dener (`.github/workflows/raf.yml`). Depo herkese açıktır: gerçek proje, müşteri ve kişi adı yazılmaz.
