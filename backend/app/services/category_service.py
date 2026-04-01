CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "food": (
        "restaurant",
        "cafe",
        "coffee",
        "pizza",
        "burger",
        "zomato",
        "swiggy",
        "ubereats",
        "grocery",
        "supermarket",
        "bakery",
        "dine",
    ),
    "travel": (
        "uber",
        "ola",
        "lyft",
        "metro",
        "bus",
        "fuel",
        "petrol",
        "diesel",
        "airline",
        "flight",
        "hotel",
        "train",
        "cab",
        "taxi",
        "toll",
    ),
    "shopping": (
        "amazon",
        "flipkart",
        "myntra",
        "mall",
        "store",
        "fashion",
        "electronics",
        "ikea",
        "walmart",
        "target",
        "costco",
    ),
    "bills": (
        "electricity",
        "water",
        "internet",
        "broadband",
        "phone",
        "mobile",
        "rent",
        "insurance",
        "emi",
        "bill",
        "subscription",
        "netflix",
        "spotify",
        "utility",
    ),
}


def categorize_expense(merchant: str) -> str:
    normalized_merchant = merchant.strip().lower()
    if not normalized_merchant:
        return "others"

    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in normalized_merchant for keyword in keywords):
            return category

    return "others"

