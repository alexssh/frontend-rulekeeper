#!/usr/bin/env python3
"""Check the skills, the links, the JSON files, the version and the changelog. Changes nothing.

Usage: python3 tools/check.py [--release]

--release also fails when CHANGELOG.md has changes that no version contains.
The pre-push hook uses it for main, because projects update from main.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILLS = ROOT / "skills"
MANIFEST = ROOT / ".claude-plugin" / "plugin.json"
MARKETPLACE = ROOT / ".claude-plugin" / "marketplace.json"
CHANGELOG = ROOT / "CHANGELOG.md"
UNPUBLISHED = "Unpublished"
PUBLISHED_DIRS = ("skills", "references", "templates", "agents", "hooks", "scripts")
SKIP_DIRS = {".git", "node_modules", "__pycache__"}


def files(suffix):
    return [p for p in sorted(ROOT.rglob(f"*{suffix}")) if not SKIP_DIRS & set(p.relative_to(ROOT).parts)]


def without_code(text):
    """The text without code blocks and inline code: their links are examples."""
    text = re.sub(r"^[ \t]*(`{3,})[^\n]*\n.*?^[ \t]*\1[ \t]*$", "", text, flags=re.M | re.S)
    return re.sub(r"`[^`\n]*`", "", text)


def anchors(path):
    """The anchors of the headings, in the form that GitHub gives them."""
    text = re.sub(r"^[ \t]*(`{3,})[^\n]*\n.*?^[ \t]*\1[ \t]*$", "", path.read_text(encoding="utf-8"), flags=re.M | re.S)
    found, seen = set(), {}
    for title in re.findall(r"^#{1,6} +(.+?) *$", text, re.M):
        slug = re.sub(r"[^\w\- ]", "", title.lower()).replace(" ", "-")
        count = seen.get(slug, 0)
        seen[slug] = count + 1
        found.add(f"{slug}-{count}" if count else slug)
    return found


def check_head(file, expected):
    """What stops Claude from loading the skill or the agent."""
    text = file.read_text(encoding="utf-8")
    head = re.match(r"---\n(.*?)\n---\n", text, re.S)
    if not head:
        return ["no frontmatter"]
    fields = dict(re.findall(r"^(name|description): *(.+)$", head.group(1), re.M))
    name, description = fields.get("name", ""), fields.get("description", "")
    found = []
    if name != expected:
        found.append(f"the name '{name}' is not '{expected}'")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name) or len(name) > 64:
        found.append("the name must be lowercase-with-hyphens, 64 characters at most")
    quote = description[:1]
    if quote in ("'", '"'):
        body = description[1:-1]
        rest = body.replace("''", "") if quote == "'" else re.sub(r"\\.", "", body)
        if len(description) < 2 or description[-1] != quote or quote in rest:
            found.append("the description has a quote that breaks the YAML")
        description = body
    elif re.search(r": | #", description):
        found.append("the description needs quotes: it has ': ' or ' #'")
    if not 0 < len(description) <= 1024 or re.search(r"[<>]", description):
        found.append("the description must have 1 to 1024 characters, without < or >")
    return found


def check_links(doc):
    found = []
    for link in re.findall(r"\]\(([^)\s]+)\)", without_code(doc.read_text(encoding="utf-8"))):
        if re.match(r"[a-z]+:", link):
            continue
        path, _, anchor = link.partition("#")
        target = doc.parent / path if path else doc
        if not target.exists():
            found.append(f"a link to a missing file: {link}")
        elif anchor and target.suffix == ".md" and anchor not in anchors(target):
            found.append(f"a link to a missing heading: {link}")
    return found


def check_skill_names(doc, plugin, names):
    used = set(re.findall(rf"{re.escape(plugin)}:([a-z0-9-]+)", doc.read_text(encoding="utf-8")))
    return [f"names '{name}', which does not exist" for name in sorted(used - names)]


def check_paths(doc):
    """The files of the plugin that a text or a command names."""
    used = re.findall(r"(?:\$\{CLAUDE_PLUGIN_ROOT\}|<plugin>|<full path>)/([\w./-]+\w)", doc.read_text(encoding="utf-8"))
    return [f"names a missing file: {name}" for name in sorted(set(used)) if not (ROOT / name).exists()]


def check_hooks():
    """The files that hooks.json runs."""
    file = ROOT / "hooks" / "hooks.json"
    if not file.exists():
        return []
    used = re.findall(r"\$\{CLAUDE_PLUGIN_ROOT\}/([\w./-]+)", file.read_text(encoding="utf-8"))
    return [f"hooks.json runs a missing file: {name}" for name in used if not (ROOT / name).is_file()]


def sections(text):
    """The sections of the changelog in order: (title, body)."""
    parts = re.split(r"^### +(.+?) *$", text, flags=re.M)[1:]
    return [(title, body.strip()) for title, body in zip(parts[::2], parts[1::2])]


def git(*args):
    result = subprocess.run(["git", "-C", str(ROOT), *args], capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else ""


def changed_since_version(version):
    """The published files that changed after the commit that set the version."""
    path = MANIFEST.relative_to(ROOT).as_posix()
    committed = git("show", f"HEAD:{path}")
    if not committed or json.loads(committed).get("version") != version:
        return []  # The new version is not in a commit yet.
    commit = git("log", "-1", "--format=%H", "-G", r'"version":', "--", path)
    if not commit:
        return []
    changed = git("diff", "--name-only", commit, "--", *PUBLISHED_DIRS)
    added = git("ls-files", "--others", "--exclude-standard", "--", *PUBLISHED_DIRS)
    return (changed + "\n" + added).split()


def check_version(release):
    plugin = json.loads(MANIFEST.read_text(encoding="utf-8"))
    entries = json.loads(MARKETPLACE.read_text(encoding="utf-8"))["plugins"]
    version = plugin.get("version", "")
    found = []
    if [entry["name"] for entry in entries] != [plugin["name"]]:
        found.append(f"marketplace.json must have one plugin with the name '{plugin['name']}'")
    if any("version" in entry for entry in entries):
        found.append("marketplace.json must not have a version: it belongs in plugin.json")
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        found.append(f"plugin.json has the version '{version}', not x.y.z")

    log = sections(CHANGELOG.read_text(encoding="utf-8"))
    titles = [title for title, _ in log]
    versions = [(title, body) for title, body in log if title != UNPUBLISHED]
    if UNPUBLISHED in titles[1:]:
        found.append(f"CHANGELOG.md must have one '### {UNPUBLISHED}', above all versions")
    if not versions or versions[0][0] != version:
        found.append(f"plugin.json has {version}, but the last version of CHANGELOG.md is {versions[0][0] if versions else 'none'}")
    elif not versions[0][1]:
        found.append(f"CHANGELOG.md has no changes for {version}")
    if UNPUBLISHED not in titles and changed_since_version(version):
        found.append(f"The plugin changed after {version}. Describe it in CHANGELOG.md under '### {UNPUBLISHED}'")
    if release and UNPUBLISHED in titles:
        found.append(f"CHANGELOG.md still has '### {UNPUBLISHED}'. Run tools/bump.py before the push to main")
    return found


def main():
    errors = []
    for path in files(".json"):
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except ValueError as error:
            errors.append(f"{path.relative_to(ROOT)}: {error}")
    if errors:
        sys.exit("\n".join(errors))

    skills = [path.parent for path in sorted(SKILLS.glob("*/SKILL.md"))]
    if not skills:
        sys.exit("No skills in skills/")
    for skill in skills:
        errors += [f"{skill.name}: {problem}" for problem in check_head(skill / "SKILL.md", skill.name)]
    agents = sorted((ROOT / "agents").glob("*.md"))
    for agent in agents:
        errors += [f"{agent.relative_to(ROOT)}: {problem}" for problem in check_head(agent, agent.stem)]
    errors += check_hooks()
    plugin = json.loads(MANIFEST.read_text(encoding="utf-8"))["name"]
    names = {skill.name for skill in skills} | {agent.stem for agent in agents}
    docs = files(".md")
    for doc in docs:
        problems = check_links(doc) + check_paths(doc) + check_skill_names(doc, plugin, names)
        errors += [f"{doc.relative_to(ROOT)}: {problem}" for problem in problems]
    errors += check_version("--release" in sys.argv[1:])
    if errors:
        sys.exit("\n".join(errors))
    print(f"{len(skills)} skills, {len(agents)} agents, {len(docs)} documents, no problems")


if __name__ == "__main__":
    main()
