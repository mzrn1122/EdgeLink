import machine
i2c = machine.I2C(0, scl=machine.Pin(1), sda=machine.Pin(0))
print("Scanning I2C bus...")
devices = i2c.scan()
if devices:
    for d in devices:
        print(f"Found device at address: {hex(d)}")
else:
    print("No I2C devices found. Check your wiring and pull-up resistors.")