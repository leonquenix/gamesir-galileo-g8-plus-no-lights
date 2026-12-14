# GameSir G8+ (Galileo) Bluetooth: LED 5% / off

## The problem

There is no official way to turn the lights off on the G8+. Worse, when you connect it over USB, the M button
lights up too. Even covering it with black tape doesn't help: the light still bleeds through.

## The solution

This firmware patch turns the dim lighting mode into no lighting at all. You get two modes, **5%** and **0%**,
and you switch between them the usual way: **hold M + "+" for 5 seconds**.

A **1-byte** patch for the official **GameSir G8+ Bluetooth** firmware **2.20** that changes the two LED
brightness levels (the main button LED and, when connected over USB, the M button LED):

| Mode | Stock firmware | With this patch |
|---|---|---|
| Normal | 100% | **5%** (the same brightness as the stock dim mode) |
| Dim mode (**hold M + "+" for 5 s**) | 5% | **Off** |

The shortcut is unchanged (**hold M + "+" for 5 seconds** to toggle), and the selected level is still saved when
the controller is turned off. It works in every mode (Xbox, DS4, Android) and over both Bluetooth and USB.

> **Use at your own risk.** Flashing modified firmware can make the controller unusable and comes with no
> warranty. Tested on **one** controller. This project is not affiliated with GameSir.

## Requirements

- A **GameSir G8+ Bluetooth** (not the wired MFi model) on firmware **2.20**.
- GameSir's official firmware **2.20** (`g8-bluetooth-firmware-2.20.zip`, or the `ota.bin` inside it).
  It is **not** included in this repository because it belongs to GameSir. The script only accepts the exact
  official file (`ota.bin` sha256: `8e5d2d0c49eecbc9e9bad78adf11e9e43a501c088693c9fdd4eea46978768160`).
- [Node.js](https://nodejs.org) (any recent version; no extra packages).
- The GameSir app on your phone, to install the file.

## Where to find the 2.20 firmware?

GameSir shares the official firmware files on the **official GameSir Discord server**: look in the **G8+**
category for `g8-bluetooth-firmware-2.20.zip`. Download the zip as it is; `build.js` checks that it is the exact
official 2.20 file and refuses anything else.

## Usage

1. Download this repository (**Code → Download ZIP**) and extract it.
2. Put the official `g8-bluetooth-firmware-2.20.zip` in the same folder.
3. Open a terminal in that folder and run:

   ```
   node build.js g8-bluetooth-firmware-2.20.zip
   ```

   This creates `g8-bluetooth-firmware-2.30.zip`. The version number 2.30 only makes the GameSir app accept the
   file as newer than 2.20.
4. Copy `g8-bluetooth-firmware-2.30.zip` to your phone.
5. In the GameSir app, run a firmware update using **local file** and select that zip. Keep the controller on
   and close to the phone until it finishes.
6. If the controller was paired with a device, remove the old pairing and pair it again.

Done: the LED now starts at 5%. Hold **M + "+" for 5 seconds** to turn it off, and again to go back to 5%.

## Going back to stock

The app only installs a version higher than the last one installed. Rename the **official** zip (without
extracting it) to a higher version, for example `g8-bluetooth-firmware-2.31.zip`, and install it as a local file.

If the controller stops responding: while it is on, hold **screenshot + Start for ~1 s** (recovery mode,
light blue blinking) and update it with the GameSir app. There is no guarantee that recovery works in every case.

## Side effects

- Nothing besides the LED changes: input, sticks, Bluetooth, USB, rumble and modes are stock. The replaced
  instruction has the same size and the same execution time.
- In **off** mode, the status light (pairing blink, mode colour, charging, low battery) is off as well. Switch
  back to 5% when you need to see it.
- At 5% each colour channel only has 4 levels, so fade effects look stepped. This is the same as the stock dim mode.

## How it works

Addresses are in the decrypted image (address = file offset + `0x1E00000`). The chip is a Jieli (pi32v2 CPU).

- The task that renders the 8 LEDs (`0x1E13626`..`0x1E13820`) computes each colour channel as `colour >> 2` and
  writes it to the buffer sent to the hardware.
- With dim mode on (a saved flag, toggled by the M + "+" combo), the function at `0x1E12DF0` applies
  `(x >> 4) & 0x0F0F0F` on top of that: `colour >> 6` in total, the stock "5%".
- The patch changes `r1 = r1 >> 2` to `r1 = r1 >> 6` at `0x1E137AC` (`91 a2` → `91 a6`). Normal mode now gives
  `colour >> 6` (the old 5%) and dim mode gives `(colour >> 6) >> 4` = 0.

The patch lives in [`patch/edits_led_dim.txt`](patch/edits_led_dim.txt), in controller-mod-tool's `offset:bytes`
format, and can be combined with that project's mods. [`build.js`](build.js) decrypts the firmware, applies the
patch, recomputes the CRCs, encrypts it again and checks that no other byte changed.

## Credits

- **[jun182/controller-mod-tool](https://github.com/jun182/controller-mod-tool)** (MIT): all the groundwork on the
  G8+ firmware (encryption, file format, CRCs, patch format and the GameSir app install method). `build.js` is a
  Node.js adaptation of that project's `g8fw.py`. If you want more mods (independent back buttons, input speed,
  stick smoothing, screenshot button and more), use the original project.
- **[enij90/legion-g9-firmware](https://github.com/enij90/legion-g9-firmware)**: the Lenovo Legion G9 work (same
  Jieli chip family) that controller-mod-tool builds on.
- Jieli, for the pi32v2 toolchain used to disassemble the firmware and assemble the new instruction.

## License

MIT, like the original project. See [LICENSE](LICENSE).
