/** Search links only. Binder does not fetch graded sale prices. */
export function gradedSearchLinks(card: { name: string; number: string; set: { name: string } }): {
  priceCharting: string;
  ebayPsa10: string;
  ebayPsa9: string;
} {
  const guide = [card.name, card.set.name, card.number].filter(Boolean).join(" ");
  const sold = (grade: "10" | "9") => [card.name, card.number, card.set.name, "PSA", grade].filter(Boolean).join(" ");
  return {
    priceCharting: `https://www.pricecharting.com/search-products?q=${encodeURIComponent(guide)}&type=prices`,
    ebayPsa10: ebaySold(sold("10")),
    ebayPsa9: ebaySold(sold("9")),
  };
}

function ebaySold(query: string): string {
  return `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&LH_Sold=1&LH_Complete=1`;
}
