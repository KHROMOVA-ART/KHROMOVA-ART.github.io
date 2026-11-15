// Типограф: убирает «висячки» — короткие предлоги, союзы и частицы в конце строки.
// Короткое слово склеивается со следующим неразрывным пробелом, тире — с предыдущим словом,
// число — со следующим словом. Работает и для текста, который дорисовывают скрипты (кейсы, окна).
(() => {
  const NBSP = " ";
  // все слова из 1–2 букв + частые трёхбуквенные предлоги и союзы
  const SHORT = "[А-Яа-яЁёA-Za-z]{1,2}|для|без|при|про|над|под|что|как|или|ещё|уже|все|всё|это|the|and|for|with|from";
  const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "CODE", "PRE", "SVG", "CANVAS"]);

  let rules;
  try {
    rules = [
      // короткое слово + пробел → неразрывный пробел (lookbehind даёт склеить и цепочку: «и в доме»)
      [new RegExp(`(?<=^|[\\s\\u00A0(«„"'\\/])(${SHORT}) +(?=\\S)`, "gu"), `$1${NBSP}`],
      // пробел перед тире → неразрывный, тире не уезжает в начало строки
      [/ +(?=[—–] )/g, NBSP],
      // число + слово: «50 проектов», «3 недели», «20 %»
      [/(\d) +(?=[А-Яа-яЁёA-Za-z%₽$€])/g, `$1${NBSP}`],
      // частицы после слова: «он же», «так ли», «вот бы»
      [/ +(?=(?:же|ли|ль|бы|б)(?=[\s.,!?:;»)]|$))/gu, NBSP],
    ];
  } catch (e) {
    return; // очень старый браузер без lookbehind — оставляем текст как есть
  }

  const fixText = (node) => {
    const text = node.nodeValue;
    if (!text || !/\S \S/.test(text)) return;
    let out = text;
    for (const [re, to] of rules) out = out.replace(re, to);
    if (out !== text) node.nodeValue = out;
  };

  const walk = (root) => {
    if (root.nodeType === Node.TEXT_NODE) {
      if (!root.parentElement || !SKIP.has(root.parentElement.tagName)) fixText(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE || SKIP.has(root.tagName)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement && n.parentElement.closest("script,style,noscript,textarea,code,pre,svg") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let n;
    while ((n = walker.nextNode())) fixText(n);
  };

  const start = () => {
    walk(document.body);
    // кейсы, окна и подсказки строятся скриптами — обрабатываем всё, что добавилось потом
    new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach(walk);
    }).observe(document.body, { childList: true, subtree: true });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
