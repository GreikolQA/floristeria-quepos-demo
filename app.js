const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const normalize = (value) => value
  .toLocaleLowerCase("es")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "");

const makeWhatsAppUrl = (message) => `https://wa.me/50627740091?text=${encodeURIComponent(message)}`;

const toast = document.querySelector("[data-toast]");
let toastTimer = 0;

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

const floatingWhatsApp = document.querySelector(".floating-whatsapp");

if (floatingWhatsApp) {
  const floatAvoidSelector = [
    ".hero-carousel",
    ".hero-actions .button",
    ".header-contact",
    ".carousel-controls",
    ".product-card",
    ".product-actions .button",
    ".favorite-button",
    ".gallery-zoom",
    ".option-card",
    ".step-actions .button",
    ".step-panel",
    ".catalog-tools .category-chip",
    ".catalog-tools .field",
    ".filter-trigger",
    ".faq-list summary",
    ".delivery-section > .page-wrap > .button",
    ".visit-panel .button",
    ".visit-waze",
    ".visit-contact a",
    ".footer-bottom a",
    ".text-link",
    ".back-to-top",
  ].join(", ");
  const floatAvoidTargets = Array.from(document.querySelectorAll(floatAvoidSelector));
  let dockFrame = 0;
  const syncFloatingWhatsApp = () => {
    dockFrame = 0;
    const button = floatingWhatsApp.getBoundingClientRect();
    const margin = 10;
    const overlaps = floatAvoidTargets.some((target) => {
      if (!target.getClientRects().length) return false;
      const rect = target.getBoundingClientRect();
      return (
        rect.bottom > button.top - margin &&
        rect.top < button.bottom + margin &&
        rect.right > button.left - margin &&
        rect.left < button.right + margin
      );
    });
    floatingWhatsApp.classList.toggle("is-dormant", overlaps);
  };
  const requestSync = () => {
    if (!dockFrame) dockFrame = requestAnimationFrame(syncFloatingWhatsApp);
  };
  window.addEventListener("scroll", requestSync, { passive: true });
  window.addEventListener("resize", requestSync);
  window.addEventListener("load", requestSync);
  document.addEventListener("click", requestSync, true);
  document.addEventListener("change", requestSync, true);
  syncFloatingWhatsApp();
}

const siteHeader = document.querySelector("[data-site-header]");
const mobileMenu = document.querySelector("[data-mobile-menu]");

if (siteHeader) {
  let headerScrolled = false;
  const syncHeaderScrolled = () => {
    const nextScrolled = window.scrollY > 12;
    if (nextScrolled === headerScrolled) return;
    headerScrolled = nextScrolled;
    siteHeader.classList.toggle("is-scrolled", nextScrolled);
  };
  window.addEventListener("scroll", syncHeaderScrolled, { passive: true });
  syncHeaderScrolled();
}

if (siteHeader && !reduceMotion.matches) {
  let previousY = window.scrollY;
  let scrollFrame = 0;

  window.addEventListener("scroll", () => {
    if (scrollFrame) return;

    scrollFrame = requestAnimationFrame(() => {
      const currentY = window.scrollY;
      const menuIsOpen = mobileMenu?.open;
      const headerHasFocus = siteHeader.contains(document.activeElement);

      if (currentY < 80 || menuIsOpen || headerHasFocus || previousY - currentY > 8) {
        siteHeader.classList.remove("is-hidden");
      } else if (currentY - previousY > 8) {
        siteHeader.classList.add("is-hidden");
      }

      previousY = currentY;
      scrollFrame = 0;
    });
  }, { passive: true });

  mobileMenu?.addEventListener("toggle", () => {
    if (mobileMenu.open) siteHeader.classList.remove("is-hidden");
  });
}

document.addEventListener("click", (event) => {
  if (mobileMenu?.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
});

mobileMenu?.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mobileMenu.open) {
    mobileMenu.open = false;
    mobileMenu.querySelector("summary").focus();
  }
});

