from machine import Pin, I2C, ADC
import time
import network
import urequests
import bme280

# ==========================================
# CONFIGURATION
# ==========================================
WIFI_SSID = "YOUR_WIFI_SSID"
WIFI_PASSWORD = "YOUR_WIFI_PASSWORD"

# Main Data Channel (Temperature, Humidity, Pressure, Rain Detection)
THINGSPEAK_WRITE_API_KEY = "YOUR_WRITE_API_KEY"
THINGSPEAK_CHANNEL_ID = "YOUR_CHANNEL_ID"

# LED Control Channel
LED_CONTROL_CHANNEL_ID = "YOUR_LED_CHANNEL_ID"
LED_READ_API_KEY = "YOUR_LED_READ_API_KEY"  # Optional

API_URL = "http://api.thingspeak.com"

# ==========================================
# HARDWARE SETUP
# ==========================================
# Hall Effect Sensor (Rain Detection)
analog_sensor = ADC(26)
HALL_THRESHOLD = 2000

# Built-in LED
builtin_led = Pin("LED", Pin.OUT)
builtin_led.off()

# BME280 Sensor
i2c = I2C(0, sda=Pin(0), scl=Pin(1), freq=400000)
bme_sensor = None

# ==========================================
# INITIALIZATION
# ==========================================
print("\n" + "="*50)
print("    RAIN GAUGE IoT SYSTEM - UMT")
print("="*50)

# Calibrate Hall Sensor
print("🔧 Calibrating Hall Sensor...")
time.sleep(2)
total = 0
for _ in range(10):
    total += analog_sensor.read_u16()
    time.sleep(0.05)
baseline_value = total // 10
print(f"   ✓ Baseline set at: {baseline_value}")

# Initialize BME280
print("🔍 Scanning for BME280...")
devices = i2c.scan()
if devices:
    try:
        bme_sensor = bme280.BME280(i2c=i2c, address=devices[0])
        print(f"   ✓ BME280 Found at {hex(devices[0])}")
    except Exception as e:
        print(f"   ✗ Error: {e}")
else:
    print("   ✗ BME280 NOT FOUND!")

# Connect to WiFi
print("📡 Connecting to WiFi '{}'...".format(WIFI_SSID))
wlan = network.WLAN(network.STA_IF)
wlan.active(True)
wlan.connect(WIFI_SSID, WIFI_PASSWORD)

while not wlan.isconnected():
    time.sleep(1)
    print(".", end="")

config = wlan.ifconfig()
print("\n   ✓ Connected! IP:", config[0])

print("\n" + "="*50)
print("SYSTEM READY")
print("- Sending data every 20 seconds")
print("- Checking LED control every 20 seconds")
print("="*50 + "\n")

# ==========================================
# HELPER FUNCTIONS
# ==========================================
def read_led_control():
    """Read LED control from ThingSpeak Field 4"""
    try:
        if LED_READ_API_KEY and LED_READ_API_KEY != "YOUR_LED_READ_API_KEY":
            url = f"{API_URL}/channels/{LED_CONTROL_CHANNEL_ID}/fields/4/last?api_key={LED_READ_API_KEY}"
        else:
            url = f"{API_URL}/channels/{LED_CONTROL_CHANNEL_ID}/fields/4/last"
        
        response = urequests.get(url)
        
        if response.status_code == 200:
            value = response.text.strip()
            response.close()
            return value
        else:
            response.close()
            return None
    except Exception as e:
        print(f"LED Control Read Error: {e}")
        return None

def control_led(value):
    """Control built-in LED: 1=ON, 0=OFF"""
    try:
        if value == "1" or value == 1:
            builtin_led.on()
            print("   💡 LED: ON")
            return True
        elif value == "0" or value == 0:
            builtin_led.off()
            print("   ⚫ LED: OFF")
            return True
        return False
    except Exception as e:
        print(f"LED Control Error: {e}")
        return False

# ==========================================
# MAIN LOOP
# ==========================================
while True:
    try:
        # Reconnect WiFi if disconnected
        while not wlan.isconnected():
            print("🔄 Reconnecting to WiFi...")
            wlan.connect(WIFI_SSID, WIFI_PASSWORD)
            time.sleep(5)
        
        # --- READ SENSORS ---
        # 1. Hall Effect (Rain Detection)
        current_hall = analog_sensor.read_u16()
        diff = abs(current_hall - baseline_value)
        rain_detected = 1 if diff > HALL_THRESHOLD else 0
        
        # 2. BME280 Sensors
        temperature = 0.0
        pressure = 0.0
        humidity = 0.0
        
        if bme_sensor:
            try:
                temperature = float(bme_sensor.temperature.replace('C', ''))
                pressure = float(bme_sensor.pressure.replace('hPa', ''))
                humidity = float(bme_sensor.humidity.replace('%', ''))
            except Exception as e:
                print(f"BME280 Read Error: {e}")
        
        # --- SEND TO THINGSPEAK ---
        print(f"\n📊 Sensor Readings:")
        print(f"   🌡️  Temperature: {temperature}°C")
        print(f"   💧 Humidity: {humidity}%")
        print(f"   📊 Pressure: {pressure} hPa")
        print(f"   🌧️  Rain: {'DETECTED!' if rain_detected else 'None'}")
        
        url = (f"{API_URL}/update?api_key={THINGSPEAK_WRITE_API_KEY}"
               f"&field1={temperature}"
               f"&field2={humidity}"
               f"&field3={pressure}"
               f"&field4={rain_detected}")
        
        response = urequests.get(url)
        print(f"   ✓ ThingSpeak Update: Entry #{response.text}")
        response.close()
        
        # --- CHECK LED CONTROL ---
        if LED_CONTROL_CHANNEL_ID != "YOUR_LED_CHANNEL_ID":
            led_value = read_led_control()
            if led_value:
                control_led(led_value)
        
        print("-" * 50)
        time.sleep(20)
        
    except OSError as e:
        print(f"Network Error: {e}")
        time.sleep(10)
    except Exception as e:
        print(f"Unexpected Error: {e}")
        time.sleep(10)