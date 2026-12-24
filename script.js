const loader = document.getElementById("loader");
const loaderPercent = document.getElementById("loader-percent");
const heroVideo = document.getElementById("hero-video");
const topbar = document.querySelector(".topbar");
const topbarMenuButton = document.getElementById("topbar-menu-button");
const journeyTrigger = document.getElementById("journey-trigger");
const journeyTriggerMobile = document.getElementById("journey-trigger-mobile");
const journeyModal = document.getElementById("journey-modal");
const journeyCloseItems = document.querySelectorAll("[data-journey-close]");

let displayProgress = 0;
let targetProgress = 0;
let rafId = 0;
let revealTriggered = false;
let loaderFallbackTimerId = 0;

const syncHeroMediaState = () => {
  if (!heroVideo) {
    return;
  }

  if (window.innerWidth <= 1120) {
    heroVideo.pause();
    return;
  }

  const playPromise = heroVideo.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(() => {});
  }
};

const renderProgress = () => {
  displayProgress += (targetProgress - displayProgress) * 0.08;

  if (targetProgress === 100 && 100 - displayProgress < 0.35) {
    displayProgress = 100;
  }

  if (loaderPercent) {
    loaderPercent.textContent = `${Math.round(displayProgress)}%`;
  }

  if (displayProgress < 99.9 || targetProgress < 100) {
    rafId = requestAnimationFrame(renderProgress);
    return;
  }

  if (!revealTriggered && loader) {
    revealTriggered = true;
    loader.classList.add("is-hidden");
    window.setTimeout(() => {
      loader.remove();
    }, 800);
  }
};

const setTargetProgress = (value) => {
  targetProgress = Math.max(targetProgress, Math.min(value, 100));
  if (!rafId) {
    rafId = requestAnimationFrame(renderProgress);
  }
};

const finalizeLoader = () => {
  if (loaderFallbackTimerId) {
    window.clearTimeout(loaderFallbackTimerId);
    loaderFallbackTimerId = 0;
  }

  setTargetProgress(100);
};

const armLoaderFallback = (delay = 2200) => {
  if (loaderFallbackTimerId) {
    window.clearTimeout(loaderFallbackTimerId);
  }

  loaderFallbackTimerId = window.setTimeout(() => {
    finalizeLoader();
  }, delay);
};

setTargetProgress(12);

if (document.readyState === "interactive" || document.readyState === "complete") {
  setTargetProgress(28);
} else {
  document.addEventListener("DOMContentLoaded", () => setTargetProgress(28), { once: true });
}

window.addEventListener("load", () => {
  setTargetProgress(60);
  if (heroVideo) {
    armLoaderFallback();
  }
});

if (heroVideo) {
  heroVideo.addEventListener("loadedmetadata", () => setTargetProgress(72), { once: true });
  heroVideo.addEventListener("loadeddata", () => setTargetProgress(80), { once: true });
  heroVideo.addEventListener("canplay", () => setTargetProgress(88), { once: true });
  heroVideo.addEventListener("playing", finalizeLoader, { once: true });
  heroVideo.addEventListener("canplaythrough", finalizeLoader, { once: true });
  heroVideo.addEventListener("error", finalizeLoader, { once: true });
  heroVideo.addEventListener("stalled", finalizeLoader, { once: true });
  heroVideo.addEventListener("suspend", finalizeLoader, { once: true });
  heroVideo.addEventListener("abort", finalizeLoader, { once: true });

  if (heroVideo.readyState >= 2) {
    setTargetProgress(72);
  }

  if (heroVideo.readyState >= 3) {
    setTargetProgress(88);
  }

  if (heroVideo.readyState >= 4) {
    finalizeLoader();
  }
} else if (document.getElementById("character-host")) {
  window.addEventListener("character:ready", finalizeLoader, { once: true });
  window.addEventListener("load", () => armLoaderFallback(8000), { once: true });
} else {
  window.addEventListener("load", () => {
    finalizeLoader();
  }, { once: true });
}

syncHeroMediaState();
window.addEventListener("resize", syncHeroMediaState);

