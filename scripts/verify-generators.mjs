import { build } from "esbuild";
import { pathToFileURL } from "node:url";
import { unlinkSync } from "node:fs";
import path from "node:path";

const tempOut = path.resolve(process.cwd(), ".verify-gen-bundle.mjs");

try {
  await build({
    entryPoints: [path.resolve(process.cwd(), "src/lib/duel-tiu-pool.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: tempOut,
    logLevel: "silent",
  });

  const mod = await import(`${pathToFileURL(tempOut).href}?t=${Date.now()}`);
  const { generateDuelQuestions, DUEL_TOPICS } = mod;

  const difficulties = ["standard", "hots"];
  const badPattern = /\b(NaN|Infinity|undefined|null)\b|\.\d{5,}/;

  let totalQuestions = 0;
  let errors = 0;
  const stats = {};
  const templateSets = {};
  const avgLen = {};
  let deretStdBad = 0;
  let deretHotsBad = 0;

  for (const t of DUEL_TOPICS) {
    templateSets[t.id] = { standard: new Set(), hots: new Set() };
    avgLen[t.id] = { standard: 0, hots: 0 };

    for (const diff of difficulties) {
      const uniquePrompts = new Set();
      let lenSum = 0;
      let count = 0;
      const runs = 35; // 35 * 5 = 175 questions per topic/diff = 3,150 total!
      for (let r = 0; r < runs; r++) {
        const qs = generateDuelQuestions(t.id, diff, 5);
        if (qs.length !== 5) {
          console.error(`[FAIL] ${t.id}/${diff} returned ${qs.length} questions`);
          errors++;
        }
        for (const q of qs) {
          totalQuestions++;
          count++;
          lenSum += q.prompt.length;
          uniquePrompts.add(q.prompt);

          if (q.templateId) {
            templateSets[t.id][diff].add(q.templateId);
          }

          if (t.id === "deret") {
            if (diff === "standard" && q.rawDifficulty !== 1) {
              deretStdBad++;
              errors++;
            }
            if (diff === "hots" && q.rawDifficulty !== 3) {
              deretHotsBad++;
              errors++;
            }
          }

          if (!q.prompt || q.prompt.trim().length < 4) {
            console.error(`[FAIL] Empty prompt in ${t.id}/${diff}`);
            errors++;
          }
          if (q.options.length !== 4) {
            console.error(`[FAIL] ${t.id}/${diff} has ${q.options.length} options (expected 4)`);
            errors++;
          }
          const labels = new Set(q.options.map((o) => o.label));
          if (labels.size !== 4) {
            console.error(`[FAIL] Duplicate options in ${t.id}/${diff}:`, q.options);
            errors++;
          }
          const keys = q.options.map((o) => o.key).join(",");
          if (keys !== "A,B,C,D") {
            console.error(`[FAIL] Unexpected keys "${keys}" in ${t.id}/${diff}`);
            errors++;
          }
          if (!["A", "B", "C", "D"].includes(q.correctKey)) {
            console.error(`[FAIL] Invalid correctKey "${q.correctKey}" in ${t.id}/${diff}`);
            errors++;
          }
          const allText = `${q.prompt} ${q.options.map((o) => o.label).join(" ")} ${q.explanation}`;
          if (badPattern.test(allText)) {
            console.error(`[FAIL] Bad value in ${t.id}/${diff}: ${allText.slice(0, 180)}`);
            errors++;
          }
        }
      }
      stats[`${t.id}/${diff}`] = `${uniquePrompts.size}/${runs * 5}`;
      avgLen[t.id][diff] = Math.round(lenSum / Math.max(1, count));
    }
  }

  // Zero overlap audit between Standard and HOTS across all 8 specific topics
  const auditRows = [];
  for (const t of DUEL_TOPICS) {
    if (t.id === "campuran") continue;
    const stdSet = templateSets[t.id].standard;
    const hotsSet = templateSets[t.id].hots;
    const overlap = [...stdSet].filter((id) => hotsSet.has(id));
    if (overlap.length > 0) {
      console.error(`[FAIL] Overlap detected in ${t.id}: ${overlap.join(", ")}`);
      errors++;
    }
    auditRows.push({
      topic: t.id,
      stdTpls: stdSet.size,
      hotsTpls: hotsSet.size,
      overlap: overlap.length,
      stdLen: avgLen[t.id].standard,
      hotsLen: avgLen[t.id].hots,
      stdUniq: stats[`${t.id}/standard`],
      hotsUniq: stats[`${t.id}/hots`],
    });
  }

  // Determinism check for Lawan Teman seeded mode across all topics & both difficulties
  for (const t of DUEL_TOPICS) {
    for (const diff of difficulties) {
      const a = generateDuelQuestions(t.id, diff, 5, 123456);
      const b = generateDuelQuestions(t.id, diff, 5, 123456);
      const same = a.every(
        (q, i) =>
          q.prompt === b[i].prompt &&
          q.correctKey === b[i].correctKey &&
          JSON.stringify(q.options) === JSON.stringify(b[i].options)
      );
      if (!same) {
        console.error(`[FAIL] Seeded determinism failed for "${t.id}/${diff}"`);
        errors++;
      }
    }
  }

  console.log("=== HASIL STRESS-TEST & AUDIT STANDARD vs HOTS ===");
  console.log(`Total soal diuji        : ${totalQuestions}`);
  console.log(`Total error             : ${errors}`);
  console.log(`Deret Standard != diff1 : ${deretStdBad}`);
  console.log(`Deret HOTS != diff3     : ${deretHotsBad}`);
  console.log("");
  console.log(
    "Topik".padEnd(15) +
      "Std tpl".padEnd(9) +
      "HOTS tpl".padEnd(10) +
      "Overlap".padEnd(9) +
      "Std len".padEnd(9) +
      "HOTS len".padEnd(10) +
      "Std unik".padEnd(12) +
      "HOTS unik"
  );
  console.log("-".repeat(86));
  for (const r of auditRows) {
    console.log(
      r.topic.padEnd(15) +
        String(r.stdTpls).padEnd(9) +
        String(r.hotsTpls).padEnd(10) +
        String(r.overlap).padEnd(9) +
        `${r.stdLen}ch`.padEnd(9) +
        `${r.hotsLen}ch`.padEnd(10) +
        r.stdUniq.padEnd(12) +
        r.hotsUniq
    );
  }

  if (errors > 0) {
    process.exitCode = 1;
  }
} finally {
  try {
    unlinkSync(tempOut);
  } catch {
    // ignore cleanup errors
  }
}
