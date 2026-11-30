import generated from "./content.generated.json" with { type: "json" };
import type {
  AttributeCode,
  Capability,
  Criterion,
  FormCode,
  TaskSnapshot,
} from "../types";

export const REGISTRY = "HLS-PILOT-1.1";
export const CONTENT_VERSION = "0.1.0";
export const APP_VERSION = "0.1.0";
export const ACTIVE_CODES = [
  "PHY-01",
  "COG-01",
  "KNO-01",
  "SKL-02",
  "EMT-02",
  "SOC-03",
  "FIN-01",
  "EXE-03",
] as const;
export const attributes: {
  code: AttributeCode;
  name: string;
  short: string;
  description: string;
  icon: string;
}[] = [
  {
    code: "PHY",
    name: "Physical Capacity",
    short: "Move with care",
    description:
      "Useful movement, familiar supports, and safe choices. Not appearance.",
    icon: "Activity",
  },
  {
    code: "COG",
    name: "Cognitive Capability",
    short: "Think it through",
    description: "Reason, learn, check assumptions, and change your approach.",
    icon: "Brain",
  },
  {
    code: "KNO",
    name: "Knowledge",
    short: "Make sense of things",
    description: "Understand and apply information within a clear scope.",
    icon: "BookOpen",
  },
  {
    code: "SKL",
    name: "Practical Skills",
    short: "Make something useful",
    description: "Turn understanding into a clear, practical output.",
    icon: "Wrench",
  },
  {
    code: "EMT",
    name: "Emotional Skills",
    short: "Respond with flexibility",
    description:
      "Explore safe coping choices. No feelings or diagnoses are scored.",
    icon: "Heart",
  },
  {
    code: "SOC",
    name: "Social Capability",
    short: "Connect respectfully",
    description:
      "Communicate, cooperate, and respect boundaries. Not popularity.",
    icon: "MessagesSquare",
  },
  {
    code: "FIN",
    name: "Financial Capability",
    short: "Plan with perspective",
    description:
      "Practise fictional money decisions. Capability is not wealth.",
    icon: "Wallet",
  },
  {
    code: "EXE",
    name: "Execution and Self-Management",
    short: "Bring it to completion",
    description: "Make progress, check quality, and adapt sustainably.",
    icon: "Route",
  },
];
export interface Family {
  code: string;
  ref: string;
  title: string;
  version: string;
  rubricId: string;
  rubricVersion: string;
  estimate: string;
  scope: string;
  safety: string;
  practiceFocus: string;
  boundaries: string;
  criteria: Criterion[];
  extension: string;
  feedback: string;
  forms: Record<
    "A" | "B",
    { id: string; title: string; prompt: string; answer: string }
  >;
  practice: {
    id: string;
    title: string;
    prompt: string;
    answer: string;
    criteria: Criterion[];
  };
  application: {
    id: string;
    title: string;
    prompt: string;
    criteria: Criterion[];
  };
}
export const capabilities = generated.capabilities as Capability[];
export const families = generated.families as Family[];
export const sourceSha256 = generated.sourceSha256;
export const capabilityByRef = (ref: string | null) =>
  capabilities.find((c) => c.ref === ref);
export const capabilityByCode = (code: string) =>
  capabilities.find((c) => c.code === code);
export const familyByCode = (code: string) =>
  families.find((f) => f.code === code);
export const attributeByCode = (code: string) =>
  attributes.find((a) => a.code === code);

export function getTask(code: string, form: FormCode): TaskSnapshot {
  const family = familyByCode(code);
  if (!family || !ACTIVE_CODES.some((c) => c === code))
    throw new Error("This capability is not in the demo assessment pack.");
  const check = form === "A" || form === "B";
  const activity = check
    ? family.forms[form]
    : form === "P"
      ? family.practice
      : family.application;
  return structuredClone({
    capabilityRef: family.ref,
    code,
    taskId: activity.id,
    taskVersion: family.version,
    rubricId: family.rubricId,
    rubricVersion: family.rubricVersion,
    registryVersion: REGISTRY,
    sourceSha256,
    kind: check ? "check" : form === "P" ? "practice" : "application",
    form,
    title: activity.title,
    prompt: activity.prompt,
    answer:
      "answer" in activity
        ? activity.answer +
          (check && (code === "KNO-01" || code === "FIN-01")
            ? `\n\n**Published extension detail (after preserving your response)**\n\n${family.extension}`
            : "")
        : "",
    criteria: check
      ? family.criteria
      : "criteria" in activity
        ? activity.criteria
        : [],
    extension: check
      ? code === "KNO-01"
        ? family.extension.split(" In A,")[0]
        : code === "FIN-01"
          ? family.extension.split(", such as")[0] + "."
          : family.extension
      : "",
    scope:
      code === "PHY-01" && form === "P"
        ? "Non-exertional safety planning only. Not movement performance, strength, or physical ability."
        : family.scope,
    safety: family.safety,
    estimate: family.estimate,
    practiceFocus: family.practiceFocus,
  });
}
