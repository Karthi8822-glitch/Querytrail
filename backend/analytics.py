from datetime import date, timedelta
from database.init_db import connection


def overview(days):
    with connection(True) as db:
        # Anchor the window to the latest order so historical datasets stay explorable.
        db.execute("BEGIN")
        end = date.fromisoformat(
            db.execute(
                "SELECT COALESCE(MAX(order_date),date('now')) FROM sales"
            ).fetchone()[0]
        )
        start = end - timedelta(days=days - 1)

        def metrics(first, last):
            return dict(
                db.execute(
                    """SELECT COALESCE(ROUND(SUM(revenue),2),0) revenue, COUNT(*) orders,
                COUNT(DISTINCT customer_id) customers, COUNT(DISTINCT product) products FROM sales
                WHERE order_date BETWEEN ? AND ?""",
                    (str(first), str(last)),
                ).fetchone()
            )

        daily = {
            r["order_date"]: dict(r)
            for r in db.execute(
                """SELECT order_date,SUM(revenue) revenue,
            COUNT(*) orders, COUNT(DISTINCT customer_id) customers, COUNT(DISTINCT product) products
            FROM sales WHERE order_date BETWEEN ? AND ? GROUP BY order_date""",
                (str(start - timedelta(days=days)), str(end)),
            )
        }
        trend = []
        for i in range(days):
            day = start + timedelta(days=i)
            values = daily.get(str(day), {})
            trend.append(
                {
                    "day": str(day),
                    **{
                        k: values.get(k, 0)
                        for k in ("revenue", "orders", "customers", "products")
                    },
                    "previous": daily.get(str(day - timedelta(days=days)), {}).get(
                        "revenue", 0
                    ),
                }
            )
        categories = [
            dict(r)
            for r in db.execute(
                """SELECT category name, ROUND(SUM(revenue),2) value
            FROM sales WHERE order_date BETWEEN ? AND ? GROUP BY category ORDER BY value DESC""",
                (str(start), str(end)),
            )
        ]
        health = dict(
            db.execute(
                """SELECT COALESCE(SUM(processed),0) processed,COALESCE(SUM(duplicates),0) duplicates,
            COALESCE(SUM(rejected),0) rejected,COALESCE(SUM(raw_count),0) raw FROM imports WHERE status='Completed'"""
            ).fetchone()
        )
        health["quality"] = (
            round(100 * health["processed"] / health["raw"], 1)
            if health["raw"]
            else None
        )
        return dict(
            metrics=metrics(start, end),
            previous=metrics(start - timedelta(days=days), start - timedelta(days=1)),
            trend=trend,
            categories=categories,
            health=health,
            start=str(start),
            end=str(end),
        )
