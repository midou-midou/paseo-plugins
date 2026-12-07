import { Platform } from "react-native";

// This plugin typechecks without the DOM library. Declare only the minimal DOM surface used here.
interface DomRectLike {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface ComputedStyleLike {
  display: string;
  visibility: string;
  opacity: string;
  color: string;
}

interface DomStyleLike {
  cssText: string;
  color: string;
}

interface DomElementLike {
  readonly tagName: string;
  readonly isConnected: boolean;
  readonly parentElement: DomElementLike | null;
  readonly previousElementSibling: DomElementLike | null;
  readonly nextElementSibling: DomElementLike | null;
  readonly isContentEditable?: boolean;
  readonly disabled?: boolean;
  readonly value?: string;
  textContent: string | null;
  readonly style: DomStyleLike;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  hasAttribute(name: string): boolean;
  closest(selector: string): DomElementLike | null;
  contains(other: DomElementLike | null): boolean;
  querySelector(selector: string): DomElementLike | null;
  querySelectorAll(selector: string): ArrayLike<DomElementLike>;
  getBoundingClientRect(): DomRectLike;
  insertAdjacentElement(position: "beforebegin" | "afterbegin" | "beforeend" | "afterend", element: DomElementLike): DomElementLike | null;
  appendChild(child: DomElementLike): DomElementLike;
  remove(): void;
  click(): void;
}

interface DomKeyboardEventLike {
  readonly key: string;
  readonly keyCode?: number;
  readonly repeat: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly isComposing?: boolean;
  readonly defaultPrevented: boolean;
  readonly target: unknown;
  preventDefault(): void;
  stopPropagation(): void;
  stopImmediatePropagation?(): void;
}

interface DomEventLike {
  readonly target: unknown;
}

interface DomDocumentLike {
  readonly visibilityState: string;
  readonly activeElement: DomElementLike | null;
  readonly body: DomElementLike | null;
  readonly documentElement: DomElementLike | null;
  createElement(tagName: string): DomElementLike;
  createTextNode(data: string): unknown;
  querySelector(selector: string): DomElementLike | null;
  querySelectorAll(selector: string): ArrayLike<DomElementLike>;
}

interface DomMutationRecordLike {
  readonly target: unknown;
  readonly addedNodes: ArrayLike<unknown>;
  readonly removedNodes: ArrayLike<unknown>;
}

interface DomMutationObserverLike {
  observe(
    target: DomElementLike,
    options: {
      childList?: boolean;
      subtree?: boolean;
      attributes?: boolean;
      attributeFilter?: string[];
    },
  ): void;
  disconnect(): void;
}

type DomMutationObserverConstructor = new (
  callback: (records: DomMutationRecordLike[]) => void,
) => DomMutationObserverLike;

interface DomWindowLike {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly MutationObserver?: DomMutationObserverConstructor;
  getComputedStyle(element: DomElementLike): ComputedStyleLike;
  addEventListener(
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | { capture?: boolean; passive?: boolean },
  ): void;
  removeEventListener(
    type: string,
    listener: (event: unknown) => void,
    options?: boolean | { capture?: boolean },
  ): void;
}

declare const window: DomWindowLike | undefined;
declare const document: DomDocumentLike | undefined;

const APPROVE_COOLDOWN_MS = 350;
const IME_END_GRACE_MS = 60;
const HINT_SYNC_DELAY_MS = 32;
const HINT_ATTR = "data-paseo-enter-to-approve-hint";

const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radio",
  "switch",
  "tab",
]);

const SINGLE_ALLOW_ID_RE = /^(?:allow[-_]?once|approve[-_]?once|accept[-_]?once|permit[-_]?once)$/;
const STANDARD_ALLOW_ID_RE = /^(?:accept|implement|allow|approve|proceed|confirm|yes|allow[-_]?session)$/;
const SINGLE_ALLOW_LABEL_RE = /^(?:allow once|approve once|accept once|允许一次|仅本次允许|本次允许)$/i;
const STANDARD_ALLOW_LABEL_RE =
  /^(?:allow|approve|accept|implement|proceed|confirm|yes|允许|同意|批准|接受|确认|执行)$/i;
const FALLBACK_ALLOW_LABEL_RE = /^(?:allow|approve|accept|implement|允许|同意|批准)/i;

function isDomElement(value: unknown): value is DomElementLike {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { tagName?: unknown }).tagName === "string" &&
    typeof (value as { closest?: unknown }).closest === "function" &&
    typeof (value as { getBoundingClientRect?: unknown }).getBoundingClientRect === "function"
  );
}

