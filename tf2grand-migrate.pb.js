// TF2GRAND one-time import of a player's legacy browser-local save.
// The route is authenticated and writes through the server-side app API.
// Browser data is user-editable and must be treated as an unverified import.

routerAdd("POST", "/api/tf2grand/migrate-legacy", function (e) {

  // PocketBase runs each route handler in an isolated JS context.
  // Keep these helpers inside the handler so they are defined at request time.
  function tf2grandNumber(value, label, maxValue) {
    var number = Number(value);
    if (!isFinite(number) || number < 0 || Math.floor(number) !== number || number > maxValue) {
      throw new BadRequestError("Invalid " + label + ".");
    }
    return number;
  }

  function tf2grandText(value, maxLength) {
    if (value === null || value === undefined) return "";
    return String(value).trim().slice(0, maxLength);
  }

  function tf2grandPureValue(pures, key) {
    if (!pures || typeof pures !== "object" || Array.isArray(pures)) return 0;
    return tf2grandNumber(pures[key] === undefined ? 0 : pures[key], "Pure balance " + key, 100000000);
  }

  if (!e.auth || e.auth.collection().name !== "players") {
    throw new ForbiddenError("A signed-in TF2GRAND player account is required.");
  }
  if (e.auth.getBool("banned")) {
    throw new ForbiddenError("This TF2GRAND account is banned.");
  }

  var body = e.requestInfo().body || {};
  var coinBalanceCents = tf2grandNumber(body.coinBalanceCents, "coin balance", 1000000000000);
  var pures = body.pures || {};
  var pureMaxhead = tf2grandPureValue(pures, "maxhead");
  var pureEarbuds = tf2grandPureValue(pures, "earbuds");
  var pureKey = tf2grandPureValue(pures, "key");
  var pureRefined = tf2grandPureValue(pures, "refined");
  var items = body.items;

  if (!Array.isArray(items)) {
    throw new BadRequestError("The legacy backpack must be an array.");
  }
  if (items.length > 2500) {
    throw new BadRequestError("A maximum of 2,500 legacy backpack items can be imported at once.");
  }

  // Validate and normalize the complete payload before opening the transaction.
  var normalized = [];
  for (var i = 0; i < items.length; i++) {
    var raw = items[i];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new BadRequestError("Invalid backpack item at position " + (i + 1) + ".");
    }

    var name = tf2grandText(raw.name || "Unknown Item", 100);
    var rarity = tf2grandText(raw.rarity || "common", 50).toLowerCase();
    var image = tf2grandText(raw.image, 500);
    var paint = tf2grandText(raw.paint, 100);
    var effect = tf2grandText(raw.effect || raw.unusualEffect, 100);
    var killstreak = tf2grandText(raw.killstreak, 50);
    var sheen = tf2grandText(raw.sheen, 50);
    var spell = tf2grandText(raw.spell, 100);
    var itemPrice = Number(raw.price || 0);

    if (!name || !rarity) {
      throw new BadRequestError("A backpack item is missing its name or rarity.");
    }
    if (!isFinite(itemPrice) || itemPrice < 0 || itemPrice > 1000000000) {
      throw new BadRequestError("A backpack item has an invalid price.");
    }

    var extras = {};
    var skip = {
      uid: true, name: true, rarity: true, price: true, image: true,
      paint: true, effect: true, unusualEffect: true, killstreak: true,
      sheen: true, spell: true, favorite: true
    };
    Object.keys(raw).forEach(function (key) {
      if (skip[key] || key === "__proto__" || key === "constructor" || key === "prototype") return;
      extras[key] = raw[key];
    });
    if (raw.uid !== undefined && raw.uid !== null) extras.legacyUid = tf2grandText(raw.uid, 100);

    var attrsJson = JSON.stringify(extras);
    if (attrsJson && attrsJson.length > 24000) {
      throw new BadRequestError("Additional attributes for item " + (i + 1) + " are too large.");
    }

    normalized.push({
      uid: "lg-" + e.auth.id + "-" + i + "-" + tf2grandText(raw.uid || "item", 40),
      name: name,
      rarity: rarity,
      price: Math.round(itemPrice * 100) / 100,
      image: image,
      paint: paint,
      effect: effect,
      killstreak: killstreak,
      sheen: sheen,
      spell: spell,
      favorite: raw.favorite === true,
      attributes: extras
    });
  }

  e.app.runInTransaction(function (txApp) {
    var player = txApp.findRecordById("players", e.auth.id);
    if (player.getBool("banned")) {
      throw new ForbiddenError("This TF2GRAND account is banned.");
    }
    if (player.getBool("legacyMigrationComplete")) {
      throw new BadRequestError("A legacy save has already been imported for this account.");
    }

    player.set("coinBalance", coinBalanceCents);
    player.set("pureMaxhead", pureMaxhead);
    player.set("pureEarbuds", pureEarbuds);
    player.set("pureKey", pureKey);
    player.set("pureRefined", pureRefined);

    var itemCollection = txApp.findCollectionByNameOrId("items");
    for (var j = 0; j < normalized.length; j++) {
      var data = normalized[j];
      var itemRecord = new Record(itemCollection);
      itemRecord.set("owner", player.id);
      itemRecord.set("uid", data.uid);
      itemRecord.set("name", data.name);
      itemRecord.set("rarity", data.rarity);
      itemRecord.set("price", data.price);
      itemRecord.set("image", data.image);
      itemRecord.set("paint", data.paint);
      itemRecord.set("effect", data.effect);
      itemRecord.set("killstreak", data.killstreak);
      itemRecord.set("sheen", data.sheen);
      itemRecord.set("spell", data.spell);
      itemRecord.set("favorite", data.favorite);
      itemRecord.set("attributes", data.attributes);
      txApp.save(itemRecord);
    }

    player.set("legacyMigrationComplete", true);
    txApp.save(player);
  });

  return e.json(200, {
    success: true,
    migrationComplete: true,
    importedItems: normalized.length,
    coinBalanceCents: coinBalanceCents,
    pures: {
      maxhead: pureMaxhead,
      earbuds: pureEarbuds,
      key: pureKey,
      refined: pureRefined
    },
    note: "Imported from browser-local storage. This data is not independently verified."
  });
}, $apis.requireAuth("players"), $apis.bodyLimit(8388608));
