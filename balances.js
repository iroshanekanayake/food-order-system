// Per-customer balance: every unpaid order up to the chosen date is added together.
export const isPaid = (order, pay) => pay?.paid === true && pay.amount === Number(order.totalPrice || 0);

export function customerBalances(orders, payments, date) {
  const people = new Map();
  for (const order of orders) {
    const key = order.phone || order.normalizedName || order.name;
    let p = people.get(key);
    if (!p) people.set(key, p = { name: order.name || "", latest: "", old: 0, today: 0, bill: 0, unpaid: [], orders: [] });
    if (order.orderDate >= p.latest) { p.latest = order.orderDate; p.name = order.name || ""; }
    const amount = Number(order.totalPrice || 0);
    p.orders.push(order);
    if (order.orderDate === date) p.bill += amount;
    if (amount > 0 && !isPaid(order, payments.get(order.id))) {
      p.unpaid.push(order);
      p[order.orderDate === date ? "today" : "old"] += amount;
    }
  }
  return [...people.values()].map(p => ({ ...p, due: p.old + p.today })).sort((a, b) => a.name.localeCompare(b.name, "si"));
}
