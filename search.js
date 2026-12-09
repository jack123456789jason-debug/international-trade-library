(function () {
  const synonyms = [
    ["h-o", "ho模型", "赫克歇尔俄林", "要素禀赋"],
    ["外贸依存度", "对外贸易依存度"],
    ["产业内贸易指数", "grubellloyd", "gl指数"],
    ["幼稚产业", "幼稚工业", "李斯特"],
    ["荷兰病", "资源转移效应", "支出效应"],
    ["贸易乘数", "外贸乘数", "对外贸易乘数"],
    ["ppf", "生产可能性曲线", "生产可能性边界"],
    ["tot", "贸易条件"],
    ["要素价格均等", "要素价格均等化"],
  ];
  const normalize = value => value.normalize("NFKC").toLowerCase().replace(/[\s\p{P}]/gu, "");
  const split = value => value.trim().split(/[\s,，、；;]+/u).map(normalize).filter(Boolean);

  function aliases(term) {
    const group = synonyms.find(items => items.some(item => normalize(item) === term));
    return group ? [term, ...group.map(normalize).filter(item => item !== term)] : [term];
  }

  function create(documents, chapters) {
    const titles = new Map(chapters.map(chapter => [chapter.number, chapter.title]));
    const indexed = documents.map(doc => ({
      doc,
      title: normalize(doc.title),
      chapter: normalize((titles.get(doc.chapter) || "跨章复习") +
        (doc.chapter ? (" 第" + doc.chapter + "章") : "")),
      body: normalize(doc.body.join("\n")),
    }));

    function search(query = "", chapter = "", kind = "") {
      const terms = [...new Set(split(query))];
      return indexed.flatMap(item => {
        const doc = item.doc;
        if ((chapter && String(doc.chapter) !== String(chapter)) || (kind && doc.kind !== kind)) return [];
        let score = 0;
        for (const term of terms) {
          const best = Math.max(...aliases(term).map((word, index) => {
            const penalty = index ? 0.6 : 1;
            return penalty * (item.title.includes(word) * 12 +
              item.chapter.includes(word) * 5 + item.body.includes(word) * 2);
          }));
          if (!best) return [];
          score += best;
        }
        return [{ doc, score }];
      }).sort((a, b) => b.score - a.score).map(item => item.doc);
    }
    return { search };
  }

  function snippet(doc, query) {
    const terms = split(query).flatMap(aliases);
    let best = doc.body.find(line => line.length >= 25 && !line.includes("  |  ")) || doc.body.join(" ");
    let bestScore = 0;
    for (const line of doc.body) {
      const score = terms.filter(term => normalize(line).includes(term)).length;
      if (score > bestScore) {
        best = line;
        bestScore = score;
      }
    }
    const direct = query.trim().split(/\s+/u).find(term => best.toLowerCase().includes(term.toLowerCase()));
    const offset = direct ? Math.max(0, best.toLowerCase().indexOf(direct.toLowerCase()) - 24) : 0;
    const text = best.slice(offset, offset + 110);
    return (offset ? "…" : "") + text + (offset + text.length < best.length ? "…" : "");
  }

  const api = { create, snippet };
  if (typeof module === "object") module.exports = api;
  else window.tradeSearch = api;
}());
