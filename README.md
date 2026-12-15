# Personal tracker
Personal tracker and session planner for courses, YouTube playlists, books and projects. Runs locally, no AI, no accounts.

Run `start.bat` on Windows or `start.command` on macOS and keep the terminal open while you use the app.
Changes are saved to `data.json` automatically, and the previous version to `data.prev.json`.
If `data.json` isn't created automatically, add an empty `data.json` to the folder.

## Sit down for a session
1. On **Home**, pick how long you are sitting (or press `S`).
2. Paste what you want to work on: a YouTube video, a YouTube playlist (pick the videos you want), a PDF or book path, or just type a task. Or add items from *Continue where you left off* and the planner's suggestions.
3. You get a plan for this sitting with exact targets, like *Watch 12:30 → 41:10* or *Read pp 45 → 62*, with breaks in between. Use − and + to give something more or less time.
4. Work through it. *Open video at 12:30* jumps straight to the right spot. When you finish a step, say where you stopped and the next session continues from there.
5. Thoughts that pop up go in the *Park it* box, which sends them to the Inbox.

## Tracks and topics
- A **track** is something big like DSA or System design. Inside it, **topics** like *Recursion* hold the units: videos, chapters or tasks.
- **Add a topic** → **YouTube**: paste a playlist link and choose all of it, a range (e.g. videos 18 to 25) or tick individual videos. You can also paste single video links. Titles and lengths are filled in for you.
- **Add a topic** → **Book**: paste the table of contents (page numbers at the end of each line are start pages) or give chapters and total pages.
- The **Planner** is the long view: set your hours per weekday and a finish date per track. It spreads the work over your days and warns you when a track will be late. It also sets your playback speed and how much extra time you take for notes.

## Capture, Inbox, Later
Press `N` anywhere to capture a thought. It lands in the Inbox, so it does not pull you away from what you are doing. Sort the Inbox once a day. **Later** keeps things parked until you bring them back, or until a date you pick.

## Links
Paste links anywhere: in the capture box, in a unit, or in the Links section (several at once, one per line). Links in notes are found automatically.
Local files (`C:\...\book.pdf` or `file:///...`) open through the local server. Programs and scripts are never opened.
Video lengths, playlist contents and PDF page counts are looked up by the local server from YouTube's public pages and your own files.
