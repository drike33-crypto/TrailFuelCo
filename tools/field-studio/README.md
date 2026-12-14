# TrailFuelCo Field Studio

Field Studio is the review workspace for faceless outdoor videos. The public storefront deploys from `public/`. This workspace lives outside that directory.

## Weekly workflow in Antigravity

1. Open the TrailFuelCo repository in Antigravity. Start a local server from the repository root with `python -m http.server 4320 --bind 127.0.0.1 --directory tools/field-studio` and open `http://127.0.0.1:4320/`.
2. Ask Antigravity to draft two or three videos in `tools/field-studio/briefs.json`. For private production details, use a copy named `briefs.local.json`, which Git ignores. This repository is public. Keep private scripts, footage links, and final cuts in the ignored file or in the corresponding local browser brief.
3. Choose the week in Field Studio. Click **Load repo briefs** to load the shared file. For private drafts, click **Import brief file** and choose your local JSON file. Keep IDs stable to refresh pre-review briefs. After a brief enters Review, update it in the workspace or move it to Draft before refreshing it from Antigravity.
4. Render in Canva or your production tool, add the cut location and revision notes, and move the brief to Review. Daniel watches the cut, completes the outdoor checklist, and records final approval before publishing manually. Browser storage holds approval and review state. Use the same browser and local URL each time.

### Instruction to give Antigravity

> Draft two 45-60 second faceless TrailFuelCo videos for this week. Pick from camping, fishing, kayaking, and gear advice. Use the TrailFuel Sasquatch when it fits. Fill in the hook, complete timed script, character, source footage, animation, captions, sound, and production prompt in Field Studio's JSON format. Mark footage we still need to capture. Keep private clip links in briefs.local.json. Leave final review and publishing to Daniel.

### Brief format

The JSON file is an array of objects. Use `briefs.example.json` as a starting point. Each item needs a stable string `id`, a nonempty `idea`, and one `topic` from Camping, Fishing, Kayaking, or Gear advice. Keep production fields as strings. Put the opening hook at the start of `script`. The loader treats all entries as drafts and does not import checklist, final cut, or approval data.