function asElementFromTarget(target: unknown): DomElementLike | null {
  if (isDomElement(target)) return target;
  if (typeof target === "object" && target !== null) {
    const parent = (target as { parentElement?: unknown }).parentElement;
    if (isDomElement(parent)) return parent;
  }
  return null;
}

function isDisabledControl(element: DomElementLike): boolean {
  if (element.disabled === true) return true;
  if (element.getAttribute("aria-disabled") === "true") return true;
  if (element.hasAttribute("disabled")) return true;
  return false;
}

function isElementVisible(element: DomElementLike, requireInViewport = true): boolean {
  if (!window || !document || !element.isConnected) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  if (
    requireInViewport &&
    (rect.bottom <= 0 ||
      rect.right <= 0 ||
      rect.top >= window.innerHeight ||
      rect.left >= window.innerWidth)
  ) {
    return false;
  }

  let current: DomElementLike | null = element;
  while (current) {
    if (
      current.getAttribute("aria-hidden") === "true" ||
      current.hasAttribute("inert") ||
      current.hasAttribute("hidden")
    ) {
      return false;
    }
    const style = window.getComputedStyle(current);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse" ||
      Number.parseFloat(style.opacity) === 0
    ) {
      return false;
    }
    current = current.parentElement;
  }

  return true;
}

function hasOpenDomPopover(): boolean {
  if (!document) return false;
  try {
    return document.querySelector(":popover-open") !== null;
  } catch {
    return false;
  }
}

function hasBlockingOverlay(targetButton: DomElementLike): boolean {
  if (!document) return false;
  if (hasOpenDomPopover()) return true;

  const commandCenterNodes = document.querySelectorAll(
    "[data-testid='command-center-panel'], [data-testid='command-center-input']",
  );
  for (let i = 0; i < commandCenterNodes.length; i += 1) {
    const node = commandCenterNodes[i];
    if (node && isElementVisible(node)) return true;
  }

  const overlayNodes = document.querySelectorAll(
    "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']",
  );
  for (let i = 0; i < overlayNodes.length; i += 1) {
    const overlay = overlayNodes[i];
    if (!overlay || !isElementVisible(overlay)) continue;
    if (!overlay.contains(targetButton)) {
      return true;
    }
  }

  return false;
}

function isComposerEmptyAndAttachmentFree(
  messageInputRoot: DomElementLike,
  editableElement: DomElementLike | null,
): boolean {
  if (editableElement) {
    const tag = editableElement.tagName.toLowerCase();
    const rawText =
      tag === "textarea" || tag === "input"
        ? (editableElement.value ?? "")
        : (editableElement.textContent ?? "");
    if (rawText.trim().length > 0) {
      return false;
    }
  } else {
    const inputs = messageInputRoot.querySelectorAll("textarea, input, [contenteditable='true']");
    for (let i = 0; i < inputs.length; i += 1) {
      const input = inputs[i];
      if (!input) continue;
      const tag = input.tagName.toLowerCase();
      const rawText =
        tag === "textarea" || tag === "input" ? (input.value ?? "") : (input.textContent ?? "");
      if (rawText.trim().length > 0) {
        return false;
      }
    }
  }

  // Walk up a few levels from message-input-root to check if the same composer has staged attachments.
  let container: DomElementLike | null = messageInputRoot;
  for (let depth = 0; depth < 4 && container; depth += 1) {
    const attachments = container.querySelectorAll(
      "[data-testid='composer-attachment-tray'], [data-testid='composer-pending-file-attachment'], [data-testid='composer-image-attachment-pill'], [data-testid='composer-file-attachment-pill'], [data-testid='composer-github-attachment-pill'], [data-testid='composer-workspace-file-attachment-pill']",
    );
    for (let i = 0; i < attachments.length; i += 1) {
      const attachment = attachments[i];
      if (attachment && isElementVisible(attachment)) {
        return false;
      }
    }
    if (container.querySelector("[data-testid='permission-request-question']")) {
      break;
    }
    container = container.parentElement;
  }

  return true;
}

