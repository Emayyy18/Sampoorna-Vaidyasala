/**
 * Sampoorna Vaidyasala — Google Sheets Web App Receiver
 * Paste into your Google Sheet via: Extensions -> Apps Script -> Deploy -> New deployment -> Web app.
 * Set GOOGLE_SHEETS_MODE=webhook and GOOGLE_SHEETS_WEBHOOK_URL=<your deployed web app URL>.
 */
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabName = payload.tab || "Callbacks";
    var sheet = ss.getSheetByName(tabName) || ss.insertSheet(tabName);

    if (payload.action === "append") {
      if (sheet.getLastRow() === 0 && payload.headers && payload.headers.length > 0) {
        sheet.appendRow(payload.headers);
        sheet.getRange(1, 1, 1, payload.headers.length).setFontWeight("bold");
      }
      if (payload.row) {
        sheet.appendRow(payload.row);
      }
    } else if (payload.action === "replace" && payload.values) {
      sheet.clearContents();
      if (payload.values.length > 0) {
        sheet.getRange(1, 1, payload.values.length, payload.values[0].length).setValues(payload.values);
        sheet.getRange(1, 1, 1, payload.values[0].length).setFontWeight("bold");
      }
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, tab: tabName }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
