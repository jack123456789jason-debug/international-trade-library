"use strict";
const { chapters, documents } = window.tradeLibrary;
const engine = window.tradeSearch.create(documents, chapters);
const lookup = new Map(chapters.map(chapter => [chapter.number, chapter]));
const byId = new Map(documents.map(doc => [doc.id, doc]));
const $ = id => document.getElementById(id);
const input = $("query");
const chapterSelect = $("chapter");
const kindSelect = $("kind");
const library = $("library");
const reader = $("reader");
let current = "";
let previousFocus = null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function showLibrary() {
  $("chapters").scrollIntoView({ block: "start", behavior: "instant" });
}

function chapterName(value) {
  const chapter = lookup.get(value);
  return chapter ? "第" + chapter.number + "章 · " + chapter.title : "跨章复习";
}

function urlFor(id) {
  const url = new URL(location.href);
  const pairs = { q: input.value.trim(), chapter: chapterSelect.value, kind: kindSelect.value, entry: id };
  for (const [key, value] of Object.entries(pairs)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  url.hash = "";
  return url;
}

function highlight(target, text, query) {
  const needle = query.trim();
  const offset = needle ? text.toLowerCase().indexOf(needle.toLowerCase()) : -1;
  if (offset === -1) {
    target.textContent = text;
    return;
  }
  target.append(text.slice(0, offset), element("mark", "", text.slice(offset, offset + needle.length)),
    text.slice(offset + needle.length));
}

function chapterCards() {
  for (const chapter of chapters) {
    const button = element("button", "card chapter-card");
    button.type = "button";
    const top = element("span", "card-top");
    top.append(element("span", "chapter-no", "第 " + chapter.number + " 章"),
      element("span", "tag", chapter.type));
    button.append(top, element("span", "card-title", chapter.title),
      element("span", "card-desc", chapter.desc));
    button.addEventListener("click", () => {
      chapterSelect.value = String(chapter.number);
      render();
      chapterSelect.focus({ preventScroll: true });
      showLibrary();
    });
    library.append(button);
  }
}

function resultCards(results, query) {
  for (const entry of results) {
    const card = element("article", "card result-card");
    const meta = element("p", "card-meta", chapterName(entry.chapter));
    const heading = element("h3", "card-title");
    const button = element("button", "result-link");
    button.type = "button";
    highlight(button, entry.title, query);
    button.addEventListener("click", () => openReader(entry, button));
    heading.append(button);
    const preview = element("p", "card-desc");
    highlight(preview, window.tradeSearch.snippet(entry, query), query);
    const bottom = element("div", "card-top result-bottom");
    bottom.append(element("span", "", entry.reference), element("span", "tag", entry.kind));
    card.append(meta, heading, preview, bottom);
    library.append(card);
  }
}

function render() {
  const query = input.value.trim();
  const chapter = chapterSelect.value;
  const kind = kindSelect.value;
  const active = Boolean(query || chapter || kind);
  $("filters").hidden = !active;
  $("library-title").textContent = query ? "检索结果" : active ? (chapter ? chapterName(Number(chapter)) : "按类型浏览") : "按章节浏览";
  $("count").textContent = active ? "" : chapters.length + " 个章节";
  library.replaceChildren();
  if (!active) chapterCards();
  else {
    const results = engine.search(query, chapter, kind);
    $("count").textContent = results.length + " 条结果";
    if (results.length) resultCards(results, query);
    else {
      const empty = element("div", "empty");
      empty.append(element("h3", "", "未找到匹配条目"),
        element("p", "", "可尝试缩短关键词，或清除章节和类型筛选。"));
      library.append(empty);
    }
  }
  history.replaceState(null, "", urlFor(current));
}

function openReader(entry, trigger) {
  previousFocus = trigger;
  current = entry.id;
  $("entry-meta").textContent = chapterName(entry.chapter) + " / " + entry.kind;
  $("entry-title").textContent = entry.title;
  $("entry-source").textContent = entry.reference + (entry.volume === "逐章精讲" ? " · 逐章精讲第" + entry.page + "页" : "");
  $("copy-status").textContent = "";
  const fragment = document.createDocumentFragment();
  for (const paragraph of entry.body) {
    const columns = paragraph.split("  |  ");
    if (columns.length === 1) {
      const node = element("p");
      highlight(node, paragraph, input.value);
      fragment.append(node);
    } else {
      const row = element("div", "read-row");
      for (const column of columns) {
        const cell = element("span");
        highlight(cell, column, input.value);
        row.append(cell);
      }
      fragment.append(row);
    }
  }
  $("entry-text").replaceChildren(fragment);
  if (!reader.open) reader.showModal();
  reader.scrollTop = 0;
  history.replaceState(null, "", urlFor(current));
}

for (const chapter of chapters) {
  const option = element("option", "", chapterName(chapter.number));
  option.value = String(chapter.number);
  chapterSelect.append(option);
}
const params = new URLSearchParams(location.search);
const entry = params.get("entry");
const section = params.get("chapter");
input.value = (params.get("q") || "").slice(0, 120);
if (lookup.has(Number(section))) chapterSelect.value = section;
if (["讲义", "习题"].includes(params.get("kind"))) kindSelect.value = params.get("kind");
$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  render();
  showLibrary();
});
input.addEventListener("input", render);
chapterSelect.addEventListener("change", render);
kindSelect.addEventListener("change", render);
function reset() {
  input.value = chapterSelect.value = kindSelect.value = "";
  render();
}
$("reset").addEventListener("click", () => {
  reset();
  input.focus({ preventScroll: true });
});
$("chapter-link").addEventListener("click", event => {
  event.preventDefault();
  reset();
  showLibrary();
});
for (const button of document.querySelectorAll("[data-query]")) {
  button.addEventListener("click", () => {
    chapterSelect.value = kindSelect.value = "";
    input.value = button.dataset.query;
    render();
    showLibrary();
  });
}
$("close-reader").addEventListener("click", () => reader.close());
reader.addEventListener("click", event => { if (event.target === reader) reader.close(); });
reader.addEventListener("close", () => {
  current = "";
  history.replaceState(null, "", urlFor(""));
  previousFocus?.focus();
});
$("copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(urlFor(current).href);
    $("copy-status").textContent = "链接已复制";
  } catch {
    $("copy-status").textContent = "可从地址栏复制链接";
  }
});

render();
if (input.value || chapterSelect.value || kindSelect.value) showLibrary();
if (byId.has(entry)) openReader(byId.get(entry), null);
