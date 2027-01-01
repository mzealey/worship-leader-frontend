# Song submission API

Specification for the new song submit / correct endpoint used by the Submit New
Song and Correct Song screens. The frontend currently posts to this endpoint;
the backend implementation can be added beside the existing `/api/app/v2`
feedback endpoints (Python FastAPI `songs/api/v2.py`).

## Endpoint

`POST /api/app/v2/song_submission`

Request body: `multipart/form-data` (multipart is required because of the
optional file uploads; all text parts are UTF-8 strings).

Authentication: none (public endpoint, same as the legacy `/api/app/song_upload`
and `/api/app/v2/app_feedback` endpoints). The submitting email is the contact
address for follow-up.

## Form fields

| Field                 | Required      | Type                                | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `email`               | yes           | string                              | Valid email address. Stored locally by the client and reused by the feedback dialog and future submissions.                                                                                                                                                                                                                                                                                                                                 |
| `title`               | yes           | string                              | Main song title, trimmed, non-empty.                                                                                                                                                                                                                                                                                                                                                                                                        |
| `alternative_titles`  | no            | JSON array of strings               | e.g. `["Amazing Grace","How Sweet the Sound"]`. Trimmed and blank items removed.                                                                                                                                                                                                                                                                                                                                                            |
| `language`            | conditionally | string                              | Existing song language code, e.g. `en` or `tr`. Required unless `new_language_name` is supplied.                                                                                                                                                                                                                                                                                                                                            |
| `new_language_name`   | conditionally | string                              | Language name typed by the user when adding a new language. Required instead of `language` for a new language.                                                                                                                                                                                                                                                                                                                              |
| `format`              | yes           | `chords` \| `opensong` \| `elvanto` | Input format of `content`.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `content`             | yes           | string                              | Raw song text in the selected format (lyrics/chords). Client validates that it contains lyrics and looks like the chosen format.                                                                                                                                                                                                                                                                                                            |
| `attributions`        | yes           | JSON array of objects               | `song_info` entries: `[{"type":"wordsandmusic","value":"Name"}, ...]`. Types: `wordsandmusic`, `words`, `music`, `translator`, `arrangedby`, `copyright`, `sref`. At least one non-empty value is required. Blank rows are omitted.                                                                                                                                                                                                         |
| `other_info`          | no            | string                              | Optional notes about the song; the backend can store this as a `song_info` entry of type `comment`.                                                                                                                                                                                                                                                                                                                                         |
| `files`               | no            | file, repeatable                    | Zero or more upload files accepted by the editor upload endpoint: MP3 or other audio (`.mp3`, `.m4a`, `.aiff`, `.mp4`, `.aac`, `.3gpp`, `.wma`, `.wav`, `.mpg`, `.mpeg`, `.ogg`, `.qta`), sheet music (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.xml`, `.musicxml`, `.mxl`, `.abc`, `.mscz`, `.mscx`, `.sib`, `.mus`, `.cap`, `.nwc`). Maximum 20 files, 50 MB each. No per-file type is sent; the backend can sort/categorise by extension later. |
| `video_links`         | no            | JSON array of strings               | Optional YouTube or other video URLs (`http://` or `https://`).                                                                                                                                                                                                                                                                                                                                                                             |
| `copyright_confirmed` | conditionally | `true` \| `false`                   | Must be `true` when at least one file is attached. Confirms the submitter created the uploaded files or has copyright permission to share them.                                                                                                                                                                                                                                                                                             |
| `song_id`             | no            | integer                             | Present when correcting an existing song (Correct Song). Omit for new submissions.                                                                                                                                                                                                                                                                                                                                                          |
| `uuid`                | yes           | string                              | Per-device client UUID (same value sent by the feedback endpoints). Useful for de-duplication and abuse handling.                                                                                                                                                                                                                                                                                                                           |
| `client_type`         | no            | string                              | `www`, `app`, `chr`, `and`, `ios`, etc.                                                                                                                                                                                                                                                                                                                                                                                                     |
| `app_version`         | no            | string                              | Client app version.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `ui_language`         | no            | string                              | Current UI locale.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `browser_languages`   | no            | JSON array of strings               | Client browser languages.                                                                                                                                                                                                                                                                                                                                                                                                                   |

### Example

```http
POST /api/app/v2/song_submission HTTP/1.1
Content-Type: multipart/form-data; boundary=...

--boundary
Content-Disposition: form-data; name="email"

user@example.com
--boundary
Content-Disposition: form-data; name="title"

Amazing Grace
--boundary
Content-Disposition: form-data; name="alternative_titles"

[]
--boundary
Content-Disposition: form-data; name="language"

en
--boundary
Content-Disposition: form-data; name="format"

chords
--boundary
Content-Disposition: form-data; name="content"

Amazing grace how sweet the sound
--boundary
Content-Disposition: form-data; name="attributions"

[{"type":"wordsandmusic","value":"John Newton"}]
--boundary
Content-Disposition: form-data; name="other_info"

Public domain
--boundary
Content-Disposition: form-data; name="files"; filename="amazing-grace.mp3"
Content-Type: audio/mpeg

<mp3 bytes>
--boundary
Content-Disposition: form-data; name="files"; filename="lead-sheet.pdf"
Content-Type: application/pdf

<pdf bytes>
--boundary
Content-Disposition: form-data; name="video_links"

["https://www.youtube.com/watch?v=example"]
--boundary
Content-Disposition: form-data; name="copyright_confirmed"

true
--boundary--
```

## Responses

Success: `200 OK`

```json
{ "success": true }
```

Validation or request error: `400` / `422`

```json
{
    "success": false,
    "error": "Human readable message",
    "field_errors": { "title": "Enter the song title" }
}
```

File too large: `413`. Rate limit / abuse protection: `429`. Network or server
failure: `5xx`. The frontend treats any non-2xx response or `success: false` as
a failed submission and keeps the form contents so the user can retry.

## Backend behaviour (proposed)

1. Validate all fields and files; ensure `new_language_name` is not empty when
   `language` is absent, enforce the editor's accepted file extensions and
   count/size limits, validate video links and require
   `copyright_confirmed=true` when files are attached.
2. Resolve `song_id` for corrections; reject unknown or deleted song ids.
3. Create a pending submission record (or a `song_update_requests`-style row) in
   the database with the structured fields and uploaded files stored for review.
   Keep the original submitted text and format so it can be parsed later with
   the selected parser (`tab`/`opensong`/`elvanto`), using `new_language_name`
   to flag a new song language if one is requested. Files can be sorted later
   by extension into the editor's file types (`mp3`, `musicxml`, `sheetpdf`,
   `sheetimg`, with audio conversion like `Edit::file_upload`), and video links
   saved as `video` file entries.
4. Notify the song reviewers by email with the submission details, an easy way
   to open the editor for corrections, and links/attachments for uploaded media.
   Email delivery is best-effort; the stored row is the source of truth.
5. Store the submitter email as a contact address for the submission; never
   expose other submissions or private contact details publicly.
6. Return `{"success": true}` once accepted for review. Actual song creation /
   update remains a reviewer action (not auto-published).

## Frontend contract

`src/song-submission.ts` builds the multipart body and posts it with
`window.fetch`. `src/song-submission-validation.ts` contains the shared client
validation used by the screen: required email, title, language, lyrics and at
least one attribution; format-specific lyrics/format checks with non-blocking
format-mismatch warnings; video link checks; upload file type and size checks
and the copyright confirmation for attached files.
