/**
 * HospitalOS - Google Sheets Sync Receiver (Google Apps Script)
 * ---------------------------------------------------------------------------
 * SETUP (takes 2 minutes, 100% free):
 *   1. Open Google Sheets (sheets.google.com) -> Create a new spreadsheet.
 *   2. Click menu: Extensions -> Apps Script.
 *   3. Delete any sample code and paste THIS entire file into Code.gs.
 *   4. Click Deploy -> New deployment -> Select type: "Web app".
 *   5. Execute as: "Me" | Who has access: "Anyone".
 *   6. Click Deploy -> Authorize -> Copy the Web App URL (ends with /exec).
 *   7. Paste that URL into:
 *        - esp32_firmware/esp32_firmware.ino -> GOOGLE_SHEETS_WEBHOOK_URL
 *        - AND HospitalOS Dashboard (Hardware & Sensors tab -> Google Sheets Sync)
 *          or .env.local -> VITE_GOOGLE_SHEETS_WEBHOOK_URL=...
 */

var HEADERS = {
  SensorReadings: [
    'Timestamp', 'Event', 'Node ID', 'Bed ID', 'Heart Rate (BPM)', 'SpO2 (%)',
    'Temperature (C)', 'Bed Distance (cm)', 'Gas Analog', 'Gas Detected',
    'AQI', 'ECG Status', 'Touch SOS', 'RFID UID', 'WiFi RSSI', 'Note'
  ],
  Alerts: [
    'Timestamp', 'Type', 'Title', 'Description', 'Bed ID', 'Handled', 'Source'
  ],
  StaffLogs: [
    'Timestamp', 'Staff Name', 'Activity', 'Location', 'Bed ID', 'RFID UID', 'Status'
  ],
  MedicineLogs: [
    'Timestamp', 'Patient Name', 'Bed ID', 'Medication', 'Dosage', 'Schedule', 'Status', 'Administered By'
  ]
};

function getOrCreateSheet(ss, sheetName) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0 && HEADERS[sheetName]) {
    sheet.appendRow(HEADERS[sheetName]);
    sheet.getRange(1, 1, 1, HEADERS[sheetName].length).setFontWeight('bold');
  }
  return sheet;
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = data.sheet || 'SensorReadings';
    var sheet = getOrCreateSheet(ss, sheetName);
    var ts = data.timestamp || new Date().toISOString();

    if (sheetName === 'Alerts') {
      sheet.appendRow([
        ts,
        data.type || 'SOS',
        data.title || '',
        data.description || '',
        data.bedId || '',
        data.handled ? 'YES' : 'NO',
        data.source || 'HospitalOS'
      ]);
    } else if (sheetName === 'StaffLogs') {
      sheet.appendRow([
        ts,
        data.staffName || '',
        data.activityType || '',
        data.location || '',
        data.bedId || '',
        data.rfidTag || '',
        data.status || 'COMPLETED'
      ]);
    } else if (sheetName === 'MedicineLogs') {
      sheet.appendRow([
        ts,
        data.patientName || '',
        data.bedId || '',
        data.medicationName || '',
        data.dosage || '',
        data.schedule || '',
        data.status || '',
        data.administeredBy || ''
      ]);
    } else {
      sheet.appendRow([
        ts,
        data.event || 'TELEMETRY',
        data.nodeId || '',
        data.bedId || '',
        data.heartRate != null ? data.heartRate : '',
        data.spo2 != null ? data.spo2 : '',
        data.temperature != null ? data.temperature : '',
        data.bedDistanceCm != null ? data.bedDistanceCm : '',
        data.gasAnalog != null ? data.gasAnalog : '',
        data.gasDetected ? 'YES' : 'NO',
        data.aqi != null ? data.aqi : '',
        data.ecgStatus || '',
        data.touchSos ? 'YES' : 'NO',
        data.rfidUid || '',
        data.rssi != null ? data.rssi : '',
        data.note || ''
      ]);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, sheet: sheetName }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok', service: 'HospitalOS Google Sheets Sync' }))
    .setMimeType(ContentService.MimeType.JSON);
}
