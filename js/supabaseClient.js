/**
 * Supabase Client & Helper Functions - SoftwareKatalog.id
 * Mendukung Upload Foto Hero, Image Slider & Sync Data Toko ke Supabase Cloud
 */

(function () {
  const STORAGE_KEY_URL = "sk_supabase_url";
  const STORAGE_KEY_ANON = "sk_supabase_anon_key";
  const STORAGE_KEY_HERO_URL = "sk_supabase_hero_url";
  const STORAGE_KEY_HERO_SLIDES = "sk_hero_slides_cache";
  const SITE_CONTENT_PATH = "cms/site-content.json";
  const ADMIN_USER_ID = window.SK_SUPABASE_CONFIG?.adminUserId || "PASTE_ADMIN_USER_UUID_HERE";

  let supabaseClientInstance = null;

  function getSupabaseCredentials() {
    const runtimeConfig = window.SK_SUPABASE_CONFIG;
    if (runtimeConfig?.url && runtimeConfig?.anonKey) {
      localStorage.removeItem(STORAGE_KEY_URL);
      localStorage.removeItem(STORAGE_KEY_ANON);
    }
    const url = runtimeConfig?.url || localStorage.getItem(STORAGE_KEY_URL) || "";
    const anonKey = runtimeConfig?.anonKey || localStorage.getItem(STORAGE_KEY_ANON) || "";
    return { url, anonKey };
  }

  function saveSupabaseCredentials(url, anonKey) {
    if (window.SK_SUPABASE_CONFIG?.url && window.SK_SUPABASE_CONFIG?.anonKey) {
      throw new Error("Konfigurasi deployment dikelola melalui Environment Variables Vercel.");
    }
    const normalizedKey = anonKey.trim();
    if (normalizedKey.startsWith("sb_secret_")) {
      throw new Error("Secret key tidak boleh digunakan di browser. Gunakan publishable/anon key.");
    }
    const tokenParts = normalizedKey.split(".");
    if (tokenParts.length === 3) {
      try {
        const payload = JSON.parse(atob(tokenParts[1].replace(/-/g, "+").replace(/_/g, "/")));
        if (payload.role === "service_role") {
          throw new Error("service_role key tidak boleh digunakan di browser. Gunakan publishable/anon key.");
        }
      } catch (error) {
        if (error.message.includes("tidak boleh digunakan")) throw error;
      }
    }
    localStorage.setItem(STORAGE_KEY_URL, url.trim());
    localStorage.setItem(STORAGE_KEY_ANON, normalizedKey);
    supabaseClientInstance = null;
  }

  function getSupabaseClient() {
    if (supabaseClientInstance) return supabaseClientInstance;
    
    const { url, anonKey } = getSupabaseCredentials();
    if (!url || !anonKey || typeof window.supabase === "undefined") {
      return null;
    }

    try {
      supabaseClientInstance = window.supabase.createClient(url, anonKey, {
        auth: {
          autoRefreshToken: true,
          detectSessionInUrl: true,
          persistSession: true
        }
      });
      return supabaseClientInstance;
    } catch (err) {
      console.warn("Gagal inisialisasi Supabase client:", err);
      return null;
    }
  }

  async function getAdminUser() {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user || ADMIN_USER_ID === "PASTE_ADMIN_USER_UUID_HERE" || user.id !== ADMIN_USER_ID) return null;
    return user;
  }

  async function requireAdmin() {
    const user = await getAdminUser();
    if (!user) throw new Error("Akses admin ditolak. Pastikan login dengan akun admin yang terdaftar dan UUID admin sudah dikonfigurasi.");
    return user;
  }

  function validateImageFile(file) {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/avif"];
    const maxSize = 8 * 1024 * 1024;
    if (!file || !allowedTypes.includes(file.type)) {
      throw new Error("File harus berupa gambar JPEG, PNG, WebP, atau AVIF.");
    }
    if (file.size > maxSize) throw new Error("Ukuran gambar maksimal 8 MB.");
  }

  /**
   * Kompress & resize file gambar agar pas dengan container web (max-width 1280px)
   */
  function compressImageFile(file, maxWidth = 1280, maxHeight = 800, quality = 0.85) {
    return new Promise((resolve) => {
      if (!file.type || !file.type.startsWith("image/") || file.size < 150 * 1024) {
        return resolve(file);
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            if (blob) {
              const compressedFile = new File([blob], "slide.jpg", {
                type: "image/jpeg",
                lastModified: Date.now()
              });
              resolve(compressedFile);
            } else {
              resolve(file);
            }
          }, "image/jpeg", quality);
        };
        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  /**
   * Mendapatkan daftar URL Hero Slides dari Supabase Storage Bucket ('katalog-assets')
   */
  async function getHeroSlidesFromSupabase() {
    const client = getSupabaseClient();
    const fallback = [{ id: "default", name: "hero.png", url: "assets/hero.png?v=2" }];

    if (!client) {
      const cached = localStorage.getItem(STORAGE_KEY_HERO_SLIDES);
      return cached ? JSON.parse(cached) : fallback;
    }

    try {
      const { data: fileList, error: listError } = await client.storage
        .from("katalog-assets")
        .list("", { sortBy: { column: "created_at", order: "desc" } });

      if (!listError && fileList && fileList.length > 0) {
        const validFiles = fileList.filter(f => f.name && f.name.startsWith("hero-slide-") && f.metadata);

        if (validFiles.length > 0) {
          const slides = validFiles.map((file, idx) => {
            const { data: publicData } = client.storage
              .from("katalog-assets")
              .getPublicUrl(file.name);
            
            const timeTag = file.updated_at ? new Date(file.updated_at).getTime() : Date.now();
            return {
              id: file.id || `slide-${idx}-${file.name}`,
              name: file.name,
              url: `${publicData.publicUrl}?t=${timeTag}`
            };
          });

          localStorage.setItem(STORAGE_KEY_HERO_SLIDES, JSON.stringify(slides));
          return slides;
        }
      }
    } catch (err) {
      console.warn("Supabase hero slides fetch error, fallback to cache:", err);
    }

    const cached = localStorage.getItem(STORAGE_KEY_HERO_SLIDES);
    return cached ? JSON.parse(cached) : fallback;
  }

  /**
   * Upload foto Hero Slide baru ke Supabase Storage Bucket ('katalog-assets')
   */
  async function uploadHeroSlideToSupabase(file) {
    await requireAdmin();
    validateImageFile(file);
    const client = getSupabaseClient();
    if (!client) {
      throw new Error("Supabase URL & Anon Key belum dikonfigurasi!");
    }

    const fileToUpload = await compressImageFile(file);
    const fileName = `hero-slide-${Date.now()}.jpg`;

    const { data: uploadData, error: uploadError } = await client.storage
      .from("katalog-assets")
      .upload(fileName, fileToUpload, {
        cacheControl: "3600",
        upsert: true
      });

    if (uploadError) {
      console.error("Supabase Storage Upload Error:", uploadError);
      let tip = "\n\n(Pastikan Bucket 'katalog-assets' di Supabase sudah dibuat dengan centang Public Bucket)";
      if (uploadError.message && (uploadError.message.includes("row-level security") || uploadError.message.includes("policy"))) {
        tip = "\n\nJalankan policy admin dari supabase-production-setup.sql. Jangan aktifkan upload anonim.";
      }
      throw new Error("Gagal mengunggah slide ke Supabase Storage: " + uploadError.message + tip);
    }

    return await getHeroSlidesFromSupabase();
  }

  /**
   * Hapus foto Hero Slide dari Supabase Storage Bucket ('katalog-assets')
   */
  async function deleteHeroSlideFromSupabase(fileName) {
    await requireAdmin();
    const client = getSupabaseClient();
    if (!client) {
      throw new Error("Supabase URL & Anon Key belum dikonfigurasi!");
    }

    const { error: deleteError } = await client.storage
      .from("katalog-assets")
      .remove([fileName]);

    if (deleteError) {
      console.error("Supabase Storage Delete Error:", deleteError);
      let tip = "";
      if (deleteError.message && (deleteError.message.includes("policy") || deleteError.message.includes("security") || deleteError.statusCode === "42501")) {
        tip = "\n\n(Izin Hapus Supabase: Buka Supabase Storage -> Policies -> katalog-assets -> edit policy Anda dan centang opsi 'DELETE' -> Save)";
      }
      throw new Error("Gagal menghapus slide dari Supabase Storage: " + deleteError.message + tip);
    }

    return await getHeroSlidesFromSupabase();
  }

  /**
   * Upload foto Software Thumbnail/Cover ke Supabase Storage Bucket ('katalog-assets')
   */
  async function uploadSoftwareImageToSupabase(file) {
    await requireAdmin();
    validateImageFile(file);
    const client = getSupabaseClient();
    if (!client) {
      throw new Error("Supabase URL & Anon Key belum dikonfigurasi!");
    }

    const fileToUpload = await compressImageFile(file, 1000, 600, 0.85);
    const fileName = `sw-thumb-${Date.now()}.jpg`;

    const { data: uploadData, error: uploadError } = await client.storage
      .from("katalog-assets")
      .upload(fileName, fileToUpload, {
        cacheControl: "3600",
        upsert: true
      });

    if (uploadError) {
      console.error("Supabase Software Upload Error:", uploadError);
      throw new Error("Gagal mengunggah gambar software: " + uploadError.message);
    }

    const { data: publicUrlData } = client.storage
      .from("katalog-assets")
      .getPublicUrl(fileName);

    return `${publicUrlData.publicUrl}?v=${Date.now()}`;
  }

  async function getSiteContentFromSupabase() {
    const client = getSupabaseClient();
    if (!client) return null;

    try {
      const { data } = client.storage.from("katalog-assets").getPublicUrl(SITE_CONTENT_PATH);
      const response = await fetch(`${data.publicUrl}?v=${Date.now()}`, { signal: AbortSignal.timeout(4500) });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`Gagal memuat konten cloud (HTTP ${response.status}).`);
      try { return await response.json(); }
      catch (err) { throw new Error("File konten cloud tidak berisi JSON yang valid."); }
    } catch (err) {
      if (err.name === "AbortError" || err.name === "TimeoutError") throw new Error("Koneksi ke Supabase melewati batas waktu.");
      if (err.message && /not found/i.test(err.message)) return null;
      throw err;
    }
  }

  async function saveSiteContentToSupabase(content) {
    await requireAdmin();
    const client = getSupabaseClient();
    if (!client) throw new Error("Supabase URL dan Anon Key belum dikonfigurasi.");

    const file = new File([JSON.stringify(content)], "site-content.json", {
      type: "application/json",
      lastModified: Date.now()
    });
    const { error } = await client.storage
      .from("katalog-assets")
      .upload(SITE_CONTENT_PATH, file, {
        cacheControl: "0",
        contentType: "application/json",
        upsert: true
      });

    if (error) {
      throw new Error(`Gagal menyimpan konten ke Supabase: ${error.message}. Jalankan policy admin dari supabase-production-setup.sql dan pastikan UUID admin cocok.`);
    }
    return true;
  }

  // Export to global scope
  window.skSupabase = {
    getCredentials: getSupabaseCredentials,
    saveCredentials: saveSupabaseCredentials,
    getClient: getSupabaseClient,
    getAdminUser,
    signIn: async (email, password) => {
      const client = getSupabaseClient();
      if (!client) throw new Error("Supabase belum dikonfigurasi.");
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user || data.user.id !== ADMIN_USER_ID || ADMIN_USER_ID === "PASTE_ADMIN_USER_UUID_HERE") {
        await client.auth.signOut({ scope: "local" });
        throw new Error("Akun ini tidak terdaftar sebagai admin website.");
      }
      return data.user;
    },
    signOut: async () => {
      const client = getSupabaseClient();
      if (client) return client.auth.signOut({ scope: "local" });
    },
    updatePassword: async password => {
      await requireAdmin();
      const { error } = await getSupabaseClient().auth.updateUser({ password });
      if (error) throw error;
    },
    resetPassword: async email => {
      const client = getSupabaseClient();
      if (!client) throw new Error("Supabase belum dikonfigurasi.");
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/admin?passwordRecovery=true` });
      if (error) throw error;
    },
    getHeroSlides: getHeroSlidesFromSupabase,
    uploadHeroSlide: uploadHeroSlideToSupabase,
    deleteHeroSlide: deleteHeroSlideFromSupabase,
    uploadSoftwareImage: uploadSoftwareImageToSupabase,
    getSiteContent: getSiteContentFromSupabase,
    saveSiteContent: saveSiteContentToSupabase
  };
})();
