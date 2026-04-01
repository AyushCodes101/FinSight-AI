import re
from functools import lru_cache
from pathlib import Path


AMOUNT_PATTERN = re.compile(
    r"(?:(?:rs\.?|inr|\$)\s*)?([0-9]{1,6}(?:[.,][0-9]{1,2})?)",
    re.IGNORECASE,
)


@lru_cache(maxsize=1)
def _get_reader():
    try:
        import easyocr  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "EasyOCR is not installed. Install dependencies with `pip install -r requirements.txt`."
        ) from exc

    return easyocr.Reader(["en"], gpu=False)


def extract_amount_from_text(text: str) -> float | None:
    candidates: list[float] = []
    for match in AMOUNT_PATTERN.findall(text):
        normalized = match.replace(",", "")
        try:
            amount = float(normalized)
            if amount > 0:
                candidates.append(amount)
        except ValueError:
            continue

    if not candidates:
        return None

    return round(max(candidates), 2)


def extract_text_from_receipt(image_path: str) -> dict[str, object]:
    file_path = Path(image_path)
    if not file_path.exists():
        raise FileNotFoundError(f"Receipt image not found: {image_path}")

    reader = _get_reader()
    lines = reader.readtext(str(file_path), detail=0)
    full_text = "\n".join(lines)
    amount_guess = extract_amount_from_text(full_text)

    return {
        "lines": lines,
        "full_text": full_text,
        "amount_guess": amount_guess,
    }

