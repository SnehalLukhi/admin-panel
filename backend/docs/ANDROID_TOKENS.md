# Tokens (coins): Android integration

Base URL: `https://<server>/hair` (every path below starts with `/hair`). No API key header is needed on these routes.

Every user has a token balance, tied to a `device_id`. A new device gets 50 free tokens once. Each image generation costs tokens. The server charges and refunds automatically, so the app only sends `device_id` and shows the balance it gets back.

## 1. device_id (important)

Use `Settings.Secure.ANDROID_ID`. It survives uninstall and reinstall, so the user keeps the tokens they have left.
Do not use a random UUID kept in app storage: it is deleted on uninstall, and the user would get 50 new free tokens each time.
Allowed characters: letters, digits, `. _ : -` (1 to 128 characters).

```kotlin
val deviceId = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID)
```

## 2. On app start: register the device and read the balance

`POST /hair/api/register-device` (JSON)

```json
{ "device_id": "<ANDROID_ID>", "platform": "android", "app_version": "1.0.0" }
```

Response (`201` the first time, `200` afterwards):

```json
{ "success": true, "data": { "device_id": "...", "is_new_user": true, "welcome_tokens": 50, "tokens": 50, "message": "Welcome! 50 free tokens added." } }
```

Show `data.tokens` in the UI. Call this on every app start: it never grants the welcome tokens twice.

## 3. Generating an image

Send `device_id` as a field in every generation request (multipart/form-data):

| Endpoint | Fields besides `image` and `device_id` |
|---|---|
| `POST /hair/api/hairstyle` | `hair_style` + `color`, or `beard_style` |
| `POST /hair/api/ai-photography` | `style_title`, `style_desc`, optional `image_size` |
| `POST /hair/api/portrait-animation` | `type` |
| `POST /hair/api/smart-skin` | optional `retouch_degree`, `whitening_degree` |

The tokens are taken before the image is generated. If generation fails, they are refunded.

Success:

```json
{ "success": true, "image": "https://.../result.png", "tokens": 49 }
```

`tokens` is the balance after the charge. Update the UI from it.

## 4. Errors to handle

| Status | `code` | What to do |
|---|---|---|
| 402 | `INSUFFICIENT_TOKENS` | Not enough tokens. Body has `tokens` (current balance) and `required`. Show the "get more tokens" screen. |
| 400 | `DEVICE_ID_REQUIRED` / `DEVICE_ID_INVALID` | `device_id` is missing or malformed. |
| 4xx / 5xx other | | Generation failed; tokens were refunded; the body's `tokens` is the restored balance. Show an error and let the user retry. |

## 5. Notes

- The price per image is set by the admin and can change, so do not hard-code it. Read `required` from a 402 response, or the difference between two `tokens` values.
- Tokens are given manually by the admin, by device id (admin panel, Users & devices, "Give tokens"). Show the user their device id (for example in Settings) so they can send it to support.
- A factory reset or a new phone gets a new `ANDROID_ID`, so that device gets 50 new welcome tokens.