function shouldBlockForCurrentFocus(
  eventTarget: DomElementLike | null,
  activeElement: DomElementLike | null,
  approveButton: DomElementLike,
): boolean {
  const candidates: DomElementLike[] = [];
  if (eventTarget) candidates.push(eventTarget);
  if (activeElement && !candidates.includes(activeElement)) candidates.push(activeElement);

  for (const element of candidates) {
    // Terminal always owns Enter.
    if (element.closest("[data-testid='terminal-surface']") || element.closest(".xterm")) {
      return true;
    }

    // Code editors always own Enter.
    if (element.closest(".cm-editor") || element.closest(".monaco-editor")) {
      return true;
    }

    // QuestionFormCard has its own input and choices.
    if (element.closest("[data-testid='question-form-card']")) {
      return true;
    }

    // Respect focused interactive controls (e.g. Deny button, menu item, link).
    const interactive = element.closest(
      "button, a[href], select, [role='button'], [role='link'], [role='menuitem'], [role='option'], [role='tab']",
    );
    if (interactive) {
      if (interactive === approveButton || approveButton.contains(interactive)) {
        // Native Enter on the focused approve button already triggers it.
        return true;
      }
      const role = interactive.getAttribute("role")?.toLowerCase();
      const tag = interactive.tagName.toLowerCase();
      if (tag === "button" || tag === "a" || tag === "select" || (role && INTERACTIVE_ROLES.has(role))) {
        return true;
      }
    }

    // Check message composer vs other editable fields.
    const messageInputRoot = element.closest("[data-testid='message-input-root']");
    const tag = element.tagName.toLowerCase();
    const isEditable =
      tag === "textarea" ||
      tag === "input" ||
      tag === "select" ||
      element.isContentEditable === true ||
      element.getAttribute("contenteditable") === "true";

    if (messageInputRoot) {
      if (!isComposerEmptyAndAttachmentFree(messageInputRoot, isEditable ? element : null)) {
        return true;
      }
      continue;
    }

    if (isEditable) {
      return true;
    }
  }

  return false;
}

function scoreCustomPermissionAction(button: DomElementLike): number {
  const testId = button.getAttribute("data-testid") ?? "";
  const actionId = testId.replace(/^permission-request-action-/, "").trim().toLowerCase();
  const label = (button.textContent ?? "").trim();

  if (SINGLE_ALLOW_ID_RE.test(actionId) || SINGLE_ALLOW_LABEL_RE.test(label)) {
    return 100;
  }
  if (STANDARD_ALLOW_ID_RE.test(actionId) || STANDARD_ALLOW_LABEL_RE.test(label)) {
    return 80;
  }
  const hasAlways = actionId.includes("always") || actionId.includes("forever");
  if (
    !hasAlways &&
    (actionId.includes("allow") || actionId.includes("approve") || actionId.includes("accept"))
  ) {
    return 70;
  }
  if (
    actionId.includes("allow") ||
    actionId.includes("approve") ||
    actionId.includes("accept") ||
    FALLBACK_ALLOW_LABEL_RE.test(label)
  ) {
    return 50;
  }
  return 0;
}

function resolveApproveButtonForCard(
  cardContainer: DomElementLike,
  requireInViewport = true,
): DomElementLike | null {
  const directAccept = cardContainer.querySelector("[data-testid='permission-request-accept']");
  if (
    directAccept &&
    !isDisabledControl(directAccept) &&
    isElementVisible(directAccept, requireInViewport)
  ) {
    return directAccept;
  }

  const actionNodes = cardContainer.querySelectorAll("[data-testid^='permission-request-action-']");
  const enabledActions: DomElementLike[] = [];
  let bestButton: DomElementLike | null = null;
  let bestScore = 0;

  for (let i = 0; i < actionNodes.length; i += 1) {
    const button = actionNodes[i];
    if (!button || isDisabledControl(button) || !isElementVisible(button, requireInViewport)) {
      continue;
    }
    enabledActions.push(button);
    const score = scoreCustomPermissionAction(button);
    if (score > bestScore) {
      bestScore = score;
      bestButton = button;
    }
  }

  if (bestButton && bestScore > 0) {
    return bestButton;
  }

  // Fallback for a binary permission card with a visible Deny button and exactly one other action.
  if (enabledActions.length === 1) {
    const denyButton = cardContainer.querySelector("[data-testid='permission-request-deny']");
    if (denyButton && isElementVisible(denyButton, requireInViewport)) {
      return enabledActions[0] ?? null;
    }
  }

  return null;
}

