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
   MERRYCREAMER2026: {
      items: [
         {
            name: "Smissmas Tree (2026)",
            rarity: "genuine",
            price: 2026,
            image: "images/items/a015.webp",
            paint: "#32CD32",
            spell: ""
         }
         ],
      maxRedemptions: 1
   },
   SAMCONTRIBUTE: {
      items: [
         {
            name: "Sam's Godly Cream Chocolate Bar",
            rarity: "collector",
            price: 9999.99,
            image: "images/items/a014.webp",
            paint: "#34aeeb",
            spell: "Halloween Fire"
         }
         ],
      maxRedemptions: 1
   },
   TF2GRAND: {
      coins: 100,
      maxRedemptions: 1
   }
};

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
