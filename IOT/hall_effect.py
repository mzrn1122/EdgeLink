from machine import Pin, ADC
import time

# --- Setup ---
# Digital Pin (D0): Reads 1 (High) normally, 0 (Low) when magnet detected
digital_sensor = Pin(15, Pin.IN, Pin.PULL_UP)

# Analog Pin (A0): Reads voltage variations (0-65535)
# Only works if your module has a Linear Sensor (like 49E) installed
analog_sensor = ADC(26)

print("System Ready. Bring a magnet close...")

while True:
    # Read Digital State
    is_magnet_near = digital_sensor.value()
    
    # Read Analog Value
    raw_strength = analog_sensor.read_u16()
    
    # --- Logic ---
    if is_magnet_near == 0:  # Active Low
        status = "🧲 DETECTED!"
    else:
        status = "NOT DETECTED"
        
    # Print both values so you can debug
    print(f"Digital: {is_magnet_near} ({status}) | Analog Reading: {raw_strength}")
    
    time.sleep(0.2)