function findVisibleApproveButtons(requireInViewport = true): DomElementLike[] {
  if (!document) return [];
  const results: DomElementLike[] = [];

  const questions = document.querySelectorAll("[data-testid='permission-request-question']");
  for (let i = 0; i < questions.length; i += 1) {
    const question = questions[i];
    if (!question || !isElementVisible(question, requireInViewport)) continue;
    const cardContainer = question.parentElement;
    if (!cardContainer) continue;
    const button = resolveApproveButtonForCard(cardContainer, requireInViewport);
    if (button && !results.includes(button)) {
      results.push(button);
    }
  }

  // Also pick up any visible direct accept button even if the surrounding markup changes.
  const directAccepts = document.querySelectorAll("[data-testid='permission-request-accept']");
  for (let i = 0; i < directAccepts.length; i += 1) {
    const button = directAccepts[i];
    if (!button || isDisabledControl(button) || !isElementVisible(button, requireInViewport)) {
      continue;
    }
    if (!results.includes(button)) {
      results.push(button);
    }
  }

  return results;
}

function chooseTargetApproveButton(
  candidates: DomElementLike[],
  anchor: DomElementLike | null,
): DomElementLike | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0] ?? null;

  if (!anchor || !document || anchor === document.body || anchor === document.documentElement) {
    return null;
  }

  let current: DomElementLike | null = anchor;
  while (current && current !== document.body && current !== document.documentElement) {
    const contained = candidates.filter((button) => current?.contains(button));
    if (contained.length === 1) {
      return contained[0] ?? null;
    }
    if (contained.length > 1) {
      // Multiple permissions stacked in the same agent pane: approve the first visible one
      // only if this ancestor contains a single chat composer (i.e. it is a single pane).
      const composers = current.querySelectorAll("[data-testid='message-input-root']");
      let visibleComposers = 0;
      for (let i = 0; i < composers.length; i += 1) {
        const composer = composers[i];
        if (composer && isElementVisible(composer)) visibleComposers += 1;
      }
      if (visibleComposers <= 1) {
        return contained[0] ?? null;
      }
      return null;
    }
    current = current.parentElement;
  }

  return null;
}

function resolveHintColor(approveButton: DomElementLike): string {
  if (!window) return "inherit";
  const card = approveButton.parentElement?.parentElement;
  const question = card?.querySelector("[data-testid='permission-request-question']");
  if (question) {
    const color = window.getComputedStyle(question).color;
    if (color) return color;
  }
  const parent = approveButton.parentElement;
  if (parent) {
    const color = window.getComputedStyle(parent).color;
    if (color) return color;
  }
  return "inherit";
}

function createEnterHintElement(approveButton: DomElementLike): DomElementLike | null {
  if (!document) return null;
  const hint = document.createElement("span");
  hint.setAttribute(HINT_ATTR, "true");
  hint.setAttribute("aria-hidden", "true");
  hint.style.cssText =
    "display:inline-flex;align-items:center;align-self:center;margin-left:8px;font-size:12px;line-height:1;opacity:0.72;white-space:nowrap;pointer-events:none;user-select:none;";
  hint.style.color = resolveHintColor(approveButton);

  const prefix = document.createElement("span");
  prefix.textContent = "按下";

  const keyCap = document.createElement("kbd");
  keyCap.textContent = "Enter";
  keyCap.style.cssText =
    "display:inline-flex;align-items:center;justify-content:center;margin:0 3px;padding:1px 5px;border-radius:4px;border:1px solid currentColor;font-family:inherit;font-size:11px;line-height:1.2;";

  const suffix = document.createElement("span");
  suffix.textContent = "继续";

  hint.appendChild(prefix);
  hint.appendChild(keyCap);
  hint.appendChild(suffix);
  return hint;
}

function isHintNode(node: unknown): boolean {
  return isDomElement(node) && node.getAttribute(HINT_ATTR) === "true";
}

function isHintOnlyMutation(records: DomMutationRecordLike[]): boolean {
  for (const record of records) {
    if (isHintNode(record.target)) continue;
    let sawNonHint = false;
    for (let i = 0; i < record.addedNodes.length; i += 1) {
      if (!isHintNode(record.addedNodes[i])) {
        sawNonHint = true;
        break;
      }
    }
    if (sawNonHint) return false;
    for (let i = 0; i < record.removedNodes.length; i += 1) {
      if (!isHintNode(record.removedNodes[i])) {
        sawNonHint = true;
        break;
      }
    }
    if (sawNonHint) return false;
    if (record.addedNodes.length === 0 && record.removedNodes.length === 0) {
      return false;
    }
  }
  return true;
}

