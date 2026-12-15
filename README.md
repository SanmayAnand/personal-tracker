# Personal tracker
Personal tracker and session planner for courses, YouTube playlists, books and projects. Runs locally, no AI, no accounts.

Run `start.bat` on Windows or `start.command` on macOS and keep the terminal open while you use the app.
Changes are saved to `data.json` automatically, and the previous version to `data.prev.json`.
If `data.json` isn't created automatically, add an empty `data.json` to the folder.

## Sit down for a session
1. On **Home**, click **Plan a session** (or press `S`). There is no time limit unless you pick one: 1h, 2h, your own minutes, or the clock time you want to work **until**.
2. Tick what you will work on: open a track, then a topic, and tick whole topics, single tasks or single video parts. You can also paste a YouTube video, a playlist, a PDF or book path, or type a task.
3. Each thing you picked shows what you will cover, and you can change it. Videos: pick the first and last **chapter**, or type the timestamps (*Watch 12:30 → 41:10*). Books: the pages. Tasks: the minutes. With a time limit, anything you have not set fills the time left, in order (↑ moves one earlier). **Also save as a task** turns the part you chose into its own task in the list.
4. Work through it. **Pause** (or Space) stops the clock. *Open at 12:30* jumps to the right spot in the video, and *Open the book at p. 45* opens the PDF at that page. When you finish a step, say where you stopped (the chapter ends are one click) and the next session continues from there.
5. **Just start a timer** starts a session with no plan and no limit. It counts up, and you can say what you are working on.
6. Thoughts that pop up go in the *Park it* box, which sends them to the Inbox.

## Tracks and topics
- A **track** is something big like DSA or System design. Inside it, **topics** like *Recursion* hold the units: videos, chapters or tasks.
- **Add** on a topic adds tasks and videos to it, one per line. To take only part of a video, add a range after the link, like `10:00-45:00` or `till 45:00`. Paste the same link again and it continues from where the last part ended. Open a video to see its **chapters** (fetched from YouTube): make one task per chapter, or tick a few and make one task from them. If it has no chapters, type a from and to time to make a task from that part.
- **Add a topic** → **YouTube**: paste a playlist link and choose all of it, a range (e.g. videos 18 to 25) or tick individual videos. You can also paste single video links. Titles and lengths are filled in for you.
- **Add a topic** → **Book**: paste the table of contents (page numbers at the end of each line are start pages) or give chapters and total pages. Add the book file or link and **Count pages** fills in the total. The book link is kept, so a session can open the PDF at the right page.
- **Hide later** on a track page hides tasks you marked Later, and any sub-track called "later".
- The **Planner** is the long view: set your hours per weekday and a finish date per track. It spreads the work over your days and warns you when a track will be late. It also sets your playback speed and how much extra time you take for notes.

## Capture, Inbox, Later
Press `N` anywhere to capture a thought. It lands in the Inbox, so it does not pull you away from what you are doing. Sort the Inbox once a day. **Later** keeps things parked until you bring them back, or until a date you pick.

## Links
Paste links anywhere: in the capture box, in a unit, or in the Links section (several at once, one per line). Links in notes are found automatically.
Local files (`C:\...\book.pdf` or `file:///...`) open through the local server. Programs and scripts are never opened.
Video lengths, playlist contents and PDF page counts are looked up by the local server from YouTube's public pages and your own files.
