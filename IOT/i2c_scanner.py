from machine import I2C, Pin
i2c = I2C(0, sda=Pin(0), scl=Pin(1))
print("Scanning I2C bus...")
devices = i2c.scan()

if devices:
    for device in devices:
        print(f"Device found at decimal: {device} | hex: {hex(device)}")
else:
    print("No I2C devices found. Check your wiring and power!")