function syncEnterHints(): void {
  if (!document) return;
  const activeButtons = new Set(findVisibleApproveButtons(false));

  // Remove hints that no longer sit immediately after an active visible approve button.
  const existingHints = document.querySelectorAll(`[${HINT_ATTR}='true']`);
  for (let i = 0; i < existingHints.length; i += 1) {
    const hint = existingHints[i];
    if (!hint) continue;
    const prev = hint.previousElementSibling;
    if (!prev || !activeButtons.has(prev)) {
      hint.remove();
    }
  }

  // Insert hint right after each active visible approve button if missing.
  for (const button of activeButtons) {
    const next = button.nextElementSibling;
    if (next && next.getAttribute(HINT_ATTR) === "true") {
      next.style.color = resolveHintColor(button);
      continue;
    }
    const hint = createEnterHintElement(button);
    if (hint) {
      button.insertAdjacentElement("afterend", hint);
    }
  }
}

function removeAllEnterHints(): void {
  if (!document) return;
  const existingHints = document.querySelectorAll(`[${HINT_ATTR}='true']`);
  for (let i = 0; i < existingHints.length; i += 1) {
    existingHints[i]?.remove();
  }
}

export function installEnterToApprove(): () => void {
  if (Platform.OS !== "web" || typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let lastInteractedElement: DomElementLike | null = null;
  let lastCompositionEndAt = 0;
  let lastApproveAt = 0;
  let hintSyncTimer: ReturnType<typeof setTimeout> | null = null;
  const recentButtonClicks = new WeakMap<DomElementLike, number>();

  const scheduleHintSync = () => {
    if (hintSyncTimer !== null) return;
    hintSyncTimer = setTimeout(() => {
      hintSyncTimer = null;
      syncEnterHints();
    }, HINT_SYNC_DELAY_MS);
  };

  const recordInteraction = (rawEvent: unknown) => {
    const target = asElementFromTarget((rawEvent as DomEventLike | null)?.target);
    if (target) {
      lastInteractedElement = target;
    }
  };

  const handleCompositionEnd = () => {
    lastCompositionEndAt = Date.now();
  };

  const handleKeyDown = (rawEvent: unknown) => {
    const event = rawEvent as DomKeyboardEventLike | null;
    if (!event) return;
    if (event.key !== "Enter") return;
    if (event.repeat) return;
    if (event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.isComposing || event.keyCode === 229) return;
    if (event.defaultPrevented) return;
    if (!document || document.visibilityState !== "visible") return;

    const now = Date.now();
    if (now - lastCompositionEndAt < IME_END_GRACE_MS) return;
    if (now - lastApproveAt < APPROVE_COOLDOWN_MS) return;

    const candidates = findVisibleApproveButtons();
    if (candidates.length === 0) return;

    const eventTarget = asElementFromTarget(event.target);
    const activeElement = document.activeElement;
    const anchor =
      (eventTarget && eventTarget !== document.body && eventTarget !== document.documentElement
        ? eventTarget
        : null) ??
      (activeElement && activeElement !== document.body && activeElement !== document.documentElement
        ? activeElement
        : null) ??
      (lastInteractedElement?.isConnected ? lastInteractedElement : null);

    const approveButton = chooseTargetApproveButton(candidates, anchor);
    if (!approveButton) return;

    const lastButtonClick = recentButtonClicks.get(approveButton) ?? 0;
    if (now - lastButtonClick < APPROVE_COOLDOWN_MS) return;

    if (hasBlockingOverlay(approveButton)) return;
    if (shouldBlockForCurrentFocus(eventTarget, activeElement, approveButton)) return;

    lastApproveAt = now;
    recentButtonClicks.set(approveButton, now);
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation?.();
    approveButton.click();
    scheduleHintSync();
  };

  window.addEventListener("pointerdown", recordInteraction, { capture: true, passive: true });
  window.addEventListener("focusin", recordInteraction, { capture: true, passive: true });
  window.addEventListener("compositionend", handleCompositionEnd, { capture: true, passive: true });
  window.addEventListener("keydown", handleKeyDown, true);

  let observer: DomMutationObserverLike | null = null;
  const ObserverCtor = window.MutationObserver;
  if (ObserverCtor && document.body) {
    observer = new ObserverCtor((records) => {
      if (isHintOnlyMutation(records)) return;
      scheduleHintSync();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "style", "class"],
    });
  }

  syncEnterHints();

  return () => {
    if (hintSyncTimer !== null) {
      clearTimeout(hintSyncTimer);
      hintSyncTimer = null;
    }
    observer?.disconnect();
    observer = null;
    removeAllEnterHints();
    window.removeEventListener("pointerdown", recordInteraction, true);
    window.removeEventListener("focusin", recordInteraction, true);
    window.removeEventListener("compositionend", handleCompositionEnd, true);
    window.removeEventListener("keydown", handleKeyDown, true);
    lastInteractedElement = null;
  };
}
