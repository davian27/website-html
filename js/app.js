/**
 * Application Logic - SoftwareKatalog.id
 * Mendukung rendering dinamis dari LocalStorage (Admin Panel)
 */

document.addEventListener("DOMContentLoaded", async () => {
  // Render from the synchronously-applied local cache first; refresh cloud data in the background.
  if (typeof loadSiteContentFromCloud === "function") {
    const cloudRefresh = loadSiteContentFromCloud();
    if (!window.SK_HAS_CACHED_SITE_CONTENT) {
      await Promise.race([cloudRefresh, new Promise(resolve => setTimeout(resolve, 5000))]);
    }
  }

  // Application State
  let currentCategory = "all";
  let searchQuery = "";
  let activeSoftware = null;

  // Fetch Dynamic Data
  let currentSiteConfig = typeof getDynamicSiteConfig === "function" ? getDynamicSiteConfig() : siteConfig;
  let currentCatalog = typeof getDynamicCatalog === "function" ? getDynamicCatalog() : softwareCatalog;
  let currentCategories = typeof getDynamicCategories === "function" ? getDynamicCategories() : [];
  let currentTestimonials = typeof getDynamicTestimonials === "function" ? getDynamicTestimonials() : [];
  let currentFaqs = typeof getDynamicFaqs === "function" ? getDynamicFaqs() : [];
  let currentPageCopy = typeof getDynamicPageCopy === "function" ? getDynamicPageCopy() : {};

  // DOM Elements
  const productsGrid = document.getElementById("productsGrid");
  let filterButtons = document.querySelectorAll(".filter-btn");
  const searchInput = document.getElementById("searchInput");
  const searchClearBtn = document.getElementById("searchClearBtn");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const modalBackdrop = document.getElementById("productModal");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const guaranteeGrid = document.getElementById("guaranteeGrid");
  const testimonialsGrid = document.getElementById("testimonialsGrid");
  const faqWrapper = document.getElementById("faqWrapper");
  
  // Modal Elements
  const modalTitle = document.getElementById("modalTitle");
  const modalCategoryBadge = document.getElementById("modalCategoryBadge");
  const modalIcon = document.getElementById("modalIcon");
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");
  const featuresDetailGrid = document.getElementById("featuresDetailGrid");
  const specsTableBody = document.getElementById("specsTableBody");
  const pricingGrid = document.getElementById("pricingGrid");
  const modalWaBtn = document.getElementById("modalWaBtn");

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function safeAccent(value, fallback = "#3b82f6") {
    return /^#[0-9a-f]{6}$/i.test(value || "") ? value : fallback;
  }

  function safeIcon(value, fallback = "fa-check") {
    return /^[a-z0-9-]+$/i.test(value || "") ? value : fallback;
  }

  function safeGradient(value) {
    return /^linear-gradient\([\w#(),.%\s:-]+\)$/i.test(value || "") && !/url\s*\(/i.test(value)
      ? value
      : "linear-gradient(135deg, rgba(59,130,246,0.2), rgba(147,51,234,0.1))";
  }

  function safeImageUrl(value) {
    const url = String(value || "assets/hero.png");
    if (/^(https?:\/\/|\/|assets\/)[^<>"']+$/i.test(url)) return escapeHtml(url);
    return "assets/hero.png";
  }

  function renderCategoryFilters() {
    const container = document.getElementById("softwareCategoryFilters");
    if (!container) return;
    const categoryIcons = {
      pos: "fa-calculator",
      resto: "fa-utensils",
      inventory: "fa-boxes-packing",
      health: "fa-kit-medical",
      service: "fa-wrench"
    };
    const copyKeys = {
      pos: "filterPos",
      resto: "filterResto",
      inventory: "filterInventory",
      health: "filterHealth",
      service: "filterService"
    };
    const allLabel = typeof currentPageCopy.filterAll === "string" ? currentPageCopy.filterAll : "Semua Software";
    container.innerHTML = `
      <button class="filter-btn active" data-category="all">
        <i class="fa-solid fa-border-all" aria-hidden="true"></i> <span>${escapeHtml(allLabel)}</span>
      </button>
      ${currentCategories.map(category => {
        const label = typeof currentPageCopy[copyKeys[category.id]] === "string" ? currentPageCopy[copyKeys[category.id]] : category.name;
        const icon = categoryIcons[category.id] || "fa-tag";
        return `<button class="filter-btn" data-category="${escapeHtml(category.id)}"><i class="fa-solid ${icon}" aria-hidden="true"></i> <span>${escapeHtml(label)}</span></button>`;
      }).join("")}
    `;
    filterButtons = container.querySelectorAll(".filter-btn");
    const selectedFilter = Array.from(filterButtons).find(button => button.dataset.category === currentCategory);
    if (selectedFilter) {
      filterButtons.forEach(button => button.classList.toggle("active", button === selectedFilter));
    } else {
      currentCategory = "all";
    }
  }

  // Initialize App
  initTheme();
  applyManagedPageCopy();
  applyManagedVisualTheme();
  renderDynamicHeroAndSiteConfig();
  renderCategoryFilters();
  renderGuarantees();
  renderProducts();
  renderTestimonials();
  renderFaqs();
  setupEventListeners();
  revealInitialContent();
  window.addEventListener("site-content-updated", refreshRenderedContent);

  function refreshRenderedContent() {
    currentSiteConfig = typeof getDynamicSiteConfig === "function" ? getDynamicSiteConfig() : siteConfig;
    currentCatalog = typeof getDynamicCatalog === "function" ? getDynamicCatalog() : softwareCatalog;
    currentCategories = typeof getDynamicCategories === "function" ? getDynamicCategories() : [];
    currentTestimonials = typeof getDynamicTestimonials === "function" ? getDynamicTestimonials() : [];
    currentFaqs = typeof getDynamicFaqs === "function" ? getDynamicFaqs() : [];
    currentPageCopy = typeof getDynamicPageCopy === "function" ? getDynamicPageCopy() : {};
    applyManagedPageCopy();
    applyManagedVisualTheme();
    renderDynamicHeroAndSiteConfig(false, false);
    renderCategoryFilters();
    renderGuarantees();
    renderProducts();
    renderTestimonials();
    renderFaqs();
  }

  function revealInitialContent() {
    const root = document.documentElement;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.classList.remove("no-transition");
      requestAnimationFrame(() => root.classList.remove("cms-pending"));
    }));
  }

  /* ==========================================
     Theme Controller
     ========================================== */
  function initTheme() {
    const savedTheme = document.documentElement.getAttribute("data-theme") || localStorage.getItem("sk_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    updateThemeIcon(savedTheme);
  }

  function updateThemeIcon(theme) {
    if (!themeToggleBtn) return;
    const icon = themeToggleBtn.querySelector("i");
    if (theme === "light") {
      icon.className = "fa-solid fa-moon";
    } else {
      icon.className = "fa-solid fa-sun";
    }
  }

  function applyManagedPageCopy() {
    if (typeof getDynamicPageCopy !== "function") return;
    const copy = getDynamicPageCopy();
    document.querySelectorAll("[data-site-copy]").forEach(el => {
      const value = copy[el.dataset.siteCopy];
      if (typeof value === "string") el.textContent = value;
    });
    document.querySelectorAll("[data-site-placeholder]").forEach(el => {
      const value = copy[el.dataset.sitePlaceholder];
      if (typeof value === "string") el.placeholder = value;
    });
  }

  function applyManagedVisualTheme() {
    if (typeof getDynamicVisualTheme !== "function") return;
    const theme = getDynamicVisualTheme();
    const root = document.documentElement;
    root.style.setProperty("--accent-blue", safeAccent(theme.accentBlue));
    root.style.setProperty("--accent-emerald", safeAccent(theme.accentEmerald, "#10b981"));
    root.style.setProperty("--accent-amber", safeAccent(theme.accentAmber, "#f59e0b"));
    root.style.setProperty("--accent-rose", safeAccent(theme.accentRose, "#f43f5e"));
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("sk_theme", next);
      updateThemeIcon(next);
    });
  }

  /* ==========================================
     Render Dynamic Hero & Site Config
     ========================================== */
  function renderDynamicHeroAndSiteConfig(renderSlides = true, animateStats = true) {
    const cfg = currentSiteConfig;

    // Update Store Name & WhatsApp links
    document.querySelectorAll(".site-store-name").forEach(el => el.textContent = cfg.storeName);
    document.querySelectorAll(".site-wa-link").forEach(el => {
      el.href = `https://wa.me/${cfg.whatsappNumber}?text=Halo%20Admin%20${encodeURIComponent(cfg.storeName)},%20saya%20tertarik%20dengan%20software%20katalog%20Anda`;
    });
    const displayPhone = (cfg.whatsappNumber || "").replace(/^62/, "0");
    document.querySelectorAll(".site-whatsapp-display").forEach(el => el.textContent = displayPhone);
    document.querySelectorAll("[data-site-config]").forEach(el => {
      const value = cfg[el.dataset.siteConfig];
      if (typeof value === "string") el.textContent = value;
    });
    const emailLink = document.getElementById("siteEmailLink");
    if (emailLink && cfg.supportEmail) emailLink.href = `mailto:${cfg.supportEmail}`;

    // Update Hero elements if present
    const heroBadge = document.getElementById("heroBadgeText");
    const heroTitle = document.getElementById("heroTitleText");
    const heroDesc = document.getElementById("heroDescText");
    const statUsers = document.getElementById("statUsers");
    const statLicense = document.getElementById("statLicense");
    const statRating = document.getElementById("statRating");

    const heroBadgeLabel = document.getElementById("heroBadgeLabel");
    const heroTitlePrefix = document.getElementById("heroTitlePrefix");
    const heroTitleHighlight = document.getElementById("heroTitleHighlight");
    const heroTitleSuffix = document.getElementById("heroTitleSuffix");
    const heroDescLabel = document.getElementById("heroDescLabel");
    if (heroBadgeLabel) heroBadgeLabel.textContent = cfg.heroBadge || "";
    if (heroTitlePrefix) heroTitlePrefix.textContent = cfg.heroTitlePrefix || "";
    if (heroTitleHighlight) heroTitleHighlight.textContent = cfg.heroTitleHighlight || "";
    if (heroTitleSuffix) heroTitleSuffix.textContent = cfg.heroTitleSuffix || "";
    if (heroDescLabel) heroDescLabel.textContent = cfg.heroDesc || "";
    if (statUsers) statUsers.textContent = cfg.statUsers;
    if (statLicense) statLicense.textContent = cfg.statLicense;
    if (statRating) statRating.textContent = cfg.statRating;
    if (animateStats) initStatCountUp();

    // Render Hero Slideshow from Supabase Cloud / Cache
    const heroCard = document.getElementById("heroImageCard");
    const cachedSlides = window.skSupabase?.getCachedHeroSlides?.();
    if (heroCard && cachedSlides?.length && heroCard.querySelector(".hero-img")) {
      heroCard.querySelector(".hero-img").src = cachedSlides[0].url;
    }
    if (renderSlides && window.skSupabase && typeof window.skSupabase.getHeroSlides === "function") {
      window.skSupabase.getHeroSlides().then(slides => {
        if (!heroCard || !slides || slides.length === 0) {
          document.documentElement.classList.remove("hero-image-pending");
          return;
        }

        if (slides.length === 1) {
          heroCard.innerHTML = `<img src="${slides[0].url}" alt="Showcase Software Kasir & ERP" class="hero-img" onerror="this.onerror=null; this.src='assets/hero.png?v=2';">`;
          document.documentElement.classList.remove("hero-image-pending");
          return;
        }

        let currentIndex = 0;
        let slideTimer = null;

        const slidesHTML = slides.map((slide, i) => `
          <div class="hero-slide-item ${i === 0 ? 'active' : ''}">
            <img src="${slide.url}" alt="Slide ${i + 1}" onerror="this.onerror=null; this.src='assets/hero.png?v=2';">
          </div>
        `).join('');

        const dotsHTML = slides.map((_, i) => `
          <span class="slider-dot ${i === 0 ? 'active' : ''}" data-index="${i}"></span>
        `).join('');

        heroCard.innerHTML = `
          <div class="hero-slider-wrapper">
            ${slidesHTML}
          </div>
          <button class="slider-nav-btn prev" id="sliderPrevBtn" aria-label="Slide Sebelum"><i class="fa-solid fa-chevron-left"></i></button>
          <button class="slider-nav-btn next" id="sliderNextBtn" aria-label="Slide Selanjutnya"><i class="fa-solid fa-chevron-right"></i></button>
          <div class="slider-dots-container">
            ${dotsHTML}
          </div>
        `;

        const slideItems = heroCard.querySelectorAll(".hero-slide-item");
        const dotItems = heroCard.querySelectorAll(".slider-dot");
        const prevBtn = heroCard.querySelector("#sliderPrevBtn");
        const nextBtn = heroCard.querySelector("#sliderNextBtn");

        function goToSlide(index) {
          slideItems.forEach(item => item.classList.remove("active"));
          dotItems.forEach(dot => dot.classList.remove("active"));

          currentIndex = (index + slides.length) % slides.length;
          if (slideItems[currentIndex]) slideItems[currentIndex].classList.add("active");
          if (dotItems[currentIndex]) dotItems[currentIndex].classList.add("active");
        }

        function startAutoPlay() {
          stopAutoPlay();
          slideTimer = setInterval(() => {
            goToSlide(currentIndex + 1);
          }, 4500);
        }

        function stopAutoPlay() {
          if (slideTimer) clearInterval(slideTimer);
        }

        if (prevBtn) prevBtn.addEventListener("click", () => { goToSlide(currentIndex - 1); startAutoPlay(); });
        if (nextBtn) nextBtn.addEventListener("click", () => { goToSlide(currentIndex + 1); startAutoPlay(); });

        dotItems.forEach(dot => {
          dot.addEventListener("click", (e) => {
            const idx = parseInt(e.target.getAttribute("data-index"), 10);
            goToSlide(idx);
            startAutoPlay();
          });
        });

        heroCard.addEventListener("mouseenter", stopAutoPlay);
        heroCard.addEventListener("mouseleave", startAutoPlay);

        startAutoPlay();
        document.documentElement.classList.remove("hero-image-pending");
      }).catch(err => {
        document.documentElement.classList.remove("hero-image-pending");
        console.warn("Hero slides load error:", err);
      });
    }
  }

  function initStatCountUp() {
    const statElements = ["statUsers", "statLicense", "statRating"]
      .map(id => document.getElementById(id))
      .filter(Boolean);
    if (!statElements.length) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animateStats = () => {
      statElements.forEach(element => {
        const finalText = element.textContent.trim();
        const match = finalText.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
        if (!match || prefersReducedMotion) return;

        const [, prefix, numericText, suffix] = match;
        const usesDotGrouping = /^\d{1,3}(?:\.\d{3})+$/.test(numericText);
        const normalizedNumber = usesDotGrouping
          ? numericText.replace(/\./g, "")
          : numericText.replace(/,/g, "");
        const target = Number(normalizedNumber);
        if (!Number.isFinite(target) || target <= 0) return;

        const decimalPlaces = usesDotGrouping ? 0 : (numericText.split(".")[1] || "").length;
        const formatter = new Intl.NumberFormat(usesDotGrouping ? "id-ID" : "en-US", {
          useGrouping: numericText.includes(",") || usesDotGrouping,
          minimumFractionDigits: decimalPlaces,
          maximumFractionDigits: decimalPlaces
        });
        const duration = 2000;
        const startTime = performance.now();
        element.textContent = `${prefix}${formatter.format(0)}${suffix}`;

        const update = now => {
          const progress = Math.min((now - startTime) / duration, 1);
          const easedProgress = 1 - Math.pow(1 - progress, 3);
          const currentValue = progress === 1 ? target : target * easedProgress;
          element.textContent = `${prefix}${formatter.format(currentValue)}${suffix}`;
          if (progress < 1) requestAnimationFrame(update);
          else element.textContent = finalText;
        };
        requestAnimationFrame(update);
      });
    };

    const statsContainer = document.querySelector(".hero-stats");
    if (!("IntersectionObserver" in window) || !statsContainer) {
      animateStats();
      return;
    }

    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      animateStats();
    }, { threshold: 0.25 });
    observer.observe(statsContainer);
  }

  /* ==========================================
     Render Guarantees Bar
     ========================================== */
  function renderGuarantees() {
    if (!guaranteeGrid || !currentSiteConfig.guarantees) return;
    guaranteeGrid.innerHTML = currentSiteConfig.guarantees.map(g => `
      <div class="guarantee-item">
        <div class="guarantee-icon"><i class="fa-solid ${safeIcon(g.icon)}"></i></div>
        <div>
          <div class="guarantee-title">${escapeHtml(g.title)}</div>
          <div class="guarantee-desc">${escapeHtml(g.desc)}</div>
        </div>
      </div>
    `).join("");
  }

  /* ==========================================
     Render Product Cards
     ========================================== */
  function renderProducts() {
    if (!productsGrid) return;

    // Filter software by category and search query
    const filtered = currentCatalog.filter(item => {
      const matchesCat = currentCategory === "all" || item.category === currentCategory;
      const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            item.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            (item.features && item.features.some(f => f.title.toLowerCase().includes(searchQuery.toLowerCase())));
      return matchesCat && matchesSearch;
    });

    if (filtered.length === 0) {
      productsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem;">
          <div style="font-size: 3rem; color: var(--text-muted); margin-bottom: 1rem;">
            <i class="fa-solid fa-folder-open"></i>
          </div>
          <h3 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.5rem;">Tidak Ada Software Ditemukan</h3>
          <p style="color: var(--text-secondary);">Coba sesuaikan kata kunci pencarian atau pilih kategori lain.</p>
        </div>
      `;
      return;
    }

    productsGrid.innerHTML = filtered.map(item => `
      <div class="product-card" data-id="${escapeHtml(item.id)}">
        <div class="card-header-banner" style="background-image: url('${safeImageUrl(item.image)}'); background-blend-mode: overlay; background-color: rgba(11,15,25,0.7);">
          <div class="card-overlay"></div>
          <div class="card-header-content">
            <span class="badge-tag">${escapeHtml(item.badge || 'Unggulan')}</span>
            <span class="rating-tag"><i class="fa-solid fa-star"></i> ${escapeHtml(item.rating || 5.0)} (${escapeHtml(item.reviewsCount || 50)})</span>
          </div>
          <div style="position: relative; z-index: 2; display: flex; align-items: center; gap: 0.75rem;">
            <div style="width: 44px; height: 44px; border-radius: 12px; background: ${safeGradient(item.themeGradient)}; border: 1px solid rgba(255,255,255,0.15); display: flex; align-items: center; justify-content: center; color: ${safeAccent(item.accentColor)}; font-size: 1.25rem;">
              <i class="fa-solid ${safeIcon(item.icon, 'fa-calculator')}"></i>
            </div>
            <div>
              <span style="font-size: 0.75rem; color: rgba(255,255,255,0.7); font-weight: 600; text-transform: uppercase;">LISENSI SEKALIBAYAR</span>
              <h4 style="color: #fff; font-size: 0.95rem; font-weight: 700;">Lifetime License</h4>
            </div>
          </div>
        </div>
        
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(item.title)}</h3>
          <div class="card-tagline">${escapeHtml(item.tagline)}</div>
          <p class="card-desc">${escapeHtml(item.description)}</p>
          
          <div class="card-features-mini">
            ${item.features ? item.features.slice(0, 3).map(f => `
              <span class="feature-mini-pill"><i class="fa-solid ${safeIcon(f.icon)}" style="color: ${safeAccent(item.accentColor)};"></i> ${escapeHtml(f.title)}</span>
            `).join("") : ""}
          </div>

          <div class="card-footer">
            <div class="price-box">
              <span class="price-label">Harga Mulai</span>
               <div class="price-val">Rp ${escapeHtml(item.prices && item.prices.standard ? item.prices.standard.price : '750.000')} <span>/ Sekali</span></div>
            </div>
            <button class="btn-primary view-details-btn" data-id="${item.id}" style="padding: 0.5rem 1.1rem; font-size: 0.85rem;">
              ${escapeHtml(currentPageCopy.btnViewDetails || "Lihat Fitur")} <i class="fa-solid fa-arrow-right"></i>
            </button>
          </div>
        </div>
      </div>
    `).join("");

    // Bind Click handlers
    document.querySelectorAll(".view-details-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openModal(btn.getAttribute("data-id"));
      });
    });

    document.querySelectorAll(".product-card").forEach(card => {
      card.addEventListener("click", () => {
        openModal(card.getAttribute("data-id"));
      });
    });
  }

  /* ==========================================
     Render Testimonials
     ========================================== */
  function renderTestimonials() {
    if (!testimonialsGrid || !currentTestimonials.length) return;
    testimonialsGrid.innerHTML = currentTestimonials.map(t => `
      <div class="testimonial-card">
        <div class="testimonial-stars">
          ${Array(t.rating || 5).fill('<i class="fa-solid fa-star"></i>').join("")}
        </div>
        <p class="testimonial-quote">"${escapeHtml(t.quote)}"</p>
        <div class="testimonial-author">
          <div class="author-avatar">${escapeHtml(t.author.charAt(0))}</div>
          <div>
            <div class="author-name">${escapeHtml(t.author)}</div>
            <div class="author-role">${escapeHtml(t.role)}</div>
          </div>
        </div>
      </div>
    `).join("");
  }

  /* ==========================================
     Render FAQs
     ========================================== */
  function renderFaqs() {
    if (!faqWrapper || !currentFaqs.length) return;
    faqWrapper.innerHTML = currentFaqs.map((f, idx) => `
      <div class="faq-item ${idx === 0 ? 'active' : ''}">
        <div class="faq-question">
          ${escapeHtml(f.question)}
          <i class="fa-solid fa-chevron-down"></i>
        </div>
        <div class="faq-answer">
          ${escapeHtml(f.answer)}
        </div>
      </div>
    `).join("");

    // Bind accordion toggles
    faqWrapper.querySelectorAll(".faq-question").forEach(q => {
      q.addEventListener("click", () => {
        const item = q.parentElement;
        const isActive = item.classList.contains("active");
        faqWrapper.querySelectorAll(".faq-item").forEach(i => i.classList.remove("active"));
        if (!isActive) item.classList.add("active");
      });
    });
  }

  /* ==========================================
     Modal Drawer Logic
     ========================================== */
  function openModal(softwareId) {
    const item = currentCatalog.find(s => s.id === softwareId);
    if (!item) return;

    activeSoftware = item;

    // Set Header
    modalTitle.textContent = item.title;
    modalCategoryBadge.textContent = item.badge || "Best Seller";
    modalIcon.className = `fa-solid ${safeIcon(item.icon, 'fa-calculator')}`;
    modalIcon.parentElement.style.background = safeGradient(item.themeGradient);
    modalIcon.parentElement.style.color = safeAccent(item.accentColor);

    // Render Tab 1: Fitur Utama
    featuresDetailGrid.innerHTML = (item.features || []).map(f => `
      <div class="feature-detail-card">
        <div class="feature-detail-icon" style="color: ${safeAccent(item.accentColor)}; background: ${safeAccent(item.accentColor)}18;">
           <i class="fa-solid ${safeIcon(f.icon)}"></i>
        </div>
        <div>
          <div class="feature-detail-title">${escapeHtml(f.title)}</div>
          <div class="feature-detail-desc">${escapeHtml(f.desc)}</div>
        </div>
      </div>
    `).join("");

    // Render Tab 2: Spesifikasi Sistem
    specsTableBody.innerHTML = (item.specs || []).map(s => `
      <tr>
        <td class="specs-label">${escapeHtml(s.label)}</td>
        <td class="specs-val">${escapeHtml(s.val)}</td>
      </tr>
    `).join("");

    // Render Tab 3: Pilihan Lisensi & Harga
    const p = item.prices || {
      standard: { label: "Standard", price: "750.000", period: "Sekali Bayar", note: "1 PC" },
      pro: { label: "Pro Multi-PC", price: "1.490.000", period: "Sekali Bayar", note: "Multi PC" },
      enterprise: { label: "Enterprise", price: "2.850.000", period: "Sekali Bayar", note: "Unlimited" }
    };

    pricingGrid.innerHTML = `
      <div class="price-card">
        <div class="price-card-tier">${escapeHtml(p.standard.label)}</div>
        <div class="price-card-amount">Rp ${escapeHtml(p.standard.price)}</div>
        <div class="price-card-period">${escapeHtml(p.standard.period)}</div>
        <div class="price-card-note">${escapeHtml(p.standard.note)}</div>
        <button class="btn-secondary select-tier-btn" data-tier="${escapeHtml(p.standard.label)}" style="width: 100%;">${escapeHtml(currentPageCopy.btnChoosePackage || "Pilih Paket")}</button>
      </div>

      <div class="price-card featured">
        <span style="position: absolute; top: -12px; background: var(--gradient-brand); color: #fff; font-size: 0.7rem; font-weight: 700; padding: 0.2rem 0.75rem; border-radius: 99px;">PALING LARIS</span>
        <div class="price-card-tier">${escapeHtml(p.pro.label)}</div>
        <div class="price-card-amount">Rp ${escapeHtml(p.pro.price)}</div>
        <div class="price-card-period">${escapeHtml(p.pro.period)}</div>
        <div class="price-card-note">${escapeHtml(p.pro.note)}</div>
        <button class="btn-primary select-tier-btn" data-tier="${escapeHtml(p.pro.label)}" style="width: 100%;">${escapeHtml(currentPageCopy.btnChoosePackage || "Pilih Paket")}</button>
      </div>

      <div class="price-card">
        <div class="price-card-tier">${escapeHtml(p.enterprise.label)}</div>
        <div class="price-card-amount">Rp ${escapeHtml(p.enterprise.price)}</div>
        <div class="price-card-period">${escapeHtml(p.enterprise.period)}</div>
        <div class="price-card-note">${escapeHtml(p.enterprise.note)}</div>
        <button class="btn-secondary select-tier-btn" data-tier="${escapeHtml(p.enterprise.label)}" style="width: 100%;">${escapeHtml(currentPageCopy.btnChoosePackage || "Pilih Paket")}</button>
      </div>
    `;

    setupWhatsAppAction(item, p.standard.label);

    document.querySelectorAll(".select-tier-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const tier = btn.getAttribute("data-tier");
        setupWhatsAppAction(item, tier);
        window.open(generateWaLink(item, tier), "_blank");
      });
    });

    modalBackdrop.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    modalBackdrop.classList.remove("active");
    document.body.style.overflow = "";
  }

  function setupWhatsAppAction(item, selectedTier) {
    if (!modalWaBtn) return;
    modalWaBtn.onclick = () => {
      const url = generateWaLink(item, selectedTier);
      window.open(url, "_blank");
    };
  }

  function generateWaLink(item, tierName) {
    const number = currentSiteConfig.whatsappNumber || "6285165655759";
    const text = encodeURIComponent(
      `Halo Admin ${currentSiteConfig.storeName},\n\nSaya berminat untuk memesan software:\n- *Software*: ${item.title}\n- *Paket Lisensi*: ${tierName}\n- *Kategori*: ${item.category.toUpperCase()}\n\nMohon info prosedur pembayaran dan pengiriman installer serta serial key resminya. Terima kasih!`
    );
    return `https://wa.me/${number}?text=${text}`;
  }

  /* ==========================================
     Event Listeners setup
     ========================================== */
  function setupEventListeners() {
    const filtersContainer = document.getElementById("softwareCategoryFilters");
    if (filtersContainer) filtersContainer.addEventListener("click", event => {
      const btn = event.target.closest(".filter-btn");
      if (!btn || !filtersContainer.contains(btn)) return;
      filtersContainer.querySelectorAll(".filter-btn").forEach(button => button.classList.remove("active"));
      btn.classList.add("active");
      currentCategory = btn.getAttribute("data-category");
        renderProducts();
    });

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value;
        searchClearBtn.style.display = searchQuery ? "block" : "none";
        renderProducts();
      });

      searchClearBtn.addEventListener("click", () => {
        searchInput.value = "";
        searchQuery = "";
        searchClearBtn.style.display = "none";
        renderProducts();
      });
    }

    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });

    tabButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        tabButtons.forEach(b => b.classList.remove("active"));
        tabContents.forEach(c => c.classList.remove("active"));

        btn.classList.add("active");
        const targetTab = btn.getAttribute("data-tab");
        document.getElementById(targetTab).classList.add("active");
      });
    });

    // Mobile Menu Toggle
    const mobileMenuToggle = document.getElementById("mobileMenuToggle");
    const navMenu = document.querySelector(".nav-menu");
    if (mobileMenuToggle && navMenu) {
      mobileMenuToggle.addEventListener("click", () => {
        navMenu.classList.toggle("mobile-active");
        const icon = mobileMenuToggle.querySelector("i");
        if (icon) {
          icon.className = navMenu.classList.contains("mobile-active") ? "fa-solid fa-xmark" : "fa-solid fa-bars";
        }
      });

      navMenu.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
          navMenu.classList.remove("mobile-active");
          const icon = mobileMenuToggle.querySelector("i");
          if (icon) icon.className = "fa-solid fa-bars";
        });
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalBackdrop.classList.contains("active")) {
        closeModal();
      }
      if (e.key === "/" && document.activeElement !== searchInput) {
        e.preventDefault();
        searchInput.focus();
      }
    });
  }
});