mobileMenu?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.open = false;
  });
});

const navLinks = Array.from(document.querySelectorAll(".desktop-nav a"));
const navSections = navLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

if ("IntersectionObserver" in window && navSections.length) {
  const navObserver = new IntersectionObserver((entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting)
      .sort((first, second) => second.intersectionRatio - first.intersectionRatio)[0];
    if (!visible) return;

    navLinks.forEach((link) => {
      if (link.hash === `#${visible.target.id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }, { rootMargin: "-20% 0px -62% 0px", threshold: [0, 0.2, 0.5] });

  navSections.forEach((section) => navObserver.observe(section));
}

const productGrid = document.querySelector("[data-catalog]");
const productCards = productGrid ? Array.from(productGrid.querySelectorAll("[data-card]")) : [];

if (productGrid && productCards.length) {
  const searchInput = document.querySelector("#catalog-search");
  const occasionFilter = document.querySelector("#occasion-filter");
  const colorFilter = document.querySelector("#color-filter");
  const sortFilter = document.querySelector("#sort-filter");
  const filterDisclosure = document.querySelector("[data-filter-disclosure]");
  const filterCount = document.querySelector("[data-filter-count]");
  const categoryFilters = Array.from(document.querySelectorAll("[data-category-filter]"));
  const resultCount = document.querySelector("#result-count");
  const emptyState = document.querySelector("[data-empty]");
  const resetButtons = Array.from(document.querySelectorAll("[data-reset]"));
  const favoriteCount = document.querySelector("[data-favorite-count]");
  const favoriteStorageKey = "floristeria-quepos:favoritos:v1";
  let activeCategory = "all";
  let favoriteIds = new Set();

  try {
    const saved = JSON.parse(window.localStorage.getItem(favoriteStorageKey) ?? "[]");
    if (Array.isArray(saved)) {
      favoriteIds = new Set(saved.filter((id) => productCards.some((card) => card.dataset.id === id)));
    }
  } catch {
    favoriteIds = new Set();
  }

  const favoriteButtons = new Map(productCards.map((card) => [card.dataset.id, card.querySelector("[data-favorite]")]));

  function refreshFavoriteControls() {
    favoriteButtons.forEach((button, id) => {
      const card = productCards.find((item) => item.dataset.id === id);
      const saved = favoriteIds.has(id);
      button.setAttribute("aria-pressed", String(saved));
      button.setAttribute("aria-label", `${saved ? "Quitar" : "Guardar"} ${card.dataset.title} ${saved ? "de" : "en"} favoritos`);
      button.classList.toggle("is-saved", saved);
    });

    favoriteCount.textContent = favoriteIds.size;
    const favoritesFilter = categoryFilters.find((button) => button.dataset.categoryFilter === "favorites");
    favoritesFilter?.setAttribute("aria-label", `Ver favoritos, ${favoriteIds.size}`);
  }

  function syncCategoryButtons() {
    categoryFilters.forEach((button) => {
      const selected = button.dataset.categoryFilter === activeCategory;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function updateCatalog() {
    const query = normalize(searchInput.value.trim());
    const occasion = occasionFilter.value;
    const color = colorFilter.value;
    const baseMatches = [];
    const matches = [];
    const hidden = [];

    productCards.forEach((card) => {
      const searchable = normalize(`${card.dataset.title} ${card.dataset.search}`);
      const matchesSearch = !query || searchable.includes(query);
      const matchesOccasion = occasion === "all" || card.dataset.occasions.split(" ").includes(occasion);
      const matchesColor = color === "all" || card.dataset.colors.split(" ").includes(color);
      const matchesBase = matchesSearch && matchesOccasion && matchesColor;
      const matchesCategory = activeCategory === "all"
        || card.dataset.category === activeCategory
        || (activeCategory === "favorites" && favoriteIds.has(card.dataset.id));

      if (matchesBase) baseMatches.push(card);
      if (matchesBase && matchesCategory) matches.push(card);
      else hidden.push(card);
    });

    const categoryCounts = { all: baseMatches.length, ramo: 0, arreglo: 0 };
    baseMatches.forEach((card) => {
      if (card.dataset.category in categoryCounts) categoryCounts[card.dataset.category] += 1;
    });
    Object.entries(categoryCounts).forEach(([category, total]) => {
      const counter = document.querySelector(`[data-category-count="${category}"]`);
      if (counter) counter.textContent = total;
    });

    if (sortFilter.value === "price-asc") matches.sort((a, b) => Number(a.dataset.priceValue) - Number(b.dataset.priceValue));
    if (sortFilter.value === "price-desc") matches.sort((a, b) => Number(b.dataset.priceValue) - Number(a.dataset.priceValue));

    matches.forEach((card) => {
      card.hidden = false;
      productGrid.append(card);
    });
    hidden.forEach((card) => {
      card.hidden = true;
      productGrid.append(card);
    });

    const count = matches.length;
    resultCount.textContent = `${count} ${count === 1 ? "arreglo de muestra" : "arreglos de muestra"}`;
    emptyState.hidden = count > 0;
    const activeSelections = [occasion !== "all", color !== "all", sortFilter.value !== "featured"].filter(Boolean).length;
    filterCount.textContent = activeSelections;
    filterCount.hidden = activeSelections === 0;
    const filtered = activeSelections > 0 || activeCategory !== "all" || searchInput.value.trim() !== "";
    resetButtons.forEach((button) => {
      if (!emptyState.contains(button)) button.hidden = !filtered || count === 0;
    });
  }

  [searchInput, occasionFilter, colorFilter, sortFilter].forEach((control) => {
    control.addEventListener(control === searchInput ? "input" : "change", updateCatalog);
  });

  categoryFilters.forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.categoryFilter;
      syncCategoryButtons();
      updateCatalog();
    });
  });

  function resetCatalog() {
    searchInput.value = "";
    occasionFilter.value = "all";
    colorFilter.value = "all";
    sortFilter.value = "featured";
    activeCategory = "all";
    filterDisclosure.open = false;
    syncCategoryButtons();
    updateCatalog();
  }

  resetButtons.forEach((button) => button.addEventListener("click", resetCatalog));

  productGrid.addEventListener("click", (event) => {
    const favoriteButton = event.target.closest("[data-favorite]");
    if (favoriteButton) {
      const card = favoriteButton.closest("[data-card]");
      const isSaved = favoriteIds.has(card.dataset.id);
      if (isSaved) favoriteIds.delete(card.dataset.id);
      else favoriteIds.add(card.dataset.id);

      let favoriteStored = true;
      try {
        window.localStorage.setItem(favoriteStorageKey, JSON.stringify(Array.from(favoriteIds)));
      } catch {
        favoriteStored = false;
      }

      refreshFavoriteControls();
      if (activeCategory === "favorites" && isSaved) updateCatalog();
      showToast(favoriteStored
        ? (isSaved ? "Quitaste este arreglo de favoritos." : "Guardaste este arreglo en favoritos.")
        : "No se pudo guardar el cambio en este navegador.");
      return;
    }

    const quickButton = event.target.closest("[data-quick-view]");
    if (quickButton) openQuickView(quickButton.closest("[data-card]"));

    const personalizeButton = event.target.closest("[data-personalize]");
    if (personalizeButton) {
      const card = personalizeButton.closest("[data-card]");
      document.querySelector("[data-personalizer]")?.dispatchEvent(new CustomEvent("start-personalization", {
        detail: { productId: card.dataset.id },
      }));
    }
  });

  refreshFavoriteControls();
  syncCategoryButtons();
  updateCatalog();
}

const quickDialog = document.querySelector("[data-quick-dialog]");

function openQuickView(card) {
  if (!quickDialog || !card) return;

  const image = card.querySelector(".product-photo img");
  quickDialog.querySelector("[data-dialog-image]").src = image.dataset.full;
  quickDialog.querySelector("[data-dialog-image]").alt = image.alt;
  quickDialog.querySelector("[data-dialog-tag]").textContent = card.querySelector(".product-tag").textContent;
  quickDialog.querySelector("[data-dialog-title]").textContent = card.dataset.title;
  quickDialog.querySelector("[data-dialog-description]").textContent = card.querySelector(".product-info > p").textContent;
  quickDialog.querySelector("[data-dialog-price]").textContent = card.dataset.price;
  quickDialog.querySelector("[data-dialog-price]").hidden = false;
  quickDialog.querySelector("[data-dialog-note]").textContent = "Foto y precio de referencia. Confirmá disponibilidad con la floristería.";
  quickDialog.querySelector("[data-dialog-whatsapp]").href = makeWhatsAppUrl(`Hola Floristería Quepos, quiero consultar por ${card.dataset.title}. ¿Me comparten el precio vigente y la disponibilidad?`);
  quickDialog.dataset.productId = card.dataset.id;
  quickDialog.querySelector("[data-dialog-personalize]").hidden = false;
  quickDialog.classList.remove("is-gallery");
  quickDialog.showModal();
}

quickDialog?.querySelector("[data-dialog-personalize]").addEventListener("click", () => {
  const productId = quickDialog.dataset.productId;
  quickDialog.close();
  document.querySelector("[data-personalizer]")?.dispatchEvent(new CustomEvent("start-personalization", {
    detail: { productId },
  }));
});

document.querySelector(".gallery-grid")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-gallery-view]");
  if (!button || !quickDialog) return;

  quickDialog.querySelector("[data-dialog-image]").src = button.dataset.image;
  quickDialog.querySelector("[data-dialog-image]").alt = button.dataset.alt;
  quickDialog.querySelector("[data-dialog-tag]").textContent = "Galería de Floristería Quepos";
  quickDialog.querySelector("[data-dialog-title]").textContent = button.dataset.title;
  quickDialog.querySelector("[data-dialog-description]").textContent = "Fotografía publicada en la página oficial de la floristería. Consultá si este diseño está disponible como referencia.";
  quickDialog.querySelector("[data-dialog-price]").hidden = true;
  quickDialog.querySelector("[data-dialog-note]").textContent = "Foto de referencia; consultá si este diseño está disponible.";
  quickDialog.querySelector("[data-dialog-whatsapp]").href = makeWhatsAppUrl(`Hola Floristería Quepos, vi la foto «${button.dataset.title}» y quisiera consultar si pueden crear algo parecido.`);
  delete quickDialog.dataset.productId;
  quickDialog.querySelector("[data-dialog-personalize]").hidden = true;
  quickDialog.classList.add("is-gallery");
  quickDialog.showModal();
});

const carousel = document.querySelector("[data-carousel]");

if (carousel) {
  const track = carousel.querySelector("[data-carousel-track]");
  const slides = Array.from(track.querySelectorAll("[data-carousel-slide]"));
  const markerList = carousel.querySelector("[data-carousel-markers]");
  const previousButton = carousel.querySelector("[data-carousel-previous]");
  const nextButton = carousel.querySelector("[data-carousel-next]");
  const titleOutput = carousel.querySelector("[data-carousel-title]");
  const priceOutput = carousel.querySelector("[data-carousel-price]");
  const statusOutput = carousel.querySelector("[data-carousel-status]");
  const productCards = Array.from(document.querySelectorAll("[data-card]"));
  const productsById = new Map(productCards.map((card) => [card.dataset.id, card]));
  const markers = slides.map((slide, index) => {
    const marker = document.createElement("button");
    marker.className = "carousel-marker";
    marker.type = "button";
    marker.setAttribute("aria-label", `Ver foto ${index + 1} de ${slides.length}`);
    marker.setAttribute("aria-current", String(index === 0));
    marker.addEventListener("click", () => navigateTo(index));
    markerList.append(marker);
    return marker;
  });

  let currentIndex = 0;
  let pendingIndex = null;
  let lastSettledIndex = 0;
  let frame = 0;
  let settleTimer = 0;
  let interactionStarted = false;

  function nearestSlideIndex() {
    const trackLeft = track.getBoundingClientRect().left;
    return slides.reduce((nearest, slide, index) => {
      const distance = Math.abs(slide.getBoundingClientRect().left - trackLeft);
      return distance < nearest.distance ? { index, distance } : nearest;
    }, { index: 0, distance: Number.POSITIVE_INFINITY }).index;
  }

  function updateSlideInformation(index, announce = false) {
    currentIndex = index;
    markers.forEach((marker, markerIndex) => {
      marker.setAttribute("aria-current", String(markerIndex === index));
    });

    const product = productsById.get(slides[index].dataset.productRef);
    if (product) {
      titleOutput.textContent = product.dataset.title;
      priceOutput.textContent = product.dataset.price;
    }

    if (announce) statusOutput.textContent = `Foto ${index + 1} de ${slides.length}: ${titleOutput.textContent}`;
  }

  function scrollToSlide(index, instant = false) {
    const trackRect = track.getBoundingClientRect();
    const slideRect = slides[index].getBoundingClientRect();
    const left = track.scrollLeft + slideRect.left - trackRect.left;

    if (instant) {
      track.style.scrollBehavior = "auto";
      track.scrollTo({ left, behavior: "auto" });
      requestAnimationFrame(() => track.style.removeProperty("scroll-behavior"));
    } else {
      track.scrollTo({ left, behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
  }

  function navigateTo(index) {
    const target = (index + slides.length) % slides.length;
    const wraps = Math.abs(target - currentIndex) > 1;
    interactionStarted = true;
    pendingIndex = target;
    updateSlideInformation(target);
    scrollToSlide(target, wraps);
  }

  previousButton.addEventListener("click", () => navigateTo((pendingIndex ?? nearestSlideIndex()) - 1));
  nextButton.addEventListener("click", () => navigateTo((pendingIndex ?? nearestSlideIndex()) + 1));

  function settleScroll() {
    const settledIndex = nearestSlideIndex();
    pendingIndex = null;
    updateSlideInformation(settledIndex, interactionStarted && settledIndex !== lastSettledIndex);
    lastSettledIndex = settledIndex;
    interactionStarted = false;
  }

  track.addEventListener("scroll", () => {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        if (pendingIndex === null) updateSlideInformation(nearestSlideIndex());
        frame = 0;
      });
    }

    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(settleScroll, 140);
  }, { passive: true });

  track.addEventListener("scrollend", () => {
    window.clearTimeout(settleTimer);
    settleScroll();
  });

  updateSlideInformation(0);
}

const personalizer = document.querySelector("[data-personalizer]");

if (personalizer) {
  const panels = Array.from(personalizer.querySelectorAll("[data-step-panel]"));
  const progressSteps = Array.from(personalizer.querySelectorAll("[data-progress-step]"));
  const stepLabel = personalizer.querySelector("[data-step-label]");
  const summary = personalizer.querySelector("[data-order-summary]");
  const orderLink = personalizer.querySelector("[data-order-whatsapp]");
  const liveSummary = personalizer.querySelector("[data-live-summary]");
  const liveSummaryText = personalizer.querySelector("[data-live-summary-text]");
  const productsById = new Map(Array.from(document.querySelectorAll("[data-card]")).map((card) => [card.dataset.id, card]));
  let activeStep = 0;

  function selectedProduct() {
    const id = personalizer.querySelector('[name="product"]:checked')?.value;
    return productsById.get(id);
  }

  function readOrder() {
    const product = selectedProduct();
    return {
      product,
      request: personalizer.elements.namedItem("request").value.trim(),
      date: personalizer.elements.namedItem("delivery-date").value,
      area: personalizer.elements.namedItem("delivery-area").value.trim()
    };
  }

  function addSummaryRow(label, value) {
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value || "Sin indicar";
    summary.append(term, description);
  }

  function formatDeliveryDate(value) {
    if (!value) return "";
    const [year, month, day] = value.split("-").map(Number);
    return new Intl.DateTimeFormat("es-CR", { dateStyle: "long", timeZone: "UTC" })
      .format(new Date(Date.UTC(year, month - 1, day)));
  }

  function buildMessage(order) {
    const lines = [
      "Hola Floristería Quepos, quisiera consultar por este arreglo:",
      `${order.product.dataset.title} (precio de referencia ${order.product.dataset.price}).`,
      order.request ? `Mi idea para personalizarlo: ${order.request}` : "¿Qué opciones de personalización tienen para este arreglo?",
      ...(order.date ? [`Fecha deseada: ${formatDeliveryDate(order.date)}.`] : []),
      ...(order.area ? [`Zona de entrega: ${order.area}.`] : []),
      "¿Me confirman disponibilidad, opciones, precio vigente y costo de entrega?"
    ];
    return lines.join("\n");
  }

  function renderOrderSummary() {
    const order = readOrder();
    summary.replaceChildren();
    const price = Number(order.product.dataset.priceValue).toLocaleString("es-CR");
    addSummaryRow("Arreglo", `${order.product.dataset.title} · ₡${price}`);
    addSummaryRow("Tu idea", order.request || "Consultar opciones con la floristería");
    addSummaryRow("Fecha", formatDeliveryDate(order.date));
    addSummaryRow("Zona", order.area);
    orderLink.href = makeWhatsAppUrl(buildMessage(order));
  }

  function renderLiveSummary() {
    liveSummary.hidden = activeStep === 0 || activeStep === panels.length - 1;
    if (liveSummary.hidden) return;

    const order = readOrder();
    const photo = liveSummary.querySelector("[data-preview-photo]");
    const source = order.product?.querySelector(".product-photo img");
    photo.hidden = !source;
    if (source) photo.src = source.currentSrc || source.src;
    const details = order.product ? [order.product.dataset.title] : [];
    if (order.date) details.push(`Fecha ${formatDeliveryDate(order.date)}`);
    if (order.area) details.push(order.area);

    liveSummaryText.textContent = details.length
      ? details.join(", ")
      : "Elegí un arreglo del catálogo para comenzar.";
  }

  function showStep(index) {
    activeStep = Math.max(0, Math.min(index, panels.length - 1));
    panels.forEach((panel, panelIndex) => {
      const isActive = panelIndex === activeStep;
      panel.hidden = !isActive;
    });
    progressSteps.forEach((step, stepIndex) => {
      if (stepIndex === activeStep) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
      step.classList.toggle("is-complete", stepIndex < activeStep);
    });
    stepLabel.textContent = `Paso ${activeStep + 1} de ${panels.length}`;
    if (activeStep === panels.length - 1) renderOrderSummary();
    renderLiveSummary();
    panels[activeStep].querySelector("[data-step-heading]").focus();
  }

  personalizer.addEventListener("click", (event) => {
    const next = event.target.closest("[data-step-next]");
    const back = event.target.closest("[data-step-back]");

    if (next) {
      if (activeStep === 0 && !personalizer.reportValidity()) return;
      showStep(activeStep + 1);
    }

    if (back) showStep(activeStep - 1);
  });

  personalizer.addEventListener("start-personalization", (event) => {
    const input = personalizer.querySelector(`[name="product"][value="${event.detail.productId}"]`);
    if (!input) return;
    input.checked = true;
    showStep(1);
    personalizer.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
  });

  personalizer.addEventListener("input", () => {
    if (activeStep === panels.length - 1) renderOrderSummary();
  });
  personalizer.addEventListener("change", () => {
    if (activeStep === panels.length - 1) renderOrderSummary();
    else renderLiveSummary();
  });

  const deliveryDate = personalizer.querySelector("[data-delivery-date]");
  const today = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Costa_Rica",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
  deliveryDate.min = `${today.year}-${today.month}-${today.day}`;
}