// всё, что под мутным экраном, неактивно: шапка («кто я») не ловит нажатия, пока открыто окно
// или раскрыты разделы под кнопкой «проекты»; открытая панель «кто я» при этом закрывается
const syncCovered = () => {
  if (!topbar) return;
  const covered = !!document.querySelector(".journey-modal.is-open") || !!document.querySelector(".hero__canvas.is-sections");
  topbar.inert = covered;
  topbar.classList.toggle("is-covered", covered);
  // под мутным экраном главная замирает: фигурка не перерисовывается, пузыри разделов не плавают —
  // иначе браузер каждый кадр заново размывает всё, что движется под окном, и сайт тормозит
  if (window.siteCovered !== covered) {
    window.siteCovered = covered;
    window.dispatchEvent(new CustomEvent("site:covered", { detail: covered }));
  }
  if (covered && topbar.classList.contains("is-open")) {
    topbar.classList.remove("is-open");
    document.getElementById("topbar-menu-button")?.setAttribute("aria-expanded", "false");
  }
};

const openModal = (modal) => {
  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  syncCovered();
};

const closeModal = (modal) => {
  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  syncCovered();
};

for (const item of journeyCloseItems) {
  item.addEventListener("click", () => closeModal(item.closest(".journey-modal")));
}

window.addEventListener("keydown", (event) => {
  const openedModal = document.querySelector(".journey-modal.is-open");
  if (event.key === "Escape" && openedModal) {
    closeModal(openedModal);
  }
});

// резюме: фото в пузыре медленно плавает по свободной полосе слева от резюме,
// на узком экране пузырь встаёт в начало резюме
const cvPhoto = document.getElementById("cv-photo");
const cvSlot = document.getElementById("cv-photo-slot");
const cvCard = journeyModal && journeyModal.querySelector(".cv");
let cvFrame = 0;
let cvStart = 0;

const cvWander = (now) => {
  if (!journeyModal.classList.contains("is-open")) {
    cvFrame = 0;
    return;
  }
  const d = cvPhoto.offsetWidth;
  const pad = 32;
  const zoneW = cvCard.getBoundingClientRect().left - pad * 2;
  const zoneH = window.innerHeight - pad * 2;
  const t = (now - cvStart) / 1000;
  // сумма медленных синусов — плавный путь без резких разворотов
  const nx = 0.62 * Math.sin(t * 0.23) + 0.38 * Math.sin(t * 0.41 + 1.3);
  const ny = 0.6 * Math.sin(t * 0.19 + 0.7) + 0.4 * Math.sin(t * 0.33 + 2.1);
  const x = pad + (zoneW - d) / 2 + (nx * Math.max(0, zoneW - d)) / 2;
  const y = pad + (zoneH - d) / 2 + (ny * Math.max(0, zoneH - d)) / 2;
  cvPhoto.style.transform = `translate(${x}px, ${y}px)`;
  cvFrame = requestAnimationFrame(cvWander);
};

const placeCvPhoto = () => {
  if (!cvPhoto || !cvSlot) return;
  const narrow = window.matchMedia("(max-width: 900px)").matches;
  if (narrow && cvPhoto.parentElement !== cvSlot) cvSlot.append(cvPhoto);
  if (!narrow && cvPhoto.parentElement === cvSlot) journeyModal.insertBefore(cvPhoto, cvCard);
  if (!narrow && !cvFrame && journeyModal.classList.contains("is-open")) {
    cvStart = performance.now() - 4000;
    cvFrame = requestAnimationFrame(cvWander);
  }
};

const openJourney = () => {
  openModal(journeyModal);
  placeCvPhoto();
};

if (journeyTrigger && journeyModal) {
  journeyTrigger.addEventListener("click", openJourney);
  if (journeyTriggerMobile) {
    journeyTriggerMobile.addEventListener("click", openJourney);
  }
  window.addEventListener("resize", () => {
    if (journeyModal.classList.contains("is-open")) placeCvPhoto();
  });
}

