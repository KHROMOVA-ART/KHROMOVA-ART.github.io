// Рендер страниц кейсов: case.html?id=<id> — один кейс, projects.html?tag=<tag> — сетка с фильтром.
(() => {
  const cases = window.CASES || [];
  const tags = window.CASE_TAGS || {};
  const img = window.caseImage;
  const params = new URLSearchParams(location.search);

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  const requestedTag = params.get("tag");
  const selectedTag = Object.hasOwn(tags, requestedTag) ? requestedTag : "";
  const projectsUrl = (tag) => tag ? `./projects.html?tag=${encodeURIComponent(tag)}` : "./projects.html";

  // --- карточка кейса (сетка проектов) ---
  const card = (item, tag) => {
    const a = el("a", "project-card");
    const query = new URLSearchParams({ id: item.id });
    if (tag) query.set("tag", tag);
    a.href = `./case.html?${query}`;
    // рамка 16:9: широкие обложки заполняют её, а вертикальные и квадратные показываются целиком
    // на размытой копии самих себя — ничего не обрезается
    const frame = el("span", "project-card__frame");
    const cover = el("img", "project-card__cover");
    cover.alt = "";
    cover.loading = "lazy";
    cover.decoding = "async";
    const fit = () => {
      if (!cover.naturalWidth) return;
      if (cover.naturalWidth / cover.naturalHeight < 1.6) {
        frame.classList.add("is-matted");
        frame.style.setProperty("--cover", `url("${cover.currentSrc || cover.src}")`);
      }
      frame.classList.add("is-loaded");
    };
    cover.addEventListener("load", fit, { once: true });
    cover.src = img(item, item.cover);
    if (cover.complete) fit();
    frame.append(cover);
    const title = el("span", "project-card__title", item.title);
    const meta = el("span", "project-card__tags", item.tags.map((t) => tags[t]).join(" • "));
    a.append(frame, title, meta);
    return a;
  };

  // --- страница проектов ---
  const grid = document.getElementById("grid");
  if (grid) {
    const filters = document.getElementById("filters");
    const directions = Object.keys(tags);
    let active = selectedTag;
    const archiveLink = el("a", "projects__filter", "архив дизайн-инструментов →");
    archiveLink.href = "./tools.html";

    const render = () => {
      const items = active ? cases
        .filter((c) => c.tags.includes(active))
        .sort((a, b) => a.tags.indexOf(active) - b.tags.indexOf(active)) : cases;
      if (items.length) {
        grid.replaceChildren(...items.map((item) => card(item, active)));
      } else {
        grid.replaceChildren(el("p", null, "Скоро здесь появятся кейсы."));
      }
      if (active === "vibe") filters.append(archiveLink);
      else archiveLink.remove();
      filters.querySelectorAll("button").forEach((b) => {
        const selected = b.dataset.tag === active;
        b.classList.toggle("is-active", selected);
        b.setAttribute("aria-pressed", String(selected));
      });
    };

    for (const t of ["", ...directions]) {
      const b = el("button", "projects__filter", t ? tags[t] : "все");
      b.type = "button";
      b.dataset.tag = t;
      b.addEventListener("click", () => {
        active = t;
        history.replaceState(null, "", projectsUrl(t));
        render();
      });
      filters.append(b);
    }
    render();
    const activeFilter = filters.querySelector('button[aria-pressed="true"]');
    if (activeFilter && filters.scrollWidth > filters.clientWidth) {
      filters.scrollLeft = activeFilter.offsetLeft - (filters.clientWidth - activeFilter.offsetWidth) / 2;
    }
    return;
  }

  // --- страница кейса ---
  const root = document.getElementById("case");
  const index = cases.findIndex((c) => c.id === params.get("id"));
  if (!root || index < 0) return;
  const item = cases[index];
  const { showcase } = item;
  document.title = `${item.title} — Екатерина Хромова`;
  if (selectedTag) {
    const back = document.getElementById("case-back");
    back.href = projectsUrl(selectedTag);
    back.textContent = "← к подборке";
    back.setAttribute("aria-label", `Вернуться в раздел «${tags[selectedTag]}»`);
  }

  // У отобранных кейсов шапка короче, а полный процесс раскрывается после результата.
  const head = el("header", "case__head");
  const labels = el("p", "case__labels", [item.discipline, item.stage].filter(Boolean).join(" • "));
  // слова через дефис не разрываем («ии-киностудии» целиком на одной строке)
  const title = el("h1", "case__title");
  item.title.split(/(\S+-\S+)/).forEach((part) => {
    if (part.includes("-")) title.append(el("span", "case__nowrap", part));
    else if (part) title.append(part);
  });
  head.append(labels, title);
  if (item.subtitle && !showcase) head.append(el("p", "case__subtitle", item.subtitle));
  const tagRow = el("div", "case__tags");
  for (const t of item.tags) {
    const a = el("a", "case__tag", tags[t]);
    a.href = projectsUrl(t);
    tagRow.append(a);
  }
  if (item.link) {
    const a = el("a", "case__tag case__link", `${item.link.label} ↗`);
    a.href = item.link.href;
    a.target = "_blank";
    a.rel = "noopener";
    tagRow.append(a);
  }
  if (!showcase) head.append(tagRow);

  // картинка по имени файла → кнопка, открывающая её в просмотрщике
  const shownImages = new Set();
  const shot = (src, eager) => {
    const i = item.gallery.findIndex((g) => g.src === src);
    if (i < 0) return null;
    shownImages.add(src);
    const g = item.gallery[i];
    const fig = el("figure", "case__shot");
    const button = el("button", "case__shot-button");
    button.type = "button";
    button.setAttribute("aria-label", `Открыть: ${g.caption || "изображение"}`);
    const image = el("img");
    image.src = img(item, g.src);
    image.alt = g.caption || "";
    image.loading = eager ? "eager" : "lazy";
    button.append(image);
    if (g.board) {
      // доска из Figma: по клику открывается на весь экран, её можно двигать и приближать
      button.classList.add("case__board-button");
      button.setAttribute("aria-label", `Рассмотреть доску: ${g.caption || "доска проекта"}`);
      button.append(el("span", "case__board-label", "рассмотреть доску ↗"));
      // путь от корня сайта («./assets/canvas/…») или внутри папки кейса
      button.addEventListener("click", () => openBoard(g.board.startsWith("./") ? g.board : img(item, g.board)));
    } else {
      button.addEventListener("click", () => openLightbox(i));
    }
    fig.append(button);
    if (g.caption) fig.append(el("figcaption", null, g.caption));
    return fig;
  };
  const shots = (list, cls = "case__gallery") => {
    const grid = el("div", cls);
    // вертикальные картинки (плакаты, обои) идут мелкой сеткой, а не растягиваются на весь экран
    let loaded = 0;
    let tall = 0;
    const count = (image) => {
      if (!image.naturalWidth) return;
      loaded += 1;
      if (image.naturalWidth / image.naturalHeight < 0.9) tall += 1;
      grid.classList.toggle("is-portrait", tall * 2 >= loaded);
    };
    for (const src of list) {
      const f = shot(src);
      if (!f) continue;
      grid.append(f);
      const image = f.querySelector("img");
      if (image.complete) count(image);
      else image.addEventListener("load", () => count(image), { once: true });
    }
    return grid;
  };

  const cover = el("div", "case__cover");
  // обложка-слайд листалки не дублируется отдельной картинкой
  const inDeck = (item.sections || []).some((sec) => (sec.items || []).some((p) => (p.slides || []).includes(item.cover)));
  const coverShot = inDeck ? null : shot(item.cover, true);
  if (coverShot) {
    cover.append(coverShot);
    // вертикальная или квадратная обложка не растягивается на несколько экранов и не режется:
    // показываем её целиком по центру
    const coverImg = coverShot.querySelector("img");
    const fitCover = () => {
      if (coverImg.naturalWidth && coverImg.naturalWidth / coverImg.naturalHeight < 1.3) cover.classList.add("is-tall");
    };
    coverImg.addEventListener("load", fitCover, { once: true });
    if (coverImg.complete) fitCover();
  }

  const overview = [head, cover];
  if (showcase) {
    const results = shots(showcase.images, "case__gallery case__results");
    results.setAttribute("role", "group");
    results.setAttribute("aria-label", "Финальные кадры");

    const brief = el("div", "case__brief");
    const fields = el("dl", "case__brief-fields");
    for (const [label, text] of [["Задача", showcase.task], ["Моя роль", showcase.role]]) {
      const field = el("div", "case-section__item");
      field.append(el("dt", "case-section__heading", label), el("dd", "case-section__text", text));
      fields.append(field);
    }
    brief.append(fields, tagRow);
    overview.push(results, brief);
  }

  const body = [];
  if (item.sections) {
    for (const section of item.sections) {
      const block = el("section", "case-section");
      block.append(el("h2", "case-section__title", section.title));
      const content = el("div", "case-section__body");
      for (const part of section.items || []) {
        const unit = el("div", "case-section__item");
        if (part.heading) unit.append(el("h3", "case-section__heading", part.heading));
        for (const p of [].concat(part.text || [])) unit.append(el("p", "case-section__text", p));
        if (part.list) {
          const ul = el("ul", "case-section__list");
          for (const li of part.list) ul.append(el("li", null, li));
          unit.append(ul);
        }
        if (part.video) {
          // ролик из папки кейса: грузится только по нажатию на «play»
          const video = el("video", "case__video");
          video.src = img(item, part.video.src);
          if (part.video.poster) video.poster = img(item, part.video.poster);
          video.controls = true;
          video.playsInline = true;
          video.preload = "none";
          if (part.video.wide) video.classList.add("case__video--wide");
          unit.append(video);
        }
        if (part.slides) {
          // презентация листалкой: по одному слайду, стрелки, свайп и счётчик
          const deck = el("div", "case__deck");
          const track = el("div", "case__deck-track");
          track.tabIndex = 0;
          track.setAttribute("aria-label", "слайды презентации");
          for (const src of part.slides) {
            const i = item.gallery.findIndex((g) => g.src === src);
            shownImages.add(src);
            const button = el("button", "case__deck-slide");
            button.type = "button";
            const image = el("img");
            image.src = img(item, src);
            image.alt = "";
            image.loading = "lazy";
            button.append(image);
            button.addEventListener("click", () => openLightbox(i));
            track.append(button);
          }
          const prev = el("button", "case__deck-nav case__deck-nav--prev", "←");
          const next = el("button", "case__deck-nav case__deck-nav--next", "→");
          prev.type = next.type = "button";
          prev.setAttribute("aria-label", "предыдущий слайд");
          next.setAttribute("aria-label", "следующий слайд");
          const counter = el("span", "case__deck-count");
          const current = () => (track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0);
          const go = (k) => track.scrollTo({ left: Math.max(0, Math.min(part.slides.length - 1, k)) * track.clientWidth, behavior: "smooth" });
          const sync = () => {
            const k = current();
            counter.textContent = `${k + 1} / ${part.slides.length}`;
            prev.disabled = k === 0;
            next.disabled = k === part.slides.length - 1;
          };
          prev.addEventListener("click", () => go(current() - 1));
          next.addEventListener("click", () => go(current() + 1));
          track.addEventListener("scroll", sync, { passive: true });
          track.addEventListener("keydown", (e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); go(current() + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); go(current() - 1); }
          });
          const bar = el("div", "case__deck-bar");
          bar.append(prev, counter, next);
          deck.append(track, bar);
          unit.append(deck);
          sync();
        }
        if (part.screens) {
          // сайт целиком в окне браузера и в рамке телефона — прокручивается внутри, как живой
          const row = el("div", "case__screens");
          for (const s of part.screens) {
            const frame = el("figure", `case__screen case__screen--${s.device}`);
            const view = el("div", "case__screen-view");
            view.tabIndex = 0;
            view.setAttribute("aria-label", s.caption || "сайт целиком");
            const image = el("img");
            image.src = img(item, s.src);
            image.alt = s.caption || "";
            image.loading = "lazy";
            view.append(image);
            frame.append(view);
            if (s.caption) frame.append(el("figcaption", null, s.caption));
            row.append(frame);
          }
          unit.append(row);
        }
        content.append(unit);
        if (part.images) content.append(shots(part.images));
      }
      block.append(content);
      if (section.images) block.append(shots(section.images, "case__gallery case-section__wide"));
      body.push(block);
    }
  } else if (item.intro && item.intro.length) {
    const intro = el("div", "case__intro");
    for (const p of item.intro) intro.append(el("p", null, p));
    body.push(intro);
  }

  // всё, что не попало в разделы, — отдельной галереей в конце
  const rest = item.gallery.map((g) => g.src).filter((src) => !shownImages.has(src));
  if (rest.length) {
    if (item.sections) {
      const block = el("section", "case-section");
      block.append(el("h2", "case-section__title", "галерея"));
      block.append(shots(rest, "case__gallery case-section__wide"));
      body.push(block);
    } else {
      body.push(shots(rest));
    }
  }

  // Ещё кейсы по общим тегам, с приоритетом у основного направления.
  const footer = el("footer", "case__footer");
  const others = cases
    .filter((candidate) => candidate !== item)
    .map((candidate) => {
      const overlap = candidate.tags.filter((tag) => item.tags.includes(tag));
      const score = overlap.length + (overlap.includes(item.tags[0]) ? 1 : 0);
      return { candidate, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const moreHead = el("div", "case__more-head");
  if (others.length) moreHead.append(el("h2", "case-section__title", "ещё кейсы"));
  const all = el("a", "case__all", selectedTag ? "к подборке →" : "все проекты →");
  all.href = projectsUrl(selectedTag);
  if (selectedTag) all.setAttribute("aria-label", `Вернуться в раздел «${tags[selectedTag]}»`);
  moreHead.append(all);
  footer.append(moreHead);
  if (others.length) {
    const grid = el("div", "projects__grid case__more");
    for (const { candidate } of others) grid.append(card(candidate, selectedTag));
    footer.append(grid);
  }

  if (showcase) {
    const materials = el("details", "case__materials");
    materials.append(el("summary", "case__materials-summary", "Дополнительные материалы"), ...body);
    root.replaceChildren(...overview, materials, footer);
  } else {
    root.replaceChildren(...overview, ...body, footer);
  }

  // --- доска на весь экран: доска Figma — плитки Deep Zoom (OpenSeadragon грузится только при открытии),
  // канвас Obsidian (canvas.json) — рисуется сам, см. canvas-board.js ---
  const board = document.getElementById("board");
  const canvasEl = document.getElementById("board-canvas");
  let viewer = null;
  let canvasBoard = null;
  let osdLoading = null;
  const loadOsd = () =>
    osdLoading ||
    (osdLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/openseadragon/4.1.0/openseadragon.min.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    }));

  async function openBoard(source) {
    board.classList.add("is-open");
    board.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    board.classList.toggle("is-canvas", source.endsWith(".json"));
    if (source.endsWith(".json")) {
      if (viewer) {
        viewer.destroy();
        viewer = null;
      }
      if (canvasBoard) canvasBoard.destroy();
      canvasBoard = await window.CanvasBoard(canvasEl, source);
      return;
    }
    if (canvasBoard) {
      canvasBoard.destroy();
      canvasBoard = null;
    }
    await loadOsd();
    if (!viewer) {
      viewer = window.OpenSeadragon({
        element: canvasEl,
        showNavigationControl: false,
        showNavigator: true,
        navigatorPosition: "BOTTOM_LEFT",
        navigatorAutoFade: false,
        animationTime: 0.9,
        springStiffness: 7,
        visibilityRatio: 0.4,
        minZoomImageRatio: 0.8,
        maxZoomPixelRatio: 1.6,
        zoomPerScroll: 1.4,
        gestureSettingsMouse: { clickToZoom: false, dblClickToZoom: true },
      });
    }
    viewer.open(source);
  }
  const closeBoard = () => {
    board.classList.remove("is-open");
    board.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };
  board.querySelector(".board__close").addEventListener("click", closeBoard);
  board.querySelectorAll("[data-board]").forEach((b) =>
    b.addEventListener("click", () => {
      const action = b.dataset.board;
      if (canvasBoard) {
        if (action === "home") canvasBoard.home();
        else canvasBoard.zoomBy(action === "in" ? 1.6 : 1 / 1.6);
        return;
      }
      if (!viewer) return;
      if (action === "home") viewer.viewport.goHome();
      else viewer.viewport.zoomBy(action === "in" ? 1.6 : 1 / 1.6);
      viewer.viewport.applyConstraints();
    }),
  );
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && board.classList.contains("is-open")) closeBoard();
  });

  // --- просмотр картинок на весь экран ---
  const box = document.getElementById("lightbox");
  const boxImg = box.querySelector(".lightbox__img");
  const boxCaption = box.querySelector(".lightbox__caption");
  let current = 0;

  const show = (i) => {
    current = (i + item.gallery.length) % item.gallery.length;
    const g = item.gallery[current];
    boxImg.src = img(item, g.src);
    boxImg.alt = g.caption || "";
    boxCaption.textContent = g.caption || "";
  };
  function openLightbox(i) {
    show(i);
    box.classList.add("is-open");
    box.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  const close = () => {
    box.classList.remove("is-open");
    box.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };
  box.querySelector(".lightbox__close").addEventListener("click", close);
  box.querySelector(".lightbox__arrow--prev").addEventListener("click", () => show(current - 1));
  box.querySelector(".lightbox__arrow--next").addEventListener("click", () => show(current + 1));
  box.addEventListener("click", (e) => { if (e.target === box) close(); });
  window.addEventListener("keydown", (e) => {
    if (!box.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(current - 1);
    if (e.key === "ArrowRight") show(current + 1);
  });
})();
