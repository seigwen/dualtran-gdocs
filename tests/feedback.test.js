/**
 * Feedback-channel gate (FEEDBACK SPEC 1.0.0, rules F1–F4).
 *
 * Apps Script has no shell API: the sidebar paints two plain anchors whose href
 * `Feedback.gs` builds server-side. This file evaluates that exact file, drives
 * the real sidebar script through the shared DOM harness and then applies the
 * shared validator (negative controls first).
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { createPanelDom, loadSidebar } from "../scripts/conformance/payload.mjs";

const ROOT = new URL("..", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("package.json", ROOT), "utf8"));
const feedbackSandbox = {};
vm.createContext(feedbackSandbox);
new vm.Script(readFileSync(new URL("Feedback.gs", ROOT), "utf8")).runInContext(feedbackSandbox);
const i18nSandbox = {};
vm.createContext(i18nSandbox);
new vm.Script(readFileSync(new URL("I18N.gs", ROOT), "utf8")).runInContext(i18nSandbox);
const html = readFileSync(new URL("Sidebar.html", ROOT), "utf8");

const KEYS = ["btnFeedback", "feedbackIntro", "feedbackOpenIssue", "feedbackSendEmail"];
const LOCALES = i18nSandbox.DUALTRAN_I18N;
const INFO = { version: pkg.version, platform: "Google Docs (web)" };
const IDS = ["engine", "target", "provider", "model", "reasoning", "endpoint", "apiKey", "run", "status", "ai-fields", "endpoint-hint", "panel-title", "feedback", "feedbackIssue", "feedbackEmail"];

function fixture(feedback) {
  return {
    settings: { engine: "google", target: "zh-CN", provider: "", model: "", reasoning: "lowest", endpoint: "", apiKey: "" },
    locale: "en",
    ui: {
      title: "DualTran Translate",
      target: "Target language",
      provider: "Provider",
      model: "Model",
      endpoint: "API base URL",
      reasoning: "Reasoning effort",
      apiKey: "API key",
      engine: "Engine",
      engineGoogle: "Google Translate (no key)",
      engineAi: "AI endpoint (your key)",
      translate: "Translate selection",
      endpointHint: "Must start with http:// or https://",
      providerRequiredForModel: "Select a provider first",
      providerRequiredError: "Choose a provider",
      feedbackIntro: "Found a bug?",
      btnFeedback: "Report a problem",
    },
    languages: [{ value: "zh-CN", label: "Chinese (Simplified) (zh-CN)" }],
    providers: [],
    modelsByProvider: {},
    reasoningByProvider: {},
    feedback,
  };
}

describe("feedback destinations (F2)", () => {
  it("builds this repository's pre-filled issue form", () => {
    const url = new URL(feedbackSandbox.DUALTranFeedbackIssueUrl(INFO));
    expect(`${url.origin}${url.pathname}`).toBe(`https://github.com/${feedbackSandbox.DUALTRAN_FEEDBACK_REPO}/issues/new`);
    const body = url.searchParams.get("body") || "";
    expect(url.searchParams.get("title")).toContain("Google Docs");
    expect(body).toContain("Google Docs");
    expect(body).toContain(pkg.version);
    expect(body).toMatch(/platform/i);
    expect(feedbackSandbox.DUALTranFeedbackIssueUrl(INFO).length).toBeLessThanOrEqual(1800);
  });

  it("offers the no-account mailto fallback", () => {
    const url = new URL(feedbackSandbox.DUALTranFeedbackMailtoUrl(INFO));
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe(feedbackSandbox.DUALTRAN_FEEDBACK_EMAIL);
    expect(url.searchParams.get("subject")).toContain(pkg.version);
    expect(url.searchParams.get("body")).toContain("Google Docs");
  });

  it("never carries a key or an endpoint", () => {
    for (const needle of ["apiKey", "api_key", "Bearer ", "sk-live-abcdef123456"]) {
      expect(feedbackSandbox.DUALTranFeedbackIssueUrl(INFO)).not.toContain(needle);
      expect(feedbackSandbox.DUALTranFeedbackMailtoUrl(INFO)).not.toContain(needle);
    }
    expect(feedbackSandbox.DUALTranFeedbackDiagnostics({ ...INFO, platform: "Linux sk-live-abcdef123456" })).not.toMatch(/https?:\/\//);
  });

  it("keeps the stamped version equal to package.json", () => {
    expect(feedbackSandbox.DUALTRAN_FEEDBACK_VERSION).toBe(pkg.version);
  });
});

describe("feedback entry in the real sidebar (F1)", () => {
  it("ships the block and paints both hrefs", () => {
    expect(html).toMatch(/id="feedback"[^>]*>/);
    expect(html).toMatch(/id="feedbackIssue"[^>]*data-i18n="btnFeedback"[^>]*target="_blank"/);
    expect(html).toMatch(/id="feedbackEmail"[^>]*>seigwen@gmail\.com</);

    const links = feedbackSandbox.DUALTranFeedbackLinks();
    const dom = createPanelDom(IDS);
    const sidebar = loadSidebar({ document: dom.document, t: (key) => key });
    sidebar.renderPanel(fixture(links));
    expect(dom.elements.get("feedbackIssue").href).toBe(links.issueUrl);
    expect(dom.elements.get("feedbackEmail").href).toBe(links.mailtoUrl);
  });
});

describe("feedback i18n (F3)", () => {
  it("ships every key in all 38 locales, translated outside zh/ja", () => {
    expect(i18nSandbox.DUALTRAN_I18N_LOCALES).toHaveLength(38);
    for (const code of i18nSandbox.DUALTRAN_I18N_LOCALES) {
      const messages = LOCALES[code];
      for (const key of KEYS) expect(typeof messages[key] === "string" && messages[key].trim().length > 0, `${code}:${key}`).toBe(true);
      if (!/^zh|^ja/.test(code)) {
        expect(KEYS.map((key) => messages[key]).join(" "), code).not.toMatch(/[\u4e00-\u9fff]/);
      }
    }
    expect(LOCALES.zh_CN.btnFeedback).toBe("反馈问题");
  });
});

describe("feedback gate", () => {
  it("caught all negative controls before validating the payload", async () => {
    const kit = await import("../scripts/feedback/validate.mjs");
    expect(kit.feedbackSelfTest()).toBe(6);
    const links = feedbackSandbox.DUALTranFeedbackLinks();
    const payload = {
      spec: kit.FEEDBACK_SPEC_VERSION,
      host: "dualtran-gdocs",
      displayName: "Google Docs",
      repo: feedbackSandbox.DUALTRAN_FEEDBACK_REPO,
      email: feedbackSandbox.DUALTRAN_FEEDBACK_EMAIL,
      version: pkg.version,
      entries: [{ kind: "panel", label: LOCALES.en.btnFeedback, labelKey: "btnFeedback", actions: 2 }],
      destinations: { issue: links.issueUrl, mailto: links.mailtoUrl },
      i18n: {
        localeCount: i18nSandbox.DUALTRAN_I18N_LOCALES.length,
        keys: KEYS,
        missing: i18nSandbox.DUALTRAN_I18N_LOCALES.filter((code) => KEYS.some((key) => !LOCALES[code][key])),
      },
      platformLimits: [],
      silent: false,
    };
    expect(kit.validateFeedback(payload)).toMatchObject({ host: "dualtran-gdocs", entries: 1, locales: 38 });
  });
});
