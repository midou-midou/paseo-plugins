Enter to Approve lets you approve pending Paseo permission prompts by pressing Enter on desktop and web.

## How it works

When a visible permission request card is on screen, pressing plain Enter clicks its primary allow button, and a subtle "按下Enter继续" hint is shown next to that button. Pressing Enter while typing in the chat composer, composing with an IME, using a terminal, editing another field, or interacting with the Command Center, a modal, or a popover behaves normally. When the chat composer is empty and has no pending attachments, pressing Enter approves the visible permission request.

## Setup

Requires Paseo 0.19.1 or later on desktop or web. No configuration is needed; enable or disable the plugin in Settings > Plugins.

## Capabilities and limits

This is a client-only plugin that listens to keyboard events inside the Paseo desktop/web window and does not run a daemon subprocess or send any data externally. Multi-choice question cards are ignored, and when multiple split panes show permission prompts at the same time, Enter approves only the active pane.
