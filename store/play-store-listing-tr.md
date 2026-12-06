# 2357 — Google Play Store Yayın Kiti

Bu rehber, **2357 — Sayısal Macera** oyununu Google Play Console'a yüklemek için gereken tüm metinleri, görsel dosyaları ve imzalı `.aab` (Android App Bundle) üretim adımlarını içerir.

---

## 1. Hazır Görseller ve Dosyalar

- **Uygulama İkonu (512×512 PNG):** `assets/icons/icon-512.png`
- **Adaptive / Maskable İkon (512×512 PNG):** `assets/icons/icon-maskable-512.png`
- **Özellik Grafiği (1024×500 PNG):** `store/feature-graphic-1024x500.png`
- **Gizlilik Politikası (HTML):** `privacy-policy.html` (GitHub Pages veya Netlify'a yükleyip URL'sini Play Console'a girin)
- **Android Studio Projesi:** `android/` (`targetSdk = 35`, `minSdk = 24`, çevrimdışı `WebViewAssetLoader`)

---

## 2. Mağaza Metinleri (Türkçe)

**Uygulama Adı (max 30 karakter):**
`2357: Sayısal Bulmaca`

**Kısa Açıklama (max 80 karakter):**
`Aynı sayıları eşleştir, yükselt, kristalleri kır! 60 bölümlü çevrimdışı bulmaca.`

**Tam Açıklama:**
> **2357**, *2048* ve *1010!* sadeliğini klasik üçlü eşleştirme stratejisiyle birleştiren, tamamen çevrimdışı oynanabilen modern bir sayı bulmacasıdır.
>
> **Nasıl Oynanır?**
> - Yan yana veya alt alta **3+ aynı sayıyı** eşleştirerek bir üst sayıya yükselt (`2 → 3 → 4 → 5...`).
> - **2×2 kare** kurarak anında **+80 Kare Bonusu** kazan!
> - **4'lü eşleştirme** ile satır/sütun temizleyici, **L/T** ile 3×3 patlama, **5'li** ile gökkuşağı **Prizma** üret.
>
> **Öne Çıkan Özellikler**
> - **60 El Yapımı Bölüm · 12 Matematik Dünyası:** Aritmetik Bahçesi'nden 2357 Asal Zirvesi'ne kadar benzersiz tahta şekilleri ve çok katmanlı kristal buzlar.
> - **3 Taktiksel Güçlendirici:** Çekiç, +1 Yükselt ve Karıştır.
> - **Yıldız Sandıkları & Sonsuz Mod:** 180 ★ toplayarak ödül sandıklarını aç veya limitsiz Sonsuz Mod'da rekor kır.
> - **Göz Yormayan Tasarım:** Açık ve Koyu tema, sakin adaçayı & indigo renk paleti, sıcak akustik marimba sesleri.
> - **%100 Çevrimdışı & Gizlilik Dostu:** İnternet bağlantısı gerekmez, hiçbir kişisel veri toplamaz.

---

## 3. Google Play Console Form Yanıtları

- **Kategori:** Oyunlar → Bulmaca (Puzzle)
- **Veri Güvenliği (Data Safety):**
  - *Uygulamanız gerekli kullanıcı verisi türlerinden herhangi birini topluyor veya paylaşıyor mu?* → **Hayır** (Oyun tamamen çevrimdışı çalışır, yalnızca yerel `localStorage` kullanır, internet izni bile istemez).
- **İçerik Derecelendirmesi (IARC):** Herkes / PEGI 3 (Şiddet, reklam, çevrimiçi etkileşim veya uygulama içi satın alma yok).
- **Reklam İçeriyor mu?** → **Hayır**

---

## 4. Bulutta (GitHub Actions) `.aab` Oluşturma — Kurulum Gerektirmez

1. Bu klasörü GitHub'da yeni bir repoya yükleyin (`main` dalına).
2. GitHub reposunda **Actions** sekmesine girin: **Build Android AAB (Play Store)** iş akışı otomatik çalışır ve 2 dosya üretir:
   - `2357-test-debug-apk`: Doğrudan Android telefona indirip kurabileceğiniz test APK'sı.
   - `2357-playstore-aab`: Google Play Console'a yüklenecek `.aab` paketi.
3. **Play Store için imzalı `.aab` almak** için repoda **Settings → Secrets and variables → Actions** altına şu 4 gizli anahtarı ekleyin:
   - `ANDROID_KEYSTORE_BASE64` (`.jks` dosyanızın base64 metni)
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (ör. `upload`)
   - `ANDROID_KEY_PASSWORD`
4. İlk kez yayınlayacaksanız `android/app/build.gradle.kts` içindeki `applicationId = "com.game2357.puzzle"` değerini kendi benzersiz paket adınızla (ör. `com.adiniz.game2357`) değiştirin.
5. **Ücretsiz Gizlilik Politikası Linki (GitHub Pages):** Repo ayarlarında **Settings → Pages → Branch: `main` / `/ (root)`** seçin. Birkaç dakika içinde `https://<kullanici-adiniz>.github.io/<repo-adiniz>/privacy-policy.html` adresi Play Console'a girmeye hazır olur.

---

## 5. Alternatif: Android Studio ile Yerel `.aab` Oluşturma

1. Web dosyalarında değişiklik yaptıysanız önce senkronize edin:
   ```bash
   bash scripts/sync-android.sh
   ```
2. **Android Studio**'yu açın ve `android/` klasörünü proje olarak açın.
3. Üst menüden **Build → Generate Signed App Bundle / APK → Android App Bundle (.aab)** seçin.
4. Üretilen `android/app/release/app-release.aab` dosyasını Google Play Console → **Üretim / Kapalı Test** kanalına yükleyin.
5. Telefondan en az **2–4 adet dikey ekran görüntüsü** (9:16) alıp Play Console mağaza girişine ekleyin.
