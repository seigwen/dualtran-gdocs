/**
 * Feedback channel (FEEDBACK SPEC 1.0.0, rules F1–F4) — server-side builders.
 *
 * Apps Script has no shell API, so the sidebar renders two plain anchors whose
 * href these functions produce. Nothing is sent anywhere until the user clicks;
 * the destination is a GitHub form or an email draft they can edit or delete.
 *
 * Red line (asserted negatively in tests/feedback.test.js): the artifacts NEVER
 * carry an API key, an endpoint, document text or the document URL. Only the
 * host, the add-on version and the platform reach the form.
 */
var DUALTRAN_FEEDBACK_REPO = "seigwen/dualtran-gdocs";
var DUALTRAN_FEEDBACK_EMAIL = "seigwen@gmail.com";
var DUALTRAN_FEEDBACK_HOST = "Google Docs";
/**
 * Kept equal to package.json version. There is no runtime API for the add-on
 * version in Apps Script; tests/feedback.test.js fails when the two drift.
 */
var DUALTRAN_FEEDBACK_VERSION = "1.0.0";

var DUALTRAN_FEEDBACK_MAX_URL = 1800;

function DUALTranFeedbackClamp(value, max) {
  var text = String(value === undefined || value === null ? "" : value);
  return text.length > max ? text.slice(0, max) : text;
}

/** The diagnostics block the user sees in the form / email body. */
function DUALTranFeedbackDiagnostics(info) {
  var host = info && info.hostVersion ? DUALTRAN_FEEDBACK_HOST + " " + info.hostVersion : DUALTRAN_FEEDBACK_HOST;
  var version = info && info.version ? info.version : DUALTRAN_FEEDBACK_VERSION;
  return [
    "### What happened",
    "<!-- Describe the problem here -->",
    "",
    "### Diagnostics",
    "- Host: " + DUALTranFeedbackClamp(host, 120),
    "- DualTran: " + DUALTranFeedbackClamp(version, 40),
    "- Platform: " + DUALTranFeedbackClamp((info && info.platform) || "Google Docs (web)", 120),
  ].join("\n");
}

function DUALTranFeedbackFit(url) {
  if (url.length <= DUALTRAN_FEEDBACK_MAX_URL) return url;
  var marker = "%0A%0A### Diagnostics";
  var cut = url.lastIndexOf(marker);
  return cut > 0 ? url.slice(0, cut) : url.slice(0, DUALTRAN_FEEDBACK_MAX_URL);
}

/** Pre-filled GitHub issue form for this add-on's repository. */
function DUALTranFeedbackIssueUrl(info) {
  var title = "[" + DUALTRAN_FEEDBACK_HOST + "] Bug report";
  var body = DUALTranFeedbackDiagnostics(info);
  return DUALTranFeedbackFit(
    "https://github.com/" +
      DUALTRAN_FEEDBACK_REPO +
      "/issues/new?title=" +
      encodeURIComponent(title) +
      "&body=" +
      encodeURIComponent(body)
  );
}

/** No-GitHub-account fallback: a pre-filled email draft. */
function DUALTranFeedbackMailtoUrl(info) {
  var version = (info && info.version) || DUALTRAN_FEEDBACK_VERSION;
  var subject = "[DualTran for " + DUALTRAN_FEEDBACK_HOST + " " + version + "] Feedback";
  var body = DUALTranFeedbackDiagnostics(info);
  return DUALTranFeedbackFit(
    "mailto:" + DUALTRAN_FEEDBACK_EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body)
  );
}

/** The two destinations `getPanelData()` hands the sidebar. */
function DUALTranFeedbackLinks() {
  var info = { version: DUALTRAN_FEEDBACK_VERSION, platform: "Google Docs (web)" };
  return {
    version: DUALTRAN_FEEDBACK_VERSION,
    issueUrl: DUALTranFeedbackIssueUrl(info),
    mailtoUrl: DUALTranFeedbackMailtoUrl(info),
  };
}
