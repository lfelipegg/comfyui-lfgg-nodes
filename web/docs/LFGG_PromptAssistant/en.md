# LFGG Prompt Assistant

Asks a `llama-server` that you start yourself to write one generation prompt.
The node sends one stateless chat turn over HTTP: the `master_prompt` plus the
attached skills become the system message; the images and `request` become the
user message. The reply is returned as `prompt` and shown in the read-only
**Generated prompt** report. The node never installs, starts, or stops the
server.

All Prompt Assistant nodes in one ComfyUI process take turns automatically,
including model cleanup. You can connect them directly to **LFGG String Join**
in the order you want their prompts to appear. This works with every VRAM
policy.

Configure the server and skills in
`<ComfyUI user directory>/lfgg_nodes/config.json` under `prompt_assistant`:
`server.base_url` (http or https, host and port only), optional
`server.api_key`, `server.read_timeout_seconds` (10 to 3600, default 300),
`skills_roots` (absolute paths or `~` paths for Linux and Windows; missing roots
are skipped), and the `skills` allowlist of skill folder names.

**Skills** are directories one level below a root that contain `SKILL.md`. The
`skills` text lists one entry per line: a skill name attaches its `SKILL.md`
and every reference that `SKILL.md` links to, following links between
references too, because the model cannot open files itself;
`skill-name/file.md` also attaches a file that is not linked. The picker below
the text edits it: check a skill, open its references (linked ones are checked
and locked), or choose **All references**. Hand-written lines are kept. Attachments are limited to 256 KiB in
total and 512 KiB per file; the node fails rather than truncates. Files under
`evals`, `docs`, `tests`, `scripts`, `wildcards`, and hidden directories are
never attached.

**Model** stores the server's model id. **Refresh models** lists the models the
server knows; a saved id that is no longer listed is kept and marked. Keep
`server default` to let the server pick.

With **share** and **server default**, the node can unload every loaded
router model. On a shared server, select an explicit model to limit unloading
to that model.

The default **share** policy moves ComfyUI models to RAM before the call.
Afterwards it asks a router to unload models. A single-model server keeps
its model loaded and the node logs a warning. **keep_llm_loaded** moves
ComfyUI models to RAM only. **off** skips both steps.

Up to four optional images may be connected; every batch frame counts, eight
images at most. Frames are downscaled to a 1024 px long side and sent as JPEG,
or PNG when they carry alpha. The server must report vision support (start it
with `--mmproj`).

The reply streams into ComfyUI's progress text. Empty replies, missing skills,
oversized attachments, unreachable servers, and timeouts fail with an
actionable error; the node never returns a blank prompt.

Keyboard focus and list scroll stay with the selected skill or reference
during picker changes.