// окно раздела по клику на бабл: из него выплывают круглые пузыри проектов с заставками,
if (topbar && topbarMenuButton) {
  const syncTopbarCompactState = () => {
    if (!topbar) {
      return;
    }

    if (window.innerWidth <= 1120) {
      topbar.classList.add("topbar--compact");
      return;
    }

    topbar.classList.remove("topbar--compact");
  };

  const closeTopbarMenu = () => {
    topbar.classList.remove("is-open");
    topbarMenuButton.setAttribute("aria-expanded", "false");
    const mobilePanel = document.getElementById("topbar-mobile-panel");
    if (mobilePanel) {
      mobilePanel.setAttribute("aria-hidden", "true");
    }
  };

  topbarMenuButton.addEventListener("click", () => {
    const isOpen = topbar.classList.toggle("is-open");
    topbarMenuButton.setAttribute("aria-expanded", isOpen ? "true" : "false");
    const mobilePanel = document.getElementById("topbar-mobile-panel");
    if (mobilePanel) {
      mobilePanel.setAttribute("aria-hidden", isOpen ? "false" : "true");
    }
  });

  // пункты навигации в панели «кто я» закрывают её
  document.querySelectorAll("#topbar-mobile-panel .topbar__mobile-nav a, #topbar-mobile-panel .topbar__mobile-nav button").forEach((item) => {
    item.addEventListener("click", closeTopbarMenu);
  });

  // тап в любое место вне панели «кто я» закрывает её — и больше ничего не нажимает
  document.addEventListener("click", (event) => {
    if (!topbar.classList.contains("is-open")) return;
    const mobilePanel = document.getElementById("topbar-mobile-panel");
    if (mobilePanel?.contains(event.target) || topbarMenuButton.contains(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    closeTopbarMenu();
  }, true);

  syncTopbarCompactState();

  window.addEventListener("resize", () => {
    syncTopbarCompactState();

    if (!topbar.classList.contains("topbar--compact")) {
      closeTopbarMenu();
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && topbar.classList.contains("is-open")) {
      closeTopbarMenu();
    }
  });

  window.addEventListener("load", syncTopbarCompactState, { once: true });
}


// мобильная главная: разделы спрятаны в кнопку «Категории» — по нажатию фон плавно мутнеет,
// пузыри разделов вылетают из кнопки двумя колонками «ёлочкой»; тап по фону прячет их обратно
(() => {
  const canvas = document.querySelector(".hero__canvas");
  const toggle = document.getElementById("hero-projects");
  const veil = document.getElementById("hero-sections-veil");
  if (!canvas || !toggle || !veil) return;
  const mobile = window.matchMedia("(max-width: 1120px)");
  const bubbles = [...canvas.querySelectorAll(".hero__bubble")];

  const layout = () => {
    if (!mobile.matches) return;
    const w = canvas.clientWidth;
    const canvasBox = canvas.getBoundingClientRect();
    const toggleBox = toggle.getBoundingClientRect();
    const top = toggleBox.bottom - canvasBox.top;
    const ox = toggleBox.left - canvasBox.left + toggleBox.width / 2;
    const oy = top - toggleBox.height / 2;
    // шаг рядов — от свободной высоты, чтобы все пузыри помещались и на низком экране;
    // если в две колонки не влезают (телефон на боку) — раскладываем в четыре
    const room = Math.min(canvas.clientHeight, window.innerHeight) - top;
    const lead = Math.max(44, Math.min(70, room * 0.12));
    const stepFor = (cols) => (room - lead - 48) / Math.max(1, Math.ceil(bubbles.length / cols) - 0.5);
    const cols = stepFor(2) < 50 && w >= 560 ? 4 : 2;
    const step = Math.min(78, Math.max(44, stepFor(cols)));
    const gapX = Math.min(168, w / cols - 6);
    bubbles.forEach((b, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      // лёгкий разброс, чтобы колонки не выглядели таблицей
      const jitter = ((i * 37) % 17) - 8;
      const tx = w / 2 + (col - (cols - 1) / 2) * gapX + jitter;
      const ty = top + lead + row * step + (col % 2 ? step / 2 : 0);
      b.style.setProperty("--tx", `${tx}px`);
      b.style.setProperty("--ty", `${ty}px`);
      // сдвиг до кнопки: из этой точки пузырь вылетает и туда же прячется
      b.style.setProperty("--dx", `${ox - tx}px`);
      b.style.setProperty("--dy", `${oy - ty}px`);
      b.style.setProperty("--in", `${i * 45}ms`);
      b.style.setProperty("--out", `${(bubbles.length - 1 - i) * 25}ms`);
    });
  };

  let movingTimer = 0;
  const setOpen = (open) => {
    if (open) layout();
    // пока пузыри летят — без тяжёлой стеклянной линзы
    canvas.classList.add("is-moving");
    clearTimeout(movingTimer);
    movingTimer = setTimeout(() => canvas.classList.remove("is-moving"), open ? 820 + bubbles.length * 45 + 60 : 800);
    canvas.classList.toggle("is-sections", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    syncCovered();
  };

  toggle.addEventListener("click", () => setOpen(!canvas.classList.contains("is-sections")));
  veil.addEventListener("click", () => setOpen(false));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.querySelector(".journey-modal.is-open")) setOpen(false);
  });
  window.addEventListener("resize", () => {
    if (!mobile.matches) setOpen(false);
    else layout();
  });
  layout();
})();
