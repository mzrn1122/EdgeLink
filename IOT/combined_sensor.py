from machine import Pin, I2C, ADC
import time
import bme280  # Ensure your library file is saved on the Pico

# ==========================================
# 1. CONFIGURATION & SETUP
# ==========================================

# --- Hall Effect Setup (Analog GP26) ---
analog_sensor = ADC(26)
led = Pin(25, Pin.OUT)  # Onboard LED
HALL_THRESHOLD = 2000   # Adjust if needed (Sensitivity)

# --- BME280 Setup (I2C GP0 & GP1) ---
i2c = I2C(0, sda=Pin(0), scl=Pin(1), freq=400000)
bme_sensor = None # Placeholder

print("--- SYSTEM STARTUP ---")

# ==========================================
# 2. CALIBRATION & INITIALIZATION
# ==========================================

# --- A. Hall Calibration ---
print("1. Calibrating Hall Sensor... (Keep magnet away)")
time.sleep(2)

total = 0
for _ in range(10):
    total += analog_sensor.read_u16()
    time.sleep(0.05)
baseline_value = total // 10
print(f"   -> Baseline set at: {baseline_value}")

# --- B. BME280 Initialization ---
print("2. Scanning for BME280...")
devices = i2c.scan()

if devices:
    try:
        # Initialize the sensor using the address found
        bme_sensor = bme280.BME280(i2c=i2c, address=devices[0])
        print(f"   -> BME280 Found at {hex(devices[0])}")
    except Exception as e:
        print(f"   -> Error connecting BME280: {e}")
else:
    print("   -> ERROR: BME280 NOT FOUND! (Check wiring)")

print("\n--- MAIN LOOP STARTED ---")
print("(Move magnet to GP26 sensor to see changes)\n")

# ==========================================
# 3. MAIN LOOP
# ==========================================

while True:
    # --- PART 1: READ HALL EFFECT ---
    current_hall_reading = analog_sensor.read_u16()
    diff = abs(current_hall_reading - baseline_value)
    
    # Logic: If reading deviates from baseline > threshold => Magnet
    if diff > HALL_THRESHOLD:
        magnet_status = 1
        magnet_icon = "🧲 DETECTED!"
        led.value(1) # LED ON
    else:
        magnet_status = 0
        magnet_icon = "..."
        led.value(0) # LED OFF

    # --- PART 2: READ BME280 ---
    # Default values in case of error
    t, p, h = "Err", "Err", "Err"
    
    if bme_sensor:
        try:
            # Using the properties you confirmed work
            t = bme_sensor.temperature
            p = bme_sensor.pressure
            h = bme_sensor.humidity
        except Exception:
            t = "Read Error"

    # --- PART 3: PRINT COMBINED OUTPUT ---
    # We print everything in one clean line
    print(f"Magnet: {magnet_status} ({magnet_icon}) | T: {t} | P: {p} | H: {h}")

    # Delay to make the text readable (0.5 seconds)
    time.sleep(0.5)