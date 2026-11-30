import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const pack = await readFile(
  path.join(root, "sources/Runnable-Content-Pack-0.1.0.md"),
  "utf8",
);
const catalogueSource = await readFile(
  path.join(root, "sources/HLS-v1.1-catalogue.txt"),
  "utf8",
);
const active = [
  "PHY-01",
  "COG-01",
  "KNO-01",
  "SKL-02",
  "EMT-02",
  "SOC-03",
  "FIN-01",
  "EXE-03",
];
const register = catalogueSource
  .slice(
    catalogueSource.indexOf("PHY: PHY-01"),
    catalogueSource.indexOf("3.  COMMON ASSESSMENT RUBRIC"),
  )
  .replace(/\s+/g, " ")
  .replace(/(?:PHY|COG|KNO|SKL|EMT|SOC|FIN|EXE): /g, "")
  .trim();
const pattern =
  /((?:PHY|COG|KNO|SKL|EMT|SOC|FIN|EXE)-\d{2}) (.*?) — (.*?)(?= (?:PHY|COG|KNO|SKL|EMT|SOC|FIN|EXE)-\d{2} |$)/g;
const capabilities = [...register.matchAll(pattern)].map((m) => ({
  code: m[1],
  ref: `HLS-PILOT-1.1/${m[1]}`,
  attribute: m[1].slice(0, 3),
  name: m[2].trim(),
  definition: m[3].trim(),
  playable: active.includes(m[1]),
}));
if (
  capabilities.length !== 24 ||
  new Set(capabilities.map((c) => c.code)).size !== 24
)
  throw new Error("Expected the exact 24-capability v1.1 register.");

