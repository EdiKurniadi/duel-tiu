import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import { unlinkSync } from "node:fs";
import path from "node:path";

const tempOut = path.resolve(process.cwd(), ".audit-deep-bundle.mjs");

try {
  await build({
    stdin: {
      contents: `
        export { generateDuelQuestions, DUEL_TOPICS } from "./src/lib/duel-tiu-pool.ts";
        export { auditQuestion } from "./src/audit/audit-rules.ts";
      `,
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: tempOut,
    logLevel: "silent",
  });

  const mod = await import(`${pathToFileURL(tempOut).href}?t=${Date.now()}`);
  const { generateDuelQuestions, DUEL_TOPICS, auditQuestion } = mod;

  const specificTopics = DUEL_TOPICS.filter((t) => t.id !== "campuran");
  const difficulties = ["standard", "hots"];
  const runsPerPair = 100; // 100 * 5 = 500 soal per topik/mode = 8.000 soal total

  let totalAudited = 0;
  let totalErrors = 0;
  let totalWarns = 0;

  const issueCounts = new Map();
  const issueSamples = new Map();
  const rows = [];

  for (const topic of specificTopics) {
    const tplSets = { standard: new Set(), hots: new Set() };
    const tplFreq = { standard: new Map(), hots: new Map() };
    let topicErrors = 0;
    let topicWarns = 0;

    for (const diff of difficulties) {
      for (let r = 0; r < runsPerPair; r++) {
        const seed = 900_000 + r * 31 + diff.length * 7 + topic.id.length * 13;
        const qs = generateDuelQuestions(topic.id, diff, 5, seed);
        for (const q of qs) {
          totalAudited++;
          const tplKey = q.templateId ?? "(tanpa-id)";
          tplSets[diff].add(tplKey);
          tplFreq[diff].set(tplKey, (tplFreq[diff].get(tplKey) ?? 0) + 1);

          const res = auditQuestion(q);
          for (const issue of res.issues) {
            issueCounts.set(issue.code, (issueCounts.get(issue.code) ?? 0) + 1);
            if (!issueSamples.has(issue.code)) {
              issueSamples.set(issue.code, {
                topic: topic.id,
                diff,
                seed,
                templateId: tplKey,
                severity: issue.severity,
                message: issue.message,
                prompt: q.prompt.slice(0, 110),
              });
            }
            if (issue.severity === "error") {
              totalErrors++;
              topicErrors++;
            } else {
              totalWarns++;
              topicWarns++;
            }
          }
        }
      }
    }

    const overlap = [...tplSets.standard].filter((id) => tplSets.hots.has(id));
    if (overlap.length > 0) {
      totalErrors += overlap.length;
      topicErrors += overlap.length;
      issueCounts.set("template_overlap", (issueCounts.get("template_overlap") ?? 0) + overlap.length);
      issueSamples.set("template_overlap", {
        topic: topic.id,
        diff: "both",
        seed: 0,
        templateId: overlap.slice(0, 3).join(", "),
        severity: "error",
        message: `Overlap Standard vs HOTS: ${overlap.length} template`,
        prompt: overlap.join(", "),
      });
    }

    const totalPerMode = runsPerPair * 5;
    const minShare = (m) => {
      if (m.size === 0) return "0%";
      const min = Math.min(...m.values());
      return `${((min / totalPerMode) * 100).toFixed(1)}%`;
    };
    const maxShare = (m) => {
      if (m.size === 0) return "0%";
      const max = Math.max(...m.values());
      return `${((max / totalPerMode) * 100).toFixed(1)}%`;
    };

    rows.push({
      topic: topic.id,
      stdTpl: tplSets.standard.size,
      hotsTpl: tplSets.hots.size,
      overlap: overlap.length,
      errors: topicErrors,
      warns: topicWarns,
      stdRange: `${minShare(tplFreq.standard)}–${maxShare(tplFreq.standard)}`,
      hotsRange: `${minShare(tplFreq.hots)}–${maxShare(tplFreq.hots)}`,
    });
  }

  console.log("=== AUDIT SEMANTIK MENDALAM (DEV ONLY) ===");
  console.log(`Total soal diaudit : ${totalAudited}`);
  console.log(`Total ERROR        : ${totalErrors}`);
  console.log(`Total WARNING      : ${totalWarns}`);
  console.log("");
  console.log(
    "Topik".padEnd(15) +
      "Std tpl".padEnd(9) +
      "HOTS tpl".padEnd(10) +
      "Overlap".padEnd(9) +
      "Error".padEnd(8) +
      "Warn".padEnd(8) +
      "Dist Std".padEnd(14) +
      "Dist HOTS"
  );
  console.log("-".repeat(86));
  for (const r of rows) {
    console.log(
      r.topic.padEnd(15) +
        String(r.stdTpl).padEnd(9) +
        String(r.hotsTpl).padEnd(10) +
        String(r.overlap).padEnd(9) +
        String(r.errors).padEnd(8) +
        String(r.warns).padEnd(8) +
        r.stdRange.padEnd(14) +
        r.hotsRange
    );
  }

  if (issueCounts.size > 0) {
    console.log("\n=== RINCIAN TEMUAN & CONTOH ===");
    const sorted = [...issueCounts.entries()].sort((a, b) => b[1] - a[1]);
    for (const [code, count] of sorted) {
      const s = issueSamples.get(code);
      console.log(`\n[${s.severity.toUpperCase()}] ${code} (${count}×)`);
      console.log(`  Contoh : ${s.topic}/${s.diff} · tpl=${s.templateId} · seed=${s.seed}`);
      console.log(`  Pesan  : ${s.message}`);
      console.log(`  Prompt : ${s.prompt}`);
    }
  } else {
    console.log("\nSemua soal bersih — 0 error & 0 warning!");
  }

  if (totalErrors > 0) {
    process.exitCode = 1;
  }
} finally {
  try {
    unlinkSync(tempOut);
  } catch {
    // ignore cleanup
  }
}
