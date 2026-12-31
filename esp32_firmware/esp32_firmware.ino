/*
 * HospitalOS - ESP32 Bedside Sensor Node Firmware (Arduino IDE)
 * -------------------------------------------------------------------------
 * Reads all 7 hardware modules matching your pin diagram and syncs directly
 * to Firebase Firestore (backend) + optional Google Sheets + local HTTP API.
 *
 * WIRING MAP (matches your schematic):
 *   1. HC-SR04 Ultrasonic (5V)   : TRIG -> GPIO 5, ECHO -> GPIO 26 (via voltage divider!)
 *   2. MQ2 Gas Sensor (5V)       : DO   -> GPIO 27, AO -> GPIO 34
 *   3. Capacitive Touch (3.3V)   : OUT  -> GPIO 14
 *   4. RC522 RFID (3.3V ONLY)    : SS(SDA)->15, SCK->18, MOSI->23, MISO->19, RST->2
 *   5. DS18B20 Temp (3.3V)       : DATA -> GPIO 4 (with 4.7k-5k pull-up resistor to 3.3V)
 *   6. AD8232 ECG (3.3V)         : OUT  -> GPIO 35, LO+ -> GPIO 32, LO- -> GPIO 33
 *   7. MAX30102 PulseOx (3.3V)   : SDA  -> GPIO 21, SCL -> GPIO 22
 *
 * ARDUINO IDE SETUP:
 *   Board: ESP32 Dev Module (install "esp32 by Espressif Systems" in Boards Manager)
 *   Libraries to install via Library Manager:
 *     1. MFRC522 (by GithubCommunity)
 *     2. OneWire (by Paul Stoffregen / Jim Studt)
 *     3. DallasTemperature (by Miles Burton)
 *     4. SparkFun MAX3010x Pulse and Proximity Sensor Library (by SparkFun)
 *
 * FLASHING TIP:
 *   GPIO 2 is connected to RC522 RST. If Arduino IDE fails to connect while
 *   uploading, hold the BOOT button on the ESP32 or temporarily unplug GPIO 2.
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <SPI.h>
#include <Wire.h>
#include <time.h>
#include <math.h>

#include <MFRC522.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include "MAX30105.h"
#include "heartRate.h"
#include "secrets.h" // Copy secrets.example.h -> secrets.h (WiFi + DEVICE_AUTH credentials)

// ======================== USER CONFIGURATION ================================
// Node & Bed Identity (matches HospitalOS frontend BED 01 -> nodeId "BED01")
const char* NODE_ID    = "BED01";
const char* BED_ID     = "1";
const char* PATIENT_ID = "p1"; // Optional; frontend maps automatically via bedId

// Firebase Project Configuration (from your .env.local)
const char* FIREBASE_PROJECT_ID  = "hospitalos-9dcd7";
const char* FIREBASE_API_KEY     = "AIzaSyCSVgJkHJwIOJaBb9_KjLH2s_jdD9uZmJU";

// Optional Google Sheets Apps Script Web App URL (paste your /exec URL here)
// Leave "" to disable Google Sheets upload from ESP32.
const char* GOOGLE_SHEETS_WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbzC7_DrgIhdhlnTEnh7v2RtjLH5rtVGkJPQY7zLEUcIz-CIDlFTDYVtcG7cmye36bbz/exec";

// Known Staff RFID Card UIDs (upper-case hex with colons).
// Check Serial Monitor when you tap a card, then add your card UIDs below!
struct StaffBadge {
  const char* uid;
  const char* staffName;
};
const StaffBadge KNOWN_BADGES[] = {
  { "A1:B2:C3:D4", "Nurse Rahul K." },
  { "11:22:33:44", "Dr. Ananya Sharma" },
  { "55:66:77:88", "Dr. Meena S." },
  { "99:AA:BB:CC", "Nurse Sunita P." },
};
const int KNOWN_BADGE_COUNT = sizeof(KNOWN_BADGES) / sizeof(KNOWN_BADGES[0]);

// ============================ PIN DEFINITIONS ===============================
#define TRIG_PIN         5
#define ECHO_PIN        26
#define MQ2_DO_PIN      27
#define MQ2_AO_PIN      34
#define TOUCH_PIN       14
#define RFID_SS_PIN     15
#define RFID_RST_PIN     2
#define RFID_SCK_PIN    18
#define RFID_MISO_PIN   19
#define RFID_MOSI_PIN   23
#define DS18B20_PIN      4
#define AD8232_OUT_PIN  35
#define AD8232_LOP_PIN  32
#define AD8232_LOM_PIN  33
#define MAX30102_SDA    21
#define MAX30102_SCL    22

// =========================== TIMING INTERVALS ===============================
const unsigned long ULTRASONIC_INTERVAL_MS     = 250;    // 4 Hz distance check
const unsigned long TEMP_INTERVAL_MS           = 1000;   // 1 Hz DS18B20 conversion
const unsigned long ECG_SAMPLE_INTERVAL_MS     = 20;     // 50 Hz AD8232 sampling
const unsigned long SERIAL_LOG_INTERVAL_MS     = 2000;   // 2s Serial output
const unsigned long TELEMETRY_PUSH_INTERVAL_MS = 15000;  // 15s live Firestore telemetry/BED01 (~5.7k writes/day)
const unsigned long DEVICE_HEARTBEAT_MS        = 120000; // 2m Firestore devices/BED01 (~720 writes/day)
const unsigned long HISTORY_PUSH_INTERVAL_MS   = 120000; // 2m Firestore sensorReadings (~720 writes/day)
const unsigned long SHEETS_PUSH_INTERVAL_MS    = 30000;  // 30s Google Sheets row
const unsigned long SOS_COOLDOWN_MS            = 15000;  // Min 15s between touch SOS alerts
const unsigned long GAS_ALERT_COOLDOWN_MS      = 30000;  // Min 30s between gas alerts
const unsigned long RFID_COOLDOWN_MS           = 3500;   // Prevent duplicate scans

// =========================== HARDWARE OBJECTS ===============================
WebServer server(80);
MFRC522 rfid(RFID_SS_PIN, RFID_RST_PIN);
OneWire oneWire(DS18B20_PIN);
DallasTemperature temperatureSensor(&oneWire);
MAX30105 pulseSensor;

// ============================ SENSOR STATE ==================================
float distanceCm       = 0;
bool  distanceValid    = false;

int   gasAnalog        = 0;
int   aqiEstimated     = 20;
bool  gasDetected      = false;
bool  prevGasDetected  = false;

bool  touchState       = false;
bool  prevTouchState   = false;
unsigned long touchHighSinceMs = 0;

String rfidUid         = "";
String lastScannedUid  = "";
unsigned long lastRfidMs = 0;

float temperatureC     = 0;
bool  temperatureValid = false;

int   ecgValue         = 0;
bool  ecgLeadsOff      = true;
const int ECG_BUF_SIZE = 30;
int   ecgRing[ECG_BUF_SIZE];
int   ecgWriteIdx      = 0;
int   ecgCount         = 0;

long  pulseIr          = 0;
float heartRateBpm     = 0;
bool  fingerDetected   = false;
bool  heartRateValid   = false;
float spo2             = 0;
bool  spo2Valid        = false;
unsigned long lastBeatMs = 0;
bool  max30102Available = false;

// SpO2 AC/DC accumulators
double dcRed = 0, dcIr = 0;
double sumAcRedSq = 0, sumAcIrSq = 0;
int spo2SampleCount = 0;

// Timers
unsigned long lastUltrasonicMs = 0;
unsigned long lastTempMs       = 0;
unsigned long lastEcgMs        = 0;
unsigned long lastSerialMs     = 0;
unsigned long lastTelemetryMs  = 0;
unsigned long lastDeviceMs     = 0;
unsigned long lastHistoryMs    = 0;
unsigned long lastSheetsMs     = 0;
unsigned long lastSosAlertMs   = 0;
unsigned long lastGasAlertMs   = 0;
bool initialSyncDone           = false;

// Firebase Auth token cache (renewed every 50 min; ID tokens expire at 60 min)
String deviceIdToken           = "";
String deviceRefreshToken      = "";
unsigned long tokenAcquiredMs  = 0;
const unsigned long TOKEN_REFRESH_INTERVAL_MS = 3000000UL;

// ============================ TIME HELPERS ==================================
void syncNtpTime() {
  // IST offset (+5:30 = 19800s) for local HH:MM:SS display; gmtime() remains UTC
  configTime(19800, 0, "pool.ntp.org", "time.google.com", "time.nist.gov");
  Serial.print("[NTP] Syncing time");
  for (int i = 0; i < 15 && time(nullptr) < 1700000000; i++) {
    delay(300);
    Serial.print(".");
  }
  Serial.println(time(nullptr) >= 1700000000 ? " OK" : " pending");
}

String utcIsoFromSec(time_t sec) {
  if (sec < 1700000000) return "1970-01-01T00:00:00Z";
  struct tm tmUtc;
  gmtime_r(&sec, &tmUtc);
  char buf[28];
  strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &tmUtc);
  return String(buf);
}

String utcIsoNow() {
  return utcIsoFromSec(time(nullptr));
}

String utcIsoPlusDays(int days) {
  time_t nowSec = time(nullptr);
  if (nowSec < 1700000000) return "";
  return utcIsoFromSec(nowSec + (time_t)days * 86400L);
}

String localHmsNow() {
  time_t nowSec = time(nullptr);
  if (nowSec < 1700000000) {
    unsigned long s = millis() / 1000;
    char buf[16];
    snprintf(buf, sizeof(buf), "%02lu:%02lu:%02lu", (s / 3600) % 24, (s / 60) % 60, s % 60);
    return String(buf);
  }
  struct tm tmLocal;
  localtime_r(&nowSec, &tmLocal);
  char buf[16];
  strftime(buf, sizeof(buf), "%H:%M:%S", &tmLocal);
  return String(buf);
}

long long epochMsNow() {
  time_t nowSec = time(nullptr);
  if (nowSec < 1700000000) return (long long)millis();
  return (long long)nowSec * 1000LL + (long long)(millis() % 1000);
}

// ============================ JSON HELPERS ==================================
String jsonEscape(const String& s) {
  String out;
  out.reserve(s.length() + 4);
  for (size_t i = 0; i < s.length(); i++) {
    char c = s[i];
    if (c == '\"') out += "\\\"";
    else if (c == '\\') out += "\\\\";
    else if (c == '\n') out += "\\n";
    else out += c;
  }
  return out;
}

String fsStr(const String& v)   { return "{\"stringValue\":\"" + jsonEscape(v) + "\"}"; }
String fsInt(long long v)       { return "{\"integerValue\":\"" + String(v) + "\"}"; }
String fsDbl(double v, int d=2) { return "{\"doubleValue\":" + String(v, d) + "}"; }
String fsBool(bool v)           { return String("{\"booleanValue\":") + (v ? "true" : "false") + "}"; }
String fsTs(const String& iso)  { return "{\"timestampValue\":\"" + iso + "\"}"; }

String ecgStatusLabel() {
  if (ecgLeadsOff) return "Lead off";
  if (fingerDetected && heartRateValid && (heartRateBpm > 110.0f || heartRateBpm < 50.0f)) {
    return "Arrhythmia";
  }
  return "Normal";
}

String resolveStaffName(const String& uid) {
  for (int i = 0; i < KNOWN_BADGE_COUNT; i++) {
    if (uid.equalsIgnoreCase(KNOWN_BADGES[i].uid)) {
      return String(KNOWN_BADGES[i].staffName);
    }
  }
  return "RFID Badge (" + uid + ")";
}

// ============================ LOCAL HTTP API ================================
void addCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Cache-Control", "no-store");
}

void sendJson(int status, const String& body) {
  addCors();
  server.send(status, "application/json", body);
}

void handleOptions() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
  server.send(204);
}

String telemetryJson() {
  String json = "{";
  json += "\"node_id\":\"" + String(NODE_ID) + "\",";
  json += "\"bed_id\":\"" + String(BED_ID) + "\",";
  json += "\"distance_cm\":" + String(distanceCm, 2) + ",";
  json += "\"distance_valid\":" + String(distanceValid ? "true" : "false") + ",";
  json += "\"gas_analog\":" + String(gasAnalog) + ",";
  json += "\"aqi\":" + String(aqiEstimated) + ",";
  json += "\"gas_valid\":true,";
  json += "\"gas_detected\":" + String(gasDetected ? "true" : "false") + ",";
  json += "\"touch_state\":" + String(touchState ? "true" : "false") + ",";
  json += "\"rfid_uid\":\"" + rfidUid + "\",";
  json += "\"temperature_c\":" + String(temperatureC, 2) + ",";
  json += "\"temperature_valid\":" + String(temperatureValid ? "true" : "false") + ",";
  json += "\"ecg_value\":" + String(ecgValue) + ",";
  json += "\"ecg_valid\":" + String(!ecgLeadsOff ? "true" : "false") + ",";
  json += "\"ecg_leads_off\":" + String(ecgLeadsOff ? "true" : "false") + ",";
  json += "\"ecg_status\":\"" + ecgStatusLabel() + "\",";
  json += "\"finger_detected\":" + String(fingerDetected ? "true" : "false") + ",";
  json += "\"pulse_ir\":" + String(pulseIr) + ",";
  json += "\"heart_rate_bpm\":" + String(heartRateBpm, 1) + ",";
  json += "\"heart_rate_valid\":" + String((fingerDetected && heartRateValid) ? "true" : "false") + ",";
  json += "\"spo2\":" + String(spo2, 1) + ",";
  json += "\"spo2_valid\":" + String((fingerDetected && spo2Valid) ? "true" : "false") + ",";
  json += "\"wifi_signal_strength\":" + String(WiFi.RSSI()) + ",";
  json += "\"uptime_ms\":" + String(millis()) + ",";
  json += "\"updated_at\":\"" + utcIsoNow() + "\"";
  json += "}";
  return json;
}

void handleTelemetry() { sendJson(200, telemetryJson()); }
void handleHealth()    { sendJson(200, "{\"status\":\"ok\",\"node_id\":\"" + String(NODE_ID) + "\",\"bed_id\":\"" + String(BED_ID) + "\"}"); }

// ======================== CLOUD REST PUSH HELPERS ===========================
String extractJsonString(const String& json, const String& key) {
  String needle = "\"" + key + "\"";
  int kPos = json.indexOf(needle);
  if (kPos < 0) return "";
  int colon = json.indexOf(':', kPos + needle.length());
  if (colon < 0) return "";
  int q1 = json.indexOf('"', colon + 1);
  if (q1 < 0) return "";
  int q2 = json.indexOf('"', q1 + 1);
  if (q2 < 0) return "";
  return json.substring(q1 + 1, q2);
}

bool signInDevice() {
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  String url = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=" + String(FIREBASE_API_KEY);
  http.setTimeout(6000);
  if (!http.begin(client, url)) return false;
  http.addHeader("Content-Type", "application/json");

  String payload = "{\"email\":\"" + jsonEscape(DEVICE_AUTH_EMAIL) + "\",\"password\":\"" + jsonEscape(DEVICE_AUTH_PASSWORD) + "\",\"returnSecureToken\":true}";
  int code = http.POST(payload);
  String resp = http.getString();
  http.end();

  lastBeatMs = 0;
  if (max30102Available) pulseSensor.clearFIFO();

  if (code >= 200 && code < 300) {
    String tok = extractJsonString(resp, "idToken");
    String ref = extractJsonString(resp, "refreshToken");
    if (tok.length() > 20) {
      deviceIdToken = tok;
      if (ref.length() > 10) deviceRefreshToken = ref;
      tokenAcquiredMs = millis();
      Serial.println("[AUTH] ESP32 signed into Firebase Auth");
      return true;
    }
  }
  Serial.printf("[AUTH] Device sign-in failed (%d): %s\n", code, resp.c_str());
  return false;
}

bool refreshDeviceToken() {
  if (deviceRefreshToken.length() == 0) return signInDevice();
  if (WiFi.status() != WL_CONNECTED) return false;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  String url = "https://securetoken.googleapis.com/v1/token?key=" + String(FIREBASE_API_KEY);
  http.setTimeout(6000);
  if (!http.begin(client, url)) return false;
  http.addHeader("Content-Type", "application/x-www-form-urlencoded");

  String body = "grant_type=refresh_token&refresh_token=" + deviceRefreshToken;
  int code = http.POST(body);
  String resp = http.getString();
  http.end();

  lastBeatMs = 0;
  if (max30102Available) pulseSensor.clearFIFO();

  if (code >= 200 && code < 300) {
    String tok = extractJsonString(resp, "id_token");
    String ref = extractJsonString(resp, "refresh_token");
    if (tok.length() > 20) {
      deviceIdToken = tok;
      if (ref.length() > 10) deviceRefreshToken = ref;
      tokenAcquiredMs = millis();
      Serial.println("[AUTH] ESP32 token refreshed");
      return true;
    }
  }
  Serial.printf("[AUTH] Refresh failed (%d), re-authenticating...\n", code);
  deviceIdToken = "";
  deviceRefreshToken = "";
  return signInDevice();
}

bool ensureDeviceAuth() {
  if (deviceIdToken.length() == 0) return signInDevice();
  if (millis() - tokenAcquiredMs >= TOKEN_REFRESH_INTERVAL_MS) return refreshDeviceToken();
  return true;
}

bool firestoreRequestInternal(const String& method, const String& docPath, const String& body, bool retryAuth) {
  if (WiFi.status() != WL_CONNECTED) return false;
  if (!ensureDeviceAuth()) return false;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;

  String url = "https://firestore.googleapis.com/v1/projects/" + String(FIREBASE_PROJECT_ID)
             + "/databases/(default)/documents/" + docPath
             + "?key=" + String(FIREBASE_API_KEY);

  http.setTimeout(5000);
  if (!http.begin(client, url)) {
    Serial.println("[FIRESTORE] http.begin failed");
    return false;
  }
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", "Bearer " + deviceIdToken);

  int code = (method == "PATCH") ? http.PATCH(body) : http.POST(body);
  bool ok = (code >= 200 && code < 300);
  String errBody = ok ? "" : http.getString();
  http.end();

  // Reset pulse timing after blocking HTTPS call so beat delta isn't skewed
  lastBeatMs = 0;
  if (max30102Available) pulseSensor.clearFIFO();

  if (code == 401 && retryAuth) {
    deviceIdToken = "";
    if (signInDevice()) {
      return firestoreRequestInternal(method, docPath, body, false);
    }
  }
  if (!ok) {
    Serial.printf("[FIRESTORE] %s %s failed (%d): %s\n", method.c_str(), docPath.c_str(), code, errBody.c_str());
  }
  return ok;
}

bool firestoreRequest(const String& method, const String& docPath, const String& body) {
  return firestoreRequestInternal(method, docPath, body, true);
}

void pushTelemetryToFirestore() {
  String ecgArray = "{\"arrayValue\":{\"values\":[";
  int start = (ecgCount < ECG_BUF_SIZE) ? 0 : ecgWriteIdx;
  for (int i = 0; i < ecgCount; i++) {
    int idx = (start + i) % ECG_BUF_SIZE;
    if (i > 0) ecgArray += ",";
    ecgArray += fsInt(ecgRing[idx]);
  }
  ecgArray += "]}}";

  String doc = "{\"fields\":{";
  doc += "\"node_id\":" + fsStr(NODE_ID) + ",";
  doc += "\"bed_id\":" + fsStr(BED_ID) + ",";
  doc += "\"bedId\":" + fsStr(BED_ID) + ",";
  doc += "\"distance_cm\":" + fsDbl(distanceCm, 2) + ",";
  doc += "\"distance_valid\":" + fsBool(distanceValid) + ",";
  doc += "\"gas_analog\":" + fsInt(gasAnalog) + ",";
  doc += "\"gas_valid\":" + fsBool(true) + ",";
  doc += "\"gas_detected\":" + fsBool(gasDetected) + ",";
  doc += "\"touch_state\":" + fsBool(touchState) + ",";
  doc += "\"rfid_uid\":" + fsStr(rfidUid) + ",";
  doc += "\"temperature_c\":" + fsDbl(temperatureC, 2) + ",";
  doc += "\"temperature_valid\":" + fsBool(temperatureValid) + ",";
  doc += "\"ecg_value\":" + fsInt(ecgValue) + ",";
  doc += "\"ecg_valid\":" + fsBool(!ecgLeadsOff) + ",";
  doc += "\"ecg_leads_off\":" + fsBool(ecgLeadsOff) + ",";
  doc += "\"ecg_samples\":" + ecgArray + ",";
  doc += "\"finger_detected\":" + fsBool(fingerDetected) + ",";
  doc += "\"pulse_ir\":" + fsInt(pulseIr) + ",";
  doc += "\"heart_rate_bpm\":" + fsDbl(heartRateBpm, 1) + ",";
  doc += "\"heart_rate_valid\":" + fsBool(fingerDetected && heartRateValid) + ",";
  doc += "\"spo2\":" + fsDbl(spo2, 1) + ",";
  doc += "\"spo2_valid\":" + fsBool(fingerDetected && spo2Valid) + ",";
  doc += "\"wifi_signal_strength\":" + fsInt(WiFi.RSSI()) + ",";
  doc += "\"uptime_ms\":" + fsInt((long long)millis()) + ",";
  doc += "\"updated_at\":" + fsStr(utcIsoNow());
  doc += "}}";

  if (firestoreRequest("PATCH", "telemetry/" + String(NODE_ID), doc)) {
    Serial.println("[FIRESTORE] telemetry/" + String(NODE_ID) + " synced");
  }
}

void pushDeviceHeartbeatToFirestore() {
  String iso = utcIsoNow();
  String doc = "{\"fields\":{";
  doc += "\"nodeId\":" + fsStr(NODE_ID) + ",";
  doc += "\"type\":" + fsStr("BED_NODE") + ",";
  doc += "\"status\":" + fsStr("ONLINE") + ",";
  doc += "\"bedId\":" + fsStr(BED_ID) + ",";
  doc += "\"ip\":" + fsStr(WiFi.localIP().toString()) + ",";
  doc += "\"rssi\":" + fsInt(WiFi.RSSI()) + ",";
  doc += "\"uptimeSeconds\":" + fsInt((long long)(millis() / 1000)) + ",";
  doc += "\"firmware\":" + fsStr("HospitalOS-ESP32-v2.0") + ",";
  doc += "\"meshDevices\":" + fsInt(7) + ",";
  doc += "\"sensorMesh\":" + fsStr("HC-SR04/MQ2/Touch/RC522/DS18B20/AD8232/MAX30102") + ",";
  doc += "\"lastSeen\":" + fsTs(iso) + ",";
  doc += "\"lastSync\":" + fsTs(iso) + ",";
  doc += "\"updatedAt\":" + fsTs(iso);
  doc += "}}";

  if (firestoreRequest("PATCH", "devices/" + String(NODE_ID), doc)) {
    Serial.println("[FIRESTORE] devices/" + String(NODE_ID) + " heartbeat synced");
  }
}

void pushSensorReadingToFirestore() {
  String iso = utcIsoNow();
  String doc = "{\"fields\":{";
  doc += "\"bedId\":" + fsStr(BED_ID) + ",";
  doc += "\"patientId\":" + fsStr(PATIENT_ID) + ",";
  doc += "\"nodeId\":" + fsStr(NODE_ID) + ",";
  doc += "\"timestamp\":" + fsTs(iso) + ",";
  if (fingerDetected && heartRateValid) doc += "\"heartRate\":" + fsDbl(heartRateBpm, 1) + ",";
  if (fingerDetected && spo2Valid)      doc += "\"spo2\":" + fsDbl(spo2, 1) + ",";
  if (temperatureValid)                 doc += "\"temperature\":" + fsDbl(temperatureC, 1) + ",";
  if (distanceValid)                    doc += "\"bedDistance\":" + fsDbl(distanceCm, 1) + ",";
  doc += "\"aqi\":" + fsInt(aqiEstimated) + ",";
  doc += "\"ecgStatus\":" + fsStr(ecgStatusLabel()) + ",";
  doc += "\"rssi\":" + fsInt(WiFi.RSSI()) + ",";
  doc += "\"sosPressed\":" + fsBool(touchState) + ",";
  if (rfidUid.length() > 0) doc += "\"rfidTag\":" + fsStr(rfidUid) + ",";
  String expireIso = utcIsoPlusDays(30);
  if (expireIso.length() > 0) doc += "\"expireAt\":" + fsTs(expireIso) + ",";
  doc += "\"source\":" + fsStr("esp32");
  doc += "}}";

  if (firestoreRequest("POST", "sensorReadings", doc)) {
    Serial.println("[FIRESTORE] sensorReadings snapshot saved");
  }
}

void pushAlertToFirestore(const String& type, const String& title, const String& desc) {
  String doc = "{\"fields\":{";
  doc += "\"type\":" + fsStr(type) + ",";
  doc += "\"title\":" + fsStr(title) + ",";
  doc += "\"description\":" + fsStr(desc) + ",";
  doc += "\"bedId\":" + fsStr(BED_ID) + ",";
  doc += "\"handled\":" + fsBool(false) + ",";
  doc += "\"timestamp\":" + fsStr(localHmsNow()) + ",";
  doc += "\"createdAt\":" + fsInt(epochMsNow()) + ",";
  doc += "\"source\":" + fsStr("ESP32");
  doc += "}}";

  if (firestoreRequest("POST", "alerts", doc)) {
    Serial.println("[FIRESTORE] alert created: " + title);
  }
}

void pushStaffLogToFirestore(const String& uid) {
  String staffName = resolveStaffName(uid);
  String doc = "{\"fields\":{";
  doc += "\"timestamp\":" + fsStr(localHmsNow()) + ",";
  doc += "\"staffName\":" + fsStr(staffName) + ",";
  doc += "\"activityType\":" + fsStr("MFRC522 RFID Bedside Check-in") + ",";
  doc += "\"location\":" + fsStr("BED " + String(BED_ID)) + ",";
  doc += "\"bedId\":" + fsStr(BED_ID) + ",";
  doc += "\"rfidTag\":" + fsStr(uid) + ",";
  doc += "\"status\":" + fsStr("COMPLETED") + ",";
  doc += "\"createdAt\":" + fsTs(utcIsoNow());
  doc += "}}";

  if (firestoreRequest("POST", "staff", doc)) {
    Serial.println("[FIRESTORE] staff RFID log saved for " + staffName);
  }
}

// ======================= GOOGLE SHEETS WEBHOOK ==============================
void pushToGoogleSheets(const String& eventKind, const String& extraNote = "") {
  if (strlen(GOOGLE_SHEETS_WEBHOOK_URL) < 10 || WiFi.status() != WL_CONNECTED) return;

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.setTimeout(6000);
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);

  if (!http.begin(client, GOOGLE_SHEETS_WEBHOOK_URL)) return;
  http.addHeader("Content-Type", "application/json");

  String payload = "{";
  payload += "\"sheet\":\"SensorReadings\",";
  payload += "\"event\":\"" + jsonEscape(eventKind) + "\",";
  payload += "\"timestamp\":\"" + utcIsoNow() + "\",";
  payload += "\"nodeId\":\"" + String(NODE_ID) + "\",";
  payload += "\"bedId\":\"" + String(BED_ID) + "\",";
  payload += "\"heartRate\":" + String((fingerDetected && heartRateValid) ? heartRateBpm : 0, 1) + ",";
  payload += "\"spo2\":" + String((fingerDetected && spo2Valid) ? spo2 : 0, 1) + ",";
  payload += "\"temperature\":" + String(temperatureValid ? temperatureC : 0, 2) + ",";
  payload += "\"bedDistanceCm\":" + String(distanceValid ? distanceCm : 0, 1) + ",";
  payload += "\"gasAnalog\":" + String(gasAnalog) + ",";
  payload += "\"gasDetected\":" + String(gasDetected ? "true" : "false") + ",";
  payload += "\"aqi\":" + String(aqiEstimated) + ",";
  payload += "\"ecgStatus\":\"" + ecgStatusLabel() + "\",";
  payload += "\"touchSos\":" + String(touchState ? "true" : "false") + ",";
  payload += "\"rfidUid\":\"" + rfidUid + "\",";
  payload += "\"rssi\":" + String(WiFi.RSSI()) + ",";
  payload += "\"note\":\"" + jsonEscape(extraNote) + "\"";
  payload += "}";

  int code = http.POST(payload);
  Serial.printf("[SHEETS] POST status: %d\n", code);
  http.end();

  lastBeatMs = 0;
  if (max30102Available) pulseSensor.clearFIFO();
}

// ============================= WIFI CONNECT =================================
void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("[WIFI] Connecting to ");
  Serial.print(WIFI_SSID);
  unsigned long started = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - started < 20000) {
    delay(400);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.print("[WIFI] Connected! IP: http://");
    Serial.println(WiFi.localIP());
    syncNtpTime();
  } else {
    Serial.println("\n[WIFI] Connection failed; will retry.");
  }
}

// =========================== SENSOR READERS =================================
void readUltrasonic() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 25000);
  if (duration > 120) {
    float cm = duration * 0.0343f / 2.0f;
    if (cm >= 2.0f && cm <= 400.0f) {
      distanceCm = cm;
      distanceValid = true;
      return;
    }
  }
  distanceValid = false;
}

void readTemperature() {
  float temp = temperatureSensor.getTempCByIndex(0);
  if (temp != DEVICE_DISCONNECTED_C && temp > 15.0f && temp < 55.0f && temp != 85.0f) {
    temperatureC = temp;
    temperatureValid = true;
  } else {
    temperatureValid = false;
  }
  temperatureSensor.requestTemperatures();
}

void readEcg() {
  bool leadsOff = (digitalRead(AD8232_LOP_PIN) == HIGH) || (digitalRead(AD8232_LOM_PIN) == HIGH);
  int rawEcg = analogRead(AD8232_OUT_PIN);
  ecgLeadsOff = leadsOff || rawEcg < 100 || rawEcg > 4000;
  ecgValue = ecgLeadsOff ? 0 : rawEcg;

  ecgRing[ecgWriteIdx] = ecgValue;
  ecgWriteIdx = (ecgWriteIdx + 1) % ECG_BUF_SIZE;
  if (ecgCount < ECG_BUF_SIZE) ecgCount++;
}

void readPulseOximeter() {
  if (!max30102Available) return;
  pulseSensor.check();
  while (pulseSensor.available()) {
    uint32_t redVal = pulseSensor.getFIFORed();
    uint32_t irVal  = pulseSensor.getFIFOIR();
    pulseIr = (long)irVal;
    unsigned long nowMs = millis();

    if (irVal < 50000) {
      fingerDetected = false;
      heartRateBpm = 0;
      heartRateValid = false;
      spo2 = 0;
      spo2Valid = false;
      lastBeatMs = 0;
      spo2SampleCount = 0;
      dcRed = 0;
      dcIr = 0;
      sumAcRedSq = 0;
      sumAcIrSq = 0;
    } else {
      fingerDetected = true;

      // Heart Rate via beat detection
      if (checkForBeat((long)irVal)) {
        if (lastBeatMs > 0) {
          float delta = (nowMs - lastBeatMs) / 1000.0f;
          float bpm = delta > 0 ? 60.0f / delta : 0;
          if (delta > 0.30f && delta < 1.80f && bpm >= 40.0f && bpm <= 180.0f) {
            heartRateBpm = (heartRateBpm == 0) ? bpm : (heartRateBpm * 0.7f + bpm * 0.3f);
            heartRateValid = true;
          }
        }
        lastBeatMs = nowMs;
      }

      // SpO2 via rolling Red/IR AC-to-DC ratio
      if (dcRed == 0) {
        dcRed = (double)redVal;
        dcIr  = (double)irVal;
      }
      dcRed = dcRed * 0.95 + (double)redVal * 0.05;
      dcIr  = dcIr  * 0.95 + (double)irVal  * 0.05;
      double acRed = (double)redVal - dcRed;
      double acIr  = (double)irVal  - dcIr;
      sumAcRedSq += acRed * acRed;
      sumAcIrSq  += acIr  * acIr;
      spo2SampleCount++;

      if (spo2SampleCount >= 50) {
        double rmsRed = sqrt(sumAcRedSq / spo2SampleCount);
        double rmsIr  = sqrt(sumAcIrSq  / spo2SampleCount);
        if (dcRed > 1000.0 && dcIr > 1000.0 && rmsIr > 1.0) {
          double ratio = (rmsRed / dcRed) / (rmsIr / dcIr);
          double rawSpo2 = 110.0 - 25.0 * ratio;
          if (rawSpo2 > 100.0) rawSpo2 = 99.5;
          if (rawSpo2 >= 70.0 && rawSpo2 <= 100.0) {
            spo2 = (spo2 == 0) ? (float)rawSpo2 : (spo2 * 0.7f + (float)rawSpo2 * 0.3f);
            spo2Valid = true;
          }
        }
        sumAcRedSq = 0;
        sumAcIrSq = 0;
        spo2SampleCount = 0;
      }
    }
    pulseSensor.nextSample();
  }
}

void readDigitalAndRfidSensors() {
  unsigned long nowMs = millis();

  // MQ2 Gas Sensor
  gasAnalog = analogRead(MQ2_AO_PIN);
  aqiEstimated = constrain(map(gasAnalog, 0, 4095, 15, 500), 0, 500);
  gasDetected = (digitalRead(MQ2_DO_PIN) == LOW);
  if (gasDetected && !prevGasDetected && (nowMs - lastGasAlertMs >= GAS_ALERT_COOLDOWN_MS)) {
    lastGasAlertMs = nowMs;
    Serial.println("[ALERT] MQ2 Gas/Smoke threshold exceeded!");
    pushAlertToFirestore("RSP", "MQ2 GAS / AIR QUALITY ALERT", "Elevated gas detected on BED " + String(BED_ID) + " (Analog: " + String(gasAnalog) + ")");
    pushTelemetryToFirestore();
    pushToGoogleSheets("GAS_ALERT", "Analog=" + String(gasAnalog));
  }
  prevGasDetected = gasDetected;

  // Capacitive Touch SOS Sensor (debounced rising edge)
  bool rawTouch = (digitalRead(TOUCH_PIN) == HIGH);
  if (rawTouch) {
    if (touchHighSinceMs == 0) touchHighSinceMs = nowMs;
    touchState = (nowMs - touchHighSinceMs >= 80);
  } else {
    touchHighSinceMs = 0;
    touchState = false;
  }

  if (touchState && !prevTouchState && (nowMs - lastSosAlertMs >= SOS_COOLDOWN_MS)) {
    lastSosAlertMs = nowMs;
    Serial.println("[ALERT] Capacitive Touch SOS triggered!");
    pushAlertToFirestore("SOS", "CAPACITIVE TOUCH SOS: BED COMFORT REQUEST", "Physical touch SOS button activated on BED " + String(BED_ID) + " (" + String(NODE_ID) + ")");
    pushTelemetryToFirestore();
    pushToGoogleSheets("SOS_BUTTON", "Physical Touch SOS pressed");
  }
  prevTouchState = touchState;

  // RC522 RFID Reader
  if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) {
    String uid = "";
    for (byte i = 0; i < rfid.uid.size; i++) {
      if (rfid.uid.uidByte[i] < 0x10) uid += "0";
      uid += String(rfid.uid.uidByte[i], HEX);
      if (i + 1 < rfid.uid.size) uid += ":";
    }
    uid.toUpperCase();
    rfid.PICC_HaltA();
    rfid.PCD_StopCrypto1();

    if (uid != lastScannedUid || (nowMs - lastRfidMs >= RFID_COOLDOWN_MS)) {
      rfidUid = uid;
      lastScannedUid = uid;
      lastRfidMs = nowMs;
      Serial.println("[RFID] Card scanned: " + uid);
      pushStaffLogToFirestore(uid);
      pushTelemetryToFirestore();
      pushToGoogleSheets("RFID_SCAN", resolveStaffName(uid));
    }
  }
}

// =============================== SETUP ======================================
void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n=== HospitalOS ESP32 Bedside Firmware Starting ===");

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(MQ2_DO_PIN, INPUT);
  pinMode(MQ2_AO_PIN, INPUT);
  pinMode(TOUCH_PIN, INPUT);
  pinMode(AD8232_OUT_PIN, INPUT);
  pinMode(AD8232_LOP_PIN, INPUT_PULLDOWN);
  pinMode(AD8232_LOM_PIN, INPUT_PULLDOWN);

  SPI.begin(RFID_SCK_PIN, RFID_MISO_PIN, RFID_MOSI_PIN, RFID_SS_PIN);
  rfid.PCD_Init();
  Serial.println("[INIT] RC522 RFID ready");

  temperatureSensor.begin();
  temperatureSensor.setWaitForConversion(false);
  temperatureSensor.requestTemperatures();
  Serial.println("[INIT] DS18B20 ready");

  Wire.begin(MAX30102_SDA, MAX30102_SCL);
  max30102Available = pulseSensor.begin(Wire, I2C_SPEED_FAST);
  if (max30102Available) {
    pulseSensor.setup(0x24, 4, 2, 100, 411, 4096);
    Serial.println("[INIT] MAX30102 ready");
  } else {
    Serial.println("[WARN] MAX30102 not found on SDA=21 SCL=22");
  }

  connectWiFi();

  server.on("/api/telemetry", HTTP_GET, handleTelemetry);
  server.on("/api/health", HTTP_GET, handleHealth);
  server.on("/api/telemetry", HTTP_OPTIONS, handleOptions);
  server.on("/api/health", HTTP_OPTIONS, handleOptions);
  server.begin();
  Serial.println("[HTTP] Local API ready at /api/telemetry");
}

// ================================ LOOP ======================================
void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  server.handleClient();

  unsigned long nowMs = millis();

  // High-rate continuous reads
  readPulseOximeter();
  readDigitalAndRfidSensors();

  if (nowMs - lastEcgMs >= ECG_SAMPLE_INTERVAL_MS) {
    lastEcgMs = nowMs;
    readEcg();
  }

  if (nowMs - lastUltrasonicMs >= ULTRASONIC_INTERVAL_MS) {
    lastUltrasonicMs = nowMs;
    readUltrasonic();
  }

  if (nowMs - lastTempMs >= TEMP_INTERVAL_MS) {
    lastTempMs = nowMs;
    readTemperature();
  }

  if (nowMs - lastSerialMs >= SERIAL_LOG_INTERVAL_MS) {
    lastSerialMs = nowMs;
    Serial.println(telemetryJson());
  }

  // Initial cloud sync right after first sensor cycle (~2.5s after boot)
  if (!initialSyncDone && WiFi.status() == WL_CONNECTED && nowMs > 2500) {
    initialSyncDone = true;
    pushDeviceHeartbeatToFirestore();
    pushTelemetryToFirestore();
    pushSensorReadingToFirestore();
    lastDeviceMs = nowMs;
    lastTelemetryMs = nowMs;
    lastHistoryMs = nowMs;
    lastSheetsMs = nowMs;
  }

  // Periodic Firebase Firestore + Google Sheets sync
  if (initialSyncDone && WiFi.status() == WL_CONNECTED) {
    if (nowMs - lastTelemetryMs >= TELEMETRY_PUSH_INTERVAL_MS) {
      lastTelemetryMs = nowMs;
      pushTelemetryToFirestore();
    }
    if (nowMs - lastDeviceMs >= DEVICE_HEARTBEAT_MS) {
      lastDeviceMs = nowMs;
      pushDeviceHeartbeatToFirestore();
    }
    if (nowMs - lastHistoryMs >= HISTORY_PUSH_INTERVAL_MS) {
      lastHistoryMs = nowMs;
      pushSensorReadingToFirestore();
    }
    if (nowMs - lastSheetsMs >= SHEETS_PUSH_INTERVAL_MS) {
      lastSheetsMs = nowMs;
      pushToGoogleSheets("PERIODIC_TELEMETRY");
    }
  }
}
