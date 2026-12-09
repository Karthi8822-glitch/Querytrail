"""Reproduce the demo with a fixed random seed. One row represents one order."""

import csv
import random
from datetime import date, timedelta
from pathlib import Path

FIELDS = "order_id order_date customer_id product category quantity unit_price".split()
catalog = {
    "Electronics": [
        ("Wireless keyboard", 79),
        ("Studio headphones", 119),
        ("USB hub", 39),
    ],
    "Clothing": [("Cotton shirt", 38), ("Wool sweater", 74), ("Canvas jacket", 88)],
    "Home & living": [("Desk lamp", 65), ("Ceramic vase", 45), ("Linen throw", 55)],
    "Sports": [("Yoga mat", 32), ("Trail bottle", 24), ("Training bag", 48)],
    "Books": [("SQL handbook", 29), ("Design annual", 42), ("Python basics", 34)],
}


def generate(target):
    rng = random.Random(82)
    rows = []
    for i in range(984):
        day = rng.choices(range(90), weights=[1 + d / 55 for d in range(90)])[0]
        order_date = date(2026, 9, 2) + timedelta(days=day)
        category = rng.choices(list(catalog), [25, 28, 21, 15, 11])[0]
        product, price = rng.choice(catalog[category])
        rows.append(
            [
                f"NX-{10001+i}",
                order_date.strftime("%m/%d/%Y" if i % 9 == 0 else "%Y-%m-%d"),
                f"C-{rng.randint(100, 420)}" if i % 103 else "",
                product,
                category,
                rng.choice([1, 1, 1, 2, 2, 3]),
                f"{price}.00",
            ]
        )
    rows += [r.copy() for r in rows[:16]]
    with target.open("w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(FIELDS)
        writer.writerows(rows)


if __name__ == "__main__":
    generate(Path(__file__).with_name("ecommerce_sample.csv"))
