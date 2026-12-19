/**
 * Admin Panel Application Logic
 * Mengelola Autentikasi Login, Pengubahan Username & Password Admin, Content Management System (Hero, Slideshow, Katalog, FAQ, Testimoni).
 */

document.addEventListener("DOMContentLoaded", async () => {
  initAdminSidebar();

  let passwordRecoveryMode = new URLSearchParams(window.location.search).get("passwordRecovery") === "true";
  const supabaseAuthClient = window.skSupabase?.getClient();
  let applyPasswordRecoveryMode;
  if (supabaseAuthClient) {
    supabaseAuthClient.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") {
        passwordRecoveryMode = true;
        applyPasswordRecoveryMode?.();
      }
    });
  }
  const syncStatus = document.getElementById("contentSyncStatus");
  let loadedCloudContent = false;
  if (typeof loadSiteContentFromCloud === "function") {
    loadedCloudContent = await Promise.race([
      loadSiteContentFromCloud(),
      new Promise(resolve => setTimeout(() => resolve(false), 5000))
    ]);
  }
  if (syncStatus) syncStatus.textContent = loadedCloudContent ? "Konten cloud dimuat" : "Menggunakan konten lokal/default";

  // State Data & Credentials
  let siteConfigData = typeof getDynamicSiteConfig === "function" ? getDynamicSiteConfig() : {};
  let catalogData = typeof getDynamicCatalog === "function" ? getDynamicCatalog() : [];
  let categoryData = typeof getDynamicCategories === "function" ? getDynamicCategories() : [];
  let testimonialsData = typeof getDynamicTestimonials === "function" ? getDynamicTestimonials() : [];
  let faqsData = typeof getDynamicFaqs === "function" ? getDynamicFaqs() : [];
  let pageCopyData = typeof getDynamicPageCopy === "function" ? getDynamicPageCopy() : {};
  let visualThemeData = typeof getDynamicVisualTheme === "function" ? getDynamicVisualTheme() : {};
  let articlesData = typeof getStoredArticles === "function" ? getStoredArticles() : [];

  // DOM Elements - Login & Auth
  const adminLoginModal = document.getElementById("adminLoginModal");
  const adminLoginForm = document.getElementById("adminLoginForm");
  const loginUsernameInput = document.getElementById("loginUsername");
  const loginPasswordInput = document.getElementById("loginPassword");
  const togglePasswordBtn = document.getElementById("togglePasswordBtn");
  const loginErrorAlert = document.getElementById("loginErrorAlert");
  const loginErrorMsg = document.getElementById("loginErrorMsg");
  const adminLogoutBtn = document.getElementById("adminLogoutBtn");
  const adminArticlesTabBtn = document.getElementById("adminArticlesTabBtn");

  // DOM Elements - Change Password Form
  const changePasswordForm = document.getElementById("changePasswordForm");
  const changeAdminUsername = document.getElementById("changeAdminUsername");
  const changeCurrentPassword = document.getElementById("changeCurrentPassword");
  const changeNewPassword = document.getElementById("changeNewPassword");
  const changeConfirmPassword = document.getElementById("changeConfirmPassword");
  const resetPasswordForm = document.getElementById("resetPasswordForm");
  const resetPasswordStatus = document.getElementById("resetPasswordStatus");
  const resetNewPassword = document.getElementById("resetNewPassword");
  const resetConfirmPassword = document.getElementById("resetConfirmPassword");
  const backToLoginBtn = document.getElementById("backToLoginBtn");
  const adminLoginTitle = document.getElementById("adminLoginTitle");
  const adminLoginDescription = document.getElementById("adminLoginDescription");

  // DOM Elements - Navigation & Toast
  const adminTabBtns = document.querySelectorAll(".admin-tab-btn");
  const adminTabContents = document.querySelectorAll(".admin-tab-content");
  const toastNotification = document.getElementById("toastNotification");
  const resetDefaultsBtn = document.getElementById("resetDefaultsBtn");
  function setPasswordRecoveryMode(enabled) {
    passwordRecoveryMode = enabled;
    if (adminLoginForm) adminLoginForm.style.display = enabled ? "none" : "";
    if (resetPasswordForm) resetPasswordForm.style.display = enabled ? "flex" : "none";
    if (adminLoginTitle) adminLoginTitle.textContent = enabled ? "Buat Password Baru" : "Login Panel Admin";
    if (adminLoginDescription) {
      adminLoginDescription.textContent = enabled
        ? "Gunakan password baru untuk masuk kembali ke panel admin."
        : "Masukkan kredensial akun admin Anda untuk mengelola konten website.";
    }
    if (enabled && adminLoginModal) {
      adminLoginModal.classList.add("active");
      adminLoginModal.style.setProperty("display", "flex", "important");
      if (adminLogoutBtn) adminLogoutBtn.style.display = "none";
    }
    if (enabled && resetNewPassword) resetNewPassword.focus();
  }

  function initAdminSidebar() {
    const toggle = document.getElementById("sidebarToggleBtn");
    const toggleIcon = document.getElementById("sidebarToggleIcon");
    const sidebar = document.getElementById("adminSidebar");
    const backdrop = document.getElementById("adminSidebarBackdrop");
    const header = document.querySelector(".admin-page .navbar");
    if (!toggle || !sidebar || !backdrop) return;

    const mobileQuery = window.matchMedia("(max-width: 900px)");
    let collapsed = false;
    let drawerOpen = false;
    try {
      collapsed = localStorage.getItem("sk_admin_sidebar_collapsed") === "true";
    } catch (error) {
      console.warn("Preferensi sidebar tidak dapat dibaca:", error);
    }

    const updateMobileTop = () => {
      if (header) {
        document.documentElement.style.setProperty("--admin-mobile-top", `${Math.ceil(header.getBoundingClientRect().height)}px`);
      }
    };

    const renderState = () => {
      const isMobile = mobileQuery.matches;
      document.body.classList.toggle("admin-sidebar-collapsed", !isMobile && collapsed);
      document.body.classList.toggle("admin-drawer-open", isMobile && drawerOpen);
      backdrop.hidden = !isMobile || !drawerOpen;
      toggle.setAttribute("aria-expanded", String(isMobile ? drawerOpen : !collapsed));
      const label = isMobile
        ? (drawerOpen ? "Tutup menu" : "Buka menu")
        : (collapsed ? "Perbesar sidebar" : "Perkecil sidebar");
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
      if (toggleIcon) {
        const icon = isMobile
          ? (drawerOpen ? "fa-xmark" : "fa-bars")
          : (collapsed ? "fa-angles-right" : "fa-angles-left");
        toggleIcon.className = `fa-solid ${icon}`;
      }
      updateMobileTop();
    };

    const closeDrawer = () => {
      if (!drawerOpen) return;
      drawerOpen = false;
      renderState();
      toggle.focus();
    };

    toggle.addEventListener("click", () => {
      if (mobileQuery.matches) {
        drawerOpen = !drawerOpen;
      } else {
        collapsed = !collapsed;
        try {
          localStorage.setItem("sk_admin_sidebar_collapsed", String(collapsed));
        } catch (error) {
          console.warn("Preferensi sidebar tidak dapat disimpan:", error);
        }
      }
      renderState();
    });
    backdrop.addEventListener("click", closeDrawer);
    document.querySelectorAll("#adminSidebar .admin-tab-btn").forEach(button => {
      button.addEventListener("click", closeDrawer);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeDrawer();
    });
    const onBreakpointChange = () => {
      drawerOpen = false;
      renderState();
    };
    if (mobileQuery.addEventListener) mobileQuery.addEventListener("change", onBreakpointChange);
    else mobileQuery.addListener(onBreakpointChange);
    window.addEventListener("resize", updateMobileTop, { passive: true });
    renderState();
  }
  applyPasswordRecoveryMode = () => setPasswordRecoveryMode(true);
  if (passwordRecoveryMode) setPasswordRecoveryMode(true);
  if (backToLoginBtn) {
    backToLoginBtn.addEventListener("click", () => {
      setPasswordRecoveryMode(false);
      window.history.replaceState({}, document.title, window.location.pathname);
    });
  }

  // Forms
  const siteSettingsForm = document.getElementById("siteSettingsForm");
  const softwareTableBody = document.getElementById("softwareTableBody");
  const addSoftwareBtn = document.getElementById("addSoftwareBtn");
  const softwareModal = document.getElementById("softwareModal");
  const softwareModalCloseBtn = document.getElementById("softwareModalCloseBtn");
  const softwareEditForm = document.getElementById("softwareEditForm");
  const softwareCategoryForm = document.getElementById("softwareCategoryForm");
  const softwareCategoryName = document.getElementById("softwareCategoryName");
  const softwareCategoryId = document.getElementById("softwareCategoryId");

  const testiForm = document.getElementById("testiForm");
  const testimonialsAdminList = document.getElementById("testimonialsAdminList");

  const faqForm = document.getElementById("faqForm");
  const faqAdminList = document.getElementById("faqAdminList");

  // Initialize
  await checkAuthSession();
  initTheme();
  populateSiteSettingsForm();
  initSoftwareCategoryAdmin();
  renderSoftwareTable();
  renderTestimonialsAdmin();
  renderFaqsAdmin();
  setupEventListeners();
  initCloudContentTools();
  initPageContentEditor();
  initArticleAdmin();

  /* ==========================================
     Authentication System
     ========================================== */
  async function checkAuthSession() {
    localStorage.removeItem("sk_admin_authenticated");
    sessionStorage.removeItem("sk_admin_authenticated");
    localStorage.removeItem("sk_admin_creds");
    if (passwordRecoveryMode) {
      if (adminLoginModal) {
        adminLoginModal.classList.add("active");
        adminLoginModal.style.setProperty("display", "flex", "important");
      }
      if (adminLogoutBtn) adminLogoutBtn.style.display = "none";
      return;
    }
    let adminUser = null;
    try {
      adminUser = window.skSupabase ? await window.skSupabase.getAdminUser() : null;
    } catch (error) {
      console.warn("Gagal memeriksa sesi admin Supabase:", error);
    }

    if (adminUser) {
      if (adminLoginModal) {
        adminLoginModal.classList.remove("active");
        adminLoginModal.style.setProperty("display", "none", "important");
      }
      if (adminLogoutBtn) adminLogoutBtn.style.display = "inline-flex";
      if (adminArticlesTabBtn) adminArticlesTabBtn.style.display = "inline-flex";
      if (changeAdminUsername) changeAdminUsername.value = adminUser.email || "";
    } else {
      if (adminLoginModal) {
        adminLoginModal.classList.add("active");
        adminLoginModal.style.setProperty("display", "flex", "important");
      }
      if (adminLogoutBtn) adminLogoutBtn.style.display = "none";
      if (adminArticlesTabBtn) adminArticlesTabBtn.style.display = "none";
    }
  }

  if (adminLoginForm) {
    adminLoginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = loginUsernameInput.value.trim().toLowerCase();
      const password = loginPasswordInput.value;
      const submitButton = adminLoginForm.querySelector('button[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      try {
        await window.skSupabase.signIn(email, password);
        if (loginErrorAlert) loginErrorAlert.style.display = "none";
        if (adminLoginModal) {
          adminLoginModal.classList.remove("active");
          adminLoginModal.style.setProperty("display", "none", "important");
        }
        if (adminLogoutBtn) adminLogoutBtn.style.display = "inline-flex";
        if (adminArticlesTabBtn) adminArticlesTabBtn.style.display = "inline-flex";
        if (changeAdminUsername) changeAdminUsername.value = email;
        showToast("Login admin berhasil.");
      } catch (error) {
        if (loginErrorAlert) loginErrorAlert.style.display = "block";
        if (loginErrorMsg) loginErrorMsg.textContent = error.message || "Email atau password salah, atau akun ini tidak memiliki akses admin.";
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  if (resetPasswordForm) {
    resetPasswordForm.addEventListener("submit", async event => {
      event.preventDefault();
      const newPassword = resetNewPassword.value;
      const confirmPassword = resetConfirmPassword.value;
      const submitButton = resetPasswordForm.querySelector('button[type="submit"]');
      if (resetPasswordStatus) {
        resetPasswordStatus.style.display = "none";
        resetPasswordStatus.textContent = "";
      }
      if (newPassword.length < 12) {
        resetNewPassword.setCustomValidity("Password harus minimal 12 karakter.");
        resetNewPassword.reportValidity();
        resetNewPassword.addEventListener("input", () => resetNewPassword.setCustomValidity(""), { once: true });
        return;
      }
      if (newPassword !== confirmPassword) {
        resetConfirmPassword.setCustomValidity("Konfirmasi password belum sama.");
        resetConfirmPassword.reportValidity();
        resetConfirmPassword.addEventListener("input", () => resetConfirmPassword.setCustomValidity(""), { once: true });
        return;
      }

      if (submitButton) submitButton.disabled = true;
      try {
        await window.skSupabase.updatePassword(newPassword);
        try {
          await window.skSupabase.signOut();
        } catch (signOutError) {
          console.warn("Password berhasil diperbarui, tetapi sesi recovery gagal ditutup:", signOutError);
        }
        resetPasswordForm.reset();
        if (resetPasswordStatus) {
          resetPasswordStatus.textContent = "Password berhasil diperbarui. Silakan login dengan password baru.";
          resetPasswordStatus.style.cssText += "; display: block; color: #047857; background: #d1fae5; border: 1px solid #6ee7b7;";
        }
        setPasswordRecoveryMode(false);
        window.history.replaceState({}, document.title, window.location.pathname);
        if (loginErrorAlert && loginErrorMsg) {
          loginErrorMsg.textContent = "Password berhasil diperbarui. Silakan login dengan password baru.";
          loginErrorAlert.style.display = "block";
          loginErrorAlert.style.color = "#047857";
          loginErrorAlert.style.borderColor = "#6ee7b7";
          loginErrorAlert.style.background = "#d1fae5";
        }
      } catch (error) {
        if (resetPasswordStatus) {
          const errorMessage = error.message || "Password gagal diperbarui.";
          resetPasswordStatus.textContent = errorMessage.includes("Akses admin ditolak")
            ? "Sesi reset tidak cocok dengan UID admin yang dikonfigurasi. Periksa SUPABASE_ADMIN_USER_ID di Vercel dan pastikan nilainya sama dengan UID admin di Supabase."
            : `${errorMessage} Link reset mungkin sudah kedaluwarsa; minta tautan baru jika perlu.`;
          resetPasswordStatus.style.display = "block";
          resetPasswordStatus.style.color = "var(--accent-rose)";
          resetPasswordStatus.style.background = "rgba(244,63,94,0.15)";
          resetPasswordStatus.style.border = "1px solid var(--accent-rose)";
        }
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  const resetAdminPasswordBtn = document.getElementById("resetAdminPasswordBtn");
  if (resetAdminPasswordBtn) {
    resetAdminPasswordBtn.addEventListener("click", async () => {
      const email = loginUsernameInput.value.trim().toLowerCase();
      if (!email) {
        if (loginErrorAlert) loginErrorAlert.style.display = "block";
        if (loginErrorMsg) loginErrorMsg.textContent = "Masukkan email admin untuk menerima tautan reset.";
        loginUsernameInput.focus();
        return;
      }
      try {
        await window.skSupabase.resetPassword(email);
        if (loginErrorAlert) loginErrorAlert.style.display = "block";
        if (loginErrorMsg) loginErrorMsg.textContent = "Jika email terdaftar, tautan reset akan dikirim. Periksa email Anda.";
      } catch (error) {
        if (loginErrorAlert) loginErrorAlert.style.display = "block";
        if (loginErrorMsg) loginErrorMsg.textContent = error.message || "Tautan reset password gagal dikirim.";
      }
    });
  }
  // Password Visibility Toggle
  if (togglePasswordBtn && loginPasswordInput) {
    togglePasswordBtn.addEventListener("click", () => {
      const type = loginPasswordInput.getAttribute("type") === "password" ? "text" : "password";
      loginPasswordInput.setAttribute("type", type);
      const icon = togglePasswordBtn.querySelector("i");
      icon.className = type === "password" ? "fa-solid fa-eye" : "fa-solid fa-eye-slash";
    });
  }


  // Logout Handler
  if (adminLogoutBtn) {
    adminLogoutBtn.addEventListener("click", async () => {
      if (!confirm("Apakah Anda yakin ingin keluar dari Panel Admin?")) return;
      try {
        await window.skSupabase.signOut();
      } catch (error) {
        console.warn("Logout Supabase gagal:", error);
      }
      if (adminLoginModal) {
        adminLoginModal.classList.add("active");
        adminLoginModal.style.setProperty("display", "flex", "important");
      }
      adminLogoutBtn.style.display = "none";
      if (adminArticlesTabBtn) adminArticlesTabBtn.style.display = "none";
      showToast("Anda telah keluar dari Panel Admin.");
    });
  }

  /* ==========================================
     Ubah Password Admin melalui Supabase Auth
     ========================================== */
  if (changePasswordForm) {
    changePasswordForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = changeAdminUsername.value.trim().toLowerCase();
      const currentPass = changeCurrentPassword.value;
      const newPass = changeNewPassword.value;
      const confirmPass = changeConfirmPassword.value;

      if (newPass !== confirmPass) {
        alert("Password baru dan konfirmasi password tidak sama.");
        return;
      }
      if (newPass.length < 12) {
        alert("Password baru minimal 12 karakter.");
        return;
      }

      try {
        if (!passwordRecoveryMode) await window.skSupabase.signIn(email, currentPass);
        await window.skSupabase.updatePassword(newPass);
        changeCurrentPassword.value = "";
        changeNewPassword.value = "";
        changeConfirmPassword.value = "";
        passwordRecoveryMode = false;
        window.history.replaceState({}, document.title, window.location.pathname);
        showToast("Password admin berhasil diperbarui.");
      } catch (error) {
        alert(error.message || "Password gagal diperbarui.");
      }
    });
  }

  /* ==========================================
     Theme Controller
     ========================================== */
  function initTheme() {
    const savedTheme = localStorage.getItem("sk_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) {
      const icon = themeBtn.querySelector("i");
      icon.className = savedTheme === "light" ? "fa-solid fa-moon" : "fa-solid fa-sun";
      themeBtn.addEventListener("click", () => {
        const cur = document.documentElement.getAttribute("data-theme");
        const next = cur === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        localStorage.setItem("sk_theme", next);
        icon.className = next === "light" ? "fa-solid fa-moon" : "fa-solid fa-sun";
      });
    }
  }

  /* ==========================================
     Toast Notification Helper
     ========================================== */
  function showToast(msg) {
    if (!toastNotification) return;
    toastNotification.textContent = msg;
    toastNotification.classList.add("show");
    setTimeout(() => {
      toastNotification.classList.remove("show");
    }, 3000);
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  async function publishContent() {
    if (!syncStatus) return;
    syncStatus.textContent = "Menyimpan ke cloud...";
    try {
      await saveSiteContentToCloud();
      syncStatus.textContent = "Tersimpan dan tersinkron ke cloud";
    } catch (error) {
      syncStatus.textContent = "Belum tersinkron ke cloud";
      throw error;
    }
  }

  async function notifyContentSaved(message) {
    try {
      await publishContent();
      showToast(message);
    } catch (error) {
      showToast(`Perubahan disimpan di browser ini, tetapi cloud gagal: ${error.message}`);
    }
  }

  /* ==========================================
     TAB 1: Site Settings & Hero Section
     ========================================== */
  function populateSiteSettingsForm() {
    if (!siteSettingsForm) return;
    const cfg = siteConfigData;
    document.getElementById("cfgStoreName").value = cfg.storeName || "";
    document.getElementById("cfgWhatsappNumber").value = cfg.whatsappNumber || "";
    document.getElementById("cfgSupportEmail").value = cfg.supportEmail || "";
    document.getElementById("cfgWorkingHours").value = cfg.workingHours || "";

    document.getElementById("cfgHeroBadge").value = cfg.heroBadge || "";
    document.getElementById("cfgHeroTitlePrefix").value = cfg.heroTitlePrefix || "";
    document.getElementById("cfgHeroTitleHighlight").value = cfg.heroTitleHighlight || "";
    document.getElementById("cfgHeroTitleSuffix").value = cfg.heroTitleSuffix || "";
    document.getElementById("cfgHeroDesc").value = cfg.heroDesc || "";

    document.getElementById("cfgStatUsers").value = cfg.statUsers || "";
    document.getElementById("cfgStatLicense").value = cfg.statLicense || "";
    document.getElementById("cfgStatRating").value = cfg.statRating || "";
    document.getElementById("cfgStatUsersLabel").value = cfg.statUsersLabel || "";
    document.getElementById("cfgStatLicenseLabel").value = cfg.statLicenseLabel || "";
    document.getElementById("cfgStatRatingLabel").value = cfg.statRatingLabel || "";
  }

  function initPageContentEditor() {
    const copyForm = document.getElementById("pageCopyForm");
    const fields = document.getElementById("pageCopyFields");
    const labels = {
      navHome: "Menu Beranda", navProducts: "Menu Produk", navBlog: "Menu Blog", navAddress: "Menu Alamat", navFaq: "Menu FAQ",
      heroCtaCatalog: "Tombol hero katalog", heroCtaAbout: "Tombol hero keunggulan", btnViewDetails: "Tombol lihat fitur", btnChoosePackage: "Tombol pilih paket", modalFeaturesTab: "Tab fitur", modalSpecsTab: "Tab spesifikasi", modalPricingTab: "Tab harga", modalBuyWhatsapp: "Tombol beli via WhatsApp", modalClose: "Tombol tutup", modalSupportNote: "Catatan dukungan modal produk", filterAll: "Filter semua", filterPos: "Filter POS", filterResto: "Filter restoran", filterInventory: "Filter inventaris", filterHealth: "Filter apotek", filterService: "Filter jasa",
      catalogTag: "Label katalog", catalogTitle: "Judul katalog", catalogDescription: "Deskripsi katalog", catalogSearchPlaceholder: "Placeholder pencarian",
      whyTag: "Label keunggulan", whyTitle: "Judul keunggulan", whyDescription: "Deskripsi keunggulan",
      testimonialTag: "Label testimoni", testimonialTitle: "Judul testimoni", testimonialDescription: "Deskripsi testimoni",
      faqTag: "Label FAQ", faqTitle: "Judul FAQ", articleTag: "Label artikel", articleTitle: "Judul artikel", articleDescription: "Deskripsi artikel", articleSearchPlaceholder: "Placeholder pencarian artikel", articleFilterAll: "Filter semua artikel", articleFilterTips: "Filter tips", articleFilterInventory: "Filter stok", articleFilterBusiness: "Filter bisnis", articleReadButton: "Tombol baca", articleEmptyTitle: "Judul hasil kosong artikel", articleEmptyDescription: "Deskripsi hasil kosong artikel",
      footerDescription: "Deskripsi footer", footerProductsTitle: "Judul kolom produk footer", footerNavTitle: "Judul kolom navigasi footer", footerAddressTitle: "Judul kontak footer",
      footerProductPos: "Tautan produk POS", footerProductResto: "Tautan produk restoran", footerProductInventory: "Tautan produk inventaris", footerProductHealth: "Tautan produk apotek", footerProductService: "Tautan produk jasa",
      footerNavHome: "Navigasi footer beranda", footerNavCatalog: "Navigasi footer katalog", footerNavWhy: "Navigasi footer keunggulan", footerNavTestimonials: "Navigasi footer testimoni", footerNavFaq: "Navigasi footer FAQ",
      footerLocation: "Lokasi", footerWhatsappLabel: "Teks tautan WhatsApp",
      footerCopyright: "Teks hak cipta", footerCredit: "Teks kredit footer"
    };
    if (fields) {
      Object.entries(pageCopyData).forEach(([key, value]) => {
        const group = document.createElement("div");
        group.className = "editor-form-group";
        const label = document.createElement("label");
        label.className = "editor-label";
        label.htmlFor = `copy-${key}`;
        label.textContent = labels[key] || key.replace(/([A-Z])/g, " $1");
        const input = document.createElement(key.toLowerCase().includes("description") ? "textarea" : "input");
        input.id = `copy-${key}`;
        input.className = "editor-input";
        input.dataset.copyKey = key;
        input.value = value;
        if (input.tagName === "TEXTAREA") input.rows = 3;
        group.append(label, input);
        fields.appendChild(group);
      });
    }
    if (copyForm) copyForm.addEventListener("submit", async e => {
      e.preventDefault();
      fields.querySelectorAll("[data-copy-key]").forEach(input => { pageCopyData[input.dataset.copyKey] = input.value.trim(); });
      saveDynamicPageCopy(pageCopyData);
      await notifyContentSaved("Teks halaman berhasil disimpan.");
    });

    ["Blue", "Emerald", "Amber", "Rose"].forEach(name => {
      const input = document.getElementById(`themeAccent${name}`);
      const key = `accent${name}`;
      if (input) input.value = visualThemeData[key] || "#3b82f6";
    });
    const themeForm = document.getElementById("visualThemeForm");
    if (themeForm) themeForm.addEventListener("submit", async e => {
      e.preventDefault();
      ["Blue", "Emerald", "Amber", "Rose"].forEach(name => {
        const input = document.getElementById(`themeAccent${name}`);
        visualThemeData[`accent${name}`] = input.value;
      });
      saveDynamicVisualTheme(visualThemeData);
      await notifyContentSaved("Warna website berhasil disimpan.");
    });

    const guaranteesForm = document.getElementById("guaranteesForm");
    const guaranteeEditor = document.getElementById("guaranteesEditor");
    function renderGuaranteesEditor() {
      if (!guaranteeEditor) return;
      guaranteeEditor.replaceChildren();
      const guarantees = Array.isArray(siteConfigData.guarantees) ? siteConfigData.guarantees : [];
      guarantees.forEach((item, index) => {
        const card = document.createElement("fieldset");
        card.className = "admin-card";
        card.style.padding = "1rem";
        card.innerHTML = `<legend>Kartu ${index + 1}</legend><div class="admin-grid-3"><div class="editor-form-group"><label class="editor-label">Ikon Font Awesome</label><input class="editor-input" data-guarantee="icon" value=""></div><div class="editor-form-group"><label class="editor-label">Judul</label><input class="editor-input" data-guarantee="title" value=""></div><div class="editor-form-group"><label class="editor-label">Deskripsi</label><textarea class="editor-input" data-guarantee="desc" rows="2"></textarea></div></div><button type="button" class="btn-secondary remove-guarantee-btn">Hapus kartu</button>`;
        card.querySelector('[data-guarantee="icon"]').value = item.icon || "";
        card.querySelector('[data-guarantee="title"]').value = item.title || "";
        card.querySelector('[data-guarantee="desc"]').value = item.desc || "";
        card.querySelector(".remove-guarantee-btn").addEventListener("click", () => {
          siteConfigData.guarantees.splice(index, 1);
          renderGuaranteesEditor();
        });
        guaranteeEditor.appendChild(card);
      });
    }
    renderGuaranteesEditor();
    const addGuaranteeBtn = document.getElementById("addGuaranteeBtn");
    if (addGuaranteeBtn) addGuaranteeBtn.addEventListener("click", () => {
      siteConfigData.guarantees = siteConfigData.guarantees || [];
      siteConfigData.guarantees.push({ icon: "fa-circle-check", title: "Keunggulan baru", desc: "Deskripsi keunggulan." });
      renderGuaranteesEditor();
    });
    if (guaranteesForm) guaranteesForm.addEventListener("submit", async e => {
      e.preventDefault();
      siteConfigData.guarantees = [...guaranteeEditor.querySelectorAll("fieldset")].map(card => ({
        icon: card.querySelector('[data-guarantee="icon"]').value.trim(),
        title: card.querySelector('[data-guarantee="title"]').value.trim(),
        desc: card.querySelector('[data-guarantee="desc"]').value.trim()
      }));
      saveDynamicSiteConfig(siteConfigData);
      await notifyContentSaved("Kartu keunggulan berhasil disimpan.");
    });
  }

  function initArticleAdmin() {
    const form = document.getElementById("adminArticleForm");
    const list = document.getElementById("adminArticlesList");
    const cancelBtn = document.getElementById("cancelArticleEditBtn");
    if (!form || !list) return;

    async function requireArticleAdminSession() {
      const adminUser = window.skSupabase ? await window.skSupabase.getAdminUser() : null;
      if (!adminUser) throw new Error("Login admin diperlukan untuk mengelola artikel.");
    }

    function render() {
      articlesData = getStoredArticles();
      list.replaceChildren();
      articlesData.forEach(article => {
        const row = document.createElement("div");
        row.className = "admin-card";
        row.style.padding = "1rem";
        const heading = document.createElement("strong");
        heading.textContent = article.title;
        const meta = document.createElement("p");
        meta.textContent = `${article.category} · ${article.author}`;
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "btn-secondary";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => {
          document.getElementById("adminArticleId").value = article.id;
          document.getElementById("adminArticleTitle").value = article.title;
          document.getElementById("adminArticleCategory").value = article.category;
          document.getElementById("adminArticleAuthor").value = article.author;
          document.getElementById("adminArticleImage").value = article.image;
          document.getElementById("adminArticleExcerpt").value = article.excerpt;
          document.getElementById("adminArticleContent").value = article.content;
          cancelBtn.style.display = "inline-flex";
          form.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "btn-secondary";
        remove.style.marginLeft = ".5rem";
        remove.textContent = "Hapus / Pulihkan default";
        remove.addEventListener("click", async () => {
          try {
            await requireArticleAdminSession();
          } catch (error) {
            alert(error.message);
            return;
          }
          if (!confirm("Hapus artikel tambahan atau pulihkan artikel bawaan ke isi awal?")) return;
          deleteStoredArticle(article.id);
          render();
          await notifyContentSaved("Artikel dihapus atau dipulihkan.");
        });
        row.append(heading, meta, edit, remove);
        list.appendChild(row);
      });
    }
    function resetForm() {
      form.reset();
      document.getElementById("adminArticleId").value = "";
      document.getElementById("adminArticleAuthor").value = "Tim Redaksi SoftwareKatalog";
      document.getElementById("adminArticleImage").value = "assets/hero.png";
      cancelBtn.style.display = "none";
    }
    if (cancelBtn) cancelBtn.addEventListener("click", resetForm);
    form.addEventListener("submit", async e => {
      e.preventDefault();
      try {
        await requireArticleAdminSession();
      } catch (error) {
        alert(error.message);
        return;
      }
      const id = document.getElementById("adminArticleId").value;
      saveStoredArticle({
        title: document.getElementById("adminArticleTitle").value.trim(),
        category: document.getElementById("adminArticleCategory").value.trim(),
        author: document.getElementById("adminArticleAuthor").value.trim(),
        image: document.getElementById("adminArticleImage").value.trim(),
        excerpt: document.getElementById("adminArticleExcerpt").value.trim(),
        content: document.getElementById("adminArticleContent").value.trim()
      }, id);
      resetForm();
      render();
      await notifyContentSaved("Artikel berhasil disimpan dan diterbitkan.");
    });
    render();
  }

  if (siteSettingsForm) {
    siteSettingsForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      siteConfigData.storeName = document.getElementById("cfgStoreName").value.trim();
      siteConfigData.whatsappNumber = document.getElementById("cfgWhatsappNumber").value.trim();
      siteConfigData.supportEmail = document.getElementById("cfgSupportEmail").value.trim();
      siteConfigData.workingHours = document.getElementById("cfgWorkingHours").value.trim();

      siteConfigData.heroBadge = document.getElementById("cfgHeroBadge").value.trim();
      siteConfigData.heroTitlePrefix = document.getElementById("cfgHeroTitlePrefix").value;
      siteConfigData.heroTitleHighlight = document.getElementById("cfgHeroTitleHighlight").value;
      siteConfigData.heroTitleSuffix = document.getElementById("cfgHeroTitleSuffix").value;
      siteConfigData.heroDesc = document.getElementById("cfgHeroDesc").value.trim();

      siteConfigData.statUsers = document.getElementById("cfgStatUsers").value.trim();
      siteConfigData.statLicense = document.getElementById("cfgStatLicense").value.trim();
      siteConfigData.statRating = document.getElementById("cfgStatRating").value.trim();
      siteConfigData.statUsersLabel = document.getElementById("cfgStatUsersLabel").value.trim();
      siteConfigData.statLicenseLabel = document.getElementById("cfgStatLicenseLabel").value.trim();
      siteConfigData.statRatingLabel = document.getElementById("cfgStatRatingLabel").value.trim();

      if (typeof saveDynamicSiteConfig === "function") {
        saveDynamicSiteConfig(siteConfigData);
      }
      await notifyContentSaved("Pengaturan Hero & Informasi Toko berhasil diperbarui!");
    });
  }

  /* ==========================================
     TAB 2: Katalog Software Management (CRUD)
     ========================================== */
  const softwareFeatureFields = [
    { key: "title", label: "Nama fitur", placeholder: "Contoh: Manajemen stok" },
    { key: "desc", label: "Penjelasan", placeholder: "Jelaskan fungsi fitur", multiline: true },
    {
      key: "icon",
      label: "Ikon",
      options: [
        { value: "fa-bolt", label: "Kilat" },
        { value: "fa-boxes-stacked", label: "Manajemen stok" },
        { value: "fa-barcode", label: "Barcode" },
        { value: "fa-chart-line", label: "Laporan" },
        { value: "fa-tags", label: "Harga & diskon" },
        { value: "fa-receipt", label: "Transaksi" },
        { value: "fa-cash-register", label: "Kasir" },
        { value: "fa-cart-shopping", label: "Penjualan" },
        { value: "fa-file-invoice", label: "Invoice" },
        { value: "fa-mobile-screen-button", label: "Ponsel" },
        { value: "fa-cloud", label: "Cloud" },
        { value: "fa-database", label: "Database" },
        { value: "fa-shield-halved", label: "Keamanan" },
        { value: "fa-headset", label: "Dukungan" },
        { value: "fa-print", label: "Printer" },
        { value: "fa-users", label: "Pengguna" },
        { value: "fa-truck", label: "Pengiriman" },
        { value: "fa-calendar-days", label: "Jadwal" },
        { value: "fa-key", label: "Lisensi" },
        { value: "fa-credit-card", label: "Pembayaran" },
        { value: "fa-pills", label: "Apotek" },
        { value: "fa-utensils", label: "Restoran" },
        { value: "fa-screwdriver-wrench", label: "Servis" },
        { value: "fa-circle-check", label: "Umum" }
      ]
    }
  ];
  const softwareSpecFields = [
    { key: "label", label: "Nama spesifikasi", placeholder: "Contoh: Sistem Operasi" },
    { key: "val", label: "Nilai", placeholder: "Contoh: Windows 11", multiline: true }
  ];

  function getSoftwareCategoryName(categoryId) {
    return categoryData.find(category => category.id === categoryId)?.name || categoryId || "Tanpa kategori";
  }

  function populateSoftwareCategoryOptions() {
    const select = document.getElementById("swCategory");
    if (!select) return;
    const currentValue = select.value;
    const categories = [...categoryData];
    catalogData.forEach(item => {
      if (item.category && !categories.some(category => category.id === item.category)) {
        categories.push({ id: item.category, name: item.category });
      }
    });
    const options = categories.map(category => {
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = category.name;
      return option;
    });
    if (!categories.length) {
      const emptyOption = document.createElement("option");
      emptyOption.value = "";
      emptyOption.textContent = "Tambahkan kategori terlebih dahulu";
      emptyOption.disabled = true;
      emptyOption.selected = true;
      options.unshift(emptyOption);
    }
    select.replaceChildren(...options);
    if (categories.some(category => category.id === currentValue)) select.value = currentValue;
    else if (categories.length) select.value = categories[0].id;
  }

  function renderSoftwareCategoriesAdmin() {
    const list = document.getElementById("softwareCategoriesAdminList");
    if (!list) return;
    if (!categoryData.length) {
      list.innerHTML = '<p class="software-category-empty">Belum ada kategori. Tambahkan kategori pertama di atas.</p>';
      return;
    }
    list.innerHTML = categoryData.map(category => {
      const usedCount = catalogData.filter(item => item.category === category.id).length;
      return `
        <div class="software-category-admin-row">
          <div><strong>${escapeHtml(category.name)}</strong><span>${usedCount} software</span></div>
          <div class="software-category-actions">
            <button type="button" class="btn-secondary edit-software-category" data-id="${escapeHtml(category.id)}"><i class="fa-solid fa-pen"></i> Edit</button>
            <button type="button" class="btn-secondary delete-software-category" data-id="${escapeHtml(category.id)}" ${usedCount ? "disabled title=\"Pindahkan software dari kategori ini sebelum menghapus\"" : ""}><i class="fa-solid fa-trash"></i> Hapus</button>
          </div>
        </div>
      `;
    }).join("");

    list.querySelectorAll(".edit-software-category").forEach(button => {
      button.addEventListener("click", () => {
        const category = categoryData.find(item => item.id === button.dataset.id);
        if (!category || !softwareCategoryForm) return;
        softwareCategoryId.value = category.id;
        softwareCategoryName.value = category.name;
        document.getElementById("saveSoftwareCategoryBtn").innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan perubahan';
        document.getElementById("cancelSoftwareCategoryEditBtn").hidden = false;
        softwareCategoryName.focus();
      });
    });
    list.querySelectorAll(".delete-software-category").forEach(button => {
      button.addEventListener("click", async () => {
        const category = categoryData.find(item => item.id === button.dataset.id);
        if (!category || catalogData.some(item => item.category === category.id)) return;
        if (!confirm(`Hapus kategori “${category.name}”?`)) return;
        categoryData = categoryData.filter(item => item.id !== category.id);
        saveDynamicCategories(categoryData);
        renderSoftwareCategoriesAdmin();
        populateSoftwareCategoryOptions();
        await notifyContentSaved("Kategori berhasil dihapus.");
      });
    });
  }

  function resetSoftwareCategoryForm() {
    softwareCategoryForm?.reset();
    if (softwareCategoryId) softwareCategoryId.value = "";
    const saveButton = document.getElementById("saveSoftwareCategoryBtn");
    if (saveButton) saveButton.innerHTML = '<i class="fa-solid fa-plus"></i> Tambah kategori';
    const cancelButton = document.getElementById("cancelSoftwareCategoryEditBtn");
    if (cancelButton) cancelButton.hidden = true;
  }

  function initSoftwareCategoryAdmin() {
    renderSoftwareCategoriesAdmin();
    populateSoftwareCategoryOptions();
    const cancelButton = document.getElementById("cancelSoftwareCategoryEditBtn");
    cancelButton?.addEventListener("click", resetSoftwareCategoryForm);
    softwareCategoryForm?.addEventListener("submit", async event => {
      event.preventDefault();
      const name = softwareCategoryName.value.trim();
      const editId = softwareCategoryId.value;
      if (!name) return;
      if (categoryData.some(category => category.id !== editId && category.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        alert("Nama kategori tersebut sudah digunakan.");
        return;
      }

      if (editId) {
        categoryData = categoryData.map(category => category.id === editId ? { ...category, name } : category);
      } else {
        const baseId = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `kategori-${Date.now()}`;
        let id = baseId;
        let suffix = 2;
        while (categoryData.some(category => category.id === id)) id = `${baseId}-${suffix++}`;
        categoryData.push({ id, name });
      }

      saveDynamicCategories(categoryData);
      resetSoftwareCategoryForm();
      renderSoftwareCategoriesAdmin();
      populateSoftwareCategoryOptions();
      renderSoftwareTable();
      await notifyContentSaved(editId ? "Nama kategori berhasil diperbarui." : "Kategori baru berhasil ditambahkan.");
    });
  }

  function createSoftwareEntryRow(fields, entry, rowClass) {
    const row = document.createElement("div");
    row.className = `software-entry-row ${rowClass}`;

    fields.forEach(field => {
      const input = document.createElement(field.options ? "select" : field.multiline ? "textarea" : "input");
      if (field.multiline) input.rows = 2;
      else if (!field.options) input.type = "text";
      input.className = field.options ? "editor-input editor-select" : "editor-input";
      input.dataset.entryField = field.key;
      input.setAttribute("aria-label", field.label);
      const currentValue = typeof entry?.[field.key] === "string" ? entry[field.key] : "";
      if (field.options) {
        const options = [...field.options];
        if (currentValue && !options.some(option => option.value === currentValue)) {
          options.unshift({ value: currentValue, label: `Ikon saat ini (${currentValue})` });
        }
        options.forEach(optionData => {
          const option = document.createElement("option");
          option.value = optionData.value;
          option.textContent = `${optionData.label} — ${optionData.value}`;
          input.append(option);
        });
        input.value = currentValue || options[0]?.value || "";
      } else {
        input.placeholder = field.placeholder || "";
        input.value = currentValue;
      }
      if (field.multiline) {
        const resizeToContent = () => {
          input.style.height = "auto";
          input.style.height = `${input.scrollHeight}px`;
        };
        input.addEventListener("input", resizeToContent);
        requestAnimationFrame(resizeToContent);
      }
      row.append(input);
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "btn-secondary software-entry-remove";
    removeButton.setAttribute("aria-label", `Hapus ${rowClass === "feature-entry" ? "fitur" : "spesifikasi"}`);
    removeButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i><span>Hapus</span>';
    removeButton.addEventListener("click", () => {
      const list = row.parentElement;
      row.remove();
      if (list && !list.children.length) list.append(createSoftwareEntryRow(fields, {}, rowClass));
    });
    row.append(removeButton);
    return row;
  }

  function renderSoftwareEntryRows(containerId, fields, entries, rowClass) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const rows = Array.isArray(entries) && entries.length ? entries : [{}];
    container.replaceChildren(...rows.map(entry => createSoftwareEntryRow(fields, entry, rowClass)));
  }

  function readSoftwareEntryRows(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    return [...container.querySelectorAll(".software-entry-row")].map(row => {
      const entry = {};
      row.querySelectorAll("[data-entry-field]").forEach(input => {
        entry[input.dataset.entryField] = input.value.trim();
      });
      return entry;
    }).filter(entry => Object.values(entry).some(Boolean));
  }

  function initSoftwareDetailEditors() {
    renderSoftwareEntryRows("swFeaturesList", softwareFeatureFields, [], "feature-entry");
    renderSoftwareEntryRows("swSpecsList", softwareSpecFields, [], "spec-entry");

    const addFeatureButton = document.getElementById("addSwFeatureBtn");
    const addSpecButton = document.getElementById("addSwSpecBtn");
    addFeatureButton?.addEventListener("click", () => {
      document.getElementById("swFeaturesList")?.append(createSoftwareEntryRow(softwareFeatureFields, {}, "feature-entry"));
    });
    addSpecButton?.addEventListener("click", () => {
      document.getElementById("swSpecsList")?.append(createSoftwareEntryRow(softwareSpecFields, {}, "spec-entry"));
    });
  }

  initSoftwareDetailEditors();

  function renderSoftwareTable() {
    if (!softwareTableBody) return;
    renderSoftwareCategoriesAdmin();
    populateSoftwareCategoryOptions();
    softwareTableBody.innerHTML = catalogData.map(item => `
      <tr>
        <td>
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <div style="width: 36px; height: 36px; border-radius: 8px; background: rgba(59,130,246,0.15); color: ${/^#[0-9a-f]{6}$/i.test(item.accentColor || "") ? item.accentColor : '#3b82f6'}; display: flex; align-items: center; justify-content: center;">
              <i class="fa-solid ${/^[a-z0-9-]+$/i.test(item.icon || "") ? item.icon : 'fa-calculator'}"></i>
            </div>
            <div>
              <strong style="display: block; color: var(--text-primary);">${escapeHtml(item.title)}</strong>
              <span style="font-size: 0.78rem; color: var(--text-muted); text-transform: uppercase;">${escapeHtml(getSoftwareCategoryName(item.category))}</span>
            </div>
          </div>
        </td>
        <td><span class="badge-tag">${escapeHtml(item.badge || 'Unggulan')}</span></td>
        <td>Rp ${escapeHtml(item.prices && item.prices.standard ? item.prices.standard.price : '750.000')}</td>
        <td>Rp ${escapeHtml(item.prices && item.prices.pro ? item.prices.pro.price : '1.490.000')}</td>
        <td>
          <div style="display: flex; gap: 0.5rem;">
            <button class="btn-secondary edit-sw-btn" data-id="${escapeHtml(item.id)}" style="padding: 0.35rem 0.75rem; font-size: 0.8rem;">
              <i class="fa-solid fa-pen"></i> Edit
            </button>
            <button class="btn-secondary delete-sw-btn" data-id="${escapeHtml(item.id)}" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; border-color: var(--accent-rose); color: var(--accent-rose);">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join("");

    document.querySelectorAll(".edit-sw-btn").forEach(btn => {
      btn.addEventListener("click", () => openSoftwareModal(btn.getAttribute("data-id")));
    });
    document.querySelectorAll(".delete-sw-btn").forEach(btn => {
      btn.addEventListener("click", () => deleteSoftware(btn.getAttribute("data-id")));
    });
  }

  function openSoftwareModal(swId = null) {
    if (!softwareModal) return;
    const titleEl = document.getElementById("softwareModalTitle");
    const swImageInput = document.getElementById("swImage");
    const swImagePreview = document.getElementById("swImagePreview");
    const swFileInput = document.getElementById("swImageFile");

    if (swFileInput) swFileInput.value = "";

    if (swId) {
      const item = catalogData.find(s => s.id === swId);
      if (!item) return;
      titleEl.textContent = "Edit Software: " + item.title;
      document.getElementById("swId").value = item.id;
      document.getElementById("swTitle").value = item.title;
      document.getElementById("swCategory").value = item.category;
      document.getElementById("swTagline").value = item.tagline;
      document.getElementById("swBadge").value = item.badge || "";
      document.getElementById("swDescription").value = item.description;
      document.getElementById("swPriceStandard").value = item.prices.standard.price;
      document.getElementById("swPricePro").value = item.prices.pro.price;
      document.getElementById("swPriceEnterprise").value = item.prices.enterprise.price;
      document.getElementById("swRating").value = item.rating || 5;
      document.getElementById("swReviews").value = item.reviewsCount || 0;
      document.getElementById("swAccent").value = /^#[0-9a-f]{6}$/i.test(item.accentColor || "") ? item.accentColor : "#3b82f6";
      ["standard", "pro", "enterprise"].forEach(tier => {
        const value = item.prices[tier] || {};
        document.getElementById(`price${tier[0].toUpperCase()}${tier.slice(1)}Label`).value = value.label || "";
        document.getElementById(`price${tier[0].toUpperCase()}${tier.slice(1)}Period`).value = value.period || "";
        document.getElementById(`price${tier[0].toUpperCase()}${tier.slice(1)}Note`).value = value.note || "";
      });
      renderSoftwareEntryRows("swFeaturesList", softwareFeatureFields, item.features, "feature-entry");
      renderSoftwareEntryRows("swSpecsList", softwareSpecFields, item.specs, "spec-entry");

      const imgUrl = item.image || "assets/hero.png";
      if (swImageInput) swImageInput.value = imgUrl;
      if (swImagePreview) swImagePreview.src = imgUrl;
    } else {
      titleEl.textContent = "Tambah Software Baru";
      softwareEditForm.reset();
      document.getElementById("swId").value = "";
      renderSoftwareEntryRows("swFeaturesList", softwareFeatureFields, [], "feature-entry");
      renderSoftwareEntryRows("swSpecsList", softwareSpecFields, [], "spec-entry");
      document.getElementById("swRating").value = "5";
      document.getElementById("swReviews").value = "0";
      document.getElementById("swAccent").value = "#3b82f6";
      ["standard", "pro", "enterprise"].forEach((tier, index) => {
        const label = tier[0].toUpperCase() + tier.slice(1);
        document.getElementById(`price${label}Label`).value = ["Standard Desktop", "Pro Multi-PC", "Enterprise Cloud"][index];
        document.getElementById(`price${label}Period`).value = "Sekali Bayar (Lifetime)";
        document.getElementById(`price${label}Note`).value = "";
      });
      if (swImageInput) swImageInput.value = "assets/hero.png";
      if (swImagePreview) swImagePreview.src = "assets/hero.png";
    }
    softwareModal.classList.add("active");
    softwareModal.querySelectorAll(".software-entry-row textarea").forEach(textarea => {
      textarea.style.height = "auto";
      textarea.style.height = `${textarea.scrollHeight}px`;
    });
  }

  const swImageFileEl = document.getElementById("swImageFile");
  if (swImageFileEl) {
    swImageFileEl.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const preview = document.getElementById("swImagePreview");
      const urlInput = document.getElementById("swImage");

      if (window.skSupabase && window.skSupabase.getCredentials().url) {
        try {
          showToast("Mengunggah foto software ke Supabase Cloud...");
          const publicUrl = await window.skSupabase.uploadSoftwareImage(file);
          if (urlInput) urlInput.value = publicUrl;
          if (preview) preview.src = publicUrl;
          showToast("Foto software berhasil diunggah!");
        } catch (err) {
          alert("Gagal upload foto ke Supabase: " + err.message);
        }
      } else {
        compressImageFile(file, (dataUrl) => {
          if (urlInput) urlInput.value = dataUrl;
          if (preview) preview.src = dataUrl;
        });
      }
    });
  }

  const swImageInputEl = document.getElementById("swImage");
  if (swImageInputEl) {
    swImageInputEl.addEventListener("input", (e) => {
      const preview = document.getElementById("swImagePreview");
      if (preview) preview.src = e.target.value.trim() || "assets/hero.png";
    });
  }

  function closeSoftwareModal() {
    if (softwareModal) softwareModal.classList.remove("active");
  }

  if (addSoftwareBtn) addSoftwareBtn.addEventListener("click", () => openSoftwareModal(null));
  if (softwareModalCloseBtn) softwareModalCloseBtn.addEventListener("click", closeSoftwareModal);

  if (softwareEditForm) {
    softwareEditForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("swId").value;
      const title = document.getElementById("swTitle").value.trim();
      const category = document.getElementById("swCategory").value;
      const tagline = document.getElementById("swTagline").value.trim();
      const badge = document.getElementById("swBadge").value.trim() || "Rekomendasi";
      const description = document.getElementById("swDescription").value.trim();
      const image = document.getElementById("swImage") ? document.getElementById("swImage").value.trim() || "assets/hero.png" : "assets/hero.png";
      const pStd = document.getElementById("swPriceStandard").value.trim();
      const pPro = document.getElementById("swPricePro").value.trim();
      const pEnt = document.getElementById("swPriceEnterprise").value.trim();
      const pricing = {};
      ["standard", "pro", "enterprise"].forEach(tier => {
        const label = tier[0].toUpperCase() + tier.slice(1);
        pricing[tier] = {
          label: document.getElementById(`price${label}Label`).value.trim(),
          price: ({ standard: pStd, pro: pPro, enterprise: pEnt })[tier],
          period: document.getElementById(`price${label}Period`).value.trim(),
          note: document.getElementById(`price${label}Note`).value.trim()
        };
      });
      const features = readSoftwareEntryRows("swFeaturesList");
      const specs = readSoftwareEntryRows("swSpecsList");
      if (features.some(feature => !feature.title || !feature.desc)) {
        alert("Lengkapi nama dan penjelasan setiap fitur.");
        return;
      }
      if (specs.some(spec => !spec.label || !spec.val)) {
        alert("Lengkapi nama dan nilai setiap spesifikasi.");
        return;
      }
      features.forEach(feature => { feature.icon = feature.icon || "fa-bolt"; });

      if (id) {
        const sw = catalogData.find(s => s.id === id);
        if (sw) {
          sw.title = title;
          sw.category = category;
          sw.tagline = tagline;
          sw.badge = badge;
          sw.description = description;
          sw.image = image;
          sw.prices.standard.price = pStd;
          sw.prices.pro.price = pPro;
          sw.prices.enterprise.price = pEnt;
          sw.prices = pricing;
          sw.rating = Number(document.getElementById("swRating").value) || 0;
          sw.reviewsCount = Number(document.getElementById("swReviews").value) || 0;
          sw.accentColor = document.getElementById("swAccent").value;
          sw.features = features;
          sw.specs = specs;
        }
      } else {
        const newSw = {
          id: "sw-custom-" + Date.now(),
          title: title,
          tagline: tagline,
          category: category,
          badge: badge,
          rating: Number(document.getElementById("swRating").value) || 0,
          reviewsCount: Number(document.getElementById("swReviews").value) || 0,
          accentColor: document.getElementById("swAccent").value,
          themeGradient: "linear-gradient(135deg, rgba(59,130,246,0.2), rgba(147,51,234,0.1))",
          icon: "fa-box-open",
          image: image,
          description: description,
          prices: pricing,
          features,
          specs
        };
        catalogData.unshift(newSw);
      }

      if (typeof saveDynamicCatalog === "function") saveDynamicCatalog(catalogData);
      renderSoftwareTable();
      closeSoftwareModal();
      await notifyContentSaved(id ? "Data software berhasil diperbarui!" : "Software baru berhasil ditambahkan!");
    });
  }

  async function deleteSoftware(id) {
    if (confirm("Apakah Anda yakin ingin menghapus software ini dari katalog?")) {
      catalogData = catalogData.filter(s => s.id !== id);
      if (typeof saveDynamicCatalog === "function") {
        saveDynamicCatalog(catalogData);
      }
      renderSoftwareTable();
      notifyContentSaved("Software berhasil dihapus!");
    }
  }

  /* ==========================================
     TAB 3: Testimoni Pelanggan
     ========================================== */
  function renderTestimonialsAdmin() {
    if (!testimonialsAdminList) return;
    testimonialsAdminList.innerHTML = testimonialsData.map(t => `
      <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); padding: 1rem; border-radius: var(--radius-md); margin-bottom: 0.85rem; display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <strong style="color: var(--text-primary); display: block;">${escapeHtml(t.author)}</strong>
          <span style="font-size: 0.8rem; color: var(--accent-cyan); display: block;">${escapeHtml(t.role)}</span>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.4rem;">"${escapeHtml(t.quote)}"</p>
        </div>
        <div style="display:flex;gap:.4rem;"><button class="btn-secondary edit-testi-btn" data-id="${escapeHtml(t.id)}" type="button">Edit</button>
        <button class="btn-secondary delete-testi-btn" data-id="${escapeHtml(t.id)}" type="button" style="border-color: var(--accent-rose); color: var(--accent-rose);"><i class="fa-solid fa-trash"></i></button></div>
      </div>
    `).join("");

    document.querySelectorAll(".edit-testi-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = testimonialsData.find(x => x.id === btn.dataset.id);
        if (!item) return;
        document.getElementById("testiEditId").value = item.id;
        document.getElementById("testiAuthor").value = item.author;
        document.getElementById("testiRole").value = item.role;
        document.getElementById("testiRating").value = item.rating;
        document.getElementById("testiQuote").value = item.quote;
        document.getElementById("testiFormTitle").textContent = "Edit Testimoni";
      });
    });
    document.querySelectorAll(".delete-testi-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        testimonialsData = testimonialsData.filter(x => x.id !== id);
        if (typeof saveDynamicTestimonials === "function") saveDynamicTestimonials(testimonialsData);
        renderTestimonialsAdmin();
        await notifyContentSaved("Testimoni dihapus!");
      });
    });
  }

  if (testiForm) {
    testiForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const author = document.getElementById("testiAuthor").value.trim();
      const role = document.getElementById("testiRole").value.trim();
      const rating = parseInt(document.getElementById("testiRating").value);
      const quote = document.getElementById("testiQuote").value.trim();

      const editId = document.getElementById("testiEditId").value;
      const newTesti = {
        id: editId || "testi-custom-" + Date.now(),
        author, role, rating, quote
      };

      if (editId) testimonialsData = testimonialsData.map(item => item.id === editId ? newTesti : item);
      else testimonialsData.unshift(newTesti);
      if (typeof saveDynamicTestimonials === "function") saveDynamicTestimonials(testimonialsData);
      testiForm.reset();
      document.getElementById("testiEditId").value = "";
      document.getElementById("testiFormTitle").textContent = "Tambah Testimoni Baru";
      renderTestimonialsAdmin();
      await notifyContentSaved(editId ? "Testimoni berhasil diperbarui!" : "Testimoni baru berhasil ditambahkan!");
    });
  }

  /* ==========================================
     TAB 4: FAQ Management
     ========================================== */
  function renderFaqsAdmin() {
    if (!faqAdminList) return;
    faqAdminList.innerHTML = faqsData.map(f => `
      <div style="background: var(--bg-secondary); border: 1px solid var(--border-color); padding: 1rem; border-radius: var(--radius-md); margin-bottom: 0.85rem; display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <strong style="color: var(--accent-blue); display: block;">${escapeHtml(f.question)}</strong>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.4rem;">${escapeHtml(f.answer)}</p>
        </div>
        <div style="display:flex;gap:.4rem;"><button class="btn-secondary edit-faq-btn" data-id="${escapeHtml(f.id)}" type="button">Edit</button>
        <button class="btn-secondary delete-faq-btn" data-id="${escapeHtml(f.id)}" type="button" style="border-color: var(--accent-rose); color: var(--accent-rose);"><i class="fa-solid fa-trash"></i></button></div>
      </div>
    `).join("");

    document.querySelectorAll(".edit-faq-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = faqsData.find(x => x.id === btn.dataset.id);
        if (!item) return;
        document.getElementById("faqEditId").value = item.id;
        document.getElementById("faqQuestion").value = item.question;
        document.getElementById("faqAnswer").value = item.answer;
      });
    });
    document.querySelectorAll(".delete-faq-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        faqsData = faqsData.filter(x => x.id !== id);
        if (typeof saveDynamicFaqs === "function") saveDynamicFaqs(faqsData);
        renderFaqsAdmin();
        await notifyContentSaved("FAQ dihapus!");
      });
    });
  }

  if (faqForm) {
    faqForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const question = document.getElementById("faqQuestion").value.trim();
      const answer = document.getElementById("faqAnswer").value.trim();

      const editId = document.getElementById("faqEditId").value;
      const newFaq = {
        id: editId || "faq-custom-" + Date.now(),
        question, answer
      };

      if (editId) faqsData = faqsData.map(item => item.id === editId ? newFaq : item);
      else faqsData.push(newFaq);
      if (typeof saveDynamicFaqs === "function") saveDynamicFaqs(faqsData);
      faqForm.reset();
      document.getElementById("faqEditId").value = "";
      renderFaqsAdmin();
      await notifyContentSaved(editId ? "FAQ berhasil diperbarui!" : "FAQ baru berhasil ditambahkan!");
    });
  }

  /* ==========================================
     Reset All Content Event Handler
     ========================================== */
  if (resetDefaultsBtn) {
    resetDefaultsBtn.addEventListener("click", async () => {
      if (confirm("Apakah Anda yakin ingin mengembalikan seluruh isi teks, katalog, testimoni & FAQ ke versi standar awal? Semua perubahan di Admin Panel akan direset.")) {
        if (typeof resetAllDataToDefault === "function") resetAllDataToDefault();
        try {
          await saveSiteContentToCloud();
          location.reload();
        } catch (error) {
          alert(`Data lokal direset, tetapi snapshot cloud gagal disimpan: ${error.message}`);
          location.reload();
        }
      }
    });
  }

  /* ==========================================
     Tab Navigation Setup
     ========================================== */
  function setupEventListeners() {
    adminTabBtns.forEach(btn => {
      btn.addEventListener("click", () => {
        adminTabBtns.forEach(b => b.classList.remove("active"));
        adminTabContents.forEach(c => c.style.display = "none");

        btn.classList.add("active");
        const targetTab = btn.getAttribute("data-tab");
        const targetEl = document.getElementById(targetTab);
        if (targetEl) targetEl.style.display = "block";
      });
    });
  }

  /* ==========================================
     Cloud Content Backup & Hero Slides
     ========================================== */
  function initCloudContentTools() {
    const heroUploadForm = document.getElementById("heroUploadForm");
    const heroFileInput = document.getElementById("heroFileInput");
    const heroUploadBtn = document.getElementById("heroUploadBtn");
    const heroUploadProgress = document.getElementById("heroUploadProgress");
    const heroSlidesAdminList = document.getElementById("heroSlidesAdminList");
    const downloadContentBackupBtn = document.getElementById("downloadContentBackupBtn");
    const restoreContentBackupInput = document.getElementById("restoreContentBackupInput");

    if (downloadContentBackupBtn) {
      downloadContentBackupBtn.addEventListener("click", async () => {
        try {
          if (!(await window.skSupabase.getAdminUser())) throw new Error("Login admin diperlukan.");
          const backup = createSiteContentSnapshot();
          const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `site-content-backup-${new Date().toISOString().slice(0, 10)}.json`;
          link.click();
          URL.revokeObjectURL(url);
          showToast("Backup konten berhasil diunduh.");
        } catch (error) {
          alert(error.message || "Backup gagal dibuat.");
        }
      });
    }

    if (restoreContentBackupInput) {
      restoreContentBackupInput.addEventListener("change", async () => {
        const file = restoreContentBackupInput.files[0];
        restoreContentBackupInput.value = "";
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
          alert("File backup maksimal 2 MB.");
          return;
        }
        if (!confirm("Pulihkan backup ini dan timpa seluruh konten saat ini?")) return;

        const previous = createSiteContentSnapshot();
        try {
          if (!(await window.skSupabase.getAdminUser())) throw new Error("Login admin diperlukan.");
          const backup = JSON.parse(await file.text());
          if (backup.version !== 1 || !backup.data || typeof backup.data !== "object" || Array.isArray(backup.data)) {
            throw new Error("Format backup tidak didukung.");
          }
          const allowedBackupKeys = new Set([
            "sk_site_config", "sk_software_catalog", "sk_testimonials_list", "sk_faq_list",
            "sk_software_categories", "sk_custom_articles", "sk_page_copy", "sk_visual_theme"
          ]);
          const backupEntries = Object.entries(backup.data);
          if (!backupEntries.length || backupEntries.some(([key, value]) => !allowedBackupKeys.has(key) || typeof value !== "string")) {
            throw new Error("Isi file backup tidak valid.");
          }
          if (!applySiteContentSnapshot(backup)) throw new Error("Data backup tidak valid.");
          try {
            await saveSiteContentToCloud();
          } catch (error) {
            applySiteContentSnapshot(previous);
            throw error;
          }
          showToast("Backup berhasil dipulihkan ke cloud.");
          window.location.reload();
        } catch (error) {
          alert(error.message || "Pemulihan backup gagal.");
        }
      });
    }

    if (window.skSupabase) refreshHeroSlidesList();

    async function refreshHeroSlidesList() {
      if (!heroSlidesAdminList || !window.skSupabase) return;

      try {
        const slides = await window.skSupabase.getHeroSlides();
        if (!slides || slides.length === 0) {
          heroSlidesAdminList.innerHTML = `<div style="grid-column: 1/-1; color: var(--text-muted); font-size: 0.85rem;">Belum ada slide foto hero. Silakan unggah foto slide pertama Anda.</div>`;
          return;
        }

        heroSlidesAdminList.innerHTML = slides.map((slide, idx) => `
          <div class="hero-slide-card">
            <div class="hero-slide-preview">
              <img src="${slide.url}" alt="${slide.name}" onerror="this.onerror=null; this.src='assets/hero.png?v=2';">
            </div>
            <div class="hero-slide-meta">
              <span>Slide ${idx + 1}</span>
              ${slide.name && slide.name !== "hero.png" ? `
                <button type="button" class="btn-delete-slide" data-name="${slide.name}">
                  <i class="fa-solid fa-trash" aria-hidden="true"></i> Hapus
                </button>
              ` : `<span class="hero-slide-default">Default</span>`}
            </div>
          </div>
        `).join('');

        heroSlidesAdminList.querySelectorAll(".btn-delete-slide").forEach(btn => {
          btn.addEventListener("click", async (e) => {
            const fileName = e.currentTarget.getAttribute("data-name");
            if (confirm("Apakah Anda yakin ingin menghapus slide foto ini dari Cloud?")) {
              try {
                await window.skSupabase.deleteHeroSlide(fileName);
                showToast("Slide foto berhasil dihapus!");
                refreshHeroSlidesList();
              } catch (err) {
                alert("Gagal menghapus slide: " + err.message);
              }
            }
          });
        });
      } catch (err) {
        console.warn("Refresh hero slides list error:", err);
      }
    }

    if (heroUploadForm) {
      heroUploadForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const file = heroFileInput.files[0];
        if (!file) {
          alert("Pilih file gambar terlebih dahulu!");
          return;
        }

        if (!window.skSupabase?.getClient()) {
          alert("Layanan cloud belum dikonfigurasi untuk deployment ini.");
          return;
        }

        if (heroUploadProgress) heroUploadProgress.style.display = "block";
        if (heroUploadBtn) heroUploadBtn.disabled = true;

        try {
          await window.skSupabase.uploadHeroSlide(file);
          showToast("Slide foto hero baru berhasil diunggah ke Cloud!");
          heroFileInput.value = "";
          refreshHeroSlidesList();
        } catch (err) {
          alert(err.message);
        } finally {
          if (heroUploadProgress) heroUploadProgress.style.display = "none";
          if (heroUploadBtn) heroUploadBtn.disabled = false;
        }
      });
    }
  }
});
