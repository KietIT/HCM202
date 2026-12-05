"""Import a Quizlet text export, preserving order and answers."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
from unicodedata import normalize


def clean_text(text):
    text = normalize("NFC", text)
    name = r"\bnhung\s+h[oò][aà]ng\b"
    text = re.sub(r"\(\s*" + name + r"\s*\)|" + name, "", text, flags=re.I)
    return "\n".join(line.rstrip() for line in text.splitlines()).strip()


def clean_card(card):
    for field in ("prompt", "answer", "explanation"):
        if isinstance(card.get(field), str):
            card[field] = clean_text(card[field])
    if "options" in card:
        card["options"] = [clean_text(option) for option in card["options"]]
    return card


def source_cards(text):
    script = re.search(r'<script\b[^>]*\bid="__NEXT_DATA__"[^>]*>(.*?)</script>', text, re.S)
    if not script:
        raise ValueError("Không tìm thấy dữ liệu thẻ trong trang đã lưu.")
    page = json.loads(script[1])["props"]["pageProps"]
    state = json.loads(page["dehydratedReduxStateKey"])
    rows = state["studyModesCommon"]["studiableData"]["studiableItems"]
    if (len(rows) != 685 or len({row["id"] for row in rows}) != 685
            or sorted(row["rank"] for row in rows) != list(range(685))
            or any(row["studiableContainerId"] != 1017889214 or row["isDeleted"] for row in rows)):
        raise ValueError("Nguồn không khớp bộ 685 thẻ HCM202.")
    for row in sorted(rows, key=lambda item: item["rank"]):
        sides = {side["label"]: side["media"] for side in row["cardSides"]}
        def side_text(label):
            return "\n".join(m["plainText"] for m in sides[label] if m["type"] == 1)
        card = question(side_text("word"), side_text("definition"))
        images = [m["url"] for m in sides["definition"] if m["type"] == 2]
        if images:
            if any(urlsplit(url).scheme != "https" or urlsplit(url).hostname != "o.quizlet.com" for url in images):
                raise ValueError("Liên kết ảnh nguồn không hợp lệ.")
            card["answerImages"] = images
        yield dict(id=f"quizlet-{row['id']}", **card)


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
    markers = list(re.finditer(r"(?:^|\n)[ \t]*([A-FАВС])(?:[.)][ \t]*|[ \t]+)", term, re.I))
    letters = [m[1].upper().translate(str.maketrans("АВС", "ABC")) for m in markers]
    if len(letters) >= 2 and letters == list("ABCDEF"[:len(letters)]):
        options = [term[m.end():markers[i+1].start() if i+1 < len(markers) else None].strip()
                   for i, m in enumerate(markers)]
        marked = re.fullmatch(r"([A-F]+)[.)]?(?:(?:[ \t]*\n|[ \t]+(?=\())(.*))?", definition, re.I | re.S)
        matches = [i for i, opt in enumerate(options)
                   if definition.casefold() in (opt.casefold(), f"{letters[i]}. {opt}".casefold())]
        index = None
        explanation = ""
        if marked and all(letter in letters for letter in marked[1].upper()):
            indices = sorted({letters.index(letter) for letter in marked[1].upper()})
            index = indices[0] if len(indices) == 1 else indices
            explanation = (marked[2] or "").strip()
        if index is None and len(matches) == 1:
            index = matches[0]
        prompt = term[:markers[0].start()].strip()
        if prompt and all(options) and index is not None:
            card = dict(prompt=prompt, options=options, answer=index)
            if explanation:
                card["explanation"] = explanation
            return card
    return dict(prompt=term, answer=definition)


def export_cards(text):
    occurrences = Counter()
    for i, pair in enumerate(read_pairs(text), 1):
        if len(pair) != 2:
            raise ValueError(f"Thẻ {i} thiếu dấu tab giữa hai mặt.")
        card = question(*pair)
        key = hashlib.sha256(json.dumps(card, ensure_ascii=False).encode()).hexdigest()[:20]
        occurrences[key] += 1
        yield dict(id=f"quizlet-{key}-{occurrences[key]}", **card)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    args = parser.parse_args()
    text = args.export.read_text(encoding="utf-8-sig")
    cards = list(source_cards(text) if text.lstrip().startswith("<") else export_cards(text))
    if len(cards) != 685:
        raise ValueError(f"Đọc được {len(cards)} / 685 thẻ. Dữ liệu website vẫn được giữ nguyên.")
    output = Path(__file__).resolve().parents[1] / "public" / "official.json"
    existing = json.loads(output.read_text(encoding="utf-8"))
    by_id = {q["id"]: q for q in existing}
    by_content = {(q["prompt"], tuple(q.get("options", []))): q for q in existing}
    for card in cards:
        clean_card(card)
        previous = by_id.get(card["id"]) or by_content.get((card["prompt"], tuple(card.get("options", []))))
        if not previous or previous.get("chapter") not in range(1, 7):
            raise ValueError(f"Cần phân chương cho thẻ {card['id']} trước khi cập nhật bộ đề.")
        card["chapter"] = previous["chapter"]
    temporary = output.with_suffix(".tmp")
    temporary.write_text(json.dumps(cards, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(output)
    print(f"Đã nhập {len(cards)} thẻ.")


if __name__ == "__main__":
    main()
