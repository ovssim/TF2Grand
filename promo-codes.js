/* ============================================================
   TF2GRAND PROMO CODE CONFIGURATION
   Add or edit codes in this file. Codes are case-insensitive.

   coins: virtual coins to award (optional)
   items: array of backpack items to award (optional)
   maxRedemptions: number of redemptions allowed PER BROWSER (default 1)

   Item fields: name, rarity, price, image, paint, sheen, spell
   ============================================================ */
window.TF2GRAND_PROMO_CODES = {
  SMISSMAS: {
    coins: 50,
    maxRedemptions: 1
  },

  // Example item reward. Copy this structure to add items to a code:
  // SMISSMAS: {
  //   coins: 100,
  //   items: [
  //     {
  //       name: "Festive Example Hat",
  //       rarity: "unusual",
  //       price: 125.00,
  //       image: "images/items/example-hat.png",
  //       paint: "#aabbcc",
  //       sheen: "Team Shine",
  //       spell: "Voices From Below"
  //     }
  //   ],
  //   maxRedemptions: 1
  // }
};
