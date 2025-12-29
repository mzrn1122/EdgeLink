from machine import Pin, ADC
import time

# --- SETUP ---
# We use the Analog pin (GP26) since you confirmed it works
analog_sensor = ADC(26)
led = Pin(25, Pin.OUT) # Onboard LED

print("Calibrating... Keep magnet away for 2 seconds.")
time.sleep(2)

# 1. Determine the "Resting" value (zero magnetic field)
# We take 10 samples and average them to get a baseline
total = 0
for _ in range(10):
    total += analog_sensor.read_u16()
    time.sleep(0.05)
baseline_value = total // 10

print(f"Baseline set at: {baseline_value}")
print("System Ready! Bring magnet close.")

# 2. Set Sensitivity (Lower = More Sensitive, Higher = Less False Alarms)
# 2000 is a good starting point for strong magnets
THRESHOLD = 2000 

# --- MAIN LOOP ---
while True:
    # Read current strength
    current_reading = analog_sensor.read_u16()
    
    # Calculate how far we are from the baseline
    diff = abs(current_reading - baseline_value)
    
    # --- LOGIC: Create our own Digital Signal ---
    # If the difference is bigger than our threshold, a magnet is there.
    if diff > THRESHOLD:
        digital_output = 1  # Magnet Detected
        status = "🧲 DETECTED!"
        led.value(1)        # Turn on Pico LED
    else:
        digital_output = 0  # No Magnet
        status = "..."
        led.value(0)        # Turn off Pico LED

    # Print clean 1/0 output like you wanted
    print(f"Output: {digital_output} | {status} | (Raw: {current_reading})")
    
    time.sleep(0.1)