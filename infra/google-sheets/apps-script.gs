/**
 * Sampoorna Vaidyasala — Google Sheets Web App & Patients Info Setup
 * Paste into your Google Sheet via: Extensions -> Apps Script -> Save.
 * 1) Run "setupPatientsInfoSheet" (or use menu: Sampoorna Vaidyasala -> Setup Patients Info Columns)
 *    to create/format the 13 Patients Info columns inside your spreadsheet.
 * 2) Click Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 * 3) Set GOOGLE_SHEETS_MODE=webhook and GOOGLE_SHEETS_WEBHOOK_URL=<your deployed web app URL>.
 */
var PATIENTS_INFO_HEADERS = [
  "Patient Code",
  "Registered IST",
  "Patient Name",
  "Phone",
  "Email",
  "Gender",
  "Language",
  "WhatsApp Updates",
  "Account Status",
  "Total Appointments",
  "Last Appointment IST",
  "Consulting Doctor",
  "Latest Prescription / Record"
];

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Sampoorna Vaidyasala")
    .addItem("Setup Patients Info Columns", "setupPatientsInfoSheet")
    .addToUi();
}

function _styleHeaderRow(sheet, colCount) {
  if (colCount <= 0) return;
  var headerRange = sheet.getRange(1, 1, 1, colCount);
  headerRange.setFontWeight("bold");
  headerRange.setBackground("#063D22");
  headerRange.setFontColor("#FFFFFF");
  sheet.setFrozenRows(1);
}

function setupPatientsInfoSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("Patients");
  if (!sheet) {
    var first = ss.getSheets()[0];
    if (first && first.getName() === "Sheet1" && first.getLastRow() === 0) {
      first.setName("Patients");
      sheet = first;
    } else {
      sheet = ss.insertSheet("Patients", 0);
    }
  }
  sheet.getRange(1, 1, 1, PATIENTS_INFO_HEADERS.length).setValues([PATIENTS_INFO_HEADERS]);
  _styleHeaderRow(sheet, PATIENTS_INFO_HEADERS.length);
  for (var c = 1; c <= PATIENTS_INFO_HEADERS.length; c++) {
    sheet.setColumnWidth(c, c >= 11 ? 210 : 155);
  }
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var tabName = payload.tab || "Patients";
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      var first = ss.getSheets()[0];
      if (first && first.getName() === "Sheet1" && first.getLastRow() === 0 && tabName === "Patients") {
        first.setName("Patients");
        sheet = first;
      } else {
        sheet = ss.insertSheet(tabName);
      }
    }

    if (payload.action === "append") {
      if (sheet.getLastRow() === 0 && payload.headers && payload.headers.length > 0) {
        sheet.appendRow(payload.headers);
        _styleHeaderRow(sheet, payload.headers.length);
      }
      if (payload.row) {
        sheet.appendRow(payload.row);
      }
    } else if (payload.action === "replace" && payload.values) {
      sheet.clearContents();
      if (payload.values.length > 0) {
        sheet.getRange(1, 1, payload.values.length, payload.values[0].length).setValues(payload.values);
        _styleHeaderRow(sheet, payload.values[0].length);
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
