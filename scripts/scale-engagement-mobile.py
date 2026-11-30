"""Readable phone type scale for the pet and pose experiences."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
FILES = ["src/styles-pet.css", "src/styles-monkey.css", "src/styles-pose.css"]


def scale(value: float) -> float:
    if value <= 6.5:
        return 8.5
    if value <= 7.5:
        return 9
    if value <= 9:
        return 10
    if value <= 10.5:
        return 11
    if value <= 12:
        return 12.5
    return value


rules: dict[str, float] = {}
pattern = re.compile(r"([^{}]+)\{([^{}]*)\}")
font_pattern = re.compile(r"font-size\s*:\s*([0-9]+(?:\.[0-9]+)?)px")

for rel in FILES:
    text = (ROOT / rel).read_text(encoding="utf-8")
    for selector, body in pattern.findall(text):
        selector = selector.strip()
        if not selector or selector.startswith("@"):
            continue
        match = font_pattern.search(body)
        if not match:
            continue
        value = float(match.group(1))
        if value > 12:
            continue
        for part in selector.split(","):
            part = part.strip()
            if part:
                rules[part] = scale(value)

lines = [
    "/* Generated phone type scale for pet + pose · scripts/scale-engagement-mobile.py */",
    "@media (max-width: 760px) {",
]
for selector, value in rules.items():
    lines.append(f"  {selector} {{ font-size: {value:g}px; }}")
lines.append("}")
(ROOT / "src/styles-engagement-mobile-type.css").write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"generated {len(rules)} rules")
