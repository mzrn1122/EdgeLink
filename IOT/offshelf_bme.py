from machine import Pin, I2C
import time
import bme280  # Uses your existing library

# CONFIGURATION
# SDA -> GP0, SCL -> GP1
i2c = I2C(0, sda=Pin(0), scl=Pin(1), freq=400000)

print("--- BME280 Test Started ---")

# STEP 1: Scan for the device
print("Scanning I2C bus...")
devices = i2c.scan()

if len(devices) == 0:
    print("ERROR: No I2C device found!")
    print("Check your wiring: SDA->GP0, SCL->GP1, VCC->3.3V, GND->GND")
else:
    print(f"Device found at address: {hex(devices[0])}")
    
    # STEP 2: Read Data
    try:
        # We pass the address and i2c object slightly differently for this library
        bme = bme280.BME280(i2c=i2c, address=devices[0])
        
        while True:
            # FIX: Read values individually using the properties in your library
            temp = bme.temperature
            press = bme.pressure
            hum = bme.humidity
            
            print(f"Temp: {temp} | Pressure: {press} | Humidity: {hum}")
            time.sleep(1)
            
    except Exception as e:
        print("Error reading sensor data:", e)