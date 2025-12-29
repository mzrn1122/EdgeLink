from machine import Pin, I2C, ADC
import time
import bme280  # Ensure bme280.py is saved on your Pico

# ==========================================
# 1. CONFIGURATION
# ==========================================

# --- Rain Gauge Settings ---
MM_PER_PULSE = 0.173      # Rain in mm per movement
mm_total = 0.0            # Total rain counter

# --- Hall Effect Settings (Analog GP26) ---
analog_sensor = ADC(26)
led = Pin(25, Pin.OUT)    # Onboard LED
HALL_THRESHOLD = 2000     # Sensitivity

# --- BME280 Settings (I2C GP0 & GP1) ---
i2c = I2C(0, sda=Pin(0), scl=Pin(1), freq=400000)
bme_sensor = None 

print("--- SYSTEM STARTUP ---")

# ==========================================
# 2. CALIBRATION & SETUP
# ==========================================

# --- A. Hall Calibration (Finding "Zero") ---
print("1. Calibrating Hall Sensor... (Keep magnet away)")
time.sleep(2)

total = 0
for _ in range(10):
    total += analog_sensor.read_u16()
    time.sleep(0.05)
baseline_value = total // 10
print(f"   -> Baseline set at: {baseline_value}")

# Set initial previous state to avoid false counting at startup
initial_reading = analog_sensor.read_u16()
if abs(initial_reading - baseline_value) > HALL_THRESHOLD:
    prev_magnet_status = 1
else:
    prev_magnet_status = 0

# --- B. BME280 Initialization ---
print("2. Scanning for BME280...")
devices = i2c.scan()
if devices:
    try:
        bme_sensor = bme280.BME280(i2c=i2c, address=devices[0])
        print(f"   -> BME280 Found at {hex(devices[0])}")
    except Exception as e:
        print(f"   -> Error connecting BME280: {e}")
else:
    print("   -> ERROR: BME280 NOT FOUND!")

print("\n--- RAIN GAUGE & WEATHER STATION RUNNING ---")

# ==========================================
# 3. MAIN LOOP
# ==========================================

while True:
    # --- PART 1: READ HALL SENSOR ---
    current_reading = analog_sensor.read_u16()
    diff = abs(current_reading - baseline_value)
    
    # Determine Digital State (1 or 0)
    if diff > HALL_THRESHOLD:
        current_magnet_status = 1  # Magnet Detected
        led.value(1)
    else:
        current_magnet_status = 0  # No Magnet
        led.value(0)

    # --- PART 2: RAIN GAUGE LOGIC ---
    if current_magnet_status != prev_magnet_status:
        mm_total += MM_PER_PULSE
        prev_magnet_status = current_magnet_status
        print(f"*** TIP DETECTED! Rain added. Total: {mm_total:.3f} mm ***")

    # --- PART 3: READ BME280 ---
    t, p, h = "Err", "Err", "Err"
    if bme_sensor:
        try:
            t = bme_sensor.temperature
            p = bme_sensor.pressure  # Reading Pressure
            h = bme_sensor.humidity
        except:
            pass

    # --- PART 4: DASHBOARD OUTPUT ---
    # Added Pressure (p) to the display line below:
    print(f"Rain: {mm_total:.3f} mm | Temp: {t} | Press: {p} | Hum: {h}")

    time.sleep(0.5)