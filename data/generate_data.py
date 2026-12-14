"""Generate realistic Daily Brew orders.csv (~1,000 rows) and tickets.csv,
preserving all starter rows from the assignment specification."""
import csv
import os
import random
from datetime import datetime, timedelta

random.seed(42)

STARTER_ORDERS = [
    ["DB10231", "9876500011", "Asha R", "2026-11-20T10:12:00", "shipped", "Delhivery", "DL883201", "560034", "Cold Brew 6-pack x1", 540],
    ["DB10232", "9876500022", "Rohit K", "2026-11-21T14:40:00", "delivered", "BlueDart", "BD772110", "400050", "Beans 250g x2", 798],
    ["DB10233", "9876500011", "Asha R", "2026-11-25T09:05:00", "packed", "", "", "560034", "Instant Coffee x3", 747],
    ["DB10234", "9876500033", "Meera S", "2026-11-18T18:22:00", "returned", "Delhivery", "DL883355", "110017", "Cold Brew 6-pack x1", 540],
]

STARTER_TICKETS = [
    ["T501", "9876500011", "2026-11-26T11:00:00", "whatsapp", "where is my order??", "open"],
    ["T502", "9876500033", "2026-11-26T12:30:00", "email", "I never got my coffee, refund please", "open"],
]

FIRST_NAMES = ["Aarav", "Vivaan", "Aditya", "Diya", "Ananya", "Kavya", "Rohan", "Sneha", "Vikram", "Pooja", "Neha", "Siddharth", "Isha", "Karan", "Priya"]
LAST_INITIALS = ["S", "K", "R", "M", "P", "V", "N", "T", "G", "B"]
PINCODES = ["560034", "400050", "110017", "500081", "600040", "411001", "380015", "700019", "302001", "160017"]
COURIERS = [("Delhivery", "DL"), ("BlueDart", "BD"), ("Xpressbees", "XB")]
PRODUCTS = [
    ("Cold Brew 6-pack x1", 540),
    ("Hazelnut Cold Brew 6-pack x1", 590),
    ("Beans 250g x1", 399),
    ("Beans 250g x2", 798),
    ("Instant Coffee x2", 498),
    ("Instant Coffee x3", 747),
]
STATUSES = ["packed", "shipped", "delivered", "returned"]
WEIGHTS = [0.15, 0.25, 0.52, 0.08]


def main():
    os.makedirs("data", exist_ok=True)
    base_dt = datetime(2026, 11, 28, 12, 0, 0)

    # Pool of ~450 customers so many have multiple orders
    customers = [
        (f"98{random.randint(10000000, 99999999)}", f"{random.choice(FIRST_NAMES)} {random.choice(LAST_INITIALS)}", random.choice(PINCODES))
        for _ in range(450)
    ]

    orders = list(STARTER_ORDERS)
    for i in range(996):
        order_id = f"DB{10235 + i}"
        phone, name, pin = random.choice(customers)
        days_ago = random.randint(0, 25)
        created = (base_dt - timedelta(days=days_ago, hours=random.randint(0, 23), minutes=random.randint(0, 59))).strftime("%Y-%m-%dT%H:%M:%S")
        status = random.choices(STATUSES, weights=WEIGHTS, k=1)[0]
        if status == "packed":
            courier, awb = "", ""
        else:
            c_name, prefix = random.choice(COURIERS)
            courier = c_name
            awb = f"{prefix}{880000 + i}"
        item, total = random.choice(PRODUCTS)
        orders.append([order_id, phone, name, created, status, courier, awb, pin, item, total])

    with open("data/orders.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["order_id", "customer_phone", "customer_name", "created_at", "status", "courier", "awb", "pincode", "items", "total"])
        w.writerows(orders)

    # Add realistic extra tickets, including a second open ticket for 9876500011 (Asha R)
    tickets = list(STARTER_TICKETS) + [
        ["T503", "9876500011", "2026-11-27T09:15:00", "whatsapp", "still waiting for tracking update on DB10231!", "open"],
        ["T504", customers[0][0], "2026-11-26T15:20:00", "email", "Where is my cold brew order?", "open"],
        ["T505", customers[1][0], "2026-11-25T18:00:00", "whatsapp", "AWB not updating since 5 days", "open"],
        ["T506", customers[2][0], "2026-11-24T10:05:00", "whatsapp", "Thanks, received my beans!", "closed"],
    ]

    with open("data/tickets.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["ticket_id", "customer_phone", "created_at", "channel", "message", "status"])
        w.writerows(tickets)

    print(f"Generated {len(orders)} orders and {len(tickets)} tickets.")


if __name__ == "__main__":
    main()
