// TF2GRAND account protection: refuse new sign-in and token refresh for banned players.
// Copy this file into the PocketBase executable's pb_hooks folder, then restart PocketBase.
onRecordAuthRequest(function (e) {
  if (e.record && e.record.getBool("banned")) {
    var reason = e.record.getString("banReason");
    var message = "This TF2GRAND account is banned.";
    if (reason) message += " Reason: " + reason;
    throw new ForbiddenError(message);
  }
  return e.next();
}, "players");