const scopes = {
  PHY: "Self-reported setup and one familiar light-object movement only. Not observed movement, a strength test, or comprehensive physical ability.",
  COG: "Written reasoning about the supplied constraints only. Not intelligence, diagnosis, or a speed test.",
  KNO: "Practical arithmetic in the published fictional examples with permitted tools. Not all knowledge or unaided mental arithmetic.",
  SKL: "A written request using supplied fictional facts. Nothing is sent. Not a judgment of accent, fluency, or personal style.",
  EMT: "Strategy selection in fictional ordinary stress only. Not mental health, real-world regulation, or therapy.",
  SOC: "A fictional written boundary response only. Not a relationship rating or proof of real-world interaction.",
  FIN: "Planning with fictional resources and dates only. Not wealth, personal financial advice, or a financial outcome guarantee.",
  EXE: "One small low-risk output and its check. Not general discipline, constant productivity, or long-term consistency.",
};
const safety = {
  PHY: "Optional: only an action already familiar and comfortable. Use your usual stable position and support. No new movement, added load, stretching, balance, speed, or repetitions for HLS. If unsuitable, uncomfortable, uncertain, or stopped for safety, leave movement unassessed. Stop for pain, faintness, chest pain, severe unusual breathlessness, sudden weakness, or other concerning symptoms and seek appropriate help. No repeat is needed; no medical history is requested.",
  COG: "All travel and deadlines are fictional. No timer, real errands, or deadline pressure. Notes, a timeline, calculator, extra time, and ordinary access tools are allowed.",
  KNO: "Fictional credits only. Calculator and ordinary access tools are allowed. No actual purchase, borrowing, speed requirement, or mental-arithmetic claim.",
  SKL: "Do not send anything or include real identifiers, passwords, or another person’s private content. Strongest usable language and ordinary access/writing aids are allowed. Directness is acceptable; no polished formality is required.",
  EMT: "Fictional scenarios; no private history, diagnosis, distress rating, or disclosure is needed. No emotion is graded. Skip or stop if uncomfortable. Do not induce stress, suppress feelings, sacrifice rest, or use HLS instead of appropriate human support.",
  SOC: "Fictional writing only. No real confrontation, contact, recording, apology, or private disclosure required. Respect refusal. Never send a message into an unsafe or coercive situation to complete HLS.",
  FIN: "Keep all figures fictional. Never enter actual income, balances, debts, statements, credentials, or third-party information. No real transactions, borrowing, account linking, or financial advice.",
  EXE: "Choose a small low-risk output. No purchases, other people’s permission, hazardous activity, coding requirement, sleep loss, or extra work just for HLS. A responsible pause is allowed; do not invent a completed action.",
};
const practiceCriteria = {
  PHY: [
    "Identifies two safer changes to the fictional setup.",
    "Keeps this as non-exertional planning, not movement evidence.",
  ],
  COG: [
    "Places preparation, the fixed call, and submission without overlap.",
    "Checks the dependency, finish deadline, and remaining time.",
  ],
  KNO: [
    "Works through goods, discount, fee, and budget in order.",
    "Adds the fixed fee after discount and checks the conclusion.",
  ],
  SKL: [
    "Identifies the blank export preview and retained local copy.",
    "Makes a clear request without deleting the copy or inventing facts.",
  ],
  EMT: [
    "Chooses a plausible safe response.",
    "States a limit and a safe backup without requiring completion or a particular feeling.",
  ],
  SOC: [
    "Clearly states the unavailability.",
    "Offers an alternative or safe end without coercion and allows refusal.",
  ],
  FIN: [
    "Includes the irregular cost and identifies the shortfall.",
    "Preserves protected costs and makes a non-negative flexible adjustment.",
  ],
  EXE: [
    "Defines a specific completion condition.",
    "Identifies an actual check and honest draft/status rather than inventing completed work.",
  ],
};
const applicationCriteria = {
  PHY: [
    "Kept any setup choice ordinary, low-risk, and within familiar activity.",
    "Recorded optional usefulness, not a broader physical-ability claim.",
  ],
  COG: [
    "Used three actions and one genuine constraint for a low-risk project.",
    "Compared the plan with what happened while recording external context fairly.",
  ],
  KNO: [
    "Made terms and figures explicit; an unchecked new key remains practice only.",
    "Checked the method without assuming automatic assessment.",
  ],
  SKL: [
    "Checked issue, facts, request, and constraints.",
    "Kept identifying/third-party details out; sending was not required.",
  ],
  EMT: [
    "Kept the note to helpful/unsure/not helpful and an optional adjustment.",
    "No private emotional narrative or proof of real-world regulation was required.",
  ],
  SOC: [
    "Used a fictional or ordinary low-risk draft without forced confrontation.",
    "Respected limits and did not collect private messages as proof.",
  ],
  FIN: [
    "Kept figures fictional and any actual personal budget outside HLS.",
    "Recorded a non-sensitive lesson, not wealth or an outcome guarantee.",
  ],
  EXE: [
    "Used the brief/check pattern on a meaningful bounded output.",
    "Reviewed usefulness rather than creating extra work solely for HLS.",
  ],
};
const practiceFocus = {
  PHY: "Plan a safer fictional setup without performing a movement.",
  COG: "Make the constraints visible with timeline blocks.",
  KNO: "Keep goods, discount, fixed fee, and budget checks separate.",
  SKL: "Give the reader the issue, facts, and a specific request.",
  EMT: "Connect a safe choice to its limits and a backup.",
  SOC: "State or respect a boundary without requiring agreement.",
  FIN: "Include irregular costs before choosing an adjustment.",
  EXE: "Define done and record a check that actually happened.",
};
function subsections(text) {
  const headings = [...text.matchAll(/^### (.+)$/gm)];
  return headings.map((m, i) => ({
    title: m[1],
    body: text
      .slice(m.index + m[0].length, headings[i + 1]?.index ?? text.length)
      .replace(/\n---\s*$/, "")
      .trim(),
  }));
}
function splitInline(body) {
  const paragraphs = body.split(/\n\n/);
  const extensions = paragraphs.filter((p) =>
    /^Extension (update|follow-up):/.test(p),
  );
  const rest = paragraphs.filter((p) => !extensions.includes(p)).join("\n\n");
  const pos = rest.search(
    /(?:^|\n)\*\*(?:Key [AB]:|Reference [AB]:|Example [AB][^*]*:)\*\*/m,
  );
  return pos < 0
    ? { prompt: rest, answer: "", extensions }
    : {
        prompt: rest.slice(0, pos).trim(),
        answer: rest.slice(pos).trim(),
        extensions,
      };
}
function splitPractice(body) {
  const match = /\*\*Key:\*\*|\bReference(?: answers)?:|\bExample:/.exec(body);
  return match
    ? {
        prompt: body.slice(0, match.index).trim(),
        answer: body.slice(match.index).trim(),
      }
    : { prompt: body, answer: "" };
}
const familyHeadings = [
  ...pack.matchAll(/^## \d+\. ([A-Z]{3}-\d{2}) — (.+)$/gm),
];
const families = familyHeadings.map((m, i) => {
  const code = m[1],
    attr = code.slice(0, 3);
  const text = pack
    .slice(
      m.index + m[0].length,
      familyHeadings[i + 1]?.index ??
        pack.indexOf("## Prepared fictional walkthrough records"),
    )
    .trim();
  const sections = subsections(text);
  const section = (prefix) => sections.find((s) => s.title.startsWith(prefix));
  const essential = section("Essential criteria");
  const criteria = [
    ...(essential?.body ?? "").matchAll(/^- (C\d+): (.+)$/gm),
  ].map((c) => ({ id: c[1], text: c[2] }));
  const extension =
    essential?.body.match(/\*\*Strong extension:\*\* ([\s\S]*)/)?.[1].trim() ??
    "";
  const forms = {};
  for (const form of ["A", "B"]) {
    const s = section(`Form ${form}`);
    if (!s) throw new Error(`Missing ${code} ${form}`);
    const split = splitInline(s.body);
    let prompt = split.prompt;
    const explicitKey =
      section(`Answer key ${form}`) ?? section(`Reference ${form}`);
    let answer = explicitKey?.body ?? split.answer;
    if (code === "PHY-01")
      answer = section("Reference record and feedback")?.body ?? "";
    if (code === "COG-01" && form === "B") {
      const shared = section("Form A")
        .body.replace("**09:40**", "**09:30**")
        .replace(
          "Produce a timeline, check all constraints, and identify any spare time.",
          "",
        )
        .trim();
      prompt = `${shared}\n\n**Changed-case question:**\n\n${prompt}`;
    }
    if (code === "PHY-01" && form === "B")
      prompt = `${section("Form A").body.split("\n\n")[0]}\n\n${prompt}`;
    if (code === "KNO-01" && form === "B")
      prompt = prompt.replace(
        "Answer the same questions.",
        "Find the goods subtotal, discount, final cost, and remaining budget or shortfall. Show one check and state whether it fits the fictional budget.",
      );
    if (split.extensions.length)
      prompt += `\n\n**Optional extension**\n\n${split.extensions.join("\n\n")}`;
    if (!answer) throw new Error(`Missing key/example for ${code} ${form}`);
    forms[form] = {
      id: `D-${code.replace("-", "")}-${form}`,
      title: s.title.replace(/^Form [AB] — /, "").replace(/^Form [AB]$/, m[2]),
      prompt,
      answer,
    };
  }
  const p = section("Practice P");
  const practice = splitPractice(p?.body ?? "");
  if (
    !criteria.length ||
    !practice.prompt ||
    !practice.answer ||
    !section("Follow-up application")
  )
    throw new Error(`Incomplete family ${code}`);
  return {
    code,
    ref: `HLS-PILOT-1.1/${code}`,
    title: m[2],
    version: "0.1.0",
    rubricId: `R-${code.replace("-", "")}`,
    rubricVersion: "0.1.0",
    estimate:
      text.match(
        /\*\*(?:Estimate\/tools|Estimated burden):\*\*\s*([^\n]+)/,
      )?.[1] ?? "",
    scope: scopes[attr],
    safety: safety[attr],
    practiceFocus: practiceFocus[attr],
    boundaries: section("Claim and boundaries")?.body ?? "",
    criteria,
    extension,
    forms,
    feedback:
      section("Feedback examples")?.body ??
      section("Reference record and feedback")?.body ??
      "",
    practice: {
      id: `D-${code.replace("-", "")}-P`,
      title: p.title
        .replace(/^Practice P — /, "")
        .replace(/^Practice P$/, `Targeted ${attr} practice`),
      ...practice,
      criteria: practiceCriteria[attr].map((text, i) => ({
        id: `P${i + 1}`,
        text,
      })),
    },
    application: {
      id: `D-${code.replace("-", "")}-APP`,
      title: "Apply to something useful",
      prompt: section("Follow-up application").body,
      criteria: applicationCriteria[attr].map((text, i) => ({
        id: `AP${i + 1}`,
        text,
      })),
    },
  };
});
if (families.length !== 8 || families.some((f) => !active.includes(f.code)))
  throw new Error("Expected exactly eight published families.");
const result = {
  registryVersion: "HLS-PILOT-1.1",
  packVersion: "0.1.0",
  sourceSha256: createHash("sha256").update(pack).digest("hex"),
  capabilities,
  families,
};
await writeFile(
  path.join(root, "src/data/content.generated.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  `Extracted ${capabilities.length} exact catalogue entries, ${families.length * 2} check forms, and ${families.length} practices from the supplied sources.`,
);
