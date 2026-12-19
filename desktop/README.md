# Desktop app (Windows)

Two icons on your desktop open Gourmet Pizza AI in its own window, with no address bar or tabs:

- **Pizza Dashboard**: the staff dashboard
- **Call Eric**: the customer ordering screen

If the app isn't running yet, the icon starts it first. A small minimized window called **next-server** appears in the taskbar. That is the app itself. Close it to stop the app.

After you change code or the menu, the next start rebuilds the app first. That takes about a minute. Other starts take a few seconds.

It still runs only on this computer (localhost:3000). Nothing is installed and nothing goes online except the ElevenLabs voice, same as before.

## Set up or repair the icons

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File desktop\Install-Shortcuts.ps1
```

To remove them, delete the two icons from your desktop.

## Files

- `Start-GourmetPizza.ps1`: starts the app if needed and opens the window. Uses Microsoft Edge's app mode, or your default browser if Edge is missing.
- `Install-Shortcuts.ps1`: makes the two desktop icons.
- `gourmet-pizza.ico`: the icon, drawn from the app's pizza mark.

Note: while the desktop app is running it uses port 3000, so `npm run dev` can't start. Close the next-server window first.
