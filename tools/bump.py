#!/usr/bin/env python3
"""Set the next version of the plugin.

Usage: python3 tools/bump.py patch | minor | major | x.y.z

Writes the version to plugin.json and renames "### Unpublished" in CHANGELOG.md to it.
Changes nothing when that section is missing or empty. Doesn't commit or push.
"""
import json
import re
import sys

from check import CHANGELOG, MANIFEST, UNPUBLISHED, sections

STEPS = ("major", "minor", "patch")


def next_version(current, step):
    numbers = [int(n) for n in current.split(".")]
    if re.fullmatch(r"\d+\.\d+\.\d+", step):
        if [int(n) for n in step.split(".")] <= numbers:
            sys.exit(f"{step} is not higher than {current}")
        return step
    if step not in STEPS:
        sys.exit("Usage: python3 tools/bump.py patch | minor | major | x.y.z")
    i = STEPS.index(step)
    return ".".join(str(n) for n in numbers[:i] + [numbers[i] + 1] + [0] * (2 - i))


def main():
    manifest = MANIFEST.read_text(encoding="utf-8")
    log = CHANGELOG.read_text(encoding="utf-8")
    current = json.loads(manifest)["version"]
    version = next_version(current, sys.argv[1] if len(sys.argv) == 2 else "")
    if not dict(sections(log)).get(UNPUBLISHED):
        sys.exit(f"CHANGELOG.md has no changes under '### {UNPUBLISHED}'. Write them first")

    log = re.sub(rf"^### +{UNPUBLISHED} *$", f"### {version}", log, count=1, flags=re.M)
    manifest = manifest.replace(f'"version": "{current}"', f'"version": "{version}"', 1)
    CHANGELOG.write_text(log, encoding="utf-8")
    MANIFEST.write_text(manifest, encoding="utf-8")
    print(f"{current} -> {version}")


if __name__ == "__main__":
    main()
