"""Import a Quizlet text export, preserving order and answers."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path


def read_pairs(text):
    # A custom card separator preserves newlines on both sides of each card.
    if "|||" in text:
        for card in text.split("|||"):
            if card.strip():
                yield card.strip().split("\t", 1)
        return
    # Standard Quizlet export can contain unquoted line breaks in the term.
    pending = []
    for row in csv.reader(text.splitlines(keepends=True), delimiter="\t"):
        if not row or (len(row) == 1 and not row[0].strip() and not pending):
            continue
        if len(row) == 1:
            pending.append(row[0])
            continue
        if len(row) != 2:
            raise ValueError("Mỗi thẻ cần đúng hai cột. Dùng ||| để ngăn các thẻ có nhiều dòng.")
        yield ["\n".join([*pending, row[0]]), row[1]]
        pending.clear()
    if any(line.strip() for line in pending):
        raise ValueError("Phần cuối thiếu đáp án. Hãy dùng ký tự ||| để ngăn các thẻ.")


def question(term, definition):
    term, definition = term.strip(), definition.strip()
    if not term or not definition:
        raise ValueError("Thẻ thiếu câu hỏi hoặc đáp án.")
    # Only split unambiguous, consecutive A/B/C/... alternatives.
    markers = list(re.finditer(r"(?:^|\n)[ \t]*([A-F])[.)][ \t]*", term, re.I))
    letters = [m[1].upper() for m in markers]
    if len(letters) >= 2 and letters == list("ABCDEF"[:len(letters)]):
        options = [term[m.end():markers[i+1].start() if i+1 < len(markers) else None].strip()
                   for i, m in enumerate(markers)]
        letter = re.fullmatch(r"([A-F])[.)]?", definition, re.I)
        matches = [i for i, opt in enumerate(options)
                   if definition.casefold() in (opt.casefold(), f"{letters[i]}. {opt}".casefold())]
        index = letters.index(letter[1].upper()) if letter and letter[1].upper() in letters else None
        if index is None and len(matches) == 1:
            index = matches[0]
        prompt = term[:markers[0].start()].strip()
        if prompt and all(options) and index is not None:
            return dict(prompt=prompt, options=options, answer=index)
    return dict(prompt=term, answer=definition)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    cards, occurrences = [], Counter()
    for i, pair in enumerate(read_pairs(args.export.read_text(encoding="utf-8-sig")), 1):
        if len(pair) != 2:
            raise ValueError(f"Thẻ {i} thiếu dấu tab giữa hai mặt.")
        card = question(*pair)
        key = hashlib.sha256(json.dumps(card, ensure_ascii=False).encode()).hexdigest()[:20]
        occurrences[key] += 1
        cards.append(dict(id=f"quizlet-{key}-{occurrences[key]}", **card))
    if len(cards) != 685:
        raise ValueError(f"Đọc được {len(cards)} / 685 thẻ. Dữ liệu website vẫn được giữ nguyên.")
    output = Path(__file__).resolve().parents[1] / "public" / "official.json"
    temporary = output.with_suffix(".tmp")
    temporary.write_text(json.dumps(cards, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(output)
    print(f"Đã nhập {len(cards)} thẻ.")


if __name__ == "__main__":
    main